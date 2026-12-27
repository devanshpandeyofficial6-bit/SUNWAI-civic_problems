"""
Local zero-shot civic issue image classifier (offline fallback when external Vision API is unset/offline).
Uses openai/clip-vit-base-patch32 cached under D:\\sunwai-ocr-cache\\huggingface.
Supports:
  - One-shot:  python image_classify.py <image_path> [description...]
  - Fast loop: python image_classify.py --serve   (reads JSON lines from stdin: {"path":"...","description":"..."})
    Pre-computes text embeddings ONCE so each uploaded photo classifies in ~0.5-1.5s on CPU!
"""
import json
import os
import sys
import warnings

warnings.filterwarnings("ignore")

CACHE_BASE = os.environ.get("SUNWAI_OCR_CACHE_DIR", r"D:\sunwai-ocr-cache")
if os.path.isdir(CACHE_BASE):
    os.environ.setdefault("HF_HOME", os.path.join(CACHE_BASE, "huggingface"))
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

MODEL_ID = "openai/clip-vit-base-patch32"

CATEGORY_PROMPTS = {
    "pothole": [
        "a photo of a pothole or crater in an asphalt road",
        "a damaged cracked city street road surface",
        "a broken road with deep holes and loose gravel",
    ],
    "streetlight": [
        "a photo of a street light lamp post at night",
        "a broken or unlit street lamp pole on a dark road",
        "a municipal street lighting pole outage",
    ],
    "garbage": [
        "a photo of a pile of garbage waste and trash on the street",
        "an overflowing dustbin or roadside rubbish dump",
        "dirty litter and plastic waste dumped outdoors",
    ],
    "water_leak": [
        "a photo of a leaking water pipe flooding the street",
        "a waterlogged road with standing muddy water or sewage overflow",
        "a burst water pipeline spraying water on the pavement",
    ],
    "infra": [
        "a photo of a broken concrete footpath or damaged sidewalk",
        "an open uncovered manhole or broken drain slab on a road",
        "damaged public wall railing or cracked bridge pavement",
    ],
}

NON_CIVIC_PROMPTS = [
    "a photo of a paper document, handwritten letter, notebook page, or printed form",
    "a screenshot of a website, app, text message, or computer screen",
    "an indoor room, desk, wall, receipt, ID card, or personal portrait selfie",
]

CATEGORIES = list(CATEGORY_PROMPTS.keys())

KW_MAP = {
    "pothole": ["pothole", "crater", "road", "pit", "bump", "गड्ढा", "सड़क"],
    "streetlight": ["light", "lamp", "bulb", "pole", "dark", "स्ट्रीट", "बत्ती", "अंधेरा"],
    "garbage": ["garbage", "trash", "waste", "dump", "bin", "litter", "कचरा", "कूड़ा"],
    "water_leak": ["water", "leak", "pipe", "drain", "flood", "sewage", "पानी", "जल", "लीक"],
    "infra": ["footpath", "sidewalk", "manhole", "slab", "wall", "bridge", "फुटपाथ", "नाली"],
}


def largest_remainder_round(probs):
    exact = [p * 100.0 for p in probs]
    floored = [int(x) for x in exact]
    rem = 100 - sum(floored)
    order = sorted(range(len(exact)), key=lambda i: exact[i] - floored[i], reverse=True)
    for i in range(max(0, rem)):
        floored[order[i]] += 1
    return floored


def load_clip():
    import torch
    from transformers import CLIPModel, CLIPProcessor

    try:
        processor = CLIPProcessor.from_pretrained(MODEL_ID, local_files_only=True)
        model = CLIPModel.from_pretrained(MODEL_ID, local_files_only=True)
    except Exception:
        processor = CLIPProcessor.from_pretrained(MODEL_ID)
        model = CLIPModel.from_pretrained(MODEL_ID)
    model.eval()

    # Pre-encode all prompts once (5 civic categories + non-civic/document rejection prompts)
    all_prompts = []
    cat_slices = []
    for cat in CATEGORIES:
        ps = CATEGORY_PROMPTS[cat]
        cat_slices.append((cat, len(all_prompts), len(all_prompts) + len(ps)))
        all_prompts.extend(ps)
    non_civic_start = len(all_prompts)
    all_prompts.extend(NON_CIVIC_PROMPTS)
    non_civic_end = len(all_prompts)
    with torch.no_grad():
        text_inputs = processor(text=all_prompts, return_tensors="pt", padding=True)
        text_embeds = model.get_text_features(**text_inputs)
        if not isinstance(text_embeds, torch.Tensor):
            text_embeds = text_embeds.pooler_output
        text_embeds = text_embeds / text_embeds.norm(dim=-1, keepdim=True)
    return torch, processor, model, text_embeds, (cat_slices, non_civic_start, non_civic_end)


