"""
Hand-inked flat 2D storybook illustration engine for the Sunwai 9:16 explainer.
Follows Section 1 Style Bible strictly:
  Sky / wall:   #A8B39C
  Ground:       #83905F
  Ink:          #2B2A24
  Slate blue:   #435A66
  Leather brown:#644A33
  Paper cream:  #DDD0AC
  Rust:         #80543A
Zero shimmer: deterministic seeded pen wobble & FIXED static cold-press paper grain.
"""
import math
import os
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

# Style bible hex colors
SKY = "#A8B39C"
SKY_SOFT = "#B4BEA9"
SKY_MORNING = "#C2C6AE"
GROUND = "#83905F"
GROUND_DARK = "#6F7B4E"
ROAD = "#9B9887"
ROAD_DARK = "#858272"
INK = "#2B2A24"
INK_RGB = (43, 42, 36)
SLATE = "#435A66"
SLATE_LIGHT = "#5C737E"
BROWN = "#644A33"
BROWN_LIGHT = "#7E6046"
BROWN_DARK = "#4A3523"
CREAM = "#DDD0AC"
CREAM_LIGHT = "#E9DFC2"
CREAM_SHADOW = "#C9BA94"
RUST = "#80543A"
MUSTARD = "#A67C42"
GREEN_TICK = "#3E6B56"
CHARCOAL = "#343A3D"

W, H = 1080, 1920
# Oversized background canvas per brief (>= 2400x4267 so zoom-outs never show edges!)
BG_W, BG_H = 2400, 4267
BG_SCALE_X = BG_W / W
BG_SCALE_Y = BG_H / H

FONT_SERIF_B = r"C:\Windows\Fonts\georgiab.ttf"
FONT_SERIF = r"C:\Windows\Fonts\georgia.ttf"
FONT_SANS_B = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_SANS = r"C:\Windows\Fonts\segoeui.ttf"


def get_font(path, size):
    try:
        return ImageFont.truetype(path, int(size))
    except Exception:
        return ImageFont.load_default()


def jitter_polyline(pts, amp=1.6, step=18, seed=1):
    """Return deterministically wobbled hand-drawn ink points."""
    rng = random.Random(seed)
    out = []
    for i in range(len(pts) - 1):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        dx, dy = x1 - x0, y1 - y0
        dist = math.hypot(dx, dy)
        n = max(1, int(dist / step))
        nx, ny = (-dy / dist, dx / dist) if dist > 1e-3 else (0.0, 0.0)
        for k in range(n):
            t = k / float(n)
            j = 0.0 if (k == 0 and i == 0) else rng.uniform(-amp, amp)
            out.append((x0 + dx * t + nx * j, y0 + dy * t + ny * j))
    out.append(pts[-1])
    return out


def ink_line(draw, p0, p1, width=3, color=INK, amp=1.2, seed=1):
    pts = jitter_polyline([p0, p1], amp=amp, step=22, seed=seed)
    draw.line(pts, fill=color, width=int(width), joint="curve")


def ink_poly(draw, pts, fill=None, outline=INK, width=3, amp=1.4, seed=1):
    closed = list(pts) + [pts[0]]
    wpts = jitter_polyline(closed, amp=amp, step=22, seed=seed)
    if fill is not None:
        draw.polygon(wpts, fill=fill)
    if outline is not None and width > 0:
        draw.line(wpts, fill=outline, width=int(width), joint="curve")


def ink_rect(draw, box, fill=None, outline=INK, width=3, amp=1.2, seed=1):
    x0, y0, x1, y1 = box
    ink_poly(draw, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], fill=fill, outline=outline, width=width, amp=amp, seed=seed)


def ink_ellipse(draw, box, fill=None, outline=INK, width=3, amp=0.9, seed=1, segs=28):
    x0, y0, x1, y1 = box
    cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
    rx, ry = (x1 - x0) / 2.0, (y1 - y0) / 2.0
    rng = random.Random(seed)
    pts = []
    for i in range(segs):
        a = (2 * math.pi * i) / segs
        j = rng.uniform(-amp, amp)
        pts.append((cx + (rx + j) * math.cos(a), cy + (ry + j) * math.sin(a)))
    pts.append(pts[0])
    if fill is not None:
        draw.polygon(pts, fill=fill)
    if outline is not None and width > 0:
        draw.line(pts, fill=outline, width=int(width), joint="curve")


def draw_grass_tuft(draw, x, y, scale=1.0, seed=1, color=INK):
    rng = random.Random(seed)
    blades = rng.randint(3, 5)
    for b in range(blades):
        ang = rng.uniform(-0.75, 0.75)
        ln = rng.uniform(18, 34) * scale
        bx = x + rng.uniform(-8, 8) * scale
        tx = bx + math.sin(ang) * ln
        ty = y - math.cos(ang) * ln
        mx = bx + math.sin(ang * 0.5) * ln * 0.55
        my = y - math.cos(ang * 0.5) * ln * 0.55
        draw.line([(bx, y), (mx, my), (tx, ty)], fill=color, width=max(2, int(2.6 * scale)))


