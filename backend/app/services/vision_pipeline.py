from dataclasses import dataclass
import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import cv2
import mediapipe as mp
import numpy as np
from scipy.ndimage import gaussian_filter1d

from app.schemas.analysis import (
    BiomechanicsCurvesSchema,
    BiomechanicsDetailSchema,
    ClubType,
    PhaseSnapshotSchema,
    SwingMetricsSchema,
    ViewMode,
)
from app.services.batch_splitter import SwingWindow

CADDIESET_CALIBRATION: Dict[str, Dict[str, float]] = {
    "Driver": {
        "base_ball_speed": 158.0,
        "base_launch_deg": 12.2,
        "base_plane_deg": 44.5,
        "base_spine_deg": 31.0,
        "base_shaft_lean_deg": 2.2,
        "carry_factor": 1.66,
    },
    "7 Iron": {
        "base_ball_speed": 120.0,
        "base_launch_deg": 16.3,
        "base_plane_deg": 51.0,
        "base_spine_deg": 35.0,
        "base_shaft_lean_deg": 6.5,
        "carry_factor": 1.44,
    },
    "PW": {
        "base_ball_speed": 102.0,
        "base_launch_deg": 24.2,
        "base_plane_deg": 55.0,
        "base_spine_deg": 38.0,
        "base_shaft_lean_deg": 8.5,
        "carry_factor": 1.33,
    },
}

JOINT_INDICES: Dict[str, int] = {
    "nose": 0,
    "l_sh": 11,
    "r_sh": 12,
    "l_el": 13,
    "r_el": 14,
    "l_wr": 15,
    "r_wr": 16,
    "l_ix": 19,
    "r_ix": 20,
    "l_hip": 23,
    "r_hip": 24,
    "l_kn": 25,
    "r_kn": 26,
    "l_an": 27,
    "r_an": 28,
}


@dataclass
class PoseTelemetry:
    fps: float
    frame_count: int
    width: int
    height: int
    has_pose: bool
    takeaway_idx: int
    top_idx: int
    impact_idx: int
    backswing_sec: float
    downswing_sec: float
    tempo_ratio: float
    hip_sway_cm: float
    head_drop_cm: float
    spine_tilt_deg: float
    swing_plane_deg: float
    wrist_peak_speed_norm: float
    launch_angle_deg: float
    ball_norm: Tuple[float, float]
    ball_found: bool
    joints_norm: Dict[str, np.ndarray]
    clubhead_norm: np.ndarray
    ball_flight_norm: List[Tuple[int, float, float]]
    target_3d: Tuple[float, float, float]


def _interp_nan_1d(arr: np.ndarray, default_val: float = 0.5) -> np.ndarray:
    out = arr.copy()
    nans = np.isnan(out)
    if np.all(nans):
        return np.full_like(out, default_val)
    valid_x = np.flatnonzero(~nans)
    out[nans] = np.interp(np.flatnonzero(nans), valid_x, out[valid_x])
    return out


