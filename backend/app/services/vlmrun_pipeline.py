import math
from pathlib import Path
import sys
from typing import Optional

import cv2
import numpy as np

from app.config import settings
from app.schemas.analysis import ClubType, SwingMetricsSchema
from app.services.vision_pipeline import CADDIESET_CALIBRATION, PoseTelemetry


def _render_lateral_biomechanics_video(
    clip_path: Path,
    kp: np.ndarray,
    pose_local: PoseTelemetry,
    swing,
    out_video_path: Path,
    out_keyframe_path: Path,
    fps: float,
    width: int,
    height: int,
    slow_factor: int = 3,
) -> None:
    """Render clean 3x slow-mo Face-On / Lateral biomechanics video using ViTPose keypoints."""
    engine_dir = Path(__file__).resolve().parent / "golf_engine"
    if str(engine_dir) not in sys.path:
        sys.path.insert(0, str(engine_dir))

    import config as cfg  # type: ignore
    from src import render as golf_render, video as golf_video  # type: ignore
    from src.text import resolve_font  # type: ignore

    cap = cv2.VideoCapture(str(clip_path))
    frames = []
    while cap.isOpened():
        ok, img = cap.read()
        if not ok:
            break
        frames.append(img)
    cap.release()

    if not frames:
        return

    n = min(len(frames), len(kp))
    scale = width / 720.0
    thick = max(2, int(cfg.LINE_THICKNESS * scale))
    radius = max(2, int(cfg.POINT_RADIUS * scale))
    font = resolve_font(cfg.PANEL_FONT, cfg.PANEL_FONT_INDEX)
    bar = golf_render.Timeline(width, height, swing, n, font, bottom=0)

    # Reference landmarks anchored at takeaway/address
    ref_i = max(0, min(n - 1, swing.takeaway))
    nose_ref = kp[ref_i, 0]
    sh_ref = 0.5 * (kp[ref_i, 5] + kp[ref_i, 6])
    hip_ref = 0.5 * (kp[ref_i, 11] + kp[ref_i, 12])
    torso_px = float(np.hypot(*(sh_ref - hip_ref))) if np.isfinite(sh_ref).all() and np.isfinite(hip_ref).all() else 200.0
    cm_per_px = 52.0 / max(40.0, torso_px)
    head_rad = max(16, int(24 * scale))

    # Pick lead hip (whichever hip is closer to target/ball side)
    l_hip_x, r_hip_x = kp[ref_i, 11, 0], kp[ref_i, 12, 0]
    ball_x = pose_local.ball_norm[0] * width
    lead_hip_idx = 11 if abs(l_hip_x - ball_x) <= abs(r_hip_x - ball_x) else 12
    lead_hip_ref_x = float(kp[ref_i, lead_hip_idx, 0]) if np.isfinite(kp[ref_i, lead_hip_idx, 0]) else float(hip_ref[0])

    # Wrist speed (mph-scaled proxy) for live HUD
    grip = 0.5 * (kp[:, 9] + kp[:, 10])

    def draw_lateral_frame(img: np.ndarray, f_float: float, slow: Optional[int]) -> None:
        fi = int(round(min(max(0.0, f_float), n - 1)))
        pts = kp[fi]

        # 1. Compute live head & hip sway metrics (drawn cleanly in the telemetry card, no clutter lines on player)
        if np.isfinite(pts[lead_hip_idx]).all():
            hip_shift_cm = abs(float(pts[lead_hip_idx, 0]) - lead_hip_ref_x) * cm_per_px
        else:
            hip_shift_cm = pose_local.hip_sway_cm

        # 2. Spine tilt line (mid-hip -> mid-shoulder)
        spine_deg = pose_local.spine_tilt_deg
        if np.isfinite(pts[5]).all() and np.isfinite(pts[6]).all() and np.isfinite(pts[11]).all() and np.isfinite(pts[12]).all():
            m_sh = 0.5 * (pts[5] + pts[6])
            m_hp = 0.5 * (pts[11] + pts[12])
            cv2.line(img, (int(m_hp[0]), int(m_hp[1])), (int(m_sh[0]), int(m_sh[1])), (53, 230, 163), max(2, thick), cv2.LINE_AA)
            dx = abs(float(m_sh[0] - m_hp[0]))
            dy = max(1.0, float(m_hp[1] - m_sh[1]))
            spine_deg = abs(math.degrees(math.atan2(dx, dy)))

        # 3. ViTPose skeleton
        golf_render._draw_skeleton(img, pts, colors=cfg.SKELETON_COLORS, thick=thick, radius=radius)

        # 4. Live Biomechanics Telemetry Pill (top-left, clear of top badges & pause button)
        pad = int(18 * scale)
        card_w = int(210 * scale)
        card_h = int(124 * scale)
        cx0 = pad
        cx1 = cx0 + card_w
        cy0 = int(68 * scale)
        cy1 = cy0 + card_h
        golf_render._rounded_card(img, cx0, cy0, cx1, cy1, int(16 * scale), 0.72)

        head_cm = (
            float(np.hypot(*(pts[0] - nose_ref))) * cm_per_px
            if np.isfinite(nose_ref).all() and np.isfinite(pts[0]).all()
            else pose_local.head_drop_cm
        )
        rows = [
            ("SPINE", f"{spine_deg:.1f} deg", "#3ee66b"),
            ("HIP SWAY", f"{hip_shift_cm:.1f} cm", "#ff922b" if hip_shift_cm > 3.5 else "#f2f4f7"),
            ("HEAD", f"{head_cm:.1f} cm", "#ff922b" if head_cm > 3.5 else "#f2f4f7"),
        ]
        items = []
        for idx_r, (lbl, val, col) in enumerate(rows):
            ry = cy0 + int((26 + idx_r * 36) * scale)
            items.append((lbl, (cx0 + int(14 * scale), ry), 20 * scale, "#8b9199", "lm"))
            items.append((val, (cx1 - int(14 * scale), ry), 22 * scale, col, "rm"))
        golf_render._text(img, items, font)

        # Bottom timeline is rendered as a collapsible interactive HUD in the frontend UI

    # Build schedule: normal pass + 3x slow-mo replay
    schedule: list[tuple[float, Optional[int]]] = [(float(f), None) for f in range(n)]
    if slow_factor > 1:
        a = max(0, int(swing.takeaway - 0.1 * fps))
        b = min(n - 1, int(swing.finish))
        if b > a:
            schedule += [(a + i / slow_factor, slow_factor) for i in range((b - a) * slow_factor + 1)]

    out_video_path.parent.mkdir(parents=True, exist_ok=True)
    out_keyframe_path.parent.mkdir(parents=True, exist_ok=True)
    raw_mp4 = out_video_path.with_name(f"{out_video_path.stem}_tmp.mp4")

    writer = cv2.VideoWriter(str(raw_mp4), cv2.VideoWriter_fourcc(*"mp4v"), fps, (width, height))
    for f_float, slow in schedule:
        img = frames[int(round(min(f_float, n - 1)))].copy()
        draw_lateral_frame(img, f_float, slow)
        writer.write(img)
    writer.release()

    golf_video.encode_h264(raw_mp4, out_video_path, crf=cfg.OUTPUT_CRF)
    raw_mp4.unlink(missing_ok=True)

    # Save representative impact poster frame
    imp_i = max(0, min(n - 1, int(round(swing.impact))))
    poster = frames[imp_i].copy()
    draw_lateral_frame(poster, float(imp_i), None)
    cv2.imwrite(str(out_keyframe_path), poster)


