# Future Scope — Custom Civic Object Detection (YOLOv8n Training Pipeline)

This folder preserves the standalone **YOLOv8n** (pretrained CNN-based object detector via `ultralytics`) fine-tuning and human-in-the-loop retraining pipeline extracted from an earlier SUNWAI prototype.

> **Status:** Archived for **future scope** only — not wired into the live Node.js server or Docker deployment. The live portal currently uses Gemini Vision (primary) with a local CLIP fallback (`scripts/image_classify.py`).

## What Is Included

| File | Purpose |
|---|---|
| `train_civic.py` | Standalone YOLOv8n fine-tuning script for 5 civic classes (`pothole`, `streetlight`, `garbage`, `water_leakage`, `broken_infrastructure`). |
| `auto_trainer.py` | Human-in-the-loop continuous retraining loop (`pending_validation` → human approval → fine-tune → evaluation gate → registry). |
| `dataset_api_client.py` | On-demand dataset streaming client (custom REST API, Roboflow Universe, or simulated local batch). |
| `evaluate.py` | Real YOLO validation runner (`precision`, `recall`, `F1`, `mAP@50`, `mAP@50:95`) against a held-out labeled dataset. |
| `model_registry.py` | Model versioning, evaluation-gated approval, and rollback helper (`models/registry.json`). |
| `generate_500_dataset.py` | Synthetic dataset generator (500 OpenCV-drawn images per class) for smoke-testing the YOLO training loop. |
| `requirements.txt` | Python dependencies needed to run training standalone. |

## Important Technical Notes

1. **Architecture:** Uses **YOLOv8n** (`ultralytics.YOLO`), not a hand-written `nn.Conv2d` / Keras CNN. Base `yolov8n.pt` weights are excluded from git to keep the repository lightweight — `ultralytics` downloads them automatically on first run.
2. **Dataset limitation:** Both `train_civic.py` and `generate_500_dataset.py` currently generate **synthetic OpenCV shapes** (ellipses, rectangles, lines, noise). Replace them with a real, human-labeled YOLO-format street-photo dataset before trusting any metrics or deploying trained weights.
3. **Evaluation honesty:** `evaluate.py` refuses to fabricate numbers — if no held-out validation set is configured via `SUNWAI_EVAL_DATASET_YAML` (or `data/eval_dataset/data.yaml`), it reports `"Evaluation dataset not configured."`
4. **Excluded binary artifacts:** Pretrained/fine-tuned `*.pt` weights, 1-byte version placeholders, and the unused scikit-learn `ExtraTreesClassifier` pickle (`civic_classifier.pkl`) were intentionally left out of version control.

## Quick Start (When Ready for Real Data)

```bash
pip install -r "future scope/requirements.txt"

# Run a 5-epoch smoke test on synthetic data (auto-downloads yolov8n.pt)
python "future scope/train_civic.py" --epochs 5 --imgsz 640 --base yolov8n.pt
```

For real deployment in a future phase:
1. Curate real street-level photos (annotated in YOLO format for the 5 civic categories).
2. Train and evaluate on a held-out validation split (`evaluate.py`).
3. Only promote weights to production after clearing an agreed `mAP@50` gate and human review (`model_registry.py`).
