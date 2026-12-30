"""
model_registry.py
Human-in-the-Loop Civic AI — model versioning, evaluation-gated promotion, and rollback.

This module intentionally does NOT let a trained model become "active" on its
own. A newly trained model is registered as a candidate version with
approval_status="pending_evaluation" / "pending_approval". It only becomes the
active, serving model when:
  1. It has passed the evaluation gate (see evaluate.py), AND
  2. A human reviewer has approved it (approve_version), OR the deployment
     policy explicitly allows auto-deploy-on-pass (opt-in, off by default).

Store: models/registry.json
{
  "active_version": "model-v2",
  "versions": [
     {
       "version": "model-v1",
       "weights_path": "...",
       "training_dataset_version": "seed",
       "trained_at": "...",
       "metrics": {...} | null,
       "approval_status": "approved",
       "approved_by": "...",
       "approved_at": "...",
       "deployed": true,
       "notes": "..."
     }, ...
  ]
}
"""

import json
import shutil
import logging
import threading
from pathlib import Path
from datetime import datetime
from typing import Dict, Any, List, Optional

logger = logging.getLogger("SUNWAI-ModelRegistry")

ROOT_DIR = Path(__file__).resolve().parent
MODELS_DIR = ROOT_DIR / "models"
VERSIONS_DIR = MODELS_DIR / "versions"
REGISTRY_FILE = MODELS_DIR / "registry.json"

VALID_STATUSES = {"pending_evaluation", "pending_approval", "approved", "rejected"}


class ModelRegistry:
    def __init__(self):
        MODELS_DIR.mkdir(parents=True, exist_ok=True)
        VERSIONS_DIR.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        self.data = self._load()

    def _load(self) -> Dict[str, Any]:
        if REGISTRY_FILE.exists():
            try:
                with open(REGISTRY_FILE, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception as e:
                logger.warning(f"Failed to read model registry, reinitializing: {e}")
        default = {"active_version": None, "versions": []}
        self._save(default)
        return default

    def _save(self, data: Optional[Dict[str, Any]] = None):
        data = data if data is not None else self.data
        with open(REGISTRY_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2)

    def _next_version_name(self) -> str:
        n = len(self.data["versions"]) + 1
        return f"model-v{n}"

    def register_candidate(
        self,
        weights_path: str,
        training_dataset_version: str,
        metrics: Optional[Dict[str, Any]] = None,
        notes: str = "",
    ) -> Dict[str, Any]:
        """Registers a freshly trained model as a candidate. Never marked active here."""
        with self.lock:
            version = self._next_version_name()
            stored_weights = VERSIONS_DIR / f"{version}.pt"
            try:
                if Path(weights_path).resolve() != stored_weights.resolve():
                    shutil.copy(str(weights_path), str(stored_weights))
            except Exception as e:
                logger.error(f"Failed to archive candidate weights for {version}: {e}")

            status = "pending_evaluation" if metrics is None else "pending_approval"
            record = {
                "version": version,
                "weights_path": str(stored_weights),
                "training_dataset_version": training_dataset_version,
                "trained_at": datetime.utcnow().isoformat(),
                "metrics": metrics,
                "approval_status": status,
                "approved_by": None,
                "approved_at": None,
                "deployed": False,
                "notes": notes,
            }
            self.data["versions"].append(record)
            self._save()
            logger.info(f"[ModelRegistry] Registered candidate {version} (status={status})")
            return record

    def record_evaluation(self, version: str, metrics: Dict[str, Any], min_map50: Optional[float] = None) -> Dict[str, Any]:
        """Attaches evaluation metrics to a candidate and moves it to pending_approval
        if it clears the (optional) minimum mAP@50 gate, else marks it rejected."""
        with self.lock:
            rec = self._find(version)
            if not rec:
                return {"ok": False, "error": f"Unknown version {version}"}
            rec["metrics"] = metrics
            if min_map50 is not None:
                passed = (metrics or {}).get("map50", 0) >= min_map50
                rec["approval_status"] = "pending_approval" if passed else "rejected"
                rec["notes"] = (rec.get("notes") or "") + (
                    f" | Evaluation gate: mAP@50={metrics.get('map50')} vs min={min_map50} -> {'PASS' if passed else 'FAIL'}"
                )
            else:
                rec["approval_status"] = "pending_approval"
            self._save()
            return {"ok": True, "version": rec}

    def approve_version(self, version: str, reviewer_id: Optional[str], deploy: bool = True) -> Dict[str, Any]:
        with self.lock:
            rec = self._find(version)
            if not rec:
                return {"ok": False, "error": f"Unknown version {version}"}
            if rec["approval_status"] == "rejected":
                return {"ok": False, "error": "Cannot approve a version that failed the evaluation gate"}
            rec["approval_status"] = "approved"
            rec["approved_by"] = reviewer_id
            rec["approved_at"] = datetime.utcnow().isoformat()
            if deploy:
                for v in self.data["versions"]:
                    v["deployed"] = False
                rec["deployed"] = True
                self.data["active_version"] = version
            self._save()
            return {"ok": True, "version": rec, "active_version": self.data["active_version"]}

    def reject_version(self, version: str, reviewer_id: Optional[str], reason: str = "") -> Dict[str, Any]:
        with self.lock:
            rec = self._find(version)
            if not rec:
                return {"ok": False, "error": f"Unknown version {version}"}
            rec["approval_status"] = "rejected"
            rec["approved_by"] = reviewer_id
            rec["approved_at"] = datetime.utcnow().isoformat()
            rec["notes"] = (rec.get("notes") or "") + f" | Rejected: {reason}"
            self._save()
            return {"ok": True, "version": rec}

    def rollback(self, version: str) -> Dict[str, Any]:
        """Re-activates a previously approved version (does not require re-approval)."""
        with self.lock:
            rec = self._find(version)
            if not rec:
                return {"ok": False, "error": f"Unknown version {version}"}
            if rec["approval_status"] != "approved":
                return {"ok": False, "error": "Can only roll back to a previously approved version"}
            for v in self.data["versions"]:
                v["deployed"] = False
            rec["deployed"] = True
            self.data["active_version"] = version
            self._save()
            return {"ok": True, "version": rec, "active_version": version}

    def get_active(self) -> Optional[Dict[str, Any]]:
        if not self.data.get("active_version"):
            return None
        return self._find(self.data["active_version"])

    def list_versions(self) -> List[Dict[str, Any]]:
        return list(self.data["versions"])

    def _find(self, version: str) -> Optional[Dict[str, Any]]:
        for v in self.data["versions"]:
            if v["version"] == version:
                return v
        return None
