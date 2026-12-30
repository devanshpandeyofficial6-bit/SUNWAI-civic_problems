"""
auto_trainer.py
Autonomous Continuous Learning & Self-Improvement Engine for SUNWAI.

Manages verified complaint feedback from citizens/officers, connects to remote
dataset APIs on demand, fine-tunes the YOLO model in the background, and hot-reloads
the active detector without downtime or local file bloat.
"""

import os
import time
import json
import shutil
import threading
import logging
from pathlib import Path
from datetime import datetime
from typing import Dict, Any, List, Optional
from ultralytics import YOLO

from dataset_api_client import DatasetApiClient, CIVIC_CATEGORIES, CATEGORY_TO_IDX
from model_registry import ModelRegistry
from evaluate import run_evaluation, evaluation_dataset_configured

logger = logging.getLogger("SUNWAI-AutoTrainer")
logging.basicConfig(level=logging.INFO)

ROOT_DIR = Path(__file__).resolve().parent
MODELS_DIR = ROOT_DIR / "models"
HISTORY_FILE = MODELS_DIR / "training_history.json"
CANDIDATES_FILE = MODELS_DIR / "training_candidates.json"
ACTIVE_WEIGHTS = ROOT_DIR / "civic_yolo.pt"
BASE_WEIGHTS = ROOT_DIR / "yolov8n.pt"

# Human-in-the-Loop Civic AI pipeline (spec section 7):
#   AI Prediction -> Citizen/Officer Feedback -> Candidate Training Example
#   -> Human Validation -> Approved Dataset -> Model Training -> Evaluation Gate
#   -> Deploy Only If Approved
#
# Raw feedback is NEVER trained on directly. It sits as a "candidate training
# example" (status=pending_validation) until a human reviewer approves or
# rejects it via review_candidate(). Only approved candidates enter the
# training set. A trained model is registered via ModelRegistry as a new
# version and never auto-deployed unless it clears the evaluation gate AND is
# approved (see ModelRegistry.approve_version / deploy_candidate below).
MIN_MAP50_FOR_AUTO_APPROVAL = float(os.environ.get("SUNWAI_MIN_MAP50_GATE", "0.0")) or None