def classify_one(torch, processor, model, text_embeds, slice_meta, img_path, desc=""):
    from PIL import Image

    cat_slices, non_civic_start, non_civic_end = slice_meta
    if not os.path.isfile(img_path):
        return {"ok": False, "error": "Image file not found"}
    image = Image.open(img_path).convert("RGB")
    with torch.no_grad():
        img_inputs = processor(images=image, return_tensors="pt")
        img_embeds = model.get_image_features(**img_inputs)
        if not isinstance(img_embeds, torch.Tensor):
            img_embeds = img_embeds.pooler_output
        img_embeds = img_embeds / img_embeds.norm(dim=-1, keepdim=True)
        scale = model.logit_scale.exp().clamp(max=100.0)
        logits = (img_embeds @ text_embeds.T)[0] * scale
    cat_logits = torch.stack([logits[s:e].mean() for (_, s, e) in cat_slices])
    non_civic_score = logits[non_civic_start:non_civic_end].max().item()
    best_civic_score = cat_logits.max().item()

    # Reject documents, screenshots, ID cards, selfies, and unrelated photos instead of forcing fake percentages!
    if non_civic_score >= best_civic_score + 0.5 or best_civic_score < 19.5:
        return {
            "ok": True,
            "isCivicIssue": False,
            "category": None,
            "confidence": 0,
            "breakdown": [],
            "nonCivicReason": "document_or_unrelated",
            "source": "local_clip",
        }

    probs = torch.softmax(cat_logits * 1.15, dim=0).tolist()

    d = (desc or "").lower().strip()
    if d:
        boosts = [sum(1 for w in KW_MAP[c] if w in d) for c in CATEGORIES]
        if any(b > 0 for b in boosts):
            adj = [p + b * 0.25 for p, b in zip(probs, boosts)]
            tot = sum(adj)
            probs = [x / tot for x in adj]

    pcts = largest_remainder_round(probs)
    items = [{"category": c, "percent": p} for c, p in zip(CATEGORIES, pcts)]
    items.sort(key=lambda x: x["percent"], reverse=True)
    top = items[0]
    return {
        "ok": True,
        "isCivicIssue": True,
        "category": top["category"],
        "confidence": top["percent"],
        "breakdown": items,
        "source": "local_clip",
    }


def main():
    args = sys.argv[1:]
    if "--serve" in args:
        try:
            torch, processor, model, text_embeds, cat_slices = load_clip()
        except Exception as exc:
            print(json.dumps({"ready": False, "error": str(exc)}), flush=True)
            return
        print(json.dumps({"ready": True, "model": MODEL_ID}), flush=True)
        for line in sys.stdin:
            line = line.strip()
            if not line:
                continue
            try:
                req = json.loads(line)
                req_id = req.get("id")
                res = classify_one(torch, processor, model, text_embeds, cat_slices, req.get("path", ""), req.get("description", ""))
                res["id"] = req_id
                print(json.dumps(res), flush=True)
            except Exception as exc:
                print(json.dumps({"ok": False, "error": str(exc)}), flush=True)
        return

    if "--warm" in args:
        try:
            load_clip()
            print(json.dumps({"ok": True, "warmed": MODEL_ID}), flush=True)
        except Exception as exc:
            print(json.dumps({"ok": False, "error": str(exc)}), flush=True)
        return

    if not args:
        print(json.dumps({"ok": False, "error": "Missing image path"}), flush=True)
        return
    try:
        torch, processor, model, text_embeds, cat_slices = load_clip()
        res = classify_one(torch, processor, model, text_embeds, cat_slices, args[0], " ".join(args[1:]))
        print(json.dumps(res), flush=True)
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}), flush=True)


if __name__ == "__main__":
    main()
