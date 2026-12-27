"""
SUNWAI 9:16 Vertical Animated Explainer Renderer (Python + Pillow + ffmpeg)
Exact spec: 1080x1920, 12 fps, 534 frames (44.5 s), MP4 (H.264 yuv420p).
Composite-renders our 20 transparent cutout AI sprites + hand-inked oversized
backgrounds + live code-drawn Sunwai UI + FIXED non-shimmering paper grain.

Usage:
  python render_explainer.py --preview   # Fast 540x960 preview + 13-shot contact sheet
  python render_explainer.py             # Final 1080x1920 sunwai.mp4
"""
import argparse
import math
import os
import random
import subprocess
import sys
import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageOps

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)
import art_2d as A

BASE_DIR = os.path.dirname(SCRIPT_DIR)
CUT_DIR = os.path.join(BASE_DIR, "assets", "characters", "cutouts")
LOGO_PATH = os.path.join(BASE_DIR, "assets", "sunwai_logo.png")
OUT_DIR = os.path.join(BASE_DIR, "output")
os.makedirs(OUT_DIR, exist_ok=True)

FPS = 12
TOTAL_FRAMES = 534
W, H = A.W, A.H


def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))


def ease_io(t):
    t = clamp(t)
    return t * t * (3.0 - 2.0 * t)


def ease_out(t):
    t = clamp(t)
    return 1.0 - (1.0 - t) ** 3


def pop_scale(t):
    """Exact brief pop curve: 0% -> 110% -> 100%."""
    t = clamp(t)
    if t < 0.72:
        p = ease_out(t / 0.72)
        return 110.0 * p
    p = ease_io((t - 0.72) / 0.28)
    return 110.0 - 10.0 * p


def load_sprite(name, target_h=600, flip_x=False):
    im = Image.open(os.path.join(CUT_DIR, f"{name}.png")).convert("RGBA")
    scale = target_h / float(im.height)
    nw = max(1, int(round(im.width * scale)))
    im = im.resize((nw, int(target_h)), Image.LANCZOS)
    if flip_x:
        im = ImageOps.mirror(im)
    return im


def crop_camera(big_bg, cam=1.0, center_x=540.0, center_y=960.0):
    """Crop a 1080x1920 viewport from the oversized 2400x4267 background."""
    cx = A.OX + center_x
    cy = A.OY + center_y
    vw = W / float(cam)
    vh = H / float(cam)
    x0 = max(0, min(A.BG_W - vw, cx - vw / 2.0))
    y0 = max(0, min(A.BG_H - vh, cy - vh / 2.0))
    return big_bg.crop((int(x0), int(y0), int(x0 + vw), int(y0 + vh))).resize((W, H), Image.LANCZOS)