class CivicAutoTrainer:
    def __init__(self, detector_instance=None, retrain_threshold: int = 10):
        self.detector = detector_instance
        self.retrain_threshold = retrain_threshold
        self.is_training: bool = False
        self.current_training_status: str = "idle"
        self.lock = threading.Lock()
        self.api_client = DatasetApiClient()
        self.registry = ModelRegistry()

        MODELS_DIR.mkdir(parents=True, exist_ok=True)
        self.history = self._load_history()
        self.candidates: List[Dict[str, Any]] = self._load_candidates()

    def set_detector(self, detector):
        self.detector = detector

    def _load_candidates(self) -> List[Dict[str, Any]]:
        if CANDIDATES_FILE.exists():
            try:
                with open(CANDIDATES_FILE, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception as e:
                logger.warning(f"Failed to read training candidates: {e}")
        return []

    def _save_candidates(self):
        try:
            with open(CANDIDATES_FILE, "w", encoding="utf-8") as f:
                json.dump(self.candidates, f, indent=2)
        except Exception as e:
            logger.error(f"Failed to save training candidates: {e}")

    def _load_history(self) -> Dict[str, Any]:
        if HISTORY_FILE.exists():
            try:
                with open(HISTORY_FILE, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception as e:
                logger.warning(f"Failed to read training history: {e}")

        default_history = {
            "model_generation": 1,
            "total_samples_trained": 40,
            "last_trained_at": None,
            "sessions": []
        }
        self._save_history(default_history)
        return default_history

    def _save_history(self, history: Dict[str, Any]):
        try:
            with open(HISTORY_FILE, "w", encoding="utf-8") as f:
                json.dump(history, f, indent=2)
        except Exception as e:
            logger.error(f"Failed to save training history: {e}")

    def add_verified_feedback(
        self,
        image_data: str,
        category: str,
        report_id: Optional[str] = None,
        bbox: Optional[List[float]] = None
    ) -> Dict[str, Any]:
        """
        Registers a citizen/officer-confirmed report as a CANDIDATE training
        example. It is NOT trained on automatically — it sits at
        status="pending_validation" until a human reviewer calls
        review_candidate() to approve or reject it (spec 7).
        """
        clean_cat = (category or "other").lower().replace(" ", "_")
        if clean_cat not in CATEGORY_TO_IDX:
            logger.warning(f"[AutoTrainer] Skipping unknown category: {clean_cat}")
            return {"accepted": False, "reason": f"Unknown category: {clean_cat}"}

        with self.lock:
            candidate = {
                "id": report_id or f"fb-{int(time.time()*1000)}",
                "image_data": image_data,
                "category": clean_cat,
                "bbox": bbox or [0.5, 0.5, 0.4, 0.4],
                "added_at": datetime.utcnow().isoformat(),
                "status": "pending_validation",  # pending_validation | approved | rejected
                "reviewed_by": None,
                "reviewed_at": None,
            }
            self.candidates.append(candidate)
            self._save_candidates()
            pending_count = sum(1 for c in self.candidates if c["status"] == "pending_validation")
            logger.info(
                f"[AutoTrainer] Candidate training example logged: {candidate['id']} ({clean_cat}), "
                f"awaiting human validation. Pending queue: {pending_count}"
            )

        return {
            "accepted": True,
            "candidate_id": candidate["id"],
            "status": "pending_validation",
            "pending_validation_count": pending_count,
            "message": "Logged as a candidate training example. Requires human validation before it can be used for training.",
        }

    def list_candidates(self, status: Optional[str] = None) -> List[Dict[str, Any]]:
        with self.lock:
            if status:
                return [c for c in self.candidates if c["status"] == status]
            return list(self.candidates)

    def review_candidate(self, candidate_id: str, decision: str, reviewer_id: Optional[str] = None) -> Dict[str, Any]:
        """Human validation step. decision: 'approve' | 'reject'."""
        if decision not in ("approve", "reject"):
            return {"ok": False, "error": "decision must be 'approve' or 'reject'"}
        with self.lock:
            cand = next((c for c in self.candidates if c["id"] == candidate_id), None)
            if not cand:
                return {"ok": False, "error": f"Unknown candidate {candidate_id}"}
            cand["status"] = "approved" if decision == "approve" else "rejected"
            cand["reviewed_by"] = reviewer_id
            cand["reviewed_at"] = datetime.utcnow().isoformat()
            self._save_candidates()
            approved_count = sum(1 for c in self.candidates if c["status"] == "approved" and not c.get("used_in_training"))
            logger.info(f"[AutoTrainer] Candidate {candidate_id} {cand['status']} by {reviewer_id or 'unknown reviewer'}")
            return {
                "ok": True,
                "candidate": cand,
                "approved_dataset_size": approved_count,
                "ready_to_train": approved_count >= self.retrain_threshold,
            }

    def trigger_async_retraining(self, reason: str = "manual_trigger", stream_source: str = "simulated", api_params: Optional[Dict[str, Any]] = None) -> bool:
        """Launches retraining in a background thread."""
        with self.lock:
            if self.is_training:
                logger.warning("[AutoTrainer] Training already in progress. Ignoring trigger.")
                return False
            self.is_training = True
            self.current_training_status = f"Retraining triggered ({reason}). Preparing stream..."

        thread = threading.Thread(
            target=self._run_training_pipeline,
            args=(reason, stream_source, api_params or {}),
            daemon=True
        )
        thread.start()
        return True

    def _run_training_pipeline(self, reason: str, stream_source: str, api_params: Dict[str, Any]):
        """Runs the continuous improvement pipeline in the background."""
        start_time = time.time()
        logger.info(f"[AutoTrainer] Continuous training pipeline started (Reason: {reason})")
        
        try:
            self.current_training_status = "Streaming dataset batch via API into ephemeral cache..."
            
            # 1. Fetch training stream into ephemeral cache
            if stream_source == "rest_api" and "endpoint_url" in api_params:
                stream_res = self.api_client.stream_from_rest_api(
                    endpoint_url=api_params["endpoint_url"],
                    api_key=api_params.get("api_key"),
                    max_samples=api_params.get("max_samples", 50)
                )
            elif stream_source == "roboflow" and "api_key" in api_params:
                stream_res = self.api_client.stream_from_roboflow(
                    api_key=api_params["api_key"],
                    workspace=api_params["workspace"],
                    project=api_params["project"],
                    version=api_params.get("version", 1)
                )
            else:
                stream_res = self.api_client.stream_simulated_cloud_dataset(samples_per_category=8)

            if not stream_res.get("ok"):
                raise RuntimeError(f"Dataset streaming failed: {stream_res.get('error')}")

            data_yaml_path = stream_res["dataset_yaml"]

            # 2. Pull only HUMAN-APPROVED candidate examples into the training set.
            #    Raw/unreviewed feedback is never used here (spec 7).
            with self.lock:
                approved_batch = [c for c in self.candidates if c["status"] == "approved" and not c.get("used_in_training")]

            if approved_batch:
                self.current_training_status = f"Merging {len(approved_batch)} human-approved training examples..."
                self._inject_feedback_into_cache(approved_batch)

            training_dataset_version = f"approved-{len(approved_batch)}-plus-{stream_source}-{datetime.utcnow().strftime('%Y%m%dT%H%M%S')}"

            # 3. Perform YOLO fine-tuning
            self.current_training_status = "Fine-tuning YOLO model weights..."
            weights_to_load = str(ACTIVE_WEIGHTS if ACTIVE_WEIGHTS.exists() else BASE_WEIGHTS)
            logger.info(f"[AutoTrainer] Loading weights: {weights_to_load}")
            
            model = YOLO(weights_to_load)
            
            epochs = api_params.get("epochs", 3)
            runs_dir = ROOT_DIR / "runs"
            
            results = model.train(
                data=data_yaml_path,
                epochs=epochs,
                imgsz=640,
                project=str(runs_dir),
                name="civic_continuous",
                exist_ok=True,
                verbose=False
            )

            # 4. Save the trained weights as a CANDIDATE version (not yet active).
            best_weights = runs_dir / "civic_continuous" / "weights" / "best.pt"
            last_weights = runs_dir / "civic_continuous" / "weights" / "last.pt"
            candidate_weights_path = best_weights if best_weights.exists() else last_weights
            if not candidate_weights_path.exists():
                tmp_path = ROOT_DIR / "_tmp_candidate.pt"
                model.save(str(tmp_path))
                candidate_weights_path = tmp_path

            # 5. Evaluation gate: run real metrics against the held-out eval set,
            #    if one is configured. Never fabricate metrics when it isn't.
            self.current_training_status = "Running evaluation gate against held-out test set..."
            eval_metrics = None
            if evaluation_dataset_configured():
                eval_result = run_evaluation(str(candidate_weights_path), model_version="candidate")
                if eval_result.get("evaluated"):
                    eval_metrics = eval_result
            else:
                logger.info("[AutoTrainer] No evaluation dataset configured — candidate registered without metrics; "
                            "a human reviewer must evaluate manually before approving.")

            # 6. Register as a candidate model version. NEVER auto-hot-reloaded here —
            #    it only becomes active via an explicit approve_and_deploy call
            #    (see server.py POST /models/{version}/review), which itself refuses
            #    versions that failed the evaluation gate.
            registered = self.registry.register_candidate(
                weights_path=str(candidate_weights_path),
                training_dataset_version=training_dataset_version,
                metrics=eval_metrics,
                notes=f"Trained via reason={reason}, stream_source={stream_source}, "
                      f"approved_examples={len(approved_batch)}",
            )
            if eval_metrics is not None:
                self.registry.record_evaluation(
                    registered["version"], eval_metrics, min_map50=MIN_MAP50_FOR_AUTO_APPROVAL
                )

            # 7. Mark approved candidates as consumed so they aren't reused, and
            #    update history bookkeeping.
            with self.lock:
                for c in approved_batch:
                    c["used_in_training"] = True
                    c["used_in_version"] = registered["version"]
                self._save_candidates()

            elapsed = round(time.time() - start_time, 2)
            self.history["model_generation"] += 1
            self.history["total_samples_trained"] += (stream_res.get("downloaded", 0) + len(approved_batch))
            self.history["last_trained_at"] = datetime.utcnow().isoformat()
            self.history["sessions"].append({
                "generation": self.history["model_generation"],
                "reason": reason,
                "stream_source": stream_source,
                "samples_trained": stream_res.get("downloaded", 0) + len(approved_batch),
                "approved_feedback_count": len(approved_batch),
                "registered_version": registered["version"],
                "duration_seconds": elapsed,
                "timestamp": self.history["last_trained_at"]
            })
            self._save_history(self.history)

            logger.info(
                f"[AutoTrainer] Training run complete in {elapsed}s. Candidate version "
                f"{registered['version']} registered (status={registered['approval_status']}). "
                f"Awaiting human review before deployment."
            )
            self.current_training_status = (
                f"Completed — candidate {registered['version']} registered "
                f"(status={registered['approval_status']}), pending human review."
            )

        except Exception as e:
            logger.error(f"[AutoTrainer] Retraining pipeline failed: {e}", exc_info=True)
            self.current_training_status = f"Failed: {str(e)}"
        finally:
            # 8. Ephemeral cleanup: Purge streamed images from disk
            self.api_client.cleanup_cache()
            with self.lock:
                self.is_training = False

    def approve_and_deploy(self, version: str, reviewer_id: Optional[str] = None) -> Dict[str, Any]:
        """Deploy Only If Approved: the single path by which a trained candidate
        becomes the serving model. Refuses versions that failed the evaluation gate."""
        result = self.registry.approve_version(version, reviewer_id, deploy=True)
        if not result.get("ok"):
            return result
        rec = result["version"]
        if self.detector and hasattr(self.detector, "reload_model"):
            self.detector.reload_model(rec["weights_path"], version=version)
            logger.info(f"[AutoTrainer] Deployed approved version {version} to active detector.")
        return result

    def rollback_to(self, version: str) -> Dict[str, Any]:
        """Rollback capability (spec 7): re-activates a previously approved version."""
        result = self.registry.rollback(version)
        if not result.get("ok"):
            return result
        rec = result["version"]
        if self.detector and hasattr(self.detector, "reload_model"):
            self.detector.reload_model(rec["weights_path"], version=version)
            logger.info(f"[AutoTrainer] Rolled back active detector to version {version}.")
        return result

    def _inject_feedback_into_cache(self, feedback_items: List[Dict[str, Any]]):
        """Writes feedback items into ephemeral cache for the current training run."""
        cache_train_imgs = self.api_client.cache_dir / "images" / "train"
        cache_train_lbls = self.api_client.cache_dir / "labels" / "train"
        
        for idx, item in enumerate(feedback_items):
            cat_idx = CATEGORY_TO_IDX.get(item["category"], 0)
            bbox = item.get("bbox") or [0.5, 0.5, 0.4, 0.4]
            fname = f"feedback_{idx}_{item['id']}"
            
            img_path = cache_train_imgs / f"{fname}.jpg"
            lbl_path = cache_train_lbls / f"{fname}.txt"
            
            # Save image
            img_data = item.get("image_data", "")
            if img_data.startswith("data:image"):
                import base64
                raw = base64.b64decode(img_data.split(",", 1)[1])
                with open(img_path, "wb") as f:
                    f.write(raw)
            elif img_data.startswith("http"):
                import requests
                try:
                    r = requests.get(img_data, timeout=10)
                    if r.status_code == 200:
                        with open(img_path, "wb") as f:
                            f.write(r.content)
                except Exception:
                    continue
            else:
                continue

            with open(lbl_path, "w", encoding="utf-8") as f:
                f.write(f"{cat_idx} {bbox[0]:.6f} {bbox[1]:.6f} {bbox[2]:.6f} {bbox[3]:.6f}\n")

    def get_status(self) -> Dict[str, Any]:
        """Returns the current training and learning metrics."""
        with self.lock:
            pending = sum(1 for c in self.candidates if c["status"] == "pending_validation")
            approved_unused = sum(1 for c in self.candidates if c["status"] == "approved" and not c.get("used_in_training"))
            return {
                "is_training": self.is_training,
                "current_status": self.current_training_status,
                "model_generation": self.history.get("model_generation", 1),
                "total_samples_trained": self.history.get("total_samples_trained", 40),
                "pending_validation_count": pending,
                "approved_dataset_size": approved_unused,
                "retrain_threshold": self.retrain_threshold,
                "last_trained_at": self.history.get("last_trained_at"),
                "recent_sessions": self.history.get("sessions", [])[-5:],
                "active_model_version": self.registry.data.get("active_version"),
            }
