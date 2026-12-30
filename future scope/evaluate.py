"""
evaluate.py
AI evaluation pipeline (spec 6.2).

Reports REAL metrics computed by running the active (or a specified
candidate) model against a held-out, human-labeled evaluation dataset in
YOLO format. Never fabricates numbers: if no evaluation dataset is
configured, it returns an explicit "Evaluation dataset not configured"
message and does nothing else.

Expected dataset layout (standard Ultralytics YOLO validation format), path
configurable via the SUNWAI_EVAL_DATASET_YAML env var, defaulting to
ai_service/data/eval_dataset/data.yaml:

  eval_dataset/
    images/val/*.jpg
    labels/val/*.txt
    data.yaml   # names: [pothole, streetlight, garbage, water_leakage, broken_infrastructure, other]
"""

import os
import logging
from pathlib import Path
from typing import Dict, Any, Optional

logger = logging.getLogger("SUNWAI-Evaluate")

ROOT_DIR = Path(__file__).resolve().parent
DEFAULT_EVAL_YAML = ROOT_DIR / "data" / "eval_dataset" / "data.yaml"


def _eval_dataset_path() -> Path:
    override = os.environ.get("SUNWAI_EVAL_DATASET_YAML")
    return Path(override) if override else DEFAULT_EVAL_YAML


def evaluation_dataset_configured() -> bool:
    return _eval_dataset_path().exists()


def run_evaluation(model_path: str, model_version: str = "unknown", conf: float = 0.25) -> Dict[str, Any]:
    """Runs a real YOLO validation pass and returns precision/recall/F1/mAP metrics.

    Returns {"ok": False, "evaluated": False, "message": "..."} when no
    evaluation dataset is configured — this is the expected, honest state for
    a project that hasn't yet curated a held-out labeled set.
    """
    data_yaml = _eval_dataset_path()
    if not data_yaml.exists():
        return {
            "ok": True,
            "evaluated": False,
            "message": "Evaluation dataset not configured.",
            "howToConfigure": (
                "Place a YOLO-format validation set at "
                f"{DEFAULT_EVAL_YAML} (images/val + labels/val + data.yaml), "
                "or set SUNWAI_EVAL_DATASET_YAML to point at one."
            ),
            "modelVersion": model_version,
        }

    try:
        from ultralytics import YOLO
    except Exception as e:
        return {"ok": False, "evaluated": False, "message": f"ultralytics not available: {e}"}

    try:
        model = YOLO(model_path)
        results = model.val(data=str(data_yaml), conf=conf, verbose=False)

        # Ultralytics DetMetrics exposes overall + per-class arrays.
        names = results.names if hasattr(results, "names") else {}
        box = results.box

        precision_per_class = list(getattr(box, "p", []) or [])
        recall_per_class = list(getattr(box, "r", []) or [])
        f1_per_class = list(getattr(box, "f1", []) or [])
        ap50_per_class = list(getattr(box, "ap50", []) or [])
        ap_per_class = list(getattr(box, "ap", []) or [])  # mAP@50:95 per class

        per_class = []
        n_classes = max(len(precision_per_class), len(ap50_per_class))
        for i in range(n_classes):
            per_class.append({
                "category": names.get(i, str(i)) if isinstance(names, dict) else str(i),
                "precision": round(float(precision_per_class[i]), 4) if i < len(precision_per_class) else None,
                "recall": round(float(recall_per_class[i]), 4) if i < len(recall_per_class) else None,
                "f1": round(float(f1_per_class[i]), 4) if i < len(f1_per_class) else None,
                "map50": round(float(ap50_per_class[i]), 4) if i < len(ap50_per_class) else None,
                "map50_95": round(float(ap_per_class[i]), 4) if i < len(ap_per_class) else None,
            })

        mean_precision = round(float(box.mp), 4) if hasattr(box, "mp") else None
        mean_recall = round(float(box.mr), 4) if hasattr(box, "mr") else None
        map50 = round(float(box.map50), 4) if hasattr(box, "map50") else None
        map50_95 = round(float(box.map), 4) if hasattr(box, "map") else None
        f1 = None
        if mean_precision is not None and mean_recall is not None and (mean_precision + mean_recall) > 0:
            f1 = round(2 * mean_precision * mean_recall / (mean_precision + mean_recall), 4)

        confusion_matrix = None
        try:
            cm = results.confusion_matrix.matrix  # (nc+1) x (nc+1) numpy array (last row/col = background)
            confusion_matrix = cm.tolist()
        except Exception:
            confusion_matrix = None

        test_images = None
        try:
            test_images = int(results.speed.get("n", 0)) if hasattr(results, "speed") else None
        except Exception:
            test_images = None
        if test_images is None:
            try:
                test_images = len(list((data_yaml.parent / "images" / "val").glob("*")))
            except Exception:
                test_images = None

        return {
            "ok": True,
            "evaluated": True,
            "modelVersion": model_version,
            "testImages": test_images,
            "precision": mean_precision,
            "recall": mean_recall,
            "f1": f1,
            "map50": map50,
            "map50_95": map50_95,
            "perClass": per_class,
            "confusionMatrix": confusion_matrix,
            "confusionMatrixLabels": (list(names.values()) + ["background"]) if isinstance(names, dict) else None,
        }
    except Exception as e:
        logger.error(f"[Evaluate] Evaluation run failed: {e}", exc_info=True)
        return {"ok": False, "evaluated": False, "message": f"Evaluation failed: {e}"}
