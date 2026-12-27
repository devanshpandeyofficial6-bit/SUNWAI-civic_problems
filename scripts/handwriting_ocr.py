"""
SUNWAI Local Cursive Handwriting OCR Engine
- English / Cursive: OpenCV ruled-line suppression + CRAFT line-row merging + Microsoft TrOCR (trocr-base-handwritten)
- Hindi Devanagari: OpenCV full-width ruled-line suppression (preserves shirorekha top bar) + EasyOCR ['hi', 'en']
Stores/loads model weights from D:\\sunwai-ocr-cache (or SUNWAI_OCR_CACHE_DIR) so C: stays clean.
For fastest near-human accuracy on both Hindi & English cursive pages, configure GEMINI_API_KEY in .env.
Usage: python scripts/handwriting_ocr.py <image_path> [en|hi|auto]
"""
import json
import math
import os
import re
import sys
import warnings

CACHE_ROOT = os.environ.get("SUNWAI_OCR_CACHE_DIR") or (
    r"D:\sunwai-ocr-cache" if os.path.isdir(r"D:\sunwai-ocr-cache") else ""
)
if CACHE_ROOT:
    os.environ.setdefault("HF_HOME", os.path.join(CACHE_ROOT, "huggingface"))
    os.environ.setdefault("EASYOCR_MODULE_PATH", os.path.join(CACHE_ROOT, "easyocr"))
os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
warnings.filterwarnings("ignore")

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass


def load_upright_rgb(path, max_side=1600):
    import numpy as np
    from PIL import Image, ImageOps

    pil = Image.open(path)
    pil = ImageOps.exif_transpose(pil).convert("RGB")
    w, h = pil.size
    longest = max(w, h)
    # Upscale narrow phone photos gently so small cursive lines remain crisp for TrOCR
    if longest < 1200:
        scale = 1400.0 / float(max(1, longest))
        pil = pil.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.LANCZOS)
    elif longest > max_side:
        scale = max_side / float(longest)
        pil = pil.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.LANCZOS)
    return np.array(pil)


