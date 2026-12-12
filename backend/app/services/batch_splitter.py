from dataclasses import dataclass
from pathlib import Path
import subprocess
import tempfile
from typing import List

import cv2
import librosa
import mediapipe as mp
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import find_peaks


@dataclass
class SwingWindow:
    shot_index: int
    start_sec: float
    impact_sec: float
    end_sec: float
    clip_path: Path


def _high_freq_audio_envelope(video_path: Path, target_times: np.ndarray) -> np.ndarray:
    """Extract high-frequency percussive audio envelope (>2.2kHz) to isolate club-ball impact clicks from music."""
    out = np.zeros_like(target_times, dtype=float)
    try:
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=True) as tmp_wav:
            cmd = [
                "ffmpeg",
                "-y",
                "-i",
                str(video_path),
                "-vn",
                "-ac",
                "1",
                "-ar",
                "22050",
                tmp_wav.name,
            ]
            proc = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=20)
            if proc.returncode != 0:
                return out

            y, sr = librosa.load(tmp_wav.name, sr=22050)
            if y.size < 1024:
                return out

            # Isolate percussive transients and focus on >2200 Hz impact click band
            _, y_perc = librosa.effects.hpss(y, margin=2.0)
            stft = np.abs(librosa.stft(y_perc, n_fft=1024, hop_length=256))
            freqs = librosa.fft_frequencies(sr=sr, n_fft=1024)
            hf_band = stft[freqs >= 2200.0, :]
            if hf_band.size == 0:
                return out

            env = np.mean(hf_band, axis=0)
            env_times = librosa.frames_to_time(np.arange(len(env)), sr=sr, hop_length=256)
            interp = np.interp(target_times, env_times, env, left=0.0, right=0.0)
            p99 = float(np.percentile(interp, 99)) if interp.size > 0 else 0.0
            if p99 > 1e-6:
                out = np.clip(interp / p99, 0.0, 1.5)
    except Exception:
        pass
    return out


def _detect_kinematic_impacts(video_path: Path, duration_sec: float, fps: float) -> List[float]:
    """Detect genuine golf swings (1 to 5+) using MediaPipe wrist kinematics fused with percussive audio."""
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        return []

    sample_fps = 15.0
    step = max(1, int(round(fps / sample_fps)))

    times: List[float] = []
    wrist_pts: List[tuple[float, float]] = []
    hip_ys: List[float] = []
    pose_valid: List[bool] = []

    mp_pose = mp.solutions.pose
    with mp_pose.Pose(
        static_image_mode=False,
        model_complexity=0,
        min_detection_confidence=0.4,
        min_tracking_confidence=0.4,
    ) as pose:
        idx = 0
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break
            if idx % step != 0:
                idx += 1
                continue

            h, w = frame.shape[:2]
            scale = 320.0 / max(h, w)
            small = cv2.resize(frame, (max(1, int(w * scale)), max(1, int(h * scale))))
            rgb = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)
            res = pose.process(rgb)

            t = idx / fps
            # Ignore black outro/intro frames (e.g. TikTok end cards)
            if float(small.mean()) < 24.0:
                idx += 1
                continue
            times.append(t)
            if res.pose_landmarks:
                lm = res.pose_landmarks.landmark
                wx = 0.5 * (lm[15].x + lm[16].x)
                wy = 0.5 * (lm[15].y + lm[16].y)
                hy = 0.5 * (lm[23].y + lm[24].y)
                wrist_pts.append((wx, wy))
                hip_ys.append(hy)
                pose_valid.append(True)
            else:
                wrist_pts.append(wrist_pts[-1] if wrist_pts else (0.5, 0.5))
                hip_ys.append(hip_ys[-1] if hip_ys else 0.6)
                pose_valid.append(False)

            idx += 1

    cap.release()

    if sum(pose_valid) < 6 or len(times) < 6:
        return []

    t_arr = np.array(times, dtype=float)
    pts = np.array(wrist_pts, dtype=float)
    hips = np.array(hip_ys, dtype=float)

    dt = np.maximum(1e-3, np.diff(t_arr, prepend=t_arr[0] - (1.0 / sample_fps)))
    vx = np.diff(pts[:, 0], prepend=pts[0, 0]) / dt
    vy = np.diff(pts[:, 1], prepend=pts[0, 1]) / dt
    speed = np.hypot(vx, vy)
    smooth_speed = gaussian_filter1d(speed, sigma=1.1)

    max_spd = float(np.max(smooth_speed)) if smooth_speed.size > 0 else 0.0
    if max_spd < 0.22:
        return []

    norm_speed = smooth_speed / max_spd
    audio_env = _high_freq_audio_envelope(video_path, t_arr)
    combined = 0.80 * norm_speed + 0.20 * audio_env

    eff_dt = float(np.median(np.diff(t_arr))) if len(t_arr) > 1 else (1.0 / sample_fps)
    min_dist_samples = max(2, int(round(3.0 / eff_dt)))

    peaks, _ = find_peaks(
        combined,
        height=0.48,
        prominence=0.28,
        distance=min_dist_samples,
    )

    valid_impacts: List[float] = []
    for p in peaks:
        t_imp = float(t_arr[p])
        if t_imp < 0.45 or t_imp > duration_sec - 0.35:
            continue
        # Require real swing hand speed (reject slow walking/waggling) + hands rising above hip height
        if float(smooth_speed[p]) < max(0.28, 0.42 * max_spd):
            continue
        win_mask = (t_arr >= t_imp - 1.4) & (t_arr <= t_imp + 1.4)
        min_wy = float(np.min(pts[win_mask, 1]))
        med_hy = float(np.median(hips[win_mask]))
        if min_wy <= med_hy + 0.04:
            valid_impacts.append(round(t_imp, 2))

    # If the clip is <= 11.5s, it holds at most 1 full golf swing
    if duration_sec <= 11.5 and len(valid_impacts) > 1:
        best_p = max(peaks, key=lambda p: float(combined[p]))
        return [round(float(t_arr[best_p]), 2)]

    return valid_impacts[:5]