def paste_feet(canvas, sprite, cx, foot_y, scale=1.0, rot_deg=0.0):
    sp = sprite
    if abs(scale - 1.0) > 0.01:
        sp = sp.resize((max(1, int(sp.width * scale)), max(1, int(sp.height * scale))), Image.LANCZOS)
    if abs(rot_deg) > 0.2:
        sp = sp.rotate(rot_deg, resample=Image.BICUBIC, expand=True)
    canvas.paste(sp, (int(cx - sp.width // 2), int(foot_y - sp.height)), sp)


def apply_cam_transform(frame_img, cam=1.0, pivot=(540, 960), shake=(0, 0)):
    """Zoom/shake whole composed 1080x1920 scene cleanly for tight push-ins."""
    if abs(cam - 1.0) < 0.004 and shake == (0, 0):
        return frame_img
    if cam >= 1.0:
        vw = W / cam
        vh = H / cam
        x0 = clamp(pivot[0] - vw / 2.0 - shake[0], 0, W - vw)
        y0 = clamp(pivot[1] - vh / 2.0 - shake[1], 0, H - vh)
        return frame_img.crop((int(x0), int(y0), int(x0 + vw), int(y0 + vh))).resize((W, H), Image.LANCZOS)
    else:
        # Mild zoom-out handled via oversized canvas normally; safe fallback pad in SKY
        sw, sh = int(W * cam), int(H * cam)
        sm = frame_img.resize((sw, sh), Image.LANCZOS)
        out = Image.new("RGB", (W, H), A.SKY)
        out.paste(sm, ((W - sw) // 2 + int(shake[0]), (H - sh) // 2 + int(shake[1])))
        return out


def draw_office_scene_base(bg_world, head_sprite, head_y_off=0, head_rot=0.0, stacks=None, tidy=False):
    """Compose the full oversized 2400x4267 office canvas with head BEHIND desk."""
    world = bg_world.copy()
    ox, oy = A.OX, A.OY
    # Draw stacks behind/beside desk first if wide
    if stacks:
        for (sx, sy, cnt, sw, tilt, sq, sd) in stacks:
            if sy > 1220:  # Floor stacks behind/beside
                A.draw_paper_stack(world, ox + sx, oy + sy, sheets=cnt, width=sw, squash=sq, tilt_deg=tilt, seed=sd)
    # Municipal Head sitting behind desk (cropped naturally at waist behind desk top!)
    paste_feet(world, head_sprite, ox + 540, oy + 1495 + head_y_off, scale=1.0, rot_deg=head_rot)
    # Wooden desk in front of head
    A.draw_office_desk(world, ox, oy, tidy=tidy)
    # Desk-top stacks in front!
    if stacks:
        for (sx, sy, cnt, sw, tilt, sq, sd) in stacks:
            if sy <= 1220:
                A.draw_paper_stack(world, ox + sx, oy + sy, sheets=cnt, width=sw, squash=sq, tilt_deg=tilt, seed=sd)
    return world


def draw_head_hands_on_head(draw, cx, head_top_y):
    """Simple crisp inked forearms/hands clutching head sides for overload pose."""
    for side in (-1, 1):
        # Upper arm curving up from shoulder to temple
        pts = [
            (cx + side * 86, head_top_y + 150),
            (cx + side * 124, head_top_y + 72),
            (cx + side * 66, head_top_y + 34),
        ]
        draw.line(pts, fill=A.CREAM, width=32, joint="curve")
        draw.line(pts, fill=A.INK, width=4, joint="curve")
        A.ink_ellipse(draw, (cx + side * 52 - 18, head_top_y + 14, cx + side * 52 + 18, head_top_y + 50), fill="#CE9D76", width=3, seed=90 + side)


def draw_head_on_desk(canvas, cx, desk_y, asleep=False, sheet_y=None):
    """Draw Municipal Head slumped face-down on folded arms on the wooden desk."""
    d = ImageDraw.Draw(canvas)
    # Brown waistcoat shoulders bent forward
    A.ink_ellipse(d, (cx - 120, desk_y - 98, cx + 120, desk_y + 42), fill=A.BROWN, width=4, seed=411)
    # Cream shirt collar & sleeves folded flat across desk
    A.ink_rect(d, (cx - 148, desk_y - 34, cx + 148, desk_y + 12), fill=A.CREAM, width=4, seed=412)
    # Head resting sideways/down with greying hair
    hx = cx + (12 if asleep else 0)
    hy = desk_y - 44
    A.ink_ellipse(d, (hx - 62, hy - 54, hx + 62, hy + 52), fill="#C99873" if asleep else "#595650", width=4, seed=413)
    A.ink_ellipse(d, (hx - 64, hy - 56, hx + 64, hy + 18), fill="#595650", width=3, seed=414)
    if asleep:
        # Peaceful closed eye curve & tiny "z z"
        d.arc([hx - 24, hy + 4, hx + 4, hy + 20], 0, 180, fill=A.INK, width=3)
        f = A.get_font(A.FONT_SERIF, 28)
        d.text((hx + 72, hy - 78), "z", font=f, fill=A.INK)
        d.text((hx + 98, hy - 108), "z", font=A.get_font(A.FONT_SERIF, 36), fill=A.INK)
    if sheet_y is not None:
        sh = A.make_report_sheet_img("curled", size=(108, 134))
        canvas.paste(sh, (int(cx - sh.width // 2 + 8), int(sheet_y - sh.height)), sh)


def draw_iris_overlay(canvas, radius_px, center=(540, 1080)):
    """Circular ink iris transition closing/opening to #2B2A24."""
    if radius_px >= 1180:
        return canvas
    if radius_px <= 2:
        return Image.new("RGB", (W, H), A.INK)
    mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(mask)
    cx, cy = center
    md.ellipse([cx - radius_px, cy - radius_px, cx + radius_px, cy + radius_px], fill=255)
    dark = Image.new("RGB", (W, H), A.INK)
    return Image.composite(canvas, dark, mask)


def draw_dust_puff(draw, cx, cy, p):
    if p <= 0 or p >= 1:
        return
    r = 16 + p * 68
    a = int(200 * (1 - p))
    for i in range(6):
        ang = (math.pi * i) / 5.0 + math.pi
        px = cx + math.cos(ang) * r
        py = cy + math.sin(ang) * r * 0.45
        rr = (1 - p * 0.5) * 16
        A.ink_ellipse(draw, (px - rr, py - rr, px + rr, py + rr), fill="#E9DFC2", outline="#8B846E", width=2, seed=500 + i)


def draw_stopwatch(draw, seconds, cx=930, cy=145):
    """Hand-inked circular 30s stopwatch top right (inside 80px safe margin!)."""
    r = 66
    A.ink_ellipse(draw, (cx - r, cy - r, cx + r, cy + r), fill=A.CREAM_LIGHT, outline=A.INK, width=4, seed=601)
    # Top button
    A.ink_rect(draw, (cx - 12, cy - r - 18, cx + 12, cy - r + 2), fill=A.RUST, width=3, seed=602)
    # Progress arc
    frac = clamp(seconds / 30.0)
    if frac > 0:
        draw.arc([cx - r + 10, cy - r + 10, cx + r - 10, cy + r - 10], -90, -90 + 360 * frac, fill=A.GREEN_TICK if seconds >= 30 else A.RUST, width=8)
    lbl = f"{int(round(seconds))}s"
    f = A.get_font(A.FONT_SERIF_B, 36)
    tb = draw.textbbox((0, 0), lbl, font=f)
    draw.text((cx - (tb[2] - tb[0]) // 2, cy - (tb[3] - tb[1]) // 2 - 4), lbl, font=f, fill=A.INK)


def draw_writing_overlay(canvas, citizen_x, citizen_foot_y, lines_written, hand_phase):
    """Composite clipboard, live-writing sheet & pen hand cleanly tucked to Citizen."""
    d = ImageDraw.Draw(canvas)
    bx, by = citizen_x + 42, citizen_foot_y - 348
    # Subtle forearm extending from kurta sleeve toward clipboard
    d.line([(citizen_x + 26, citizen_foot_y - 310), (bx + 12, by + 62)], fill="#A67C42", width=22, joint="curve")
    d.line([(citizen_x + 26, citizen_foot_y - 310), (bx + 12, by + 62)], fill=A.INK, width=2, joint="curve")
    A.ink_rect(d, (bx - 10, by - 14, bx + 104, by + 136), fill=A.BROWN, width=3, seed=310)
    A.ink_rect(d, (bx + 26, by - 24, bx + 68, by - 5), fill=A.SLATE, width=2, seed=311)
    sheet = A.make_report_sheet_img("flat", lines_written=lines_written, size=(92, 122))
    canvas.paste(sheet, (int(bx - 12), int(by - 12)), sheet)
    active_row = min(13, int(lines_written))
    px = bx + 10 + (hand_phase * 64)
    py = by + 24 + active_row * 6.8
    d.line([(px + 30, py - 22), (px, py)], fill=A.INK, width=5)
    d.line([(px + 30, py - 22), (px + 24, py - 18)], fill=A.RUST, width=7)
    A.ink_ellipse(d, (px + 18, py - 28, px + 40, py - 6), fill="#CE9D76", width=2, seed=312)


def draw_bench_citizen_phone(canvas, cx, bench_seat_y, tap_frame=0, smile=False):
    """Render seated Citizen cleanly on the wooden bench using his exact AI sprite torso/head!"""
    d = ImageDraw.Draw(canvas)
    # Dark trousers bent sitting forward toward right
    A.ink_poly(d, [
        (cx - 28, bench_seat_y - 26),
        (cx + 84, bench_seat_y - 20),
        (cx + 96, bench_seat_y + 18),
        (cx - 32, bench_seat_y + 16),
    ], fill=A.CHARCOAL, width=3, seed=721)
    # Lower legs dropping straight to ground
    A.ink_poly(d, [
        (cx + 62, bench_seat_y + 10),
        (cx + 96, bench_seat_y + 12),
        (cx + 86, bench_seat_y + 114),
        (cx + 52, bench_seat_y + 112),
    ], fill=A.CHARCOAL, width=3, seed=722)
    # Brown leather sandals
    A.ink_ellipse(d, (cx + 46, bench_seat_y + 108, cx + 122, bench_seat_y + 132), fill=A.BROWN, width=3, seed=723)
    # Upper body cropped seamlessly from approved citizen_34 sprite!
    return bench_seat_y


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", action="store_true", help="Render 540x960 preview + contact sheet")
    args = ap.parse_args()

    out_w, out_h = (540, 960) if args.preview else (W, H)
    out_mp4 = os.path.join(OUT_DIR, "sunwai_preview.mp4" if args.preview else "sunwai.mp4")

    print("Loading cutout sprites & official logo...")
    S = {
        "c_walk": [load_sprite(f"citizen_walk_{i}", 600) for i in (1, 2, 3, 4)],
        "c_stop": load_sprite("citizen_stop", 600),
        "c_34": load_sprite("citizen_34", 600),
        "c_look": load_sprite("citizen_look_down", 600),
        "c_surp": load_sprite("citizen_surprised", 600),
        "c_offer": load_sprite("citizen_offer", 600),
        "o_34": load_sprite("officer_34", 590, flip_x=True),
        "o_side": load_sprite("officer_side", 590, flip_x=True),
        "h_front": load_sprite("head_front", 600),
        "h_34": load_sprite("head_34", 600),
    }
    # Pre-cropped seated upper-body from approved citizen_34 (keeps exact face/hair/kurta/bag!)
    c34_full = S["c_34"]
    c34_upper = c34_full.crop((0, 0, c34_full.width, int(c34_full.height * 0.68)))
    # Pre-build subtle smiling mouth tint overlay helper for Shot 12 finale
    logo_img = Image.open(LOGO_PATH).convert("RGBA")

    print("Generating oversized 2400x4267 hand-inked backgrounds...")
    bg_street = A.build_bg_street(with_bench=False)
    bg_bench = A.build_bg_street(with_bench=True)
    bg_counter = A.build_bg_counter()
    bg_office_messy = A.build_bg_office(tidy=False)
    bg_office_tidy = A.build_bg_office(tidy=True)

    print("Generating fixed cold-press paper grain texture (zero shimmer)...")
    paper_grain = A.make_paper_grain(W, H, seed=42)

    # Pre-render report sheet variants for smooth spinning Shot 4
    sheet_flat = A.make_report_sheet_img("flat", lines_written=14, size=(120, 154))
    sheet_curled = A.make_report_sheet_img("curled", size=(120, 154))
    sheet_folded = A.make_report_sheet_img("folded", size=(120, 154))

    # Stacks layout around the Municipal Head's desk (Shot 6/7)
    messy_stacks = [
        (165, 1515, 28, 175, -4, 1.0, 11),
        (295, 1210, 16, 152, 2, 1.0, 12),
        (785, 1210, 18, 152, -3, 1.0, 13),
        (920, 1515, 32, 178, 5, 1.0, 14),
        (120, 1210, 24, 160, -6, 1.0, 15),
        (970, 1210, 26, 162, 6, 1.0, 16),
    ]
    # Pre-render 18 falling loose sheets deterministic seeds
    rng_loose = random.Random(99)
    loose_seeds = [
        (rng_loose.randint(90, 990), rng_loose.randint(-120, 140), rng_loose.uniform(12, 26), rng_loose.uniform(-18, 18))
        for _ in range(18)
    ]

    # Exact brief Shot 1 x positions (frames 1..26)
    s1_x = [-145, -132, -111, -82, -48, -10, 33, 79, 126, 175, 224, 271, 317, 360, 398, 432, 461, 482, 495, 500, 503, 510, 520, 530, 537, 540]
    # Exact brief Shot 1 exclamation pop (frames 33..36)
    s1_ex = [16, 50, 84, 100]
    # Exact brief Shot 1 push-in cam (frames 37..48)
    s1_cam = [1.01, 1.03, 1.05, 1.09, 1.13, 1.18, 1.22, 1.26, 1.30, 1.32, 1.34, 1.35]
    # Exact brief Shot 2 cam (frames 49..56) + lines written (57..84) + lift paper y (91..96)
    s2_cam = [1.36, 1.39, 1.43, 1.48, 1.52, 1.56, 1.59, 1.60]
    s2_lines = [0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 5, 6, 6, 7, 8, 8, 9, 10, 11, 11, 12, 12, 13, 13, 14, 14, 14, 14]
    s2_lift_y = [1239, 1211, 1175, 1139, 1111, 1100]
    # Exact brief Shot 3 citizen in (97..108), paper extend (109..120), citizen out (129..138), flick (139..144)
    s3_cin = [-92, -68, -33, 11, 62, 115, 168, 219, 263, 298, 322, 330]
    s3_px = [424, 433, 448, 467, 488, 510, 532, 553, 572, 587, 596, 600]
    s3_cout = [317, 280, 226, 161, 90, 19, -46, -100, -137, -150]
    s3_flick = [(655, 1193), (668, 1174), (685, 1150), (702, 1126), (715, 1107), (720, 1100)]
    # Exact brief Shot 4 flying arc (145..180)
    s4_arc = [
        (152, 1295, 2), (157, 1280, 6), (165, 1256, 14), (177, 1224, 25), (191, 1185, 38), (207, 1142, 53),
        (226, 1095, 71), (247, 1046, 91), (270, 996, 112), (294, 946, 136), (320, 899, 161), (347, 855, 187),
        (375, 815, 214), (403, 781, 242), (432, 753, 271), (461, 732, 300), (491, 718, 330), (520, 712, 360),
        (549, 714, 390), (578, 724, 420), (605, 741, 449), (633, 765, 478), (659, 795, 506), (684, 831, 533),
        (708, 871, 559), (730, 915, 584), (751, 961, 608), (770, 1008, 629), (788, 1055, 649), (804, 1099, 667),
        (817, 1141, 682), (829, 1177, 695), (838, 1208, 706), (844, 1231, 714), (849, 1245, 718), (850, 1250, 720),
    ]
    # Exact brief Shot 5 landing (181..198)
    s5_drop = [(529, 29), (606, 25), (715, 21), (840, 15), (965, 9), (1074, 5), (1151, 1), (1180, 0)]
    s5_sq = [99, 97, 95, 94, 94, 96, 97, 98, 100, 100]
    # Exact brief Shot 6 zoom out (199..228) & loose count (229..238)
    s6_cam = [2.79, 2.77, 2.74, 2.70, 2.65, 2.59, 2.52, 2.45, 2.37, 2.28, 2.19, 2.10, 2.00, 1.90, 1.80,
              1.70, 1.60, 1.50, 1.41, 1.32, 1.23, 1.15, 1.08, 1.01, 0.95, 0.90, 0.86, 0.83, 0.81, 0.80]
    s6_loose = [3, 5, 6, 8, 10, 13, 15, 16, 18, 18]
    # Exact brief Shot 7 lift (247..252), sheet drop (267..274), iris close (275..282)
    s7_cam = [0.84, 0.93, 1.05, 1.17, 1.26, 1.30]
    s7_sheet = [721, 775, 852, 940, 1028, 1105, 1159, 1180]
    s7_iris = [1148, 1012, 820, 600, 380, 188, 52, 0]
    # Exact brief Shot 8 iris open (283..290)
    s8_iris = [52, 188, 380, 600, 820, 1012, 1148, 1200]
    # Exact brief Shot 9 dive (323..330) & cards shown (331..346)
    s9_cam = [1.09, 1.34, 1.70, 2.10, 2.50, 2.86, 3.11, 3.20]
    s9_cards = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4]
    # Exact brief Shot 10 shrink back (355..362)
    s10_cam = [3.11, 2.86, 2.50, 2.10, 1.70, 1.34, 1.09, 1.00]
    # Exact brief Shot 11 slide right (415..438)
    s11_ox = [5, 21, 46, 80, 121, 169, 222, 280, 342, 406, 473, 540, 607, 674, 738, 800, 858, 911, 959, 1000, 1034, 1059, 1075, 1080]
    # Exact brief Shot 12 stopwatch (439..472) & tracker % (473..488)
    s12_sec = [0, 1, 2, 3, 4, 5, 6, 6, 6, 7, 8, 9, 10, 11, 12, 13, 14, 14, 14, 15, 16, 17, 18, 19, 20, 20, 20, 22, 23, 25, 27, 28, 30, 30]
    s12_trk = [1, 4, 9, 16, 23, 32, 41, 50, 59, 68, 77, 84, 91, 96, 99, 100]
    # Exact brief Shot 13 paper up (499..506)
    s13_py = [1281, 1231, 1161, 1080, 999, 929, 879, 860]

    # Pre-build tidy office panel (left side of Shot 11 slide)
    tidy_office_world = draw_office_scene_base(bg_office_tidy, S["h_front"], stacks=None, tidy=True)
    tidy_office_frame = crop_camera(tidy_office_world, 1.0)
    # Build bench citizen frame (right side of Shot 11 slide)
    def render_bench_shot(form_step=0, tracker_pct=0.0, timer_s=None, flash=0.0, patched=0.0, show_phone_ui=True, smile=False, tick_pop=0.0):
        fr = crop_camera(bg_bench, 1.0)
        d = ImageDraw.Draw(fr)
        A.draw_pothole(d, 760, 1570, scale=1.05, patched=patched)
        # Seated Citizen on wooden bench (left side, x=325, foot near 1545)
        draw_bench_citizen_phone(fr, 315, 1495, smile=smile)
        paste_feet(fr, c34_upper, 315, 1492, scale=0.92)
        if smile:
            # Tiny warm curved smile indicator above chin? Keep super subtle & natural on face!
            d.arc([312, 1196, 336, 1212], 10, 170, fill=A.INK, width=2)
        # Small smartphone in his hands
        A.ink_rect(d, (392, 1345, 428, 1408), fill=A.CHARCOAL, width=3, seed=729)
        d.rectangle([397, 1353, 423, 1400], fill=A.CREAM_LIGHT)
        # Large floating live code-drawn phone UI beside him (inside 80px right margin!)
        if show_phone_ui:
            pui = A.build_phone_screen(size=(410, 740), mode="citizen_form", form_step=form_step, tracker_pct=tracker_pct)
            fr.paste(pui, (560, 560), pui)
            if tick_pop > 0:
                sc = tick_pop / 100.0
                r = int(58 * sc)
                if r > 6:
                    A.draw_icon(d, "tick", 765, 920, r=r)
        if timer_s is not None:
            draw_stopwatch(d, timer_s, cx=915, cy=165)
        if flash > 0.01:
            ov = Image.new("RGBA", (W, H), (255, 252, 240, int(210 * flash)))
            fr = Image.alpha_composite(fr.convert("RGBA"), ov).convert("RGB")
        return fr

    bench_base_frame = render_bench_shot(show_phone_ui=False)

    # Pop-out features data (Shot 10 — cleanly clear of phone & Municipal Head's face!)
    features = [
        ("camera", "Photo proof", (195, 420), (370, 560)),
        ("pin", "Auto location", (885, 440), (710, 580)),
        ("list", "Sorted by priority", (195, 790), (370, 740)),
        ("bell", "Live status", (885, 790), (710, 740)),
        ("chart", "Dashboard", (540, 225), (540, 390)),
    ]

    # Sample 13 key frames for contact sheet during preview
    key_samples = {20: "S1_walk", 36: "S1_surp", 72: "S2_write", 118: "S3_offer", 162: "S4_fly",
                   191: "S5_land", 228: "S6_zoom", 265: "S7_bang", 298: "S8_wake", 348: "S9_sort",
                   405: "S10_feat", 426: "S11_pan", 470: "S12_tick", 494: "S12_fix", 530: "S13_logo"}
    captured_keys = []

    def render_frame(f):
        """Render frame f (1..534) as 1080x1920 RGB PIL Image before paper grain."""
        # ---------------- SHOT 1 (1..48): Citizen spots pothole ----------------
        if f <= 48:
            fr = crop_camera(bg_street, 1.0)
            d = ImageDraw.Draw(fr)
            A.draw_pothole(d, 760, 1570, scale=1.05)
            if f <= 20:
                cx = s1_x[f - 1]
                pose_idx = ((f - 1) // 2) % 4  # On twos!
                paste_feet(fr, S["c_walk"][pose_idx], cx, 1565)
            elif f <= 26:
                cx = s1_x[f - 1]
                paste_feet(fr, S["c_walk"][0] if f < 23 else S["c_34"], cx, 1565)
            elif f <= 32:
                paste_feet(fr, S["c_34"] if f < 29 else S["c_look"], 540, 1565)
            else:
                paste_feet(fr, S["c_surp"], 540, 1565)
                ex_p = s1_ex[min(3, f - 33)]
                A.draw_exclamation(fr, 560, 945, scale_pct=ex_p)
            if f >= 37:
                cam = s1_cam[f - 37]
                fr = apply_cam_transform(fr, cam=cam, pivot=(640, 1340))
            return fr

        # ---------------- SHOT 2 (49..96): Writing the report ----------------
        if f <= 96:
            fr = crop_camera(bg_street, 1.0)
            d = ImageDraw.Draw(fr)
            A.draw_pothole(d, 760, 1570, scale=1.05)
            paste_feet(fr, S["c_34"] if f < 91 else S["c_offer"], 540, 1565)
            if f <= 56:
                cam = s2_cam[f - 49]
            elif f <= 84:
                cam = 1.60
                lw = s2_lines[f - 57]
                hphase = ((f - 57) // 2 % 3) / 2.0
                draw_writing_overlay(fr, 540, 1565, lw, hphase)
            elif f <= 90:
                cam = 1.60
                draw_writing_overlay(fr, 540, 1565, 14, 0.25 if f % 4 < 2 else 0.75)
            else:
                cam = 1.48
                py = s2_lift_y[f - 91]
                sh = A.make_report_sheet_img("flat", lines_written=14, size=(108, 138))
                fr.paste(sh, (int(620), int(py - 40)), sh)
            return apply_cam_transform(fr, cam=cam, pivot=(615, 1280))

        # ---------------- SHOT 3 (97..144): Handing it over ----------------
        if f <= 144:
            fr = crop_camera(bg_counter, 1.0)
            d = ImageDraw.Draw(fr)
            # Officer behind wooden counter on right side
            paste_feet(fr, S["o_34"] if f < 139 else S["o_side"], 760, 1545)
            # Redraw counter edge slightly over officer waist so he's cleanly seated!
            A.ink_rect(d, (350, 1255, 1140, 1293), fill=A.BROWN_LIGHT, width=4, seed=450)
            A.ink_rect(d, (370, 1293, 1140, 1560), fill=A.BROWN, width=4, seed=451)

            if f <= 108:
                cx = s3_cin[f - 97]
                paste_feet(fr, S["c_walk"][((f - 97) // 2) % 4], cx, 1565)
            elif f <= 120:
                paste_feet(fr, S["c_offer"], 330, 1565)
                px = s3_px[f - 109]
                fr.paste(sheet_flat, (int(px - 65), 1035), sheet_flat)
            elif f <= 128:
                paste_feet(fr, S["c_34"], 330, 1565)
                fr.paste(sheet_flat, (625 - 65, 1040), sheet_flat)
            elif f <= 138:
                cx = s3_cout[f - 129]
                paste_feet(fr, load_sprite("citizen_walk_1", 600, flip_x=True) if cx > -150 else S["c_34"], cx, 1565)
                fr.paste(sheet_flat, (655 - 65, 1045), sheet_flat)
            else:
                fx, fy = s3_flick[f - 139]
                rot = (f - 138) * 18
                sh = sheet_curled.rotate(rot, resample=Image.BICUBIC, expand=True)
                fr.paste(sh, (int(fx - sh.width // 2), int(fy - sh.height // 2)), sh)
            return fr

        # ---------------- SHOT 4 (145..180): The paper flies ----------------
        if f <= 180:
            fr = Image.new("RGB", (W, H), A.SKY)
            d = ImageDraw.Draw(fr)
            # Subtle dotted arc trail behind flying sheet!
            idx = f - 145
            for k in range(0, idx, 2):
                tx, ty, _ = s4_arc[k]
                d.ellipse([tx - 4, ty - 4, tx + 4, ty + 4], fill="#6C7563")
            px, py, rot = s4_arc[idx]
            cycle = (idx // 2) % 3
            base_sh = (sheet_flat, sheet_curled, sheet_folded)[cycle]
            sp = base_sh.rotate(-rot, resample=Image.BICUBIC, expand=True)
            fr.paste(sp, (int(px - sp.width // 2), int(py - sp.height // 2)), sp)
            return fr

        # ---------------- SHOT 5 (181..198): Landing on the pile ----------------
        if f <= 198:
            fr = Image.new("RGB", (W, H), A.SKY)
            d = ImageDraw.Draw(fr)
            sq = 1.0 if f <= 188 else (s5_sq[f - 189] / 100.0)
            A.draw_paper_stack(fr, 540, 1690, sheets=26, width=320, squash=sq, tilt_deg=0.0 if f <= 192 else math.sin(f * 2.1) * 2.0, seed=55)
            if f <= 188:
                py, rot = s5_drop[f - 181]
                sh = sheet_flat.resize((220, 280), Image.LANCZOS).rotate(rot, resample=Image.BICUBIC, expand=True)
                fr.paste(sh, (int(540 - sh.width // 2), int(py - sh.height // 2)), sh)
            else:
                # Top landed sheet resting askew slightly + dust puff!
                draw_dust_puff(d, 540, 1285, (f - 188) / 10.0)
            return fr

        # ---------------- SHOT 6 (199..246): Zoom out municipal head ----------------
        if f <= 246:
            cam = s6_cam[min(29, f - 199)]
            lean = 0.0 if f < 229 else clamp((f - 228) / 10.0) * 6.0
            st_mod = [(sx, sy, cnt, sw, tilt + (lean if sx > 540 else -lean), sq, sd) for (sx, sy, cnt, sw, tilt, sq, sd) in messy_stacks]
            world = draw_office_scene_base(bg_office_messy, S["h_front"], stacks=st_mod, tidy=False)
            fr = crop_camera(world, cam=cam, center_x=540, center_y=1140)
            d = ImageDraw.Draw(fr)
            if f >= 229:
                num_l = s6_loose[min(len(s6_loose) - 1, f - 229)]
                for i in range(num_l):
                    lx, ly0, sp, tilt = loose_seeds[i]
                    prog = clamp((f - 228 - i * 0.4) / 12.0)
                    ly = ly0 + prog * 1450
                    sh = sheet_curled.rotate(tilt + prog * 45, resample=Image.BICUBIC, expand=True)
                    fr.paste(sh, (int(lx - sh.width // 2), int(ly - sh.height // 2)), sh)
            if f >= 239:
                # Grips head with both hands!
                draw_head_hands_on_head(d, 540, 910)
            return fr

        # ---------------- SHOT 7 (247..282): Double head bang + iris close ----------------
        if f <= 282:
            cam = s7_cam[f - 247] if f <= 252 else 1.30
            shake = (0, 0)
            jump = 0
            if f in (253, 254, 255):
                shake = ((18, -14), (-16, 12), (8, -6))[f - 253]
                jump = 45
            elif f in (264, 265, 266):
                shake = ((28, -22), (-24, 18), (12, -10))[f - 264]
                jump = 95
            st_mod = [(sx, sy - (jump if sy <= 1220 else jump // 3), cnt, sw, tilt, sq, sd) for (sx, sy, cnt, sw, tilt, sq, sd) in messy_stacks]
            if (253 <= f <= 255) or f >= 264:
                # Head slumped/banging onto desk!
                world = draw_office_scene_base(bg_office_messy, Image.new("RGBA", (10, 10), (0, 0, 0, 0)), stacks=st_mod, tidy=False)
                sy_drop = s7_sheet[f - 267] if 267 <= f <= 274 else (1180 if f >= 275 else None)
                draw_head_on_desk(world, A.OX + 540, A.OY + 1190, asleep=False, sheet_y=(A.OY + sy_drop) if sy_drop else None)
            else:
                world = draw_office_scene_base(bg_office_messy, S["h_front"], head_y_off=14 if f > 255 else 0, stacks=st_mod, tidy=False)
            fr = crop_camera(world, cam=cam, center_x=540 + shake[0], center_y=1140 + shake[1])
            if f >= 275:
                fr = draw_iris_overlay(fr, s7_iris[f - 275], center=(540, 1140))
            return fr

        # ---------------- SHOT 8 (283..312): Waking up, tidy morning office ----------------
        if f <= 312:
            world = bg_office_tidy.copy()
            A.draw_office_desk(world, A.OX, A.OY, tidy=True)
            if f <= 296:
                draw_head_on_desk(world, A.OX + 540, A.OY + 1190, asleep=True)
            else:
                world = draw_office_scene_base(bg_office_tidy, S["h_front"], head_y_off=-20 if f < 301 else 0, tidy=True)
            fr = crop_camera(world, 1.0)
            d = ImageDraw.Draw(fr)
            # Phone resting beside him on clean desk
            px, py = 740, 1152
            vib = math.sin(f * 3.8) * 6 if 291 <= f <= 296 else 0
            A.ink_rect(d, (px - 22 + vib, py - 14, px + 38 + vib, py + 24), fill=A.CHARCOAL, width=3, seed=820)
            d.rectangle([px - 16 + vib, py - 9, px + 32 + vib, py + 19], fill=A.CREAM_LIGHT)
            if 291 <= f <= 296:
                for s in (-1, 1):
                    d.arc([px + 8 + s * 42 - 14, py - 18, px + 8 + s * 42 + 14, py + 26], -60 if s > 0 else 120, 60 if s > 0 else 240, fill=A.INK, width=3)
            if f >= 297 and f <= 300:
                A.draw_exclamation(fr, 540, 880, scale_pct=pop_scale((f - 297) / 3.0) * 0.65)
            if f <= 290:
                fr = draw_iris_overlay(fr, s8_iris[f - 283], center=(540, 1140))
            return fr

        # ---------------- SHOT 9 (313..354): Reports sorted inside phone UI ----------------
        if f <= 354:
            if f <= 330:
                fr = tidy_office_frame.copy()
                cam = 1.0 if f <= 322 else s9_cam[f - 323]
                p_img = A.build_phone_screen(size=(360, 660), mode="sorted", cards_shown=0)
                rise = ease_out(clamp((f - 313) / 10.0))
                py = int(1240 - rise * 330)
                fr.paste(p_img, (int(540 - p_img.width // 2), py - p_img.height // 2), p_img)
                return apply_cam_transform(fr, cam=cam, pivot=(540, py))
            else:
                # Full-frame crisp code-drawn Sunwai phone UI!
                fr = Image.new("RGB", (W, H), A.SLATE)
                p_img = A.build_phone_screen(size=(940, 1740), mode="sorted",
                                             cards_shown=4 if f >= 347 else s9_cards[f - 331],
                                             priority_sorted=(f >= 347))
                fr.paste(p_img, ((W - p_img.width) // 2, (H - p_img.height) // 2), p_img)
                return fr

        # ---------------- SHOT 10 (355..414): Features pop out ----------------
        if f <= 414:
            fr = tidy_office_frame.copy()
            d = ImageDraw.Draw(fr)
            cam = s10_cam[f - 355] if f <= 362 else 1.0
            p_img = A.build_phone_screen(size=(330, 595), mode="sorted", cards_shown=4, priority_sorted=True)
            fr.paste(p_img, (540 - p_img.width // 2, 650 - p_img.height // 2), p_img)
            if f >= 363:
                for i, (kind, lbl, (tx, ty), (ax, ay)) in enumerate(features):
                    start_f = 363 + i * 8
                    if f < start_f:
                        continue
                    ps = pop_scale((f - start_f) / 7.0)
                    sc = ps / 100.0
                    drift = math.sin((f - start_f) * 0.18 + i) * 7 if f >= 403 else 0
                    fy = ty + drift
                    # Thin ink connector line
                    A.ink_line(d, (ax, ay), (tx, fy), width=3, color=A.INK, amp=0.5, seed=910 + i)
                    A.draw_icon(d, kind, tx, fy, r=max(8, int(44 * sc)))
                    if sc > 0.65:
                        ft = A.get_font(A.FONT_SERIF_B, 25)
                        tb = d.textbbox((0, 0), lbl, font=ft)
                        lw = tb[2] - tb[0]
                        lx = clamp(tx - lw // 2, 84, W - 84 - lw)
                        A.ink_rect(d, (lx - 12, fy + 52, lx + lw + 12, fy + 92), fill=A.CREAM_LIGHT, width=2, seed=920 + i)
                        d.text((lx, fy + 56), lbl, font=ft, fill=A.INK)
            return apply_cam_transform(fr, cam=cam, pivot=(540, 650))

        # ---------------- SHOT 11 (415..438): Wide pan slide right ----------------
        if f <= 438:
            off_x = s11_ox[f - 415]
            fr = Image.new("RGB", (W, H), A.SKY)
            fr.paste(tidy_office_frame, (-off_x, 0))
            fr.paste(bench_base_frame, (W - off_x, 0))
            return fr

        # ---------------- SHOT 12 (439..498): 30s report + live tracker + pothole fix ----------------
        if f <= 498:
            if f <= 446:
                return render_bench_shot(form_step=1, timer_s=s12_sec[f - 439])
            elif f <= 456:
                flash = max(0.0, 1.0 - (f - 447) * 0.35) if f <= 450 else 0.0
                return render_bench_shot(form_step=2, timer_s=s12_sec[f - 439], flash=flash)
            elif f <= 464:
                return render_bench_shot(form_step=3, timer_s=s12_sec[f - 439])
            elif f <= 472:
                tp = pop_scale((f - 465) / 7.0)
                return render_bench_shot(form_step=4, timer_s=s12_sec[f - 439], tick_pop=tp)
            elif f <= 488:
                trk = s12_trk[f - 473]
                return render_bench_shot(form_step=5, tracker_pct=trk, timer_s=30)
            else:
                patch_p = ease_io((f - 489) / 9.0)
                return render_bench_shot(form_step=5, tracker_pct=100, timer_s=30, patched=patch_p, smile=True)

        # ---------------- SHOT 13 (499..534): Sunwai logo reveal ----------------
        fr = Image.new("RGB", (W, H), A.SKY)
        d = ImageDraw.Draw(fr)
        if f <= 506:
            py = s13_py[f - 499]
            sc = ease_io((f - 499) / 7.0)
            sh = sheet_folded.resize((int(140 + sc * 70), int(180 + sc * 70)), Image.LANCZOS)
            fr.paste(sh, (int(540 - sh.width // 2), int(py - sh.height // 2)), sh)
        else:
            # Subtle paper burst confetti fading cleanly as official logo pops in!
            if f <= 515:
                bp = (f - 507) / 8.0
                rng_b = random.Random(13)
                for k in range(10):
                    ang = (2 * math.pi * k) / 10.0
                    dist = 60 + bp * 240
                    bx = 540 + math.cos(ang) * dist
                    by = 860 + math.sin(ang) * dist
                    sz = max(4, int(18 * (1 - bp)))
                    A.ink_rect(d, (bx - sz, by - sz, bx + sz, by + sz), fill=A.CREAM if k % 2 else A.RUST, width=2, seed=1300 + k)
            # Official Sunwai Logo pop (0% -> 110% -> 100%)
            ls = pop_scale(clamp((f - 507) / 7.0)) / 100.0 if f <= 514 else 1.0
            lw = max(12, int(360 * ls))
            lg = logo_img.resize((lw, lw), Image.LANCZOS)
            fr.paste(lg, ((W - lw) // 2, 860 - lw // 2), lg)
            # Tagline fade-in: 'Report it. Track it. Be heard.'
            if f >= 515:
                op = clamp((f - 515) / 7.0)
                ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
                od = ImageDraw.Draw(ov)
                ft_title = A.get_font(A.FONT_SERIF_B, 78)
                t1 = "Sunwai"
                b1 = od.textbbox((0, 0), t1, font=ft_title)
                od.text(((W - (b1[2] - b1[0])) // 2, 1080), t1, font=ft_title, fill=(43, 42, 36, int(255 * op)))
                ft_tag = A.get_font(A.FONT_SERIF, 44)
                t2 = "Report it. Track it. Be heard."
                b2 = od.textbbox((0, 0), t2, font=ft_tag)
                od.text(((W - (b2[2] - b2[0])) // 2, 1190), t2, font=ft_tag, fill=(128, 84, 58, int(255 * op)))
                fr = Image.alpha_composite(fr.convert("RGBA"), ov).convert("RGB")
        return fr

    # Launch ffmpeg pipe (rawvideo rgb24 -> libx264 yuv420p)
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ffmpeg_exe, "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{out_w}x{out_h}", "-r", str(FPS),
        "-i", "-",
        "-c:v", "libx264", "-pix_fmt", "yuv420p",
        "-crf", "24" if args.preview else "18",
        "-preset", "fast" if args.preview else "medium",
        "-movflags", "+faststart",
        out_mp4,
    ]
    print(f"Encoding {TOTAL_FRAMES} frames at {out_w}x{out_h} @ {FPS}fps -> {out_mp4}")
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)

    for f in range(1, TOTAL_FRAMES + 1):
        raw_fr = render_frame(f)
        # Apply FIXED non-shimmering cold-press paper grain over the whole frame!
        grained = A.apply_paper_grain(raw_fr, paper_grain, strength=0.72)
        if args.preview and f in key_samples:
            captured_keys.append((key_samples[f], grained.resize((270, 480), Image.LANCZOS)))
        if (out_w, out_h) != (W, H):
            out_fr = grained.resize((out_w, out_h), Image.BILINEAR)
        else:
            out_fr = grained
        proc.stdin.write(out_fr.tobytes())
        if f % 60 == 0 or f == TOTAL_FRAMES:
            print(f"  Frame {f}/{TOTAL_FRAMES} ({f / FPS:.1f}s)")

    proc.stdin.close()
    stderr_out = proc.stderr.read().decode("utf-8", errors="ignore")
    ret = proc.wait()
    if ret != 0:
        print("FFMPEG ERROR:", stderr_out[-1200:])
        sys.exit(1)

    sz_mb = os.path.getsize(out_mp4) / (1024 * 1024)
    print(f"DONE: {out_mp4} ({sz_mb:.2f} MB)")

    if args.preview and captured_keys:
        cols, rows = 5, 3
        cw, ch = 270, 480
        sheet = Image.new("RGB", (cols * cw, rows * ch), A.INK)
        from PIL import ImageDraw as ID2
        sd = ID2.Draw(sheet)
        for i, (lbl, im) in enumerate(captured_keys[:15]):
            r, c = divmod(i, cols)
            sheet.paste(im, (c * cw, r * ch))
            sd.rectangle([c * cw + 6, r * ch + 6, c * cw + 122, r * ch + 30], fill=A.INK)
            sd.text((c * cw + 12, r * ch + 11), lbl, fill=A.CREAM_LIGHT)
        cs_path = os.path.join(OUT_DIR, "preview_contact_sheet.png")
        sheet.save(cs_path)
        print(f"CONTACT SHEET: {cs_path}")


if __name__ == "__main__":
    main()
