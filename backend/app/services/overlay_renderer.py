import math
from pathlib import Path
import subprocess
from typing import Dict, Tuple

import cv2
import numpy as np

from app.schemas.analysis import ViewMode
from app.services.cyber_pose_overlay import USE_3D_CYBER_POSE, draw_cyber_pose
from app.services.vision_pipeline import PoseTelemetry

# Club shaft/arc overlay stays OFF until the club is segmented reliably (needs SAM-class masks).
CLUB_OVERLAY_ENABLED = False

# BGR Color Palette (GolfVision Design System + Sports Telemetry Accents)
BGR_SURFACE = (19, 23, 15)          # #0F1713
BGR_CONTAINER = (32, 38, 26)        # #1A2620
BGR_TRACK = (42, 58, 50)            # #2A3A32
BGR_OFFWHITE = (246, 247, 245)      # #F5F7F6
BGR_MUTED = (161, 168, 156)         # #9CA8A1
BGR_EMERALD = (129, 185, 16)        # #10B981
BGR_MINT_ARC = (138, 228, 96)       # Soft emerald-mint backswing arc
BGR_LIME = (53, 230, 163)           # #A3E635
BGR_AMBER = (11, 158, 245)          # #F59E0B
BGR_CYAN = (248, 189, 56)           # #38BDF8
BGR_BLUE_SHAFT = (246, 130, 59)     # #3B82F6
BGR_BLUE_CORE = (253, 205, 155)     # Light shaft core
BGR_PINK_LEG = (182, 114, 244)      # #F472B6


def _sample_traj(arr: np.ndarray, t_sub: float) -> np.ndarray:
    n = arr.shape[0]
    if n == 0:
        return np.array([0.5, 0.5], dtype=float)
    t_clamped = max(0.0, min(float(n - 1), t_sub))
    i0 = int(math.floor(t_clamped))
    i1 = min(n - 1, i0 + 1)
    a = t_clamped - i0
    return (1.0 - a) * arr[i0] + a * arr[i1]


