"""
Cut out all 5 generated character sheets onto clean transparent RGBA PNGs.
Uses border-connected flood-fill alpha matting so interior white pixels
(eyes, shirts, ID badge, paper sheet) remain 100% OPAQUE!
Also saves a contact sheet (cutouts_check.png) for quick visual verification.
"""
import os
import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = r"c:\Users\devansh pandey\Downloads\sunwai-website (1)\sunwai\explainer-video\assets\characters"
OUT = os.path.join(ROOT, "cutouts")
os.makedirs(OUT, exist_ok=True)


def white_to_alpha_flood(rgb):
    """Remove only outer pure-white background connected to image borders."""
    h, w = rgb.shape[:2]
    # Near-white background mask (handles subtle JPG compression halos!)
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    is_bg_cand = ((gray >= 232) & (sat <= 24)).astype(np.uint8)

    # Flood fill from all 4 borders on padded mask
    pad = np.zeros((h + 2, w + 2), dtype=np.uint8)
    mask = is_bg_cand.copy()
    visited = np.zeros((h + 2, w + 2), dtype=np.uint8)
    # Use connectedComponents to keep only components touching image border!
    num, labels = cv2.connectedComponents(mask, connectivity=4)
    border_labels = set()
    border_labels.update(labels[0, :].tolist())
    border_labels.update(labels[h - 1, :].tolist())
    border_labels.update(labels[:, 0].tolist())
    border_labels.update(labels[:, w - 1].tolist())
    border_labels.discard(0)

    is_outer_bg = np.isin(labels, list(border_labels)).astype(np.uint8)
    alpha = (1 - is_outer_bg) * 255

    # Remove tiny isolated stray noise specks outside character
    n2, lab2, stats, _ = cv2.connectedComponentsWithStats((alpha > 0).astype(np.uint8), connectivity=8)
    for i in range(1, n2):
        if stats[i, cv2.CC_STAT_AREA] < 180:
            alpha[lab2 == i] = 0

    # Gentle 1-pixel edge cleanup to erase bright JPG halo right outside ink lines
    kernel = np.ones((3, 3), np.uint8)
    eroded = cv2.erode(alpha, kernel, iterations=1)
    edge_ring = (alpha > 0) & (eroded == 0)
    # Soften pixels in edge ring that are still very light (>205)
    light_edge = edge_ring & (gray > 195) & (sat < 35)
    alpha[light_edge] = np.clip((242 - gray[light_edge].astype(np.int32)) * 5, 0, 255).astype(np.uint8)

    # Slight anti-aliased smoothing strictly along alpha boundary
    alpha_blur = cv2.GaussianBlur(alpha, (3, 3), 0.7)
    alpha_final = np.where(alpha == 255, 255, np.where(alpha == 0, 0, alpha_blur))
    rgba = np.dstack([rgb, alpha_final.astype(np.uint8)])
    return rgba


def split_row_sprites(sheet_path, names):
    im = Image.open(sheet_path).convert("RGB")
    rgb = np.array(im)
    rgba = white_to_alpha_flood(rgb)
    alpha = rgba[:, :, 3]
    h, w = alpha.shape

    # Project columns to find exact vertical gaps between the 4 figures
    col_has = (alpha > 40).sum(axis=0) > 8
    segments = []
    in_seg = False
    x0 = 0
    for x in range(w):
        if col_has[x] and not in_seg:
            in_seg = True
            x0 = x
        elif not col_has[x] and in_seg:
            in_seg = False
            if x - x0 > 60:
                segments.append((x0, x))
    if in_seg and w - x0 > 60:
        segments.append((x0, w))

    # Fallback equal split if two figures came within a couple px
    if len(segments) != len(names):
        print(f"  WARN {os.path.basename(sheet_path)}: found {len(segments)} segments, using equal split for {len(names)}")
        sw = w / float(len(names))
        segments = [(int(i * sw), int((i + 1) * sw)) for i in range(len(names))]

    saved = []
    for name, (sx0, sx1) in zip(names, segments):
        sub = rgba[:, max(0, sx0 - 6):min(w, sx1 + 6)]
        ys, xs = np.where(sub[:, :, 3] > 20)
        if len(xs) == 0:
            print(f"  ERR empty sprite {name}")
            continue
        x_a, x_b = max(0, xs.min() - 4), min(sub.shape[1], xs.max() + 5)
        y_a, y_b = max(0, ys.min() - 4), min(sub.shape[0], ys.max() + 5)
        cropped = Image.fromarray(sub[y_a:y_b, x_a:x_b], "RGBA")
        out_path = os.path.join(OUT, f"{name}.png")
        cropped.save(out_path)
        saved.append((name, cropped.size))
        print(f"  OK {name}.png {cropped.size}")
    return saved


def main():
    jobs = [
        ("citizen_turnaround.png", ["citizen_front", "citizen_34", "citizen_side", "citizen_back"]),
        ("citizen_walk.png", ["citizen_walk_1", "citizen_walk_2", "citizen_walk_3", "citizen_walk_4"]),
        ("citizen_actions.png", ["citizen_stop", "citizen_look_down", "citizen_surprised", "citizen_offer"]),
        ("officer_turnaround.png", ["officer_front", "officer_34", "officer_side", "officer_back"]),
        ("head_turnaround.png", ["head_front", "head_34", "head_side", "head_back"]),
    ]
    all_saved = []
    for fname, names in jobs:
        print(f"Processing {fname}...")
        all_saved.extend(split_row_sprites(os.path.join(ROOT, fname), names))

    # Build contact sheet on muted sage (#A8B39C) to verify alpha edges cleanly!
    cols = 5
    rows = (len(all_saved) + cols - 1) // cols
    cell_w, cell_h = 220, 260
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), "#A8B39C")
    dr = ImageDraw.Draw(sheet)
    for idx, (name, _) in enumerate(all_saved):
        im = Image.open(os.path.join(OUT, f"{name}.png")).convert("RGBA")
        im.thumbnail((cell_w - 24, cell_h - 42), Image.LANCZOS)
        r, c = divmod(idx, cols)
        px = c * cell_w + (cell_w - im.width) // 2
        py = r * cell_h + cell_h - 28 - im.height
        sheet.paste(im, (px, py), im)
        dr.text((c * cell_w + 10, r * cell_h + cell_h - 20), name, fill="#2B2A24")
    chk = os.path.join(OUT, "cutouts_check.png")
    sheet.save(chk)
    print(f"CONTACT SHEET: {chk} ({len(all_saved)} sprites)")


if __name__ == "__main__":
    main()
