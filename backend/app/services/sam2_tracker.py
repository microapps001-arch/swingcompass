from functools import lru_cache
import math
from pathlib import Path
import tempfile
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np
import torch


CHECKPOINT_PATH = Path(__file__).resolve().parents[2] / "checkpoints" / "sam2.1_hiera_tiny.pt"
MODEL_CFG = "configs/sam2.1/sam2.1_hiera_t.yaml"


@lru_cache(maxsize=1)
def _get_sam2_predictor():
    from sam2.build_sam import build_sam2_video_predictor

    device = "mps" if torch.backends.mps.is_available() else "cpu"
    return build_sam2_video_predictor(MODEL_CFG, str(CHECKPOINT_PATH), device=device)


def _find_shaft_points_near_grip(
    frame_bgr: np.ndarray,
    gx: float,
    gy: float,
    bx: float,
    by: float,
) -> np.ndarray:
    """Locate 3 points directly on the real golf shaft line originating from the grip."""
    h, w = frame_bgr.shape[:2]
    gray = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2GRAY)
    r = int(max(80, min(max(w, h) * 0.5, math.hypot(bx - gx, by - gy) * 1.3)))
    x0, y0 = max(0, int(gx - r)), max(0, int(gy - r))
    x1, y1 = min(w, int(gx + r)), min(h, int(gy + r))

    roi = gray[y0:y1, x0:x1]
    if roi.size > 0:
        edges = cv2.Canny(cv2.GaussianBlur(roi, (3, 3), 0), 40, 120)
        lines = cv2.HoughLinesP(
            edges,
            rho=1.0,
            theta=np.pi / 180.0,
            threshold=22,
            minLineLength=max(25, int(r * 0.25)),
            maxLineGap=14,
        )
        if lines is not None:
            best_seg = None
            best_score = -1.0
            grip_pt = np.array([gx, gy], dtype=float)
            for ln in lines[:, 0, :]:
                p1 = np.array([ln[0] + x0, ln[1] + y0], dtype=float)
                p2 = np.array([ln[2] + x0, ln[3] + y0], dtype=float)
                seg = p2 - p1
                seg_len = float(np.linalg.norm(seg))
                if seg_len < 20.0:
                    continue
                u = seg / seg_len
                # Perpendicular distance from grip to line
                perp = abs((gx - p1[0]) * (-u[1]) + (gy - p1[1]) * u[0])
                if perp > 18.0:
                    continue
                d1, d2 = float(np.linalg.norm(p1 - grip_pt)), float(np.linalg.norm(p2 - grip_pt))
                near_pt, far_pt = (p1, p2) if d1 < d2 else (p2, p1)
                if min(d1, d2) > r * 0.55:
                    continue
                # Prefer downward-pointing shaft lines in address pose
                if far_pt[1] <= gy - 10.0:
                    continue
                score = seg_len * (1.0 - perp / 22.0)
                if score > best_score:
                    best_score = score
                    best_seg = (near_pt, far_pt)

            if best_seg is not None:
                p_near, p_far = best_seg
                return np.array(
                    [
                        p_near + 0.25 * (p_far - p_near),
                        p_near + 0.55 * (p_far - p_near),
                        p_near + 0.85 * (p_far - p_near),
                    ],
                    dtype=np.float32,
                )

    # Geometric fallback along grip -> ball
    return np.array(
        [
            [gx + 0.30 * (bx - gx), gy + 0.30 * (by - gy)],
            [gx + 0.55 * (bx - gx), gy + 0.55 * (by - gy)],
            [gx + 0.78 * (bx - gx), gy + 0.78 * (by - gy)],
        ],
        dtype=np.float32,
    )


def segment_club_and_ball_sam2(
    clip_path: Path,
    grip_px: np.ndarray,
    ball_px: Tuple[float, float],
    takeaway_idx: int,
    impact_idx: Optional[int] = None,
) -> Tuple[Dict[int, List[dict]], Dict[int, List[dict]]]:
    """
    Run local SAM 2.1 (sam2.1_hiera_tiny) video predictor on a swing clip.
    Starts at frame 0 (address) so track_ball & track_club always have opening frames.
    """
    if not CHECKPOINT_PATH.exists():
        raise FileNotFoundError(f"SAM 2.1 checkpoint not found at {CHECKPOINT_PATH}")

    predictor = _get_sam2_predictor()

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = Path(tmpdir)
        cap = cv2.VideoCapture(str(clip_path))
        n_frames = 0
        w, h = 576, 1024
        first_frame = None
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break
            if n_frames == 0:
                h, w = frame.shape[:2]
                first_frame = frame.copy()
            cv2.imwrite(str(tmp_path / f"{n_frames:05d}.jpg"), frame, [int(cv2.IMWRITE_JPEG_QUALITY), 90])
            n_frames += 1
        cap.release()

        if n_frames == 0 or first_frame is None:
            return {}, {}

        # Always annotate frame 0 (address) and track through impact + 12 frames
        ann_frame = 0
        end_frame = min(n_frames - 1, (impact_idx + 24) if impact_idx is not None else (n_frames - 1))
        max_track = max(15, end_frame + 1)

        gx, gy = float(grip_px[ann_frame, 0]), float(grip_px[ann_frame, 1])
        bx, by = float(ball_px[0]), float(ball_px[1])

        shaft_pts = _find_shaft_points_near_grip(first_frame, gx, gy, bx, by)
        club_points = np.vstack([shaft_pts, np.array([[gx, gy], [bx, by]], dtype=np.float32)])
        club_labels = np.array([1, 1, 1, 0, 0], dtype=np.int32)

        club_dets: Dict[int, List[dict]] = {}
        ball_dets: Dict[int, List[dict]] = {}

        device = "mps" if torch.backends.mps.is_available() else "cpu"
        ctx = torch.autocast(device_type="mps", dtype=torch.float16) if device == "mps" else torch.inference_mode()
        with torch.inference_mode(), ctx:
            state = predictor.init_state(
                video_path=str(tmp_path),
                offload_video_to_cpu=False,
                async_loading_frames=False,
            )

            # Object 1: Golf club
            predictor.add_new_points_or_box(
                inference_state=state,
                frame_idx=ann_frame,
                obj_id=1,
                points=club_points,
                labels=club_labels,
            )

            # Object 2: Golf ball on tee
            predictor.add_new_points_or_box(
                inference_state=state,
                frame_idx=ann_frame,
                obj_id=2,
                points=np.array([[bx, by]], dtype=np.float32),
                labels=np.array([1], dtype=np.int32),
            )

            for out_frame_idx, out_obj_ids, out_mask_logits in predictor.propagate_in_video(
                state,
                start_frame_idx=ann_frame,
                max_frame_num_to_track=max_track,
            ):
                for i, obj_id in enumerate(out_obj_ids):
                    mask = (out_mask_logits[i] > 0.0).cpu().numpy().squeeze()
                    if mask.shape != (h, w):
                        mask = cv2.resize(mask.astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST).astype(bool)
                    if not mask.any():
                        continue
                    ys, xs = np.nonzero(mask)
                    box = (float(xs.min()), float(ys.min()), float(xs.max()), float(ys.max()))
                    det = {"track": f"sam2:{int(obj_id)}", "score": 0.95, "mask": mask.astype(np.uint8), "box": box}
                    if int(obj_id) == 1:
                        club_dets.setdefault(int(out_frame_idx), []).append(det)
                    elif int(obj_id) == 2:
                        ball_dets.setdefault(int(out_frame_idx), []).append(det)

        return club_dets, ball_dets