def make_paper_grain(w=W, h=H, seed=42):
    """Fixed cold-press watercolor paper grain texture (NEVER animated — zero shimmer!)."""
    rng = np.random.default_rng(seed)
    # Soft organic base mottling (low-freq)
    small = rng.normal(0.0, 1.0, (h // 16, w // 16)).astype(np.float32)
    low = np.array(Image.fromarray(np.clip(small * 14 + 128, 0, 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), dtype=np.float32) - 128.0
    # Fine tooth grain
    fine = rng.normal(0.0, 4.2, (h, w)).astype(np.float32)
    # Subtle warm/dark cellulose specks matching style_ref.jpeg
    speck = np.zeros((h, w), dtype=np.float32)
    num_sp = int((w * h) / 650)
    sy = rng.integers(0, h, num_sp)
    sx = rng.integers(0, w, num_sp)
    speck[sy, sx] = rng.choice([-24.0, -14.0, 12.0], size=num_sp)
    delta = (low * 0.45 + fine + speck).astype(np.float32)
    # Slight warm paper tint shift
    rgb_delta = np.stack([delta * 1.0, delta * 0.96, delta * 0.88], axis=2)
    return rgb_delta


def apply_paper_grain(img_rgb, grain_delta, strength=0.78):
    arr = np.asarray(img_rgb, dtype=np.float32)
    if arr.shape[:2] != grain_delta.shape[:2]:
        return img_rgb
    out = np.clip(arr + grain_delta * strength, 0, 255).astype(np.uint8)
    return Image.fromarray(out)


def _draw_subtle_paper_specks(img, seed=7, count=3600):
    rng = random.Random(seed)
    d = ImageDraw.Draw(img)
    w, h = img.size
    for _ in range(count):
        x = rng.randint(0, w - 1)
        y = rng.randint(0, h - 1)
        r = rng.randint(1, 2)
        col = "#9A9B85" if rng.random() < 0.65 else "#BDC5B1"
        d.ellipse([x, y, x + r, y + r], fill=col)


# ==================== OVERSIZED 2D BACKGROUNDS (2400 x 4267) ====================
# Logical viewport maps centered at (BG_W/2, BG_H/2) at zoom cam=1.0,
# where logical (x, y) in [0..1080, 0..1920] maps to (BG_W/2 - 540 + x, BG_H/2 - 960 + y).
OX = (BG_W - W) // 2
OY = (BG_H - H) // 2


def build_bg_street(with_bench=False):
    im = Image.new("RGB", (BG_W, BG_H), SKY)
    _draw_subtle_paper_specks(im, seed=11 if not with_bench else 19, count=4500)
    d = ImageDraw.Draw(im)

    hz = OY + 1540  # Horizon near y=1540 per brief!
    # Very quiet distant muted skyline silhouettes far in background (subtle, spacious!)
    skyline = [
        (OX - 180, hz - 95, OX + 120, hz),
        (OX + 90, hz - 140, OX + 360, hz),
        (OX + 690, hz - 125, OX + 940, hz),
        (OX + 920, hz - 80, OX + 1240, hz),
    ]
    for i, (x0, y0, x1, y1) in enumerate(skyline):
        ink_rect(d, (x0, y0, x1, y1), fill="#9EA992", outline="#7F8A75", width=2, amp=1.4, seed=200 + i)
        # Subtle tiny window marks
        for wx in range(int(x0) + 36, int(x1) - 36, 62):
            d.rectangle([wx, y0 + 28, wx + 22, y0 + 62], fill="#909C86")
    # Small faint dome silhouette for subtle Indian civic hint
    ink_ellipse(d, (OX + 430, hz - 165, OX + 620, hz - 20), fill="#9EA992", outline="#7F8A75", width=2, seed=220)
    ink_rect(d, (OX + 430, hz - 92, OX + 620, hz), fill="#9EA992", outline="#7F8A75", width=2, seed=221)
    d.line([(OX + 525, hz - 165), (OX + 525, hz - 205)], fill="#7F8A75", width=3)

    # Muted olive grass ground verge below horizon
    d.rectangle([0, hz - 22, BG_W, hz + 56], fill=GROUND)
    ink_line(d, (0, hz - 22), (BG_W, hz - 22), width=3, color=INK, amp=1.2, seed=30)

    # Roadway (warm dusty taupe-slate below grass verge)
    d.rectangle([0, hz + 56, BG_W, BG_H], fill=ROAD)
    ink_line(d, (0, hz + 56), (BG_W, hz + 56), width=3, color=INK, amp=1.3, seed=31)
    # Subtle curb edge & road wear scuffs
    d.rectangle([0, hz + 44, BG_W, hz + 60], fill="#BDB6A2")
    ink_line(d, (0, hz + 44), (BG_W, hz + 44), width=2, color=INK, amp=1.0, seed=32)
    rng = random.Random(33)
    for _ in range(180):
        sx = rng.randint(0, BG_W)
        sy = rng.randint(hz + 80, BG_H - 40)
        d.line([(sx, sy), (sx + rng.randint(14, 52), sy + rng.randint(-2, 2))], fill=ROAD_DARK, width=2)

    # Small quiet grass tufts along horizon line (signature style_ref.jpeg motif!)
    for gx in range(80, BG_W - 80, 95):
        if rng.random() < 0.35:
            continue
        draw_grass_tuft(d, gx + rng.randint(-22, 22), hz - 20, scale=rng.uniform(0.85, 1.3), seed=gx, color=INK)
        draw_grass_tuft(d, gx + rng.randint(-24, 24), hz + 40, scale=rng.uniform(0.65, 1.0), seed=gx + 9, color=GROUND_DARK)

    # Subtle weathered wooden park bench on the left side when requested (Shot 11/12)
    if with_bench:
        bx, by = OX + 190, hz - 38
        # Backrest slats
        ink_rect(d, (bx, by - 140, bx + 330, by - 102), fill=BROWN_LIGHT, width=3, seed=501)
        ink_rect(d, (bx, by - 92, bx + 330, by - 56), fill=BROWN, width=3, seed=502)
        # Seat plank
        ink_rect(d, (bx - 12, by - 18, bx + 342, by + 16), fill=BROWN_LIGHT, width=3, seed=503)
        # Legs
        ink_rect(d, (bx + 18, by - 150, bx + 42, by + 82), fill=BROWN_DARK, width=3, seed=504)
        ink_rect(d, (bx + 288, by - 150, bx + 312, by + 82), fill=BROWN_DARK, width=3, seed=505)
        # Scuffs
        ink_line(d, (bx + 30, by - 122), (bx + 160, by - 120), width=2, color=BROWN_DARK, amp=0.6, seed=506)

    return im


def build_bg_counter():
    im = Image.new("RGB", (BG_W, BG_H), SKY)
    _draw_subtle_paper_specks(im, seed=41, count=4200)
    d = ImageDraw.Draw(im)

    hz = OY + 1480
    # Subtle wainscot wall band
    d.rectangle([0, OY + 1040, BG_W, hz], fill="#98A28E")
    ink_line(d, (0, OY + 1040), (BG_W, OY + 1040), width=3, color=INK, amp=1.0, seed=42)

    # Small institutional shelf/stacks behind counter right (subtle, flat)
    for idx, (sx, sh) in enumerate([(OX + 760, 150), (OX + 860, 220), (OX + 960, 120)]):
        sy_bot = OY + 1255
        n = sh // 18
        for k in range(n):
            yy = sy_bot - k * 18
            off = math.sin(k * 1.3 + idx) * 6
            ink_rect(d, (sx + off, yy - 14, sx + 82 + off, yy), fill=CREAM if k % 2 == 0 else CREAM_SHADOW, width=2, amp=0.7, seed=400 + idx * 30 + k)

    # Floor below counter
    d.rectangle([0, hz, BG_W, BG_H], fill="#7C806A")

    # Wooden municipal counter (stretches wide across Shot 3!)
    cy = OY + 1255
    ink_rect(d, (OX + 350, cy, OX + 1350, cy + 38), fill=BROWN_LIGHT, width=4, amp=1.1, seed=450)
    ink_rect(d, (OX + 370, cy + 38, OX + 1330, hz + 80), fill=BROWN, width=4, amp=1.2, seed=451)
    # Recessed wooden panel detail
    ink_rect(d, (OX + 420, cy + 86, OX + 920, hz + 20), fill=BROWN_DARK, outline=INK, width=2, seed=452)
    return im


def build_bg_office(tidy=False):
    wall_col = SKY_MORNING if tidy else SKY
    im = Image.new("RGB", (BG_W, BG_H), wall_col)
    _draw_subtle_paper_specks(im, seed=61 if not tidy else 62, count=4500)
    d = ImageDraw.Draw(im)

    hz = OY + 1460
    floor_col = "#93967C" if tidy else "#7E836D"
    d.rectangle([0, hz, BG_W, BG_H], fill=floor_col)
    ink_line(d, (0, hz), (BG_W, hz), width=3, color=INK, amp=1.1, seed=63)
    # Soft floorboard lines
    for fy in range(hz + 60, BG_H, 86):
        ink_line(d, (0, fy), (BG_W, fy), width=2, color="#6A6E5A" if not tidy else "#7F826A", amp=0.9, seed=fy)

    # One tall quiet window centered slightly behind desk
    wx0, wy0, wx1, wy1 = OX + 310, OY + 560, OX + 770, OY + 1110
    win_fill = "#E7E1C7" if tidy else "#C7CFC0"
    ink_rect(d, (wx0 - 18, wy0 - 18, wx1 + 18, wy1 + 18), fill=BROWN_DARK, width=4, seed=64)
    ink_rect(d, (wx0, wy0, wx1, wy1), fill=win_fill, width=3, seed=65)
    # Mullions
    ink_line(d, ((wx0 + wx1) // 2, wy0), ((wx0 + wx1) // 2, wy1), width=4, color=BROWN_DARK, seed=66)
    ink_line(d, (wx0, (wy0 + wy1) // 2), (wx1, (wy0 + wy1) // 2), width=4, color=BROWN_DARK, seed=67)
    # Window sill
    ink_rect(d, (wx0 - 34, wy1 + 8, wx1 + 34, wy1 + 38), fill=BROWN_LIGHT, width=3, seed=68)

    # Gentle warm morning sunlight beam in tidy version! (flat subtle polygon, no heavy glow)
    if tidy:
        beam = Image.new("RGBA", im.size, (0, 0, 0, 0))
        bd = ImageDraw.Draw(beam)
        bd.polygon([
            (wx0, wy0), (wx1, wy0),
            (wx1 + 340, OY + 1780), (wx0 - 120, OY + 1780),
        ], fill=(248, 236, 195, 58))
        im = Image.alpha_composite(im.convert("RGBA"), beam).convert("RGB")
        d = ImageDraw.Draw(im)

    return im


def draw_office_desk(canvas, ox, oy, tidy=False):
    """Draw the wooden municipal desk separately so the Head sits cleanly BEHIND it!"""
    d = ImageDraw.Draw(canvas)
    dx0, dy0, dx1, dy1 = ox + 170, oy + 1185, ox + 910, oy + 1525
    # Subtle contact shadow underneath
    d.rectangle([dx0 + 20, dy1 - 8, dx1 + 26, dy1 + 14], fill="#5E6350" if not tidy else "#747862")
    # Top slab
    ink_rect(d, (dx0 - 24, dy0, dx1 + 24, dy0 + 42), fill=BROWN_LIGHT, width=4, amp=1.1, seed=701)
    # Front body
    ink_rect(d, (dx0, dy0 + 42, dx1, dy1), fill=BROWN, width=4, amp=1.2, seed=702)
    ink_rect(d, (dx0 + 44, dy0 + 82, dx1 - 44, dy1 - 42), fill=BROWN_DARK, outline=INK, width=2, seed=703)
    # Brass drawer knob
    ink_ellipse(d, ((dx0 + dx1) // 2 - 12, dy0 + 132, (dx0 + dx1) // 2 + 12, dy0 + 156), fill=MUSTARD, width=2, seed=704)


# ==================== HAND-INKED PROPS ====================

def draw_pothole(draw, cx, cy, scale=1.0, patched=0.0):
    """Draw worn pothole with muddy water; smoothly patches flat as patched -> 1.0."""
    rx, ry = 108 * scale, 36 * scale
    if patched >= 0.99:
        ink_ellipse(draw, (cx - rx, cy - ry, cx + rx, cy + ry), fill="#7A786B", outline="#5B594F", width=2, seed=801)
        return
    # Dark jagged crack rim
    ink_ellipse(draw, (cx - rx, cy - ry, cx + rx, cy + ry), fill="#56544B", outline=INK, width=4, amp=3.5 * scale, seed=802, segs=22)
    # Inner muddy water
    ink_ellipse(draw, (cx - rx * 0.78, cy - ry * 0.62, cx + rx * 0.78, cy + ry * 0.75), fill="#6D7666", outline=INK, width=2, amp=2.2 * scale, seed=803, segs=18)
    # Subtle water ripples
    draw.arc([cx - rx * 0.45, cy - ry * 0.2, cx + rx * 0.45, cy + ry * 0.45], 15, 165, fill="#9BA693", width=2)
    # Small radial crack strokes
    for ang, ln in [(0.3, 30), (2.7, 36), (4.2, 24), (5.5, 28)]:
        sx = cx + math.cos(ang) * rx
        sy = cy + math.sin(ang) * ry
        draw.line([(sx, sy), (sx + math.cos(ang) * ln * scale, sy + math.sin(ang) * ln * 0.35 * scale)], fill=INK, width=2)
    if patched > 0.0:
        # Smooth flat patch wipes from bottom up across pothole!
        pr = rx * (0.2 + 0.85 * patched)
        pry = ry * (0.2 + 0.85 * patched)
        ink_ellipse(draw, (cx - pr, cy - pry, cx + pr, cy + pry), fill="#7C7A6D", outline="#5C5A50", width=2, seed=809)


def make_report_sheet_img(state="flat", lines_written=14, size=(120, 154)):
    """Create crisp transparent RGBA report sheet: 'flat', 'curled', or 'folded'."""
    w, h = size
    pad = 16
    im = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    x0, y0 = pad, pad
    if state == "flat":
        pts = [(x0, y0), (x0 + w, y0), (x0 + w, y0 + h), (x0, y0 + h)]
        ink_poly(d, pts, fill=CREAM_LIGHT, outline=INK, width=3, amp=1.0, seed=901)
        # Rust header bar
        d.rectangle([x0 + 10, y0 + 10, x0 + w - 10, y0 + 22], fill=RUST)
        # Inked handwritten lines (progressive!)
        max_l = min(14, max(0, int(lines_written)))
        for i in range(max_l):
            yy = y0 + 30 + i * 8.2
            lx1 = x0 + w - (30 if i == 13 else (18 if i % 3 == 0 else 12))
            d.line([(x0 + 12, yy), (lx1, yy + (0.6 if i % 2 else -0.4))], fill=INK, width=2)
    elif state == "curled":
        pts = [
            (x0 + 8, y0 + 12),
            (x0 + w - 6, y0),
            (x0 + w + 6, y0 + h - 18),
            (x0 + w * 0.55, y0 + h - 4),
            (x0 - 4, y0 + h - 12),
        ]
        ink_poly(d, pts, fill=CREAM, outline=INK, width=3, amp=1.2, seed=902)
        for i in range(5):
            yy = y0 + 30 + i * 16
            d.line([(x0 + 18, yy), (x0 + w - 20, yy - 5)], fill=INK, width=2)
    else:  # folded
        pts = [(x0 + 6, y0 + 24), (x0 + w - 4, y0 + 8), (x0 + w - 12, y0 + h - 22), (x0 + 14, y0 + h - 8)]
        ink_poly(d, pts, fill=CREAM_SHADOW, outline=INK, width=3, amp=1.0, seed=903)
        # Diagonal fold crease
        ink_line(d, (x0 + 6, y0 + 24), (x0 + w - 12, y0 + h - 22), width=2, color=INK, amp=0.5, seed=904)
        # Subtle burgundy wax dot
        ink_ellipse(d, (x0 + w * 0.5 - 8, y0 + h * 0.5 - 8, x0 + w * 0.5 + 8, y0 + h * 0.5 + 8), fill=RUST, width=2, seed=905)
    return im


def draw_paper_stack(canvas, cx, bottom_y, sheets=14, width=156, squash=1.0, tilt_deg=0.0, seed=1):
    """Draw a hand-inked stack of worn cream report sheets resting at bottom_y."""
    rng = random.Random(seed)
    sh_h = max(8.0, 12.5 * squash)
    stack_h = int(sheets * sh_h + 24)
    im = Image.new("RGBA", (int(width + 70), stack_h + 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    base_x = im.width // 2
    base_y = im.height - 16
    for i in range(sheets):
        yy = base_y - i * sh_h
        off = rng.uniform(-7, 7)
        col = CREAM_LIGHT if i == sheets - 1 else (CREAM if i % 2 == 0 else CREAM_SHADOW)
        x0, x1 = base_x - width / 2 + off, base_x + width / 2 + off
        pts = [(x0, yy - sh_h + 2), (x1, yy - sh_h + 2), (x1 + 5, yy + 3), (x0 + 5, yy + 3)]
        ink_poly(d, pts, fill=col, outline=INK, width=2, amp=0.6, seed=seed * 100 + i)
        if i == sheets - 1:
            # Top sheet ink lines
            for li in range(3):
                d.line([(x0 + 18, yy - sh_h + 3 + li * 0.8), (x1 - 24, yy - sh_h + 3 + li * 0.8)], fill=INK, width=1)
    if abs(tilt_deg) > 0.1:
        im = im.rotate(tilt_deg, resample=Image.BICUBIC, expand=True)
    canvas.paste(im, (int(cx - im.width // 2), int(bottom_y - im.height + 16)), im)


def draw_icon(draw, kind, cx, cy, r=32, color=INK, accent=SLATE):
    """Draw crisp hand-inked small feature icons (camera, map pin, list, bell, tick, chart)."""
    ink_ellipse(draw, (cx - r, cy - r, cx + r, cy + r), fill=CREAM_LIGHT, outline=INK, width=3, amp=0.7, seed=hash(kind) & 0xFFFF)
    s = r * 0.52
    if kind == "camera":
        ink_rect(draw, (cx - s, cy - s * 0.65, cx + s, cy + s * 0.72), fill=accent, outline=INK, width=2, seed=11)
        ink_ellipse(draw, (cx - s * 0.42, cy - s * 0.32, cx + s * 0.42, cy + s * 0.5), fill=CREAM_LIGHT, outline=INK, width=2, seed=12)
        d_top = [(cx - s * 0.4, cy - s * 0.65), (cx - s * 0.25, cy - s * 0.95), (cx + s * 0.25, cy - s * 0.95), (cx + s * 0.4, cy - s * 0.65)]
        ink_poly(draw, d_top, fill=accent, outline=INK, width=2, seed=13)
    elif kind == "pin":
        pts = [(cx, cy + s * 1.05), (cx - s * 0.75, cy - s * 0.15), (cx - s * 0.55, cy - s * 0.85),
               (cx, cy - s * 1.05), (cx + s * 0.55, cy - s * 0.85), (cx + s * 0.75, cy - s * 0.15)]
        ink_poly(draw, pts, fill=RUST, outline=INK, width=2, seed=21)
        ink_ellipse(draw, (cx - s * 0.28, cy - s * 0.52, cx + s * 0.28, cy + s * 0.04), fill=CREAM_LIGHT, outline=INK, width=2, seed=22)
    elif kind == "list":
        for i in range(3):
            yy = cy - s * 0.55 + i * s * 0.55
            ink_ellipse(draw, (cx - s * 0.82, yy - 3, cx - s * 0.62, yy + 3), fill=RUST, width=1, seed=30 + i)
            draw.line([(cx - s * 0.38, yy), (cx + s * 0.82, yy)], fill=INK, width=3)
    elif kind == "bell":
        pts = [(cx - s * 0.72, cy + s * 0.55), (cx - s * 0.5, cy - s * 0.6), (cx, cy - s * 0.95),
               (cx + s * 0.5, cy - s * 0.6), (cx + s * 0.72, cy + s * 0.55)]
        ink_poly(draw, pts, fill=MUSTARD, outline=INK, width=2, seed=41)
        ink_ellipse(draw, (cx - s * 0.22, cy + s * 0.5, cx + s * 0.22, cy + s * 0.95), fill=BROWN, width=2, seed=42)
    elif kind == "chart":
        bars = [(-0.7, 0.2), (-0.15, 0.95), (0.4, 0.6)]
        for i, (bx, bh) in enumerate(bars):
            ink_rect(draw, (cx + bx * s, cy + s * 0.75 - bh * s * 1.4, cx + (bx + 0.36) * s, cy + s * 0.75), fill=SLATE if i != 1 else GREEN_TICK, width=2, seed=50 + i)
        draw.line([(cx - s * 0.85, cy + s * 0.75), (cx + s * 0.9, cy + s * 0.75)], fill=INK, width=3)
    elif kind == "tick":
        ink_ellipse(draw, (cx - r, cy - r, cx + r, cy + r), fill=GREEN_TICK, outline=INK, width=3, seed=61)
        draw.line([(cx - s * 0.7, cy + s * 0.05), (cx - s * 0.15, cy + s * 0.6), (cx + s * 0.75, cy - s * 0.55)], fill=CREAM_LIGHT, width=max(4, int(r * 0.18)), joint="curve")


def draw_exclamation(canvas, cx, cy, scale_pct=100.0):
    if scale_pct <= 2:
        return
    sc = scale_pct / 100.0
    w, h = int(90 * sc), int(150 * sc)
    if w < 6 or h < 10:
        return
    im = Image.new("RGBA", (w + 20, h + 20), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    mid = im.width // 2
    ink_poly(d, [
        (mid - 16 * sc, 12),
        (mid + 16 * sc, 12),
        (mid + 8 * sc, 12 + h * 0.64),
        (mid - 8 * sc, 12 + h * 0.64),
    ], fill=RUST, outline=INK, width=max(2, int(4 * sc)), seed=77)
    r = 12 * sc
    ink_ellipse(d, (mid - r, 12 + h * 0.78, mid + r, 12 + h * 0.78 + r * 2), fill=RUST, outline=INK, width=max(2, int(4 * sc)), seed=78)
    canvas.paste(im, (int(cx - im.width // 2), int(cy - im.height)), im)


# ==================== CODE-DRAWN SUNWAI PHONE UI ====================

def draw_phone_ui_card(draw, x0, y0, x1, y1, badge, title, loc, badge_col, thumb_col="#83905F"):
    h = y1 - y0
    sc = max(0.45, h / 115.0)
    ink_rect(draw, (x0, y0, x1, y1), fill=CREAM_LIGHT, outline=INK, width=max(2, int(3 * sc)), amp=0.6 * sc, seed=hash(title) & 0xFFFF)
    # Color bar on left
    bw_bar = max(6, int(13 * sc))
    draw.rectangle([x0 + 2, y0 + 2, x0 + bw_bar, y1 - 2], fill=badge_col)
    # Small thumbnail square
    pad_in = max(8, int(14 * sc))
    th = max(24, h - pad_in * 2)
    ink_rect(draw, (x0 + bw_bar + pad_in, y0 + pad_in, x0 + bw_bar + pad_in + th, y1 - pad_in), fill=thumb_col, outline=INK, width=max(1, int(2 * sc)), amp=0.4, seed=hash(loc) & 0xFFFF)
    tcx, tcy = x0 + bw_bar + pad_in + th // 2, (y0 + y1) // 2 + int(5 * sc)
    draw.ellipse([tcx - int(16 * sc), tcy - int(8 * sc), tcx + int(16 * sc), tcy + int(8 * sc)], fill="#55534B", outline=INK, width=1)
    tx = x0 + bw_bar + pad_in * 2 + th
    f_b = get_font(FONT_SANS_B, max(10, int(18 * sc)))
    f_t = get_font(FONT_SERIF_B, max(12, int(24 * sc)))
    f_m = get_font(FONT_SANS, max(10, int(17 * sc)))
    # Priority badge pill top-right
    bb = draw.textbbox((0, 0), badge, font=f_b)
    pill_w = (bb[2] - bb[0]) + int(22 * sc)
    pill_h = (bb[3] - bb[1]) + int(12 * sc)
    px0 = x1 - pill_w - int(12 * sc)
    py0 = y0 + pad_in
    ink_rect(draw, (px0, py0, x1 - int(12 * sc), py0 + pill_h), fill=badge_col, outline=INK, width=max(1, int(2 * sc)), amp=0.3, seed=1)
    draw.text((px0 + int(11 * sc), py0 + int(5 * sc)), badge, font=f_b, fill=CREAM_LIGHT)
    # Title cleanly truncated/sized to never collide with pill!
    max_tw = max(40, px0 - tx - int(10 * sc))
    tit = title
    while len(tit) > 6 and draw.textbbox((0, 0), tit, font=f_t)[2] > max_tw:
        tit = tit[:-2].rstrip() + "…"
    draw.text((tx, y0 + pad_in + int(2 * sc)), tit, font=f_t, fill=INK)
    draw.text((tx, y0 + int(h * 0.54)), loc, font=f_m, fill="#585449")


def build_phone_screen(size=(440, 820), mode="sorted", cards_shown=4, priority_sorted=False, form_step=0, tracker_pct=0.0):
    pw, ph = size
    sc = pw / 440.0
    im = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Phone chassis outer frame
    d.rounded_rectangle([int(4 * sc), int(4 * sc), pw - int(4 * sc), ph - int(4 * sc)], radius=int(44 * sc), fill=CHARCOAL, outline=INK, width=max(3, int(6 * sc)))
    # Inner screen
    sx0, sy0, sx1, sy1 = int(22 * sc), int(54 * sc), pw - int(22 * sc), ph - int(48 * sc)
    d.rounded_rectangle([sx0, sy0, sx1, sy1], radius=int(16 * sc), fill=CREAM, outline=INK, width=max(2, int(3 * sc)))
    # Top speaker notch
    d.rounded_rectangle([pw // 2 - int(44 * sc), int(22 * sc), pw // 2 + int(44 * sc), int(34 * sc)], radius=int(6 * sc), fill="#1E2224")

    # Header bar inside Sunwai app
    hdr_h = int(78 * sc)
    d.rectangle([sx0 + 2, sy0 + 2, sx1 - 2, sy0 + hdr_h], fill=SLATE)
    d.line([(sx0, sy0 + hdr_h), (sx1, sy0 + hdr_h)], fill=INK, width=max(2, int(3 * sc)))
    d.text((sx0 + int(22 * sc), sy0 + int(20 * sc)), "Sunwai", font=get_font(FONT_SERIF_B, max(16, int(34 * sc))), fill=CREAM_LIGHT)
    dot_r = max(5, int(8 * sc))
    d.ellipse([sx1 - int(30 * sc) - dot_r, sy0 + hdr_h // 2 - dot_r, sx1 - int(30 * sc) + dot_r, sy0 + hdr_h // 2 + dot_r], fill=GREEN_TICK, outline=CREAM_LIGHT, width=max(1, int(2 * sc)))

    if mode == "sorted":
        d.text((sx0 + int(20 * sc), sy0 + hdr_h + int(16 * sc)), "SORTED REPORTS", font=get_font(FONT_SANS_B, max(11, int(17 * sc))), fill=RUST)
        raw_cards = [
            ("LOW", "Streetlight", "Ward 9 · Lane 4", "#83905F", "#8A907A"),
            ("HIGH", "Deep pothole", "Ward 12 · MG Rd", RUST, "#7A786A"),
            ("MEDIUM", "Drain block", "Ward 7 · Market", MUSTARD, "#6D7C72"),
            ("HIGH", "Water leak", "Ward 4 · Chowk", RUST, "#5E737D"),
        ]
        if priority_sorted:
            order = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}
            cards = sorted(raw_cards, key=lambda c: order[c[0]])
        else:
            cards = raw_cards
        area_top = sy0 + hdr_h + int(48 * sc)
        area_bot = sy1 - int(74 * sc)
        gap = int(16 * sc)
        card_h = max(44, (area_bot - area_top - gap * 3) // 4)
        for idx in range(min(cards_shown, len(cards))):
            bdg, tit, loc, bc, tc = cards[idx]
            cy0 = area_top + idx * (card_h + gap)
            draw_phone_ui_card(d, sx0 + int(16 * sc), cy0, sx1 - int(16 * sc), cy0 + card_h, bdg, tit, loc, bc, tc)

        d.rectangle([sx0 + int(16 * sc), sy1 - int(60 * sc), sx1 - int(16 * sc), sy1 - int(14 * sc)], fill=INK)
        f_bot = get_font(FONT_SANS_B, max(11, int(18 * sc)))
        lbl_b = "SORTED BY PRIORITY"
        bb = d.textbbox((0, 0), lbl_b, font=f_bot)
        d.text(((sx0 + sx1 - (bb[2] - bb[0])) // 2, sy1 - int(48 * sc)), lbl_b, font=f_bot, fill=CREAM_LIGHT)

    elif mode == "citizen_form":
        d.text((sx0 + int(22 * sc), sy0 + hdr_h + int(14 * sc)), "NEW REPORT", font=get_font(FONT_SANS_B, max(12, int(18 * sc))), fill=RUST)
        # Photo slot
        p0y = sy0 + hdr_h + int(46 * sc)
        p1y = p0y + int(166 * sc)
        ink_rect(d, (sx0 + int(20 * sc), p0y, sx1 - int(20 * sc), p1y), fill=CREAM_LIGHT, width=3, seed=301)
        if form_step >= 2:
            d.rectangle([sx0 + int(24 * sc), p0y + 4, sx1 - int(24 * sc), p1y - 4], fill=ROAD)
            draw_pothole(d, (sx0 + sx1) // 2, (p0y + p1y) // 2 + int(6 * sc), scale=0.82 * sc, patched=0.0)
            d.text((sx0 + int(34 * sc), p1y - int(32 * sc)), "Photo added", font=get_font(FONT_SANS_B, max(11, int(16 * sc))), fill=CREAM_LIGHT)
        else:
            draw_icon(d, "camera", (sx0 + sx1) // 2, (p0y + p1y) // 2 - int(12 * sc), r=int(28 * sc))
            lbl_cap = "Tap to capture"
            fc = get_font(FONT_SANS, max(11, int(18 * sc)))
            bc = d.textbbox((0, 0), lbl_cap, font=fc)
            d.text(((sx0 + sx1 - (bc[2] - bc[0])) // 2, p1y - int(40 * sc)), lbl_cap, font=fc, fill="#5B564B")

        # Location row
        l0y = p1y + int(20 * sc)
        l1y = l0y + int(76 * sc)
        ink_rect(d, (sx0 + int(20 * sc), l0y, sx1 - int(20 * sc), l1y), fill=CREAM_LIGHT, width=3, seed=302)
        if form_step >= 3:
            draw_icon(d, "pin", sx0 + int(56 * sc), (l0y + l1y) // 2, r=int(22 * sc))
            d.text((sx0 + int(90 * sc), l0y + int(16 * sc)), "Ward 12, Gomti Nagar", font=get_font(FONT_SANS_B, max(12, int(19 * sc))), fill=INK)
            d.text((sx0 + int(90 * sc), l0y + int(43 * sc)), "Pinned automatically", font=get_font(FONT_SANS, max(10, int(15 * sc))), fill=GREEN_TICK)
        else:
            d.text((sx0 + int(38 * sc), l0y + int(25 * sc)), "Location pending...", font=get_font(FONT_SANS, max(12, int(19 * sc))), fill="#7A756A")

        # Submit button / submitted state
        b0y = l1y + int(22 * sc)
        b1y = b0y + int(70 * sc)
        if form_step >= 4:
            ink_rect(d, (sx0 + int(20 * sc), b0y, sx1 - int(20 * sc), b1y), fill=GREEN_TICK, width=3, seed=303)
            sb_lbl = "SUBMITTED!"
        else:
            ink_rect(d, (sx0 + int(20 * sc), b0y, sx1 - int(20 * sc), b1y), fill=RUST, width=3, seed=303)
            sb_lbl = "SUBMIT REPORT"
        fsb = get_font(FONT_SANS_B, max(13, int(21 * sc)))
        bsb = d.textbbox((0, 0), sb_lbl, font=fsb)
        d.text(((sx0 + sx1 - (bsb[2] - bsb[0])) // 2, (b0y + b1y - (bsb[3] - bsb[1])) // 2 - 2), sb_lbl, font=fsb, fill=CREAM_LIGHT)

        # Progress Tracker (Submitted -> Assigned -> In progress -> Resolved)
        if form_step >= 5:
            d.text((sx0 + int(22 * sc), b1y + int(26 * sc)), "LIVE STATUS", font=get_font(FONT_SANS_B, max(11, int(17 * sc))), fill=SLATE)
            steps = ["Submitted", "Assigned", "In progress", "Resolved"]
            lx0, lx1 = sx0 + int(46 * sc), sx1 - int(46 * sc)
            ty = b1y + int(74 * sc)
            d.line([(lx0, ty), (lx1, ty)], fill="#C1B598", width=max(4, int(6 * sc)))
            fill_x = lx0 + (lx1 - lx0) * min(1.0, max(0.0, tracker_pct / 100.0))
            d.line([(lx0, ty), (fill_x, ty)], fill=GREEN_TICK, width=max(4, int(6 * sc)))
            for idx, st in enumerate(steps):
                px = lx0 + (lx1 - lx0) * (idx / 3.0)
                done = tracker_pct >= (idx * 33.0)
                dr_dot = max(7, int(11 * sc))
                d.ellipse([px - dr_dot, ty - dr_dot, px + dr_dot, ty + dr_dot], fill=GREEN_TICK if done else CREAM_LIGHT, outline=INK, width=2)
                fst = get_font(FONT_SANS_B if done else FONT_SANS, max(10, int(13 * sc)))
                stb = d.textbbox((0, 0), st, font=fst)
                d.text((px - (stb[2] - stb[0]) // 2, ty + int(18 * sc)), st, font=fst, fill=INK if done else "#746E62")
    return im