def split_batch_video(video_path: Path, out_dir: Path) -> List[SwingWindow]:
    """Split an uploaded golf video into 1 to 5 genuine swing clips centered around impact."""
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise ValueError(f"Could not open video file: {video_path.name}")

    fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
    frame_count = float(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    duration_sec = float(frame_count / fps) if fps > 0 and frame_count > 0 else 8.0

    # Trim trailing black outro cards (e.g., TikTok Lite end screen)
    if frame_count > 10:
        last_valid_frame = int(frame_count) - 1
        for check_f in range(int(frame_count) - 1, max(0, int(frame_count) - int(4.0 * fps)), -2):
            cap.set(cv2.CAP_PROP_POS_FRAMES, check_f)
            ok, frm = cap.read()
            if ok and float(frm.mean()) >= 24.0:
                last_valid_frame = check_f
                break
        duration_sec = min(duration_sec, max(1.5, (last_valid_frame + 1) / fps))
    cap.release()

    impact_times = _detect_kinematic_impacts(video_path, duration_sec, fps)

    if not impact_times:
        # Fallback to 1 single centered swing window if no kinematic peaks were isolated
        impact_times = [round(duration_sec * 0.48, 2)]

    windows: List[SwingWindow] = []
    for idx, impact_t in enumerate(impact_times[:5], start=1):
        # Capture complete Address -> Backswing -> Impact -> Follow-Through (~3.3s window)
        pre_sec = 1.75
        post_sec = 1.55
        if idx > 1:
            prev_imp = impact_times[idx - 2]
            pre_sec = min(pre_sec, max(0.9, (impact_t - prev_imp) * 0.48))
        if idx < len(impact_times):
            next_imp = impact_times[idx]
            post_sec = min(post_sec, max(0.8, (next_imp - impact_t) * 0.46))

        start_t = max(0.0, impact_t - pre_sec)
        end_t = min(duration_sec, impact_t + post_sec)
        if end_t - start_t < 1.2:
            end_t = min(duration_sec, start_t + 2.0)

        clip_path = out_dir / f"shot_{idx}_raw.mp4"
        cmd = [
            "ffmpeg",
            "-y",
            "-ss",
            f"{start_t:.2f}",
            "-to",
            f"{end_t:.2f}",
            "-i",
            str(video_path),
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-pix_fmt",
            "yuv420p",
            "-an",
            str(clip_path),
        ]
        proc = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
        if proc.returncode != 0 or not clip_path.exists():
            clip_path = video_path
            start_t = 0.0

        windows.append(
            SwingWindow(
                shot_index=idx,
                start_sec=start_t,
                impact_sec=max(0.2, impact_t - start_t),
                end_sec=end_t,
                clip_path=clip_path,
            )
        )

    return windows


def extract_primary_swing_window(video_path: Path, out_dir: Path, shot_index: int) -> SwingWindow:
    """Use the full uploaded clip without trimming so the complete swing is always preserved."""
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise ValueError(f"Could not open video file: {video_path.name}")

    fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
    frame_count = float(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    duration_sec = float(frame_count / fps) if fps > 0 and frame_count > 0 else 5.0
    cap.release()

    impacts = _detect_kinematic_impacts(video_path, duration_sec, fps)
    impact_t = impacts[-1] if impacts else round(duration_sec * 0.55, 2)

    return SwingWindow(
        shot_index=shot_index,
        start_sec=0.0,
        impact_sec=max(0.2, impact_t),
        end_sec=duration_sec,
        clip_path=video_path,
    )