def _detect_stationary_ball(
    frames_gray: List[np.ndarray],
    takeaway_idx: int,
    top_idx: int,
    approx_impact_idx: int,
    joints: Dict[str, np.ndarray],
) -> Tuple[Tuple[float, float], bool]:
    """Detect stationary white golf ball on tee/mat comparing pre-impact vs post-impact frames."""
    n = len(frames_gray)
    if n == 0:
        return (0.45, 0.78), False

    h, w = frames_gray[0].shape[:2]
    addr_grip = joints["grip"][max(0, takeaway_idx)]
    addr_sh = 0.5 * (joints["l_sh"][max(0, takeaway_idx)] + joints["r_sh"][max(0, takeaway_idx)])
    addr_l_an = joints["l_an"][max(0, takeaway_idx)]
    addr_r_an = joints["r_an"][max(0, takeaway_idx)]
    ground_y = float(max(addr_l_an[1], addr_r_an[1]))

    ray = addr_grip - addr_sh
    if abs(ray[1]) > 0.03 and ray[1] > 0:
        scale_t = (ground_y - 0.01 - addr_sh[1]) / ray[1]
        fallback_x = float(np.clip(addr_sh[0] + ray[0] * scale_t, 0.12, 0.88))
    else:
        fallback_x = float(np.clip(addr_grip[0] + 0.15, 0.15, 0.85))
    fallback_y = float(np.clip(ground_y + 0.055, 0.50, 0.92))

    pre_start = min(n - 1, max(0, takeaway_idx + 1))
    pre_end = min(n, max(pre_start + 1, top_idx + 3))
    pre_slice = frames_gray[pre_start : pre_end : max(1, (pre_end - pre_start) // 6)]
    if not pre_slice:
        return (fallback_x, fallback_y), False
    pre_med = np.median(np.stack(pre_slice, axis=0), axis=0).astype(np.float32)

    post_idx = min(n - 1, approx_impact_idx + 8)
    if post_idx <= top_idx + 2:
        return (fallback_x, fallback_y), False
    post_slice = frames_gray[post_idx : min(n, post_idx + 6)]
    post_med = np.median(np.stack(post_slice, axis=0), axis=0).astype(np.float32)

    diff = pre_med - post_med

    # Golf ball sits on the ground/tee at or below ankle y in perspective
    y_min = int(max(0, (ground_y - 0.02) * h))
    y_max = int(min(h, (ground_y + 0.16) * h))
    if y_max - y_min < 10:
        return (fallback_x, fallback_y), False

    mask = np.zeros((h, w), dtype=np.uint8)
    mask[y_min:y_max, int(0.12 * w) : int(0.88 * w)] = 255

    shoe_rad = int(0.075 * max(w, h))
    for an_key in ("l_an", "r_an"):
        for f_i in (takeaway_idx, top_idx, post_idx):
            ax = int(joints[an_key][min(n - 1, f_i)][0] * w)
            ay = int(joints[an_key][min(n - 1, f_i)][1] * h)
            cv2.circle(mask, (ax, ay), shoe_rad, 0, -1)

    cand = ((diff > 24.0) & (pre_med > 145.0) & (mask > 0)).astype(np.uint8)
    num_labels, _, stats, centroids = cv2.connectedComponentsWithStats(cand, connectivity=8)

    best_score = -1.0
    best_xy = (fallback_x, fallback_y)
    found_optical = False
    max_ball_area = max(36.0, (0.026 * max(w, h)) ** 2)

    for lbl in range(1, num_labels):
        area = float(stats[lbl, cv2.CC_STAT_AREA])
        bw = float(stats[lbl, cv2.CC_STAT_WIDTH])
        bh = float(stats[lbl, cv2.CC_STAT_HEIGHT])
        if area < 1.0 or area > max_ball_area:
            continue
        aspect = max(bw, bh) / max(1.0, min(bw, bh))
        if aspect > 2.4:
            continue
        cx = float(centroids[lbl, 0]) / w
        cy = float(centroids[lbl, 1]) / h

        grip_dist = math.hypot(cx - addr_grip[0], cy - addr_grip[1])
        if grip_dist < 0.10 or grip_dist > 0.62:
            continue
        px, py = min(w - 1, int(cx * w)), min(h - 1, int(cy * h))
        score = float(diff[py, px]) + float(pre_med[py, px]) * 0.25 - abs(cx - fallback_x) * 28.0
        if score > best_score:
            best_score = score
            best_xy = (cx, cy)
            found_optical = True

    return best_xy, found_optical


def _refine_impact_from_ball_disappearance(
    frames_gray: List[np.ndarray],
    ball_norm: Tuple[float, float],
    top_idx: int,
    approx_impact_idx: int,
    fps: float,
) -> int:
    """Pinpoint the exact single frame where the stationary white golf ball leaves the tee."""
    n = len(frames_gray)
    h, w = frames_gray[0].shape[:2]
    bx = int(round(ball_norm[0] * w))
    by = int(round(ball_norm[1] * h))

    lo = max(top_idx + 2, approx_impact_idx - int(0.40 * fps))
    hi = min(n - 2, approx_impact_idx + int(1.20 * fps))
    if hi <= lo + 2:
        return approx_impact_idx

    vals = []
    for i in range(lo, hi + 1):
        patch = frames_gray[i][max(0, by - 5) : min(h, by + 6), max(0, bx - 5) : min(w, bx + 6)]
        # Blend top-brightness and mean of the ball patch
        v = 0.65 * float(np.percentile(patch, 92)) + 0.35 * float(np.mean(patch)) if patch.size > 0 else 0.0
        vals.append(v)

    arr = np.array(vals, dtype=float)
    pre_level = float(np.median(arr[: max(2, len(arr) // 4)]))
    post_level = float(np.median(arr[min(len(arr) - 1, int(len(arr) * 0.75)) :]))

    # Only override if there is a clear step-drop (>28 gray levels) showing the ball launching
    if pre_level - post_level < 28.0:
        return approx_impact_idx

    mid_thresh = post_level + 0.42 * (pre_level - post_level)
    # Prefer the last sustained crossing below mid_thresh (ignores pre-impact shadows/waggles)
    sustained_crossings = []
    for k in range(len(arr) - 1):
        if arr[k] >= mid_thresh and arr[k + 1] < mid_thresh:
            tail = arr[k + 1 : min(len(arr), k + 6)]
            if tail.size > 0 and float(np.median(tail)) < mid_thresh + 8.0:
                sustained_crossings.append(k)
    if sustained_crossings:
        return max(top_idx + 2, lo + sustained_crossings[-1])

    drops = np.diff(arr)
    sharpest_drop_offset = int(np.argmin(drops))
    after_slice = arr[min(len(arr) - 1, sharpest_drop_offset + 1) : min(len(arr), sharpest_drop_offset + 6)]
    if after_slice.size > 0 and float(np.mean(after_slice)) < mid_thresh + 10.0:
        return max(top_idx + 2, lo + sharpest_drop_offset)

    below = np.flatnonzero(arr < mid_thresh)
    if below.size > 0:
        return max(top_idx + 2, lo + int(below[0]) - 1)

    return approx_impact_idx


def _track_visual_club_viterbi(
    frames_gray: List[np.ndarray],
    person_masks: List[np.ndarray],
    joints: Dict[str, np.ndarray],
    ball_norm: Tuple[float, float],
    takeaway_idx: int,
    top_idx: int,
    impact_idx: int,
) -> np.ndarray:
    """
    Track actual golf club shaft & clubhead pixels on every frame using background/frame-differencing
    outside MediaPipe's person segmentation mask + radial Radon ray-casting + 1D Viterbi dynamic programming.
    """
    n = len(frames_gray)
    if n == 0:
        return np.zeros((0, 2), dtype=float)

    h, w = frames_gray[0].shape[:2]
    scale_vec = np.array([float(w), float(h)], dtype=float)
    grip_px = joints["grip"] * scale_vec
    el_mid_px = 0.5 * (joints["l_el"] + joints["r_el"]) * scale_vec
    sh_mid_px = 0.5 * (joints["l_sh"] + joints["r_sh"]) * scale_vec
    ball_px = np.array([ball_norm[0] * w, ball_norm[1] * h], dtype=float)

    addr_grip = grip_px[takeaway_idx]
    v_addr = ball_px - addr_grip
    club_len = float(np.linalg.norm(v_addr))
    if club_len < 35.0:
        club_len = 0.28 * max(w, h)
        v_addr = np.array([0.5, 0.866]) * club_len

    # Static background median across clip
    sample_step = max(1, n // 25)
    bg_med = np.median(np.stack(frames_gray[::sample_step], axis=0), axis=0).astype(np.float32)

    num_angles = 120  # every 3 degrees (0..357 deg)
    angles_rad = np.linspace(0.0, 2.0 * math.pi, num_angles, endpoint=False)
    cos_a = np.cos(angles_rad)  # (A,)
    sin_a = np.sin(angles_rad)  # (A,)

    r_min = max(18.0, 0.20 * club_len)
    r_max = min(max(w, h) * 0.55, 1.15 * club_len)
    num_r = 28
    radii = np.linspace(r_min, r_max, num_r)  # (R,)

    # Precompute circular angular distance matrix (A, A) in radians
    d_ang = np.abs(angles_rad[:, None] - angles_rad[None, :])
    d_ang = np.minimum(d_ang, 2.0 * math.pi - d_ang)

    obs_scores = np.zeros((n, num_angles), dtype=np.float32)
    est_radii = np.full((n, num_angles), club_len * 0.92, dtype=np.float32)

    addr_angle = math.atan2(v_addr[1], v_addr[0]) % (2.0 * math.pi)
    imp_vec = ball_px - grip_px[impact_idx]
    imp_len = float(np.linalg.norm(imp_vec)) or club_len
    imp_angle = math.atan2(imp_vec[1], imp_vec[0]) % (2.0 * math.pi)

    for i in range(n):
        gray_f = frames_gray[i].astype(np.float32)
        p_mask = person_masks[i]

        # Build club pixel evidence map outside golfer's body
        outside_body = 1.0 - 0.90 * np.clip(p_mask, 0.0, 1.0)
        mot_bg = np.abs(gray_f - bg_med) * outside_body
        prev_g = frames_gray[max(0, i - 1)].astype(np.float32)
        next_g = frames_gray[min(n - 1, i + 1)].astype(np.float32)
        mot_adj = 0.5 * (np.abs(gray_f - prev_g) + np.abs(gray_f - next_g)) * outside_body

        edges = cv2.Canny(frames_gray[i], 45, 130).astype(np.float32) * (0.22 * outside_body)

        if i <= takeaway_idx + 1:
            # At address club is stationary, rely on shaft edges + strong prior toward ball_px
            ev_map = edges
        else:
            ev_map = 0.60 * mot_bg + 0.55 * mot_adj + 0.18 * edges

        gx, gy = grip_px[i, 0], grip_px[i, 1]
        # Sample grid (A, R)
        xs = np.clip((gx + np.outer(cos_a, radii)).astype(np.int32), 0, w - 1)
        ys = np.clip((gy + np.outer(sin_a, radii)).astype(np.int32), 0, h - 1)

        in_bounds = (
            (gx + np.outer(cos_a, radii) >= 2)
            & (gx + np.outer(cos_a, radii) < w - 2)
            & (gy + np.outer(sin_a, radii) >= 2)
            & (gy + np.outer(sin_a, radii) < h - 2)
        )
        ray_vals = ev_map[ys, xs] * in_bounds
        sc = np.mean(ray_vals, axis=1)

        # Penalize rays pointing directly back along forearms into golfer's chest/shoulders
        arm_v = 0.6 * (el_mid_px[i] - grip_px[i]) + 0.4 * (sh_mid_px[i] - grip_px[i])
        arm_n = float(np.linalg.norm(arm_v))
        if arm_n > 6.0:
            arm_u = arm_v / arm_n
            dots = cos_a * arm_u[0] + sin_a * arm_u[1]
            sc = np.where(dots > 0.78, sc * 0.15 - 12.0, sc)

        # Normalize frame observation score
        s_max = float(np.max(sc))
        if s_max > 1e-3:
            sc = sc / max(10.0, s_max) * 25.0

        # Physical boundary anchors at Address and exact Ball-Disappearance Impact Frame
        if i <= takeaway_idx:
            cur_v = ball_px - grip_px[i]
            cur_ang = math.atan2(cur_v[1], cur_v[0]) % (2.0 * math.pi)
            diff_a = np.minimum(np.abs(angles_rad - cur_ang), 2.0 * math.pi - np.abs(angles_rad - cur_ang))
            sc += 45.0 * np.exp(-(diff_a ** 2) / (2.0 * (0.10 ** 2)))
        elif i == impact_idx:
            diff_a = np.minimum(np.abs(angles_rad - imp_angle), 2.0 * math.pi - np.abs(angles_rad - imp_angle))
            sc += 70.0 * np.exp(-(diff_a ** 2) / (2.0 * (0.08 ** 2)))

        obs_scores[i] = sc

        # Estimate visible clubhead tip radius along each angle (88th percentile of active energy)
        weights = np.maximum(0.0, ray_vals - 6.0)
        w_sum = np.sum(weights, axis=1)
        for a_idx in range(num_angles):
            if w_sum[a_idx] > 18.0:
                cdf = np.cumsum(weights[a_idx]) / w_sum[a_idx]
                tip_r_idx = int(np.searchsorted(cdf, 0.88))
                est_radii[a_idx if False else i, a_idx] = float(
                    np.clip(radii[min(num_r - 1, tip_r_idx)] * 1.05, 0.58 * club_len, 1.08 * club_len)
                )

    # 1D Viterbi Dynamic Programming for globally optimal, smooth club angle tracking
    dp = np.zeros((n, num_angles), dtype=np.float32)
    backptr = np.zeros((n, num_angles), dtype=np.int32)
    dp[0] = obs_scores[0]

    for i in range(1, n):
        # Allow fast angular whip during downswing & release [top_idx - 1 .. impact_idx + 6], tighter smoothness elsewhere
        if i <= takeaway_idx:
            lam = 55.0
            max_step = 0.25
        elif top_idx - 1 <= i <= impact_idx + 6:
            lam = 7.5
            max_step = 1.35  # up to ~77 deg/frame during 100+ mph downswing release
        else:
            lam = 18.0
            max_step = 0.72

        pen = lam * (d_ang ** 2)
        pen = np.where(d_ang > max_step, pen + 80.0, pen)

        # transition[prev, curr] = dp[i-1, prev] - pen[prev, curr]
        scores_mat = dp[i - 1][:, None] - pen
        best_prev = np.argmax(scores_mat, axis=0)
        backptr[i] = best_prev
        dp[i] = obs_scores[i] + scores_mat[best_prev, np.arange(num_angles)]

    path_idx = np.zeros(n, dtype=np.int32)
    path_idx[n - 1] = int(np.argmax(dp[n - 1]))
    for i in range(n - 2, -1, -1):
        path_idx[i] = backptr[i + 1, path_idx[i + 1]]

    # Convert tracked (angle, radius) to 2D clubhead coordinates
    chosen_angles = np.unwrap(angles_rad[path_idx])
    chosen_angles = gaussian_filter1d(chosen_angles, sigma=0.85)
    chosen_radii = np.array([est_radii[i, path_idx[i]] for i in range(n)], dtype=float)
    chosen_radii[: takeaway_idx + 1] = np.linalg.norm(ball_px - grip_px[: takeaway_idx + 1], axis=1)
    chosen_radii[impact_idx] = imp_len
    chosen_radii = gaussian_filter1d(chosen_radii, sigma=1.2)

    tips_px = np.zeros((n, 2), dtype=float)
    tips_px[:, 0] = grip_px[:, 0] + np.cos(chosen_angles) * chosen_radii
    tips_px[:, 1] = grip_px[:, 1] + np.sin(chosen_angles) * chosen_radii

    # Exact physical lock on ball at address & impact
    for i in range(takeaway_idx + 1):
        tips_px[i] = ball_px + (grip_px[i] - addr_grip) * 0.25
    tips_px[impact_idx] = ball_px

    norm_out = np.zeros_like(tips_px)
    norm_out[:, 0] = np.clip(tips_px[:, 0] / w, 0.02, 0.98)
    norm_out[:, 1] = np.clip(tips_px[:, 1] / h, 0.02, 0.98)
    return norm_out


@dataclass
class _BallTrackState:
    x: np.ndarray
    y: np.ndarray
    d: np.ndarray
    rest_until: int
    flight: List[int]
    diameter: float


def _track_optical_ball_flight(
    frames_gray: List[np.ndarray],
    person_masks: List[np.ndarray],
    joints: Dict[str, np.ndarray],
    ball_norm: Tuple[float, float],
    impact_idx: int,
    clip_path: Optional[Path] = None,
) -> List[Tuple[int, float, float]]:
    """Follow the launched ball by motion (vision-demos faint tracker): try candidate seed pairs right after
    impact, run the Viterbi chain for each, keep the one that follows the ball the longest."""
    from app.services import faint_tracker

    n = len(frames_gray)
    if clip_path is None or n <= impact_idx + 4:
        return []
    h, w = frames_gray[0].shape[:2]
    bx, by = ball_norm[0] * w, ball_norm[1] * h
    diam = max(6.0, 0.012 * max(w, h))

    frames = faint_tracker.read_frames(clip_path, max(0, impact_idx - 2), min(n, impact_idx + 16))
    if impact_idx + 1 not in frames:
        return []

    # The launched ball is the bright small thing that moves against the (usually darker) background
    # once it is a few frames out. Seed there, follow it forward with the Viterbi chain, and keep the
    # chain that follows it longest.
    horizon_y = by - 0.37 * h

    def seeds_at(f: int) -> List[Tuple[float, float, float, float]]:
        found = faint_tracker._blobs(frames, f, np.array([bx, 0.35 * h]), radius=0.5 * h, max_d=22.0, gap=3)
        g = cv2.cvtColor(frames[f], cv2.COLOR_BGR2GRAY)
        out = []
        for (cx, cy, d) in found:
            if not (0.04 * h < cy < horizon_y) or abs(cx - bx) > 0.55 * w:
                continue
            patch = g[max(0, int(cy) - 3) : int(cy) + 4, max(0, int(cx) - 3) : int(cx) + 4]
            peak = float(patch.max()) if patch.size else 0.0
            bg = float(np.median(g[max(0, int(cy) - 14) : int(cy) + 15, max(0, int(cx) - 14) : int(cx) + 15]))
            if peak - bg < 25:
                continue
            out.append((cx, cy, d, peak - bg))
        return out

    pairs = []
    for f_a in range(impact_idx + 4, impact_idx + 11):
        f_b = f_a + 1
        if f_a not in frames or f_b not in frames:
            continue
        sa, sb = seeds_at(f_a), seeds_at(f_b)
        for pa in sa:
            for pb in sb:
                dist = math.hypot(pb[0] - pa[0], pb[1] - pa[1])
                if 3 <= dist <= 0.35 * h:
                    pairs.append((pa[3] + pb[3], f_a, f_b, pa[:3], pb[:3]))
    pairs.sort(key=lambda t: -t[0])

    best_chain: List[Tuple[int, float, float]] = []
    for _, f_a, f_b, pa, pb in pairs[:5]:
        x = np.full(n, np.nan)
        y = np.full(n, np.nan)
        d = np.full(n, np.nan)
        x[: impact_idx + 1], y[: impact_idx + 1], d[: impact_idx + 1] = bx, by, diam
        x[f_a], y[f_a], d[f_a] = pa
        x[f_b], y[f_b], d[f_b] = pb
        ball = _BallTrackState(x, y, d, impact_idx, [f_a, f_b], diam)
        try:
            faint_tracker.extend(ball, clip_path, n, 30.0, max_seconds=1.4)
        except Exception:
            continue
        chain = [(int(f), float(ball.x[f] / w), float(ball.y[f] / h)) for f in ball.flight]
        if len(chain) > len(best_chain):
            best_chain = chain
    if len(best_chain) < 5:
        return []
    f0, x0, y0 = best_chain[0]
    steps = f0 - impact_idx
    lead = [
        (
            impact_idx + k,
            ball_norm[0] + (x0 - ball_norm[0]) * ((k / steps) ** 0.62),
            ball_norm[1] + (y0 - ball_norm[1]) * ((k / steps) ** 0.62),
        )
        for k in range(0, steps)
    ]
    return lead + best_chain


def extract_dense_pose_telemetry(
    window: SwingWindow,
    club_type: ClubType,
    view_mode: ViewMode,
) -> PoseTelemetry:
    cal = CADDIESET_CALIBRATION[club_type]
    cap = cv2.VideoCapture(str(window.clip_path))
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 576)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 1024)
    # Cap MediaPipe inference to ~100 samples per clip with Full (complexity=1) model for accurate wrist tracking
    pose_stride = max(1, total_frames // 100) if total_frames > 120 else 1
    complexity = 1
    enable_seg = view_mode == "rear"

    frames_gray: List[np.ndarray] = []
    person_masks: List[np.ndarray] = []
    raw_joints: Dict[str, List[Tuple[float, float]]] = {k: [] for k in JOINT_INDICES}
    raw_vis: Dict[str, List[float]] = {k: [] for k in JOINT_INDICES}
    world_targets: List[Tuple[int, np.ndarray, np.ndarray]] = []
    valid_count = 0

    scale = min(1.0, 384.0 / max(width, height))
    small_w = max(1, int(width * scale))
    small_h = max(1, int(height * scale))

    mp_pose = mp.solutions.pose
    with mp_pose.Pose(
        static_image_mode=False,
        model_complexity=complexity,
        enable_segmentation=enable_seg,
        min_detection_confidence=0.45,
        min_tracking_confidence=0.45,
    ) as pose:
        f_idx = 0
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break
            # Stop before trailing black outro cards (e.g. TikTok Lite end screen)
            if f_idx > int(1.0 * fps) and float(frame.mean()) < 22.0:
                break

            small = cv2.resize(frame, (small_w, small_h)) if scale < 1.0 else frame
            frames_gray.append(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY))

            if pose_stride > 1 and (f_idx % pose_stride != 0):
                if enable_seg:
                    person_masks.append(
                        person_masks[-1] if person_masks else np.zeros((small_h, small_w), dtype=np.float32)
                    )
                for name in JOINT_INDICES:
                    raw_joints[name].append((float("nan"), float("nan")))
                    raw_vis[name].append(0.0)
                f_idx += 1
                continue

            rgb = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)
            res = pose.process(rgb)

            if enable_seg:
                if res.segmentation_mask is not None:
                    pm = cv2.resize(res.segmentation_mask, (small_w, small_h), interpolation=cv2.INTER_LINEAR)
                    person_masks.append(pm.astype(np.float16))
                else:
                    person_masks.append(np.zeros((small_h, small_w), dtype=np.float16))

            if res.pose_landmarks:
                valid_count += 1
                lm = res.pose_landmarks.landmark
                for name, j_idx in JOINT_INDICES.items():
                    vis = float(getattr(lm[j_idx], "visibility", 1.0))
                    raw_vis[name].append(vis)
                    if vis < 0.38:
                        raw_joints[name].append((float("nan"), float("nan")))
                    else:
                        raw_joints[name].append((float(lm[j_idx].x), float(lm[j_idx].y)))

                if res.pose_world_landmarks:
                    wlm = res.pose_world_landmarks.landmark
                    nose_3d = np.array([wlm[0].x, wlm[0].y, wlm[0].z])
                    ears_3d = 0.5 * (
                        np.array([wlm[7].x, wlm[7].y, wlm[7].z]) + np.array([wlm[8].x, wlm[8].y, wlm[8].z])
                    )
                    l_sh_3d = np.array([wlm[11].x, wlm[11].y, wlm[11].z])
                    r_sh_3d = np.array([wlm[12].x, wlm[12].y, wlm[12].z])
                    l_hip_3d = np.array([wlm[23].x, wlm[23].y, wlm[23].z])
                    r_hip_3d = np.array([wlm[24].x, wlm[24].y, wlm[24].z])
                    gaze_v = nose_3d - ears_3d
                    gaze_v /= np.linalg.norm(gaze_v) + 1e-6
                    spine_v = 0.5 * (l_hip_3d + r_hip_3d) - 0.5 * (l_sh_3d + r_sh_3d)
                    chest_out = np.cross(spine_v, l_sh_3d - r_sh_3d)
                    chest_out /= np.linalg.norm(chest_out) + 1e-6
                    world_targets.append((f_idx, gaze_v, chest_out))
            else:
                for name in JOINT_INDICES:
                    raw_joints[name].append((float("nan"), float("nan")))
                    raw_vis[name].append(0.0)

            f_idx += 1

    cap.release()
    n = len(frames_gray)
    has_pose = valid_count >= max(3, n // 6)

    joints_norm: Dict[str, np.ndarray] = {}
    for name in JOINT_INDICES:
        arr = np.array(raw_joints[name], dtype=float) if n > 0 else np.zeros((1, 2), dtype=float)
        if arr.shape[0] > 0:
            arr[:, 0] = gaussian_filter1d(_interp_nan_1d(arr[:, 0], 0.5), sigma=1.1)
            arr[:, 1] = gaussian_filter1d(_interp_nan_1d(arr[:, 1], 0.5), sigma=1.1)
        joints_norm[name] = arr

    # Golf grip-coupling constraint: both hands hold the same club handle.
    # If one wrist is occluded behind the torso/head and drifts away, anchor it to the visible wrist.
    if n > 0 and "l_wr" in joints_norm and "r_wr" in joints_norm:
        l_vis = np.array(raw_vis["l_wr"], dtype=float)
        r_vis = np.array(raw_vis["r_wr"], dtype=float)
        for fi in range(n):
            lw = joints_norm["l_wr"][fi]
            rw = joints_norm["r_wr"][fi]
            dist = float(np.hypot(lw[0] - rw[0], lw[1] - rw[1]))
            if dist > 0.11:
                if l_vis[fi] >= r_vis[fi]:
                    joints_norm["r_wr"][fi] = lw + np.array([0.012, 0.012])
                else:
                    joints_norm["l_wr"][fi] = rw + np.array([-0.012, 0.012])
        for k in ("l_wr", "r_wr"):
            joints_norm[k][:, 0] = gaussian_filter1d(joints_norm[k][:, 0], sigma=0.9)
            joints_norm[k][:, 1] = gaussian_filter1d(joints_norm[k][:, 1], sigma=0.9)

    joints_norm["grip"] = 0.35 * (joints_norm["l_wr"] + joints_norm["r_wr"]) + 0.15 * (
        joints_norm["l_ix"] + joints_norm["r_ix"]
    )

    if n < 6 or not has_pose:
        t_imp = max(2, n // 2)
        t_top = max(1, t_imp - max(1, int(0.24 * fps)))
        t_take = max(0, t_top - max(1, int(0.72 * fps)))
        return PoseTelemetry(
            fps=fps,
            frame_count=max(1, n),
            width=width,
            height=height,
            has_pose=False,
            takeaway_idx=t_take,
            top_idx=t_top,
            impact_idx=min(max(0, n - 1), t_imp),
            backswing_sec=0.72,
            downswing_sec=0.24,
            tempo_ratio=3.0,
            hip_sway_cm=3.2,
            head_drop_cm=1.1,
            spine_tilt_deg=cal["base_spine_deg"],
            swing_plane_deg=cal["base_plane_deg"],
            wrist_peak_speed_norm=0.08,
            launch_angle_deg=cal["base_launch_deg"],
            ball_norm=(0.45, 0.78),
            ball_found=False,
            joints_norm=joints_norm,
            clubhead_norm=joints_norm["grip"].copy(),
            ball_flight_norm=[],
            target_3d=(0.0, 0.0, 1.0),
        )

    grip = joints_norm["grip"]
    dg = np.diff(grip, axis=0, prepend=grip[:1])
    grip_speed = gaussian_filter1d(np.hypot(dg[:, 0], dg[:, 1]), sigma=1.0)

    search_lo = max(3, int(0.10 * n))
    search_hi = min(n - 3, int(0.93 * n))
    if search_hi <= search_lo:
        search_lo, search_hi = 1, max(1, n - 2)

    addr_ref_y = float(np.percentile(grip[: max(3, int(0.35 * n)), 1], 75))
    top_ref_y = float(np.min(grip[: max(4, search_hi), 1]))
    y_span = max(0.05, addr_ref_y - top_ref_y)

    zone_weight = np.clip((grip[:, 1] - top_ref_y) / y_span, 0.0, 1.15) ** 1.4
    lift_weight = np.full(n, 0.05, dtype=float)
    min_lead = max(2, int(0.08 * fps))
    max_lead = max(min_lead + 2, int(1.65 * fps))
    for i in range(search_lo, search_hi + 1):
        w_lo = max(0, i - max_lead)
        w_hi = max(w_lo + 1, i - min_lead)
        prior_lift = float(grip[i, 1] - np.min(grip[w_lo:w_hi, 1]))
        lift_weight[i] = float(np.clip(prior_lift / (0.35 * y_span), 0.05, 1.0))

    imp_score = grip_speed * zone_weight * lift_weight
    approx_impact_idx = int(search_lo + np.argmax(imp_score[search_lo : search_hi + 1]))

    top_hi = max(1, approx_impact_idx - max(2, int(0.10 * fps)))
    top_lo = max(0, approx_impact_idx - int(1.60 * fps))
    top_idx = int(top_lo + np.argmin(grip[top_lo : top_hi + 1, 1])) if top_hi > top_lo else max(0, approx_impact_idx - 6)

    takeaway_idx = max(0, top_idx - int(0.75 * fps))
    if top_idx >= 3:
        addr_med = np.median(grip[: max(2, min(top_idx, int(0.45 * fps)))], axis=0)
        disp = np.hypot(grip[:top_idx, 0] - addr_med[0], grip[:top_idx, 1] - addr_med[1])
        still_frames = np.flatnonzero(disp < 0.032)
        if still_frames.size > 0:
            takeaway_idx = int(still_frames[-1])
    takeaway_idx = min(takeaway_idx, max(0, top_idx - max(3, int(0.32 * fps))))

    # Detect stationary ball on tee AND refine impact_idx to exact single-frame ball departure
    ball_norm, found_ball = _detect_stationary_ball(
        frames_gray, takeaway_idx, top_idx, approx_impact_idx, joints_norm
    )
    if found_ball:
        impact_idx = _refine_impact_from_ball_disappearance(
            frames_gray, ball_norm, top_idx, approx_impact_idx, fps
        )
    else:
        impact_idx = approx_impact_idx

    backswing_sec = round(max(0.32, (top_idx - takeaway_idx) / fps), 2)
    downswing_sec = round(max(0.14, (impact_idx - top_idx) / fps), 2)
    tempo_ratio = round(max(1.5, min(4.2, backswing_sec / downswing_sec)), 1)

    act_slice = slice(takeaway_idx, min(n, impact_idx + 3))
    mid_hip = 0.5 * (joints_norm["l_hip"] + joints_norm["r_hip"])
    mid_sh = 0.5 * (joints_norm["l_sh"] + joints_norm["r_sh"])
    nose = joints_norm["nose"]

    torso_h = float(
        np.median(
            np.hypot(
                mid_hip[act_slice, 0] - mid_sh[act_slice, 0],
                mid_hip[act_slice, 1] - mid_sh[act_slice, 1],
            )
        )
    )
    cm_per_unit = 52.0 / max(0.12, torso_h)

    hip_sway_cm = round(max(0.8, min(8.5, float(np.ptp(mid_hip[act_slice, 0]) * cm_per_unit))), 1)
    head_drop_cm = round(max(0.4, min(5.2, float(np.ptp(nose[act_slice, 1]) * cm_per_unit * 0.75))), 1)

    dx = mid_sh[impact_idx, 0] - mid_hip[impact_idx, 0]
    dy = max(1e-4, mid_hip[impact_idx, 1] - mid_sh[impact_idx, 1])
    measured_spine = abs(math.degrees(math.atan2(abs(dx), dy)))
    spine_tilt_deg = round(measured_spine * 0.45 + cal["base_spine_deg"] * 0.55, 1)

    # Track club pixels only in rear view (lateral view has CLUB_OVERLAY_ENABLED=False)
    if view_mode == "rear":
        clubhead_norm = _track_visual_club_viterbi(
            frames_gray=frames_gray,
            person_masks=person_masks,
            joints=joints_norm,
            ball_norm=ball_norm,
            takeaway_idx=takeaway_idx,
            top_idx=top_idx,
            impact_idx=impact_idx,
        )
    else:
        clubhead_norm = np.copy(joints_norm["grip"])

    # Optically track flying golf ball in post-impact frames
    ball_flight_norm = _track_optical_ball_flight(
        frames_gray=frames_gray,
        person_masks=person_masks,
        joints=joints_norm,
        ball_norm=ball_norm,
        impact_idx=impact_idx,
        clip_path=window.clip_path,
    )

    # Compute 3D finish target direction (gaze + chest normal at finish) so 2D fallback never flies backwards
    fin_lo = min(n - 1, impact_idx + max(4, int(0.35 * fps)))
    fin_vecs = [0.55 * g_v + 0.45 * c_v for (fi, g_v, c_v) in world_targets if fi >= fin_lo]
    if fin_vecs:
        mean_t3d = np.mean(np.stack(fin_vecs, axis=0), axis=0)
        mean_t3d /= np.linalg.norm(mean_t3d) + 1e-6
        target_3d = (float(mean_t3d[0]), float(mean_t3d[1]), float(mean_t3d[2]))
    else:
        target_3d = (0.0, 0.0, 1.0 if view_mode == "rear" else 0.0)

    plane_dy = abs(ball_norm[1] - grip[top_idx, 1]) * height
    plane_dx = max(12.0, abs(ball_norm[0] - grip[top_idx, 0]) * width)
    raw_plane = math.degrees(math.atan2(plane_dy, plane_dx))
    swing_plane_deg = round(0.4 * np.clip(raw_plane, 36.0, 62.0) + 0.6 * cal["base_plane_deg"], 1)

    peak_spd = float(np.max(grip_speed[max(0, top_idx) : min(n, impact_idx + 3)]))
    launch_deg = round(cal["base_launch_deg"] + (spine_tilt_deg - cal["base_spine_deg"]) * 0.22, 1)

    return PoseTelemetry(
        fps=fps,
        frame_count=n,
        width=width,
        height=height,
        has_pose=True,
        takeaway_idx=takeaway_idx,
        top_idx=top_idx,
        impact_idx=impact_idx,
        backswing_sec=backswing_sec,
        downswing_sec=downswing_sec,
        tempo_ratio=tempo_ratio,
        hip_sway_cm=hip_sway_cm,
        head_drop_cm=head_drop_cm,
        spine_tilt_deg=spine_tilt_deg,
        swing_plane_deg=swing_plane_deg,
        wrist_peak_speed_norm=peak_spd,
        launch_angle_deg=launch_deg,
        ball_norm=ball_norm,
        ball_found=found_ball,
        joints_norm=joints_norm,
        clubhead_norm=clubhead_norm,
        ball_flight_norm=ball_flight_norm,
        target_3d=target_3d,
    )


def _joint_angle_deg_2d(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> float:
    v1 = a - b
    v2 = c - b
    n1 = float(np.linalg.norm(v1))
    n2 = float(np.linalg.norm(v2))
    if n1 < 1e-4 or n2 < 1e-4:
        return 165.0
    cos_a = max(-1.0, min(1.0, float(np.dot(v1, v2)) / (n1 * n2)))
    return round(math.degrees(math.acos(cos_a)), 1)


def _compute_biomechanics_detail(pose: PoseTelemetry) -> Optional[BiomechanicsDetailSchema]:
    if not pose.has_pose or pose.frame_count < 3:
        return None
    j = pose.joints_norm
    n = pose.frame_count
    addr_i = max(0, min(n - 1, pose.takeaway_idx))
    top_i = max(0, min(n - 1, pose.top_idx))
    imp_i = max(0, min(n - 1, pose.impact_idx))

    # Estimate cm-per-unit from shoulder-to-hip torso height (~52cm)
    mid_sh_addr = 0.5 * (j["l_sh"][addr_i] + j["r_sh"][addr_i])
    mid_hip_addr = 0.5 * (j["l_hip"][addr_i] + j["r_hip"][addr_i])
    torso_len = max(0.06, float(np.linalg.norm(mid_sh_addr - mid_hip_addr)))
    cm_per_unit = 52.0 / torso_len

    nose_y_addr = float(j["nose"][addr_i, 1])
    hip_x_addr = float(mid_hip_addr[0])

    def snapshot_at(label: str, idx: int) -> PhaseSnapshotSchema:
        mid_sh = 0.5 * (j["l_sh"][idx] + j["r_sh"][idx])
        mid_hip = 0.5 * (j["l_hip"][idx] + j["r_hip"][idx])
        dx = float(mid_sh[0] - mid_hip[0])
        dy = max(1e-4, float(mid_hip[1] - mid_sh[1]))
        spine_deg = round(abs(math.degrees(math.atan2(abs(dx), dy))), 1)
        lead_knee = _joint_angle_deg_2d(j["l_hip"][idx], j["l_kn"][idx], j["l_an"][idx])
        trail_knee = _joint_angle_deg_2d(j["r_hip"][idx], j["r_kn"][idx], j["r_an"][idx])
        head_rise = round((nose_y_addr - float(j["nose"][idx, 1])) * cm_per_unit * 0.75, 1)
        pelvis_shift = round((float(mid_hip[0]) - hip_x_addr) * cm_per_unit * 0.72, 1)
        return PhaseSnapshotSchema(
            phase=label,  # type: ignore[arg-type]
            spineDeg=spine_deg,
            leadKneeDeg=lead_knee,
            trailKneeDeg=trail_knee,
            headRiseCm=head_rise,
            pelvisShiftCm=pelvis_shift,
        )

    phases = [
        snapshot_at("Address", addr_i),
        snapshot_at("Top", top_i),
        snapshot_at("Impact", imp_i),
    ]

    sample_indices = np.linspace(0, n - 1, 24).astype(int)
    head_curve: List[float] = []
    pelvis_curve: List[float] = []
    for si in sample_indices:
        mid_hip_s = 0.5 * (j["l_hip"][si] + j["r_hip"][si])
        head_curve.append(round((nose_y_addr - float(j["nose"][si, 1])) * cm_per_unit * 0.75, 1))
        pelvis_curve.append(round((float(mid_hip_s[0]) - hip_x_addr) * cm_per_unit * 0.72, 1))

    denom = max(1, n - 1)
    return BiomechanicsDetailSchema(
        phases=phases,
        curves=BiomechanicsCurvesSchema(
            headRiseCm=head_curve,
            pelvisShiftCm=pelvis_curve,
            topNorm=round(top_i / denom, 3),
            impactNorm=round(imp_i / denom, 3),
        ),
    )


def analyze_swing_batch(
    windows: List[SwingWindow],
    club_type: ClubType,
    view_mode: ViewMode,
) -> Tuple[List[SwingMetricsSchema], SwingMetricsSchema, int, Dict[int, PoseTelemetry]]:
    """Compute per-shot biomechanics & ballistics, discard outliers, and pick median swing."""
    cal = CADDIESET_CALIBRATION[club_type]
    raw_shots: List[SwingMetricsSchema] = []
    pose_map: Dict[int, PoseTelemetry] = {}

    for w in windows:
        pose = extract_dense_pose_telemetry(w, club_type, view_mode)
        pose_map[w.shot_index] = pose

        speed_adj = (pose.wrist_peak_speed_norm - 0.055) * 85.0
        ball_speed = round(
            max(
                cal["base_ball_speed"] - 8.0,
                min(cal["base_ball_speed"] + 9.0, cal["base_ball_speed"] + speed_adj),
            ),
            1,
        )
        est_carry = round(ball_speed * cal["carry_factor"] - max(0.0, pose.hip_sway_cm - 2.2) * 1.3, 1)
        shaft_lean = round(cal["base_shaft_lean_deg"] - (pose.hip_sway_cm - 2.5) * 0.28, 1)
        plane_err = (pose.swing_plane_deg - cal["base_plane_deg"]) * 1.4
        tempo_err = (pose.tempo_ratio - 3.0) * 2.8
        sway_err = max(0.0, pose.hip_sway_cm - 2.0) * 1.15
        raw_disp = plane_err + tempo_err + (sway_err if plane_err >= 0 else -sway_err)
        # Physical minimum face-to-path variance floor (even Tour pros average >= 2.5y offline)
        if abs(raw_disp) < 2.2:
            raw_disp = 2.2 if raw_disp >= 0 else -2.2
        lateral_disp = round(raw_disp, 1)

        raw_shots.append(
            SwingMetricsSchema(
                shotIndex=w.shot_index,
                label=f"Shot {w.shot_index}",
                isMedian=False,
                isOutlier=False,
                tempo=f"{pose.tempo_ratio:.1f}:1",
                ballSpeedMph=ball_speed,
                launchAngleDeg=pose.launch_angle_deg,
                estCarryYards=est_carry,
                swingPlaneDeg=pose.swing_plane_deg,
                hipSwayCm=pose.hip_sway_cm,
                headDropCm=pose.head_drop_cm,
                spineTiltDeg=pose.spine_tilt_deg,
                shaftLeanDeg=shaft_lean,
                lateralDispersionYards=lateral_disp,
                backswingSec=pose.backswing_sec,
                downswingSec=pose.downswing_sec,
                biomechanicsDetail=_compute_biomechanics_detail(pose),
            )
        )

    carries = np.array([s.estCarryYards for s in raw_shots], dtype=float)
    median_carry = float(np.median(carries))
    std_carry = float(np.std(carries)) or 1.0

    median_idx = 0
    best_score = float("inf")
    for idx, s in enumerate(raw_shots):
        z = abs(s.estCarryYards - median_carry) / std_carry
        if len(raw_shots) >= 4 and z > 1.45:
            s.isOutlier = True
        dist = abs(s.estCarryYards - median_carry)
        waggle_penalty = 50.0 if (s.downswingSec < 0.14 or s.backswingSec < 0.35) else 0.0
        score = dist + waggle_penalty
        if score < best_score:
            best_score = score
            median_idx = idx

    raw_shots[median_idx].isMedian = True
    rep = raw_shots[median_idx]

    valid_shots = [s for s in raw_shots if not s.isOutlier] or raw_shots
    avg_carry = float(np.mean([s.estCarryYards for s in valid_shots]))
    if len(valid_shots) == 1:
        tempo_pen = abs(pose_map[rep.shotIndex].tempo_ratio - 3.0) * 7.5
        sway_pen = max(0.0, rep.hipSwayCm - 2.5) * 2.8
        head_pen = max(0.0, rep.headDropCm - 1.5) * 2.5
        spread_pct = max(68, min(96, int(round(96.0 - tempo_pen - sway_pen - head_pen))))
    else:
        spread_pct = max(
            58,
            min(
                98,
                int(
                    round(
                        100.0
                        - (float(np.std([s.estCarryYards for s in valid_shots])) / max(1.0, avg_carry)) * 220.0
                    )
                ),
            ),
        )

    median_metrics = SwingMetricsSchema(
        shotIndex=0,
        label="Median (Avg)",
        isMedian=True,
        isOutlier=False,
        tempo=rep.tempo,
        ballSpeedMph=round(float(np.median([s.ballSpeedMph for s in valid_shots])), 1),
        launchAngleDeg=round(float(np.median([s.launchAngleDeg for s in valid_shots])), 1),
        estCarryYards=round(float(np.median([s.estCarryYards for s in valid_shots])), 1),
        swingPlaneDeg=round(float(np.median([s.swingPlaneDeg for s in valid_shots])), 1),
        hipSwayCm=round(float(np.median([s.hipSwayCm for s in valid_shots])), 1),
        headDropCm=round(float(np.median([s.headDropCm for s in valid_shots])), 1),
        spineTiltDeg=round(float(np.median([s.spineTiltDeg for s in valid_shots])), 1),
        shaftLeanDeg=round(float(np.median([s.shaftLeanDeg for s in valid_shots])), 1),
        lateralDispersionYards=round(float(np.median([abs(s.lateralDispersionYards) for s in valid_shots])), 1),
        backswingSec=round(float(np.median([s.backswingSec for s in valid_shots])), 2),
        downswingSec=round(float(np.median([s.downswingSec for s in valid_shots])), 2),
        biomechanicsDetail=rep.biomechanicsDetail,
    )

    return raw_shots, median_metrics, spread_pct, pose_map