def run_hybrid_sam2_golf_engine(
    clip_path: Path,
    pose_local: PoseTelemetry,
    out_video_path: Path,
    out_keyframe_path: Path,
    shot_index: int,
    club_type: ClubType,
    view_mode: str = "rear",
) -> Optional[SwingMetricsSchema]:
    """
    Hybrid Tour-Grade Pipeline:
    - Rear (Down-The-Line): ViTPose + Local SAM 2.1 (club & ball) + faint ball tracker + 3D flight.
    - Lateral (Face-On): ViTPose + real-time biomechanical telemetry (Spine Tilt, Hip Sway, Head Stability, Tempo).
    """
    engine_dir = Path(__file__).resolve().parent / "golf_engine"
    if str(engine_dir) not in sys.path:
        sys.path.insert(0, str(engine_dir))

    import config as cfg  # type: ignore
    from rich.console import Console
    from src import camera, faint, flight, models, render, swing as swing_mod, video  # type: ignore

    console = Console(quiet=True)
    cfg.CREDIT = []
    cfg.CREDIT_GOLFER = None
    cfg.SLOWMO_FACTOR = 3

    info = video.inspect(clip_path)
    n = info.n_frames

    # 1. Pose: ViTPose via VLM Run if key is set, else fallback to MediaPipe pose_local
    kp = None
    if settings.vlmrun_api_key:
        try:
            posed = models.pose_clip(settings.vlmrun_api_key, clip_path, info, cfg, console)
            kp = swing_mod.keypoints(posed["by_index"], n, info.width, info.height)
        except Exception:
            kp = None

    if kp is None or not np.isfinite(kp).any():
        kp = np.full((n, 17, 2), np.nan)
        mp_to_coco = {
            "nose": 0, "l_sh": 5, "r_sh": 6, "l_el": 7, "r_el": 8,
            "l_wr": 9, "r_wr": 10, "l_hip": 11, "r_hip": 12,
            "l_kn": 13, "r_kn": 14, "l_an": 15, "r_an": 16,
        }
        for mp_k, coco_i in mp_to_coco.items():
            if mp_k in pose_local.joints_norm:
                arr = pose_local.joints_norm[mp_k][:n]
                kp[: len(arr), coco_i, 0] = arr[:, 0] * info.width
                kp[: len(arr), coco_i, 1] = arr[:, 1] * info.height

    torso = swing_mod.torso_length(kp)
    grip = swing_mod.hands(kp)
    cal = CADDIESET_CALIBRATION[club_type]

    # Lateral (Face-On) Biomechanics Path
    if view_mode != "rear":
        swing = swing_mod.Swing(
            takeaway=pose_local.takeaway_idx,
            top=pose_local.top_idx,
            impact=float(pose_local.impact_idx),
            finish=min(n - 1, pose_local.impact_idx + max(8, int(0.45 * info.fps))),
            fps=info.fps,
        )
        _render_lateral_biomechanics_video(
            clip_path=clip_path,
            kp=kp,
            pose_local=pose_local,
            swing=swing,
            out_video_path=out_video_path,
            out_keyframe_path=out_keyframe_path,
            fps=info.fps,
            width=info.width,
            height=info.height,
            slow_factor=3,
        )
        tempo_val = swing.tempo if np.isfinite(swing.tempo) else pose_local.tempo_ratio
        back_s = round(float(swing.backswing_s), 2)
        down_s = round(float(swing.downswing_s), 2)
        speed_adj = (pose_local.wrist_peak_speed_norm - 0.055) * 85.0
        ball_speed = round(
            max(cal["base_ball_speed"] - 8.0, min(cal["base_ball_speed"] + 9.0, cal["base_ball_speed"] + speed_adj)),
            1,
        )
        carry_yd = round(ball_speed * cal["carry_factor"] - max(0.0, pose_local.hip_sway_cm - 2.2) * 1.3, 1)

        return SwingMetricsSchema(
            shotIndex=shot_index,
            label=f"Shot {shot_index}",
            isMedian=False,
            isOutlier=False,
            tempo=f"{tempo_val:.1f}:1",
            ballSpeedMph=ball_speed,
            launchAngleDeg=cal["base_launch_deg"],
            estCarryYards=carry_yd,
            swingPlaneDeg=pose_local.swing_plane_deg,
            hipSwayCm=pose_local.hip_sway_cm,
            headDropCm=pose_local.head_drop_cm,
            spineTiltDeg=pose_local.spine_tilt_deg,
            shaftLeanDeg=cal["base_shaft_lean_deg"],
            lateralDispersionYards=0.0,
            backswingSec=back_s,
            downswingSec=down_s,
        )

    # Rear (Down-The-Line) Full Ballistics & Club Segmentation Path
    try:
        from app.services.sam2_tracker import segment_club_and_ball_sam2
    except ImportError:
        return None
    ball_px = (pose_local.ball_norm[0] * info.width, pose_local.ball_norm[1] * info.height)
    club_dets, ball_dets = segment_club_and_ball_sam2(
        clip_path=clip_path,
        grip_px=grip,
        ball_px=ball_px,
        takeaway_idx=pose_local.takeaway_idx,
        impact_idx=pose_local.impact_idx,
    )
    ball = swing_mod.track_ball(
        ball_dets,
        club_dets,
        n,
        torso,
        rest_move=cfg.BALL_REST_MOVE,
        flight_max_step=cfg.BALL_FLIGHT_MAX_STEP,
        max_size=cfg.BALL_MAX_SIZE,
    )

    sam_flight = len(ball.flight)
    if cfg.FAINT_SEARCH and ball.flight:
        faint.extend(ball, clip_path, n, info.fps, max_seconds=cfg.FAINT_MAX_SECONDS)

    if len(ball.flight) < 4 and pose_local.ball_flight_norm:
        bx0 = pose_local.ball_norm[0] * info.width
        by0 = pose_local.ball_norm[1] * info.height
        imp0 = min(n - 1, pose_local.impact_idx)
        ball.x[: imp0 + 1] = bx0
        ball.y[: imp0 + 1] = by0
        ball.d[: imp0 + 1] = max(6.0, 0.012 * max(info.width, info.height))
        ball.rest_until = imp0
        ball.impact = float(imp0)
        ball.diameter = float(ball.d[0])
        ball.flight = []
        for fi, fx, fy in pose_local.ball_flight_norm:
            if fi > imp0 and fi < n:
                ball.x[fi] = fx * info.width
                ball.y[fi] = fy * info.height
                ball.d[fi] = max(3.0, ball.diameter * 0.5)
                ball.flight.append(fi)
        sam_flight = min(2, len(ball.flight))
    elif ball.rest_until < 0:
        bx0 = pose_local.ball_norm[0] * info.width
        by0 = pose_local.ball_norm[1] * info.height
        imp0 = min(n - 1, pose_local.impact_idx)
        ball.x[: imp0 + 1] = bx0
        ball.y[: imp0 + 1] = by0
        ball.d[: imp0 + 1] = max(6.0, 0.012 * max(info.width, info.height))
        ball.rest_until = imp0
        ball.impact = float(imp0)
        ball.diameter = float(ball.d[0])

    frames_all = faint.read_frames(clip_path, 0, n)
    # Trim any trailing dark outro frames (e.g. TikTok end screen) from rendering
    while n > 15 and n - 1 in frames_all and float(frames_all[n - 1].mean()) < 24.0:
        n -= 1
    info = video.VideoInfo(path=info.path, width=info.width, height=info.height, fps=info.fps, n_frames=n)
    ref = max(0, min(n - 1, ball.rest_until)) if ball.rest_until >= 0 else 0
    moved = camera.drift(frames_all, ref) if frames_all else {}
    ball.drift = np.array([moved.get(f, np.zeros(2)) for f in range(n)])
    swing_mod.fit_flight(
        ball,
        width=info.width,
        height=info.height,
        fps=info.fps,
        extend_seconds=cfg.TRAJECTORY_EXTEND_SECONDS,
    )

    est = None
    if cfg.FLIGHT_ESTIMATE and ball.flight:
        focal = cfg.CAMERA_FOCAL_PX or (
            min(info.width, info.height) / 2 / np.tan(np.radians(cfg.CAMERA_SHORT_SIDE_FOV_DEG) / 2)
        )
        vp = camera.vertical_vanishing_y(frames_all[ref]) if ref in frames_all else None
        pitch = camera.pitch_from_vanishing(vp, cy=info.height / 2, focal=focal) if vp else None
        if pitch is None:
            pitch = cfg.CAMERA_PITCH_FALLBACK_DEG
        est = flight.estimate(
            ball,
            width=info.width,
            height=info.height,
            fps=info.fps,
            focal=focal,
            pitch_deg=pitch,
            drift=moved,
            sam_frames=ball.flight[:sam_flight],
        )
        if est is not None:
            swing_mod.use_flight_model(ball, est, fps=info.fps, extend_seconds=cfg.TRAJECTORY_EXTEND_SECONDS)

    club = swing_mod.track_club(club_dets, ball, grip, n, torso, max_hand_gap=cfg.CLUB_MAX_HAND_GAP)
    impact = ball.impact if np.isfinite(ball.impact) else float(pose_local.impact_idx)
    swing = swing_mod.phases(grip, club, impact, info.fps, torso)
    if not np.isfinite(swing.tempo) or swing.backswing_s <= 0.08 or swing.downswing_s <= 0.08:
        swing = swing_mod.Swing(
            takeaway=pose_local.takeaway_idx,
            top=pose_local.top_idx,
            impact=float(pose_local.impact_idx),
            finish=min(n - 1, pose_local.impact_idx + max(8, int(0.45 * info.fps))),
            fps=info.fps,
        )

    out_video_path.parent.mkdir(parents=True, exist_ok=True)
    out_keyframe_path.parent.mkdir(parents=True, exist_ok=True)
    raw_mp4 = out_video_path.with_name(f"{out_video_path.stem}_tmp.mp4")

    render.render(
        clip_path,
        info,
        kp=kp,
        club=club,
        ball=ball,
        swing=swing,
        dst=raw_mp4,
        cfg=cfg,
        console=console,
    )
    video.encode_h264(raw_mp4, out_video_path, crf=cfg.OUTPUT_CRF)
    raw_mp4.unlink(missing_ok=True)
    render.plot_swing(clip_path, info, kp=kp, club=club, ball=ball, swing=swing, dst=out_keyframe_path, cfg=cfg)

    tempo_val = swing.tempo if np.isfinite(swing.tempo) else pose_local.tempo_ratio
    back_s = round(float(swing.backswing_s) if np.isfinite(swing.backswing_s) else pose_local.backswing_sec, 2)
    down_s = round(float(swing.downswing_s) if np.isfinite(swing.downswing_s) else pose_local.downswing_sec, 2)

    if est is not None and (est["best"].speed * 2.237) >= 55.0 and (est["best"].carry_m * 1.0936) >= 40.0:
        b = est["best"]
        ball_speed = round(float(b.speed * 2.237), 1)
        launch_deg = round(float(b.launch_deg), 1)
        carry_yd = round(float(b.carry_m * 1.0936), 1)
        lateral_disp = round(float(b.side_deg * 0.8), 1)
    else:
        speed_adj = (pose_local.wrist_peak_speed_norm - 0.055) * 85.0
        ball_speed = round(
            max(cal["base_ball_speed"] - 8.0, min(cal["base_ball_speed"] + 9.0, cal["base_ball_speed"] + speed_adj)),
            1,
        )
        launch_deg = round(float(ball.launch_deg) if np.isfinite(ball.launch_deg) else cal["base_launch_deg"], 1)
        carry_yd = round(ball_speed * cal["carry_factor"], 1)
        lateral_disp = 0.0

    return SwingMetricsSchema(
        shotIndex=shot_index,
        label=f"Shot {shot_index}",
        isMedian=False,
        isOutlier=False,
        tempo=f"{tempo_val:.1f}:1",
        ballSpeedMph=ball_speed,
        launchAngleDeg=launch_deg,
        estCarryYards=carry_yd,
        swingPlaneDeg=pose_local.swing_plane_deg,
        hipSwayCm=pose_local.hip_sway_cm,
        headDropCm=pose_local.head_drop_cm,
        spineTiltDeg=pose_local.spine_tilt_deg,
        shaftLeanDeg=cal["base_shaft_lean_deg"],
        lateralDispersionYards=lateral_disp,
        backswingSec=back_s,
        downswingSec=down_s,
    )