def deskew_by_lines(rgb):
    """Correct mild phone camera tilt (-10..+10 deg) using long horizontal lines/strokes."""
    import cv2
    import numpy as np

    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    h, w = gray.shape[:2]
    edges = cv2.Canny(gray, 40, 120, apertureSize=3)
    lines = cv2.HoughLinesP(
        edges, 1, np.pi / 720.0, threshold=max(80, w // 6),
        minLineLength=max(90, int(w * 0.28)), maxLineGap=18,
    )
    if lines is None or len(lines) < 3:
        return rgb, 0.0
    angles = []
    for ln in lines:
        x1, y1, x2, y2 = [int(v) for v in np.asarray(ln).reshape(-1)[:4]]
        if x2 == x1:
            continue
        ang = math.degrees(math.atan2(y2 - y1, x2 - x1))
        if -12.0 <= ang <= 12.0:
            angles.append(ang)
    if len(angles) < 3:
        return rgb, 0.0
    med = float(np.median(angles))
    if abs(med) < 0.35:
        return rgb, 0.0
    M = cv2.getRotationMatrix2D((w / 2.0, h / 2.0), med, 1.0)
    rotated = cv2.warpAffine(rgb, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return rotated, med


def find_ruled_line_ys(rgb):
    """Detect horizontal notebook ruled-line Y coordinates (sorted) if page is ruled."""
    import cv2
    import numpy as np

    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    h, w = gray.shape[:2]
    inv = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 31, 10
    )
    horiz_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (max(48, int(w * 0.20)), 1))
    long_lines = cv2.morphologyEx(inv, cv2.MORPH_OPEN, horiz_kernel, iterations=1)
    # Row projection finds crisp horizontal ruled lines
    row_sum = (long_lines > 0).sum(axis=1)
    ys = np.where(row_sum > w * 0.28)[0]
    if len(ys) < 4:
        return []
    # Cluster contiguous y pixels into single line centers
    centers = []
    group = [int(ys[0])]
    for y in ys[1:]:
        if int(y) - group[-1] <= 8:
            group.append(int(y))
        else:
            centers.append(sum(group) // len(group))
            group = [int(y)]
    centers.append(sum(group) // len(group))
    # Require >= 4 reasonably spaced ruled lines to classify as notebook paper
    if len(centers) < 4:
        return []
    gaps = [centers[i + 1] - centers[i] for i in range(len(centers) - 1) if 14 <= centers[i + 1] - centers[i] <= 120]
    if len(gaps) < 3:
        return []
    med_gap = sorted(gaps)[len(gaps) // 2]
    # Keep lines with consistent notebook spacing (fill small missed gaps lightly)
    filtered = [centers[0]]
    for cy in centers[1:]:
        if cy - filtered[-1] >= med_gap * 0.65:
            filtered.append(cy)
    return filtered if len(filtered) >= 4 else []


def detect_ruled_rows(rgb, line_ys):
    """Slice a ruled notebook page into single handwritten rows between ruled lines (tight, spiral-free)."""
    import cv2
    import numpy as np

    h, w = rgb.shape[:2]
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    # Estimate paper brightness from the middle 60% of the page
    mid = gray[int(h * 0.2):int(h * 0.8), int(w * 0.15):int(w * 0.8)]
    paper_floor = max(105.0, float(np.percentile(mid, 25)) - 12.0)

    # Isolate dark ink strokes after gentle background illumination leveling
    bg = cv2.GaussianBlur(gray, (0, 0), sigmaX=25, sigmaY=25)
    norm = np.clip((gray.astype(np.float32) / np.maximum(bg.astype(np.float32), 1.0)) * 255.0, 0, 255).astype(np.uint8)
    ink = (norm < 178).astype(np.uint8)

    # Find horizontal bounds of the bright paper sheet, trimming left margin & right spiral tear edge
    col_med = np.median(gray[int(h * 0.18):int(h * 0.82), :], axis=0)
    bright_cols = np.where(col_med > paper_floor)[0]
    page_x0 = int(bright_cols[0]) if len(bright_cols) > 30 else 0
    page_x1 = int(bright_cols[-1]) if len(bright_cols) > 30 else w
    span = max(1, page_x1 - page_x0)
    page_x0 = min(w - 20, page_x0 + int(span * 0.015))
    page_x1 = max(page_x0 + 40, page_x1 - int(span * 0.11))

    gaps = [line_ys[i + 1] - line_ys[i] for i in range(len(line_ys) - 1) if line_ys[i + 1] - line_ys[i] >= 14]
    med_gap = sorted(gaps)[len(gaps) // 2] if gaps else 36

    rows = []
    # Check heading zone above the first ruled line too
    bands = [(max(0, line_ys[0] - med_gap), line_ys[0])] + [
        (line_ys[i], line_ys[i + 1]) for i in range(len(line_ys) - 1)
    ]
    for (ya, yb) in bands:
        bh = yb - ya
        if bh < 16 or bh > med_gap * 2.2:
            continue
        # Skip dark non-paper regions (e.g. bedsheet/desk above or below notebook)
        band_gray = gray[ya:yb, page_x0:page_x1]
        if band_gray.size == 0 or float(np.median(band_gray)) < paper_floor:
            continue
        # Check ink inside the middle vertical strip (ignoring top/bottom ruled line pixels!)
        y_in0 = min(yb - 1, ya + max(5, int(bh * 0.18)))
        y_in1 = max(y_in0 + 1, yb - max(5, int(bh * 0.18)))
        band_ink = ink[y_in0:y_in1, page_x0:page_x1]
        if band_ink.size == 0:
            continue
        col_ink = band_ink.sum(axis=0)
        xs = np.where(col_ink >= 3)[0]
        if len(xs) < 14 or int(band_ink.sum()) < max(160, int(med_gap * (page_x1 - page_x0) * 0.011)):
            continue
        rx0 = max(page_x0, page_x0 + int(xs[0]) - 12)
        rx1 = min(page_x1, page_x0 + int(xs[-1]) + 14)
        # Skip short right-side date placeholders like "__/__/__"
        if rx0 > page_x0 + (page_x1 - page_x0) * 0.62 and (rx1 - rx0) < (page_x1 - page_x0) * 0.30:
            continue
        if (rx1 - rx0) < 42:
            continue
        # Keep slight overlap for ascenders (l, h, d, f) & descenders (g, y, p, j)
        ry0 = max(0, ya - max(5, int(bh * 0.16)))
        ry1 = min(h, yb + max(5, int(bh * 0.18)))
        rows.append((rx0, ry0, rx1, ry1))
    return rows


def suppress_ruled_lines(rgb, min_span_ratio=0.45):
    """Remove long horizontal notebook ruled lines while keeping pen strokes intact."""
    import cv2
    import numpy as np

    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape[:2]
    inv = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 29, 11
    )
    horiz_len = max(60, int(w * min_span_ratio))
    horiz_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (horiz_len, 1))
    long_lines = cv2.morphologyEx(inv, cv2.MORPH_OPEN, horiz_kernel, iterations=1)
    if cv2.countNonZero(long_lines) < w * 0.5:
        return rgb  # Plain paper, leave crisp original RGB untouched!

    # Dilate very slightly vertically to cover anti-aliased line fringe
    line_mask = cv2.dilate(long_lines, cv2.getStructuringElement(cv2.MORPH_RECT, (1, 3)), iterations=1)
    # Restore pixels where ink is significantly darker than the ruled line
    dark_ink = (gray < max(45, int(np.percentile(gray, 12)) + 28)).astype(np.uint8) * 255
    # Only suppress pixels that belong to the thin ruled line, not thick dark ink crossings
    suppress_mask = cv2.bitwise_and(line_mask, cv2.bitwise_not(cv2.erode(dark_ink, np.ones((2, 2), np.uint8))))
    cleaned_bgr = cv2.inpaint(bgr, suppress_mask, 2, cv2.INPAINT_TELEA)
    return cv2.cvtColor(cleaned_bgr, cv2.COLOR_BGR2RGB)


def enhance_for_trocr(crop_rgb):
    """Mild contrast stretch & white background normalization for crisp TrOCR cursive reading."""
    import cv2
    import numpy as np

    gray = cv2.cvtColor(crop_rgb, cv2.COLOR_RGB2GRAY)
    # Gently lift uneven phone lighting using wide median/Gaussian background estimate
    bg = cv2.GaussianBlur(gray, (0, 0), sigmaX=25, sigmaY=25)
    norm = np.clip((gray.astype(np.float32) / np.maximum(bg.astype(np.float32), 1.0)) * 242.0, 0, 255).astype(np.uint8)
    # Boost ink darkness slightly without harsh binarization (TrOCR likes smooth grayscale strokes!)
    norm = np.clip((norm.astype(np.float32) - 185.0) * 1.45 + 220.0, 0, 255).astype(np.uint8)
    return cv2.cvtColor(norm, cv2.COLOR_GRAY2RGB)


def get_easyocr_storage_dir():
    if CACHE_ROOT:
        d = os.path.join(CACHE_ROOT, "easyocr")
        if os.path.isdir(d):
            return d
    return None


def is_likely_noise_line(text, conf):
    t = text.strip()
    if not t:
        return True
    if len(t) <= 1 and conf < 0.55:
        return True
    alnum = sum(ch.isalnum() for ch in t)
    if alnum == 0:
        return True
    if len(t) >= 4 and (alnum / float(len(t))) < 0.45:
        return True
    # Drop classic blank-paper / date-blank / signature hallucinations
    if re.fullmatch(r"[-_=./\\|~*:\s]+", t):
        return True
    if re.fullmatch(r"(?:0|\.|_|\s)+", t):
        return True
    return False


def detect_text_lines(rgb, easy_dir=None):
    """For ruled notebooks, slice exact rows between ruled lines; for plain paper, merge CRAFT word boxes."""
    import cv2
    import easyocr

    # First check if this is a ruled notebook page — exact row slicing avoids multi-line merging!
    line_ys = find_ruled_line_ys(rgb)
    if line_ys:
        ruled_rows = detect_ruled_rows(rgb, line_ys)
        if len(ruled_rows) >= 2:
            return ruled_rows

    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    h, w = gray.shape[:2]
    kwargs = {"gpu": False, "verbose": False, "download_enabled": False, "recognizer": False}
    if easy_dir and os.path.isfile(os.path.join(easy_dir, "craft_mlt_25k.pth")):
        kwargs["model_storage_directory"] = easy_dir
    reader = easyocr.Reader(["en"], **kwargs)
    horiz_list, _ = reader.detect(
        gray,
        text_threshold=0.52,
        low_text=0.32,
        link_threshold=0.30,
        width_ths=0.35,
        mag_ratio=1.2,
    )
    boxes = []
    if horiz_list and len(horiz_list) > 0:
        for b in horiz_list[0]:
            x0, x1, y0, y1 = int(b[0]), int(b[1]), int(b[2]), int(b[3])
            if x1 - x0 < 14 or y1 - y0 < 12:
                continue
            boxes.append((max(0, x0), max(0, y0), min(w, x1), min(h, y1)))

    if not boxes:
        return []

    # Sort top-to-bottom and merge boxes that share a text baseline
    boxes.sort(key=lambda b: ((b[1] + b[3]) / 2.0, b[0]))
    rows = []
    for b in boxes:
        yc = (b[1] + b[3]) / 2.0
        bh = b[3] - b[1]
        placed = False
        for row in rows:
            ryc = sum((x[1] + x[3]) / 2.0 for x in row) / len(row)
            rbh = sorted(x[3] - x[1] for x in row)[len(row) // 2]
            tol = max(14.0, min(bh, rbh) * 0.45)
            if abs(yc - ryc) <= tol:
                row.append(b)
                placed = True
                break
        if not placed:
            rows.append([b])

    rows.sort(key=lambda r: min(x[1] for x in r))
    merged = []
    for r in rows:
        x0 = min(x[0] for x in r)
        y0 = min(x[1] for x in r)
        x1 = max(x[2] for x in r)
        y1 = max(x[3] for x in r)
        # Skip isolated handwritten signature scribbles at the bottom of a clean letter
        if y0 > h * 0.58 and len(r) <= 2 and (y1 - y0) > h * 0.08:
            continue
        pad_x = max(14, int((y1 - y0) * 0.25))
        pad_y = min(14, max(6, int((y1 - y0) * 0.20)))
        cx0, cy0 = max(0, x0 - pad_x), max(0, y0 - pad_y)
        cx1, cy1 = min(w, x1 + pad_x), min(h, y1 + pad_y)
        if (cx1 - cx0) < 42:
            continue
        crop = rgb[cy0:cy1, cx0:cx1]
        if crop.size == 0 or cv2.cvtColor(crop, cv2.COLOR_RGB2GRAY).std() < 8.0:
            continue
        merged.append((cx0, cy0, cx1, cy1))

    return merged


def run_trocr(rgb, easy_dir=None):
    import torch
    from PIL import Image
    from transformers import TrOCRProcessor, VisionEncoderDecoderModel

    rgb, skew_deg = deskew_by_lines(rgb)
    # Detect ruled lines on the deskewed original rgb — feed gentle lighting-normalized RGB
    # WITHOUT heavy Telea inpainting (which distorted curved letters like 'Advantage' -> 'Burden').
    line_ys = find_ruled_line_ys(rgb)
    if line_ys:
        boxes = detect_ruled_rows(rgb, line_ys)
    else:
        boxes = detect_text_lines(rgb, easy_dir=easy_dir)
    if not boxes:
        h, w = rgb.shape[:2]
        boxes = [(0, 0, w, h)]

    # Cap at 20 lines to keep CPU latency reasonable
    boxes = boxes[:20]

    model_id = "microsoft/trocr-base-handwritten"
    processor = TrOCRProcessor.from_pretrained(model_id, local_files_only=True)
    model = VisionEncoderDecoderModel.from_pretrained(model_id, local_files_only=True)
    model.eval()

    crops = [Image.fromarray(enhance_for_trocr(rgb[y0:y1, x0:x1])) for (x0, y0, x1, y1) in boxes]
    lines = []
    confs = []
    batch_size = 4
    with torch.no_grad():
        for i in range(0, len(crops), batch_size):
            batch = crops[i:i + batch_size]
            pv = processor(images=batch, return_tensors="pt").pixel_values
            out = model.generate(
                pv,
                max_new_tokens=36,
                num_beams=1,
                return_dict_in_generate=True,
                output_scores=True,
            )
            texts = processor.batch_decode(out.sequences, skip_special_tokens=True)
            # Estimate real confidence from per-token softmax probabilities
            step_probs = []
            for step_logits in out.scores:
                probs = torch.softmax(step_logits, dim=-1).max(dim=-1).values
                step_probs.append(probs)
            for b_idx, raw_t in enumerate(texts):
                t = re.sub(r"\s+", " ", str(raw_t or "")).strip()
                # Calculate mean probability across generated steps for this item
                if step_probs:
                    p_vals = [float(sp[b_idx].item()) for sp in step_probs]
                    # Trim trailing padding steps after first eos by weighting top/earlier tokens
                    avg_p = sum(p_vals[: max(1, min(len(p_vals), len(t.split()) * 2 + 2))]) / float(
                        max(1, min(len(p_vals), len(t.split()) * 2 + 2))
                    )
                else:
                    avg_p = 0.0
                # Filter signature hallucinations or isolated garbled punctuation
                if is_likely_noise_line(t, avg_p):
                    continue
                if avg_p < 0.38 and len(t) <= 6:
                    continue
                lines.append(t)
                confs.append(avg_p)

    full_text = "\n".join(lines).strip()
    avg_conf = round((sum(confs) / len(confs)) * 100.0, 1) if confs else 0.0
    return {
        "ok": True,
        "engine": "trocr",
        "lang": "en",
        "text": full_text,
        "confidence": avg_conf,
        "lines": lines,
    }


def run_easyocr_hindi(rgb, easy_dir=None):
    import cv2
    import easyocr

    # Preserve Devanagari shirorekha top bar: only erase lines spanning >= 60% of page width!
    cleaned_rgb = suppress_ruled_lines(rgb, min_span_ratio=0.60)
    gray = cv2.cvtColor(cleaned_rgb, cv2.COLOR_RGB2GRAY)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)

    kwargs = {"gpu": False, "verbose": False, "download_enabled": False}
    if easy_dir:
        kwargs["model_storage_directory"] = easy_dir
    reader = easyocr.Reader(["hi", "en"], **kwargs)
    raw = reader.readtext(
        clahe,
        detail=1,
        decoder="greedy",
        paragraph=False,
        mag_ratio=1.5,
        text_threshold=0.45,
        low_text=0.28,
        width_ths=0.85,
    )

    kept = []
    for bbox, text, conf in raw:
        clean = str(text or "").strip()
        if not clean or conf < 0.22:
            continue
        if len(clean) <= 1 and conf < 0.65:
            continue
        if len(clean) == 1 and not clean.isalnum():
            continue
        ys = [pt[1] for pt in bbox]
        xs = [pt[0] for pt in bbox]
        yc = sum(ys) / 4.0
        xl = min(xs)
        bh = max(1.0, max(ys) - min(ys))
        kept.append((yc, xl, bh, clean, float(conf)))

    if not kept:
        return {"ok": True, "engine": "easyocr", "lang": "hi", "text": "", "confidence": 0.0, "lines": []}

    kept.sort(key=lambda x: (x[0], x[1]))
    lines = []
    cur = [kept[0]]
    for item in kept[1:]:
        py = sum(x[0] for x in cur) / len(cur)
        ph = max(x[2] for x in cur)
        if abs(item[0] - py) <= max(20.0, ph * 0.65):
            cur.append(item)
        else:
            cur.sort(key=lambda x: x[1])
            lines.append(" ".join(w[3] for w in cur))
            cur = [item]
    cur.sort(key=lambda x: x[1])
    lines.append(" ".join(w[3] for w in cur))
    full_text = "\n".join(lines).strip()
    avg_conf = round((sum(x[4] for x in kept) / len(kept)) * 100.0, 1)
    has_hi = any("\u0900" <= ch <= "\u097f" for ch in full_text)
    return {
        "ok": True,
        "engine": "easyocr",
        "lang": "hi" if has_hi else "en",
        "text": full_text,
        "confidence": avg_conf,
        "lines": lines,
    }


def has_trocr_cache():
    hf = os.environ.get("HF_HOME") or ""
    if hf and os.path.isdir(os.path.join(hf, "hub", "models--microsoft--trocr-base-handwritten")):
        return True
    return False


def main():
    if len(sys.argv) < 2:
        print(json.dumps({"ok": False, "error": "Missing image path."}))
        sys.exit(1)

    image_path = sys.argv[1]
    lang_arg = (sys.argv[2] if len(sys.argv) > 2 else "auto").lower()

    try:
        rgb = load_upright_rgb(image_path)
        easy_dir = get_easyocr_storage_dir()

        if lang_arg == "hi":
            result = run_easyocr_hindi(rgb, easy_dir=easy_dir)
        elif lang_arg == "en":
            if has_trocr_cache():
                result = run_trocr(rgb, easy_dir=easy_dir)
            else:
                result = run_easyocr_hindi(rgb, easy_dir=easy_dir)
        else:
            # Auto mode: prefer TrOCR for crisp English cursive, or run Hindi check if Devanagari model present
            if has_trocr_cache():
                result = run_trocr(rgb, easy_dir=easy_dir)
            else:
                result = run_easyocr_hindi(rgb, easy_dir=easy_dir)

        print(json.dumps(result, ensure_ascii=False))
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False))
        sys.exit(1)


if __name__ == "__main__":
    main()