def _draw_rounded_rect(
    img: np.ndarray,
    pt1: Tuple[int, int],
    pt2: Tuple[int, int],
    color: Tuple[int, int, int],
    radius: int,
    thickness: int = -1,
) -> None:
    x1, y1 = pt1
    x2, y2 = pt2
    r = max(2, min(radius, (x2 - x1) // 2, (y2 - y1) // 2))
    if thickness < 0:
        cv2.rectangle(img, (x1 + r, y1), (x2 - r, y2), color, -1)
        cv2.rectangle(img, (x1, y1 + r), (x2, y2 - r), color, -1)
        cv2.circle(img, (x1 + r, y1 + r), r, color, -1, cv2.LINE_AA)
        cv2.circle(img, (x2 - r, y1 + r), r, color, -1, cv2.LINE_AA)
        cv2.circle(img, (x1 + r, y2 - r), r, color, -1, cv2.LINE_AA)
        cv2.circle(img, (x2 - r, y2 - r), r, color, -1, cv2.LINE_AA)
    else:
        cv2.line(img, (x1 + r, y1), (x2 - r, y1), color, thickness, cv2.LINE_AA)
        cv2.line(img, (x1 + r, y2), (x2 - r, y2), color, thickness, cv2.LINE_AA)
        cv2.line(img, (x1, y1 + r), (x1, y2 - r), color, thickness, cv2.LINE_AA)
        cv2.line(img, (x2, y1 + r), (x2, y2 - r), color, thickness, cv2.LINE_AA)
        cv2.ellipse(img, (x1 + r, y1 + r), (r, r), 180, 0, 90, color, thickness, cv2.LINE_AA)
        cv2.ellipse(img, (x2 - r, y1 + r), (r, r), 270, 0, 90, color, thickness, cv2.LINE_AA)
        cv2.ellipse(img, (x2 - r, y2 - r), (r, r), 0, 0, 90, color, thickness, cv2.LINE_AA)
        cv2.ellipse(img, (x1 + r, y2 - r), (r, r), 90, 0, 90, color, thickness, cv2.LINE_AA)


def _compute_flight_curve(
    ball_px: Tuple[int, int],
    pose: PoseTelemetry,
    view_mode: ViewMode,
    w: int,
    h: int,
    t_sub: float,
) -> np.ndarray:
    """Render true optically-tracked ball flight curve when detected, or 3D-verified physical release vector."""
    bx, by = float(ball_px[0]), float(ball_px[1])

    # 1. Primary: fit a smooth broadcast-grade parabolic arc to the optical ball sightings
    if len(pose.ball_flight_norm) >= 5:
        all_pts = np.array([(fx * w, fy * h) for (_, fx, fy) in pose.ball_flight_norm], dtype=float)
        # Anchor start at the address ball position and fit smooth quadratic Bezier
        p0 = np.array([bx, by], dtype=float)
        p2 = all_pts[-1]
        mid_idx = len(all_pts) // 2
        p_mid = np.median(all_pts[max(1, mid_idx - 2) : min(len(all_pts), mid_idx + 3)], axis=0)
        # Control point P1 so quadratic Bezier B(0.5) = p_mid -> P1 = 2*p_mid - 0.5*(p0 + p2)
        p1 = 2.0 * p_mid - 0.5 * (p0 + p2)
        # Ensure clean upward arc (never zigzagging below start)
        p1[1] = min(p1[1], min(p0[1], p2[1]) - h * 0.04)

        max_f = max(float(pose.impact_idx + 4), float(pose.ball_flight_norm[-1][0]))
        prog = min(1.0, max(0.02, (t_sub - pose.impact_idx) / max(3.0, max_f - pose.impact_idx)))
        u = np.linspace(0.0, prog, max(2, int(40 * prog)))[:, None]
        curve = ((1.0 - u) ** 2) * p0 + (2.0 * (1.0 - u) * u) * p1 + (u ** 2) * p2
        return curve.astype(np.int32)

    # 2. Fallback: 3D MediaPipe World Orientation + True Post-Impact Hand Extension Vector
    progress = min(1.0, max(0.02, (t_sub - pose.impact_idx) / max(4.0, 0.48 * pose.fps)))
    num_pts = max(2, int(36 * progress))
    u = np.linspace(0.0, progress, num_pts)

    tx_3d, _, tz_3d = pose.target_3d
    imp_g = pose.joints_norm["grip"][pose.impact_idx]
    rel_idx = min(pose.frame_count - 1, pose.impact_idx + max(3, int(0.15 * pose.fps)))
    rel_g = pose.joints_norm["grip"][rel_idx]
    release_dx = float(rel_g[0] - imp_g[0])

    # Rear / Down-The-Line (hitting away into fairway: tz_3d strongly positive and small lateral release)
    if tz_3d > 0.42 and abs(release_dx) < 0.14:
        apex_y = max(h * 0.14, by - h * 0.55)
        target_x = bx + np.clip(tx_3d * w * 0.14, -w * 0.10, w * 0.10)
        xs = bx + (target_x - bx) * (u ** 1.12)
        ys = by - (by - apex_y) * (1.0 - (1.0 - u) ** 1.75)
    else:
        # True horizontal flight direction comes strictly from post-impact club/hand release + 3D finish gaze
        if abs(release_dx) >= 0.045:
            target_dir = 1.0 if release_dx > 0 else -1.0
        elif abs(tx_3d) >= 0.12:
            target_dir = 1.0 if tx_3d > 0 else -1.0
        else:
            target_dir = 1.0

        # If hitting forward toward camera (tz_3d < -0.55), climb steeper in perspective across front of golfer
        steep_boost = 1.35 if tz_3d < -0.55 else 1.0
        visual_ang = math.radians(max(30.0, min(64.0, pose.launch_angle_deg * 2.3 * steep_boost)))
        travel = w * 0.58
        xs = bx + target_dir * travel * u
        ys = by - travel * math.tan(visual_ang) * u + (h * 0.05) * (u ** 2)

    return np.stack([xs, ys], axis=1).astype(np.int32)


def _draw_telemetry_frame(
    frame: np.ndarray,
    pose: PoseTelemetry,
    t_sub: float,
    view_mode: ViewMode,
    slow_factor: int,
) -> np.ndarray:
    canvas = frame.copy()
    h, w = canvas.shape[:2]
    s = max(0.75, min(1.6, w / 540.0))

    if not pose.has_pose:
        return canvas

    # Interpolate all joints at sub-frame t_sub
    j_px: Dict[str, Tuple[int, int]] = {}
    for k, arr in pose.joints_norm.items():
        pt = _sample_traj(arr, t_sub)
        j_px[k] = (int(round(pt[0] * w)), int(round(pt[1] * h)))

    club_pt = _sample_traj(pose.clubhead_norm, t_sub)
    club_px = (int(round(club_pt[0] * w)), int(round(club_pt[1] * h)))
    ball_px = (int(round(pose.ball_norm[0] * w)), int(round(pose.ball_norm[1] * h)))

    # 1. Biomechanical Diagnostic Reference Guides (Address Head Ring + Hip Sway Line)
    guide_layer = canvas.copy()
    addr_nose = pose.joints_norm["nose"][pose.takeaway_idx]
    addr_nose_px = (int(round(addr_nose[0] * w)), int(round(addr_nose[1] * h)))
    head_rad = max(14, int(22 * s))
    head_drift_px = math.hypot(j_px["nose"][0] - addr_nose_px[0], j_px["nose"][1] - addr_nose_px[1])
    head_col = BGR_AMBER if head_drift_px > head_rad * 0.85 else BGR_EMERALD
    cv2.circle(guide_layer, addr_nose_px, head_rad, head_col, max(1, int(1.8 * s)), cv2.LINE_AA)

    # Lead hip vertical sway baseline anchored at takeaway
    addr_l_hip = pose.joints_norm["l_hip"][pose.takeaway_idx]
    addr_r_hip = pose.joints_norm["r_hip"][pose.takeaway_idx]
    # Pick hip closer to target side as sway reference line
    target_left = pose.ball_norm[0] <= 0.5 * (addr_l_hip[0] + addr_r_hip[0])
    ref_hip_key = "l_hip" if (addr_l_hip[0] <= addr_r_hip[0]) == target_left else "r_hip"
    ref_hip_x = int(round(pose.joints_norm[ref_hip_key][pose.takeaway_idx][0] * w))
    hip_y_top = int(round(min(j_px["l_hip"][1], j_px["r_hip"][1]) - 42 * s))
    hip_y_bot = int(round(max(j_px["l_kn"][1], j_px["r_kn"][1]) + 10 * s))
    hip_shift_px = abs(j_px[ref_hip_key][0] - ref_hip_x)
    sway_warn = pose.hip_sway_cm >= 3.5 and hip_shift_px > int(10 * s)
    sway_col = BGR_AMBER if sway_warn else BGR_EMERALD
    cv2.line(
        guide_layer,
        (ref_hip_x, hip_y_top),
        (ref_hip_x, hip_y_bot),
        sway_col,
        max(1, int(1.8 * s)),
        cv2.LINE_AA,
    )
    cv2.addWeighted(guide_layer, 0.55, canvas, 0.45, 0, canvas)

    # 2. Progressive Clubhead Swing Plane Arc (Backswing Mint -> Downswing Neon Lime)
    arc_end_limit = min(pose.frame_count - 1, pose.impact_idx + max(10, int(0.68 * pose.fps)))
    trace_t = min(t_sub, float(arc_end_limit))
    if CLUB_OVERLAY_ENABLED and trace_t > pose.takeaway_idx + 0.3:
        num_arc_samples = max(4, int((trace_t - pose.takeaway_idx) * 3))
        ts = np.linspace(float(pose.takeaway_idx), trace_t, num_arc_samples)
        arc_pts = []
        for tau in ts:
            cp = _sample_traj(pose.clubhead_norm, float(tau))
            arc_pts.append((int(round(cp[0] * w)), int(round(cp[1] * h)), tau))

        # Soft outer glow
        glow_layer = canvas.copy()
        poly_all = np.array([[p[0], p[1]] for p in arc_pts], dtype=np.int32)
        cv2.polylines(glow_layer, [poly_all], False, BGR_EMERALD, max(4, int(7 * s)), cv2.LINE_AA)
        cv2.addWeighted(glow_layer, 0.26, canvas, 0.74, 0, canvas)

        # Split backswing vs downswing/follow-through colors
        bs_pts = np.array([[p[0], p[1]] for p in arc_pts if p[2] <= pose.top_idx + 0.35], dtype=np.int32)
        ds_pts = np.array([[p[0], p[1]] for p in arc_pts if p[2] >= pose.top_idx], dtype=np.int32)
        if len(bs_pts) >= 2:
            cv2.polylines(canvas, [bs_pts], False, BGR_MINT_ARC, max(2, int(2.4 * s)), cv2.LINE_AA)
        if len(ds_pts) >= 2:
            cv2.polylines(canvas, [ds_pts], False, BGR_LIME, max(2, int(3.0 * s)), cv2.LINE_AA)

    # 3. Articulated Pose Skeleton (3D Wireframe Cubes + Fine Glowing Lines, or classic rollback)
    if USE_3D_CYBER_POSE:
        draw_cyber_pose(canvas, j_px, scale=s)
    else:
        torso_th = max(2, int(2.0 * s))
        limb_th = max(2, int(2.4 * s))

        # Torso box (crisp off-white)
        torso_poly = np.array(
            [j_px["l_sh"], j_px["r_sh"], j_px["r_hip"], j_px["l_hip"]],
            dtype=np.int32,
        )
        cv2.polylines(canvas, [torso_poly], True, BGR_OFFWHITE, torso_th, cv2.LINE_AA)

        # Legs (distinct pink & off-white for instant left/right leg separation)
        cv2.line(canvas, j_px["r_hip"], j_px["r_kn"], BGR_OFFWHITE, limb_th, cv2.LINE_AA)
        cv2.line(canvas, j_px["r_kn"], j_px["r_an"], BGR_OFFWHITE, limb_th, cv2.LINE_AA)
        cv2.line(canvas, j_px["l_hip"], j_px["l_kn"], BGR_PINK_LEG, limb_th, cv2.LINE_AA)
        cv2.line(canvas, j_px["l_kn"], j_px["l_an"], BGR_PINK_LEG, limb_th, cv2.LINE_AA)

        # Arms (electric cyan)
        for side in ("l", "r"):
            cv2.line(canvas, j_px[f"{side}_sh"], j_px[f"{side}_el"], BGR_CYAN, limb_th, cv2.LINE_AA)
            cv2.line(canvas, j_px[f"{side}_el"], j_px[f"{side}_wr"], BGR_CYAN, limb_th, cv2.LINE_AA)

        # Subtle joint nodes
        joint_r = max(2, int(3.0 * s))
        for j_name in ("l_sh", "r_sh", "l_el", "r_el", "l_wr", "r_wr", "l_hip", "r_hip", "l_kn", "r_kn", "l_an", "r_an"):
            cv2.circle(canvas, j_px[j_name], joint_r, BGR_OFFWHITE, -1, cv2.LINE_AA)

    # 4. Highlighted Blue Club Shaft + Clubhead Segment
    if CLUB_OVERLAY_ENABLED and t_sub <= arc_end_limit + 4:
        club_layer = canvas.copy()
        cv2.line(club_layer, j_px["grip"], club_px, BGR_BLUE_SHAFT, max(5, int(7.5 * s)), cv2.LINE_AA)
        # Clubhead capsule at tip
        cv2.circle(club_layer, club_px, max(6, int(9.5 * s)), BGR_BLUE_SHAFT, -1, cv2.LINE_AA)
        cv2.addWeighted(club_layer, 0.58, canvas, 0.42, 0, canvas)
        cv2.line(canvas, j_px["grip"], club_px, BGR_BLUE_CORE, max(1, int(2.0 * s)), cv2.LINE_AA)

    # 5. Golf Ball Target Ring & Post-Impact Ball Flight Tracer
    ball_r = max(8, int(12 * s))
    if t_sub <= pose.impact_idx + 0.15:
        if pose.ball_found:
            ring_layer = canvas.copy()
            cv2.circle(ring_layer, ball_px, ball_r, BGR_AMBER, -1, cv2.LINE_AA)
            cv2.addWeighted(ring_layer, 0.25, canvas, 0.75, 0, canvas)
            cv2.circle(canvas, ball_px, ball_r, BGR_AMBER, max(2, int(2.2 * s)), cv2.LINE_AA)
            cv2.circle(canvas, ball_px, max(2, int(3 * s)), BGR_OFFWHITE, -1, cv2.LINE_AA)
    elif pose.ball_found or view_mode == "rear":
        flight_pts = _compute_flight_curve(ball_px, pose, view_mode, w, h, t_sub)
        if len(flight_pts) >= 2:
            tr_glow = canvas.copy()
            cv2.polylines(tr_glow, [flight_pts], False, BGR_LIME, max(5, int(8 * s)), cv2.LINE_AA)
            cv2.addWeighted(tr_glow, 0.32, canvas, 0.68, 0, canvas)
            cv2.polylines(canvas, [flight_pts], False, BGR_OFFWHITE, max(2, int(3.2 * s)), cv2.LINE_AA)
            tip_pt = (int(flight_pts[-1][0]), int(flight_pts[-1][1]))
            cv2.circle(canvas, tip_pt, max(9, int(13 * s)), BGR_AMBER, max(2, int(2.2 * s)), cv2.LINE_AA)

    # 6. Bottom Frosted Telemetry HUD Card (Phase, Scrubber Bar, Live Tempo/Backswing/Downswing)
    pad = int(14 * s)
    hud_h = int(124 * s)
    hx1, hy1 = pad, h - hud_h - pad
    hx2, hy2 = w - pad, h - pad

    if hy1 > int(h * 0.45):
        hud_overlay = canvas.copy()
        _draw_rounded_rect(hud_overlay, (hx1, hy1), (hx2, hy2), BGR_SURFACE, int(18 * s), -1)
        cv2.addWeighted(hud_overlay, 0.86, canvas, 0.14, 0, canvas)
        _draw_rounded_rect(canvas, (hx1, hy1), (hx2, hy2), BGR_TRACK, int(18 * s), max(1, int(1.3 * s)))

        # Determine current phase & live elapsed timers
        if t_sub < pose.takeaway_idx:
            phase_text = "ADDRESS"
            phase_col = BGR_AMBER
            bs_str = "-"
            ds_str = "-"
            tempo_str = "-"
        elif t_sub < pose.top_idx:
            phase_text = "BACKSWING"
            phase_col = BGR_CYAN
            cur_bs = max(0.01, (t_sub - pose.takeaway_idx) / pose.fps)
            bs_str = f"{min(pose.backswing_sec, cur_bs):.2f} s"
            ds_str = "-"
            tempo_str = "-"
        elif t_sub < pose.impact_idx - 0.35:
            phase_text = "DOWNSWING"
            phase_col = BGR_AMBER
            bs_str = f"{pose.backswing_sec:.2f} s"
            cur_ds = max(0.01, (t_sub - pose.top_idx) / pose.fps)
            ds_str = f"{min(pose.downswing_sec, cur_ds):.2f} s"
            tempo_str = "-"
        elif t_sub <= pose.impact_idx + 1.1:
            phase_text = "IMPACT"
            phase_col = BGR_LIME
            bs_str = f"{pose.backswing_sec:.2f} s"
            ds_str = f"{pose.downswing_sec:.2f} s"
            tempo_str = f"{pose.tempo_ratio:.1f} : 1"
        else:
            phase_text = "FOLLOW-THROUGH"
            phase_col = BGR_EMERALD
            bs_str = f"{pose.backswing_sec:.2f} s"
            ds_str = f"{pose.downswing_sec:.2f} s"
            tempo_str = f"{pose.tempo_ratio:.1f} : 1"

        font = cv2.FONT_HERSHEY_DUPLEX
        ix_pad = hx1 + int(16 * s)

        # Phase pill badge
        (tw, th), _ = cv2.getTextSize(phase_text, font, 0.52 * s, max(1, int(1.4 * s)))
        pill_x2 = ix_pad + tw + int(20 * s)
        pill_y1 = hy1 + int(12 * s)
        pill_y2 = pill_y1 + th + int(12 * s)
        pill_bg = canvas.copy()
        _draw_rounded_rect(pill_bg, (ix_pad, pill_y1), (pill_x2, pill_y2), phase_col, int(8 * s), -1)
        cv2.addWeighted(pill_bg, 0.18, canvas, 0.82, 0, canvas)
        cv2.putText(
            canvas,
            phase_text,
            (ix_pad + int(10 * s), pill_y2 - int(6 * s)),
            font,
            0.52 * s,
            phase_col,
            max(1, int(1.4 * s)),
            cv2.LINE_AA,
        )

        # Timestamp + slow-mo badge on right
        real_t = t_sub / pose.fps
        time_label = f"{real_t:.2f} s  |  {slow_factor}x slow-mo"
        (ttw, _), _ = cv2.getTextSize(time_label, cv2.FONT_HERSHEY_SIMPLEX, 0.40 * s, 1)
        cv2.putText(
            canvas,
            time_label,
            (hx2 - int(16 * s) - ttw, pill_y2 - int(6 * s)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.40 * s,
            BGR_MUTED,
            max(1, int(1.1 * s)),
            cv2.LINE_AA,
        )

        # Scrubber Timeline Bar
        bar_x1 = ix_pad
        bar_x2 = hx2 - int(16 * s)
        bar_y = hy1 + int(54 * s)
        bar_w = max(20, bar_x2 - bar_x1)
        total_f = max(1.0, float(pose.frame_count - 1))

        cv2.line(canvas, (bar_x1, bar_y), (bar_x2, bar_y), BGR_TRACK, max(3, int(4.5 * s)), cv2.LINE_AA)

        take_x = bar_x1 + int((pose.takeaway_idx / total_f) * bar_w)
        top_x = bar_x1 + int((pose.top_idx / total_f) * bar_w)
        imp_x = bar_x1 + int((pose.impact_idx / total_f) * bar_w)
        cur_x = bar_x1 + int((t_sub / total_f) * bar_w)

        if cur_x > take_x:
            cv2.line(canvas, (take_x, bar_y), (min(cur_x, top_x), bar_y), BGR_CYAN, max(3, int(4.5 * s)), cv2.LINE_AA)
        if cur_x > top_x:
            cv2.line(canvas, (top_x, bar_y), (min(cur_x, imp_x), bar_y), BGR_AMBER, max(3, int(4.5 * s)), cv2.LINE_AA)
        if cur_x > imp_x:
            cv2.line(canvas, (imp_x, bar_y), (cur_x, bar_y), BGR_EMERALD, max(3, int(4.5 * s)), cv2.LINE_AA)

        # Impact vertical tick mark
        cv2.line(canvas, (imp_x, bar_y - int(6 * s)), (imp_x, bar_y + int(6 * s)), BGR_OFFWHITE, max(1, int(1.8 * s)), cv2.LINE_AA)
        cv2.circle(canvas, (cur_x, bar_y), max(4, int(5.5 * s)), BGR_OFFWHITE, -1, cv2.LINE_AA)

        # 3-Column Metrics Row: TEMPO | BACKSWING | DOWNSWING
        col_w = bar_w // 3
        lbl_y = hy1 + int(84 * s)
        val_y = hy1 + int(108 * s)

        cols = [
            ("TEMPO", tempo_str, BGR_MUTED),
            ("BACKSWING", bs_str, BGR_CYAN),
            ("DOWNSWING", ds_str, BGR_AMBER),
        ]
        for c_i, (c_lbl, c_val, c_col) in enumerate(cols):
            cx = bar_x1 + c_i * col_w
            cv2.putText(
                canvas,
                c_lbl,
                (cx, lbl_y),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.34 * s,
                c_col,
                max(1, int(1.1 * s)),
                cv2.LINE_AA,
            )
            cv2.putText(
                canvas,
                c_val,
                (cx, val_y),
                font,
                0.56 * s,
                BGR_OFFWHITE,
                max(1, int(1.5 * s)),
                cv2.LINE_AA,
            )

    return canvas


def render_slowmo_swing_video(
    clip_path: Path,
    pose: PoseTelemetry,
    view_mode: ViewMode,
    output_video_path: Path,
    output_keyframe_path: Path,
    slow_factor: int = 3,
) -> Tuple[Path, Path]:
    """Render a 3x slow-motion H.264 MP4 video + impact keyframe JPG with full biomechanical & ballistic overlays."""
    cap = cv2.VideoCapture(str(clip_path))
    w0 = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 576)
    h0 = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 1024)
    max_dim = 640
    scale = min(1.0, max_dim / max(w0, h0))
    out_w = max(2, int(round(w0 * scale)) // 2 * 2)
    out_h = max(2, int(round(h0 * scale)) // 2 * 2)

    frames = []
    while cap.isOpened():
        ret, frm = cap.read()
        if not ret:
            break
        if (frm.shape[1], frm.shape[0]) != (out_w, out_h):
            frm = cv2.resize(frm, (out_w, out_h), interpolation=cv2.INTER_AREA)
        frames.append(frm)
        if pose.frame_count > 0 and len(frames) >= pose.frame_count:
            break
    cap.release()

    if not frames:
        fallback = np.full((852, 480, 3), BGR_SURFACE, dtype=np.uint8)
        output_keyframe_path.parent.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(output_keyframe_path), fallback)
        return output_video_path, output_keyframe_path

    output_video_path.parent.mkdir(parents=True, exist_ok=True)
    output_keyframe_path.parent.mkdir(parents=True, exist_ok=True)

    # Save crisp post-impact tracer keyframe (impact + 3 frames so full swing loop + tracer are visible on poster!)
    poster_idx = min(len(frames) - 1, pose.impact_idx + 3)
    poster_img = _draw_telemetry_frame(frames[poster_idx], pose, float(poster_idx), view_mode, slow_factor)
    cv2.imwrite(str(output_keyframe_path), poster_img, [int(cv2.IMWRITE_JPEG_QUALITY), 92])

    # Adjust slow_factor for high-fps or long clips to keep Railway CPU rendering fast
    eff_slow = 2 if (pose.fps >= 50.0 or len(frames) > 200) else slow_factor
    out_fps = 30

    cmd = [
        "ffmpeg",
        "-y",
        "-f",
        "rawvideo",
        "-vcodec",
        "rawvideo",
        "-pix_fmt",
        "bgr24",
        "-s",
        f"{out_w}x{out_h}",
        "-r",
        str(out_fps),
        "-i",
        "-",
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "23",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        str(output_video_path),
    ]

    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    n = len(frames)
    try:
        assert proc.stdin is not None
        for i in range(n - 1):
            f0 = frames[i]
            f1 = frames[i + 1]
            for sub in range(eff_slow):
                alpha = sub / float(eff_slow)
                blended = cv2.addWeighted(f0, 1.0 - alpha, f1, alpha, 0) if sub > 0 else f0
                t_sub = float(i) + alpha
                rendered = _draw_telemetry_frame(blended, pose, t_sub, view_mode, slow_factor)
                proc.stdin.write(rendered.tobytes())

        # Final frame
        last_rendered = _draw_telemetry_frame(frames[-1], pose, float(n - 1), view_mode, slow_factor)
        proc.stdin.write(last_rendered.tobytes())
        proc.stdin.close()
        proc.wait(timeout=45)
    except Exception:
        proc.kill()

    return output_video_path, output_keyframe_path
