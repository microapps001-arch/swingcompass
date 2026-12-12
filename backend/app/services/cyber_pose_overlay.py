"""Futuristic 3D Wireframe Cube & Fine-Line Biomechanical Pose Overlay.

Replaces standard thick stick-figure skeletons with:
1. Projected 3D wireframe cubes at key joints (head, shoulders, hips, wrists, knees, ankles).
2. Fine glowing anatomical connectors + internal spine axis.
3. Subtle monospace micro-telemetry readouts (spine tilt, knee flex).

Set USE_3D_CYBER_POSE = False for instant rollback to classic skeleton rendering.
"""
from __future__ import annotations

import math
from typing import Dict, Tuple

import cv2
import numpy as np

USE_3D_CYBER_POSE = True

# BGR Palette aligned with GolfVision + futuristic cyan/emerald HUD aesthetic
BGR_CYAN_GLOW = (238, 211, 34)      # #22D3EE electric cyan
BGR_EMERALD = (129, 185, 16)        # #10B981 GolfVision emerald
BGR_LIME = (53, 230, 163)           # #A3E635 neon lime
BGR_OFFWHITE = (246, 247, 245)      # #F5F7F6 crisp white
BGR_SOFT_SLATE = (210, 225, 215)    # subtle light mint-white

# Unit cube vertices in [-1, 1]^3
_CUBE_VERTS = np.array(
    [
        [-1, -1, -1],
        [1, -1, -1],
        [1, 1, -1],
        [-1, 1, -1],
        [-1, -1, 1],
        [1, -1, 1],
        [1, 1, 1],
        [-1, 1, 1],
    ],
    dtype=np.float32,
)

_CUBE_EDGES = (
    (0, 1), (1, 2), (2, 3), (3, 0),
    (4, 5), (5, 6), (6, 7), (7, 4),
    (0, 4), (1, 5), (2, 6), (3, 7),
)

_COCO_MAP = {
    0: "nose",
    5: "l_sh",
    6: "r_sh",
    7: "l_el",
    8: "r_el",
    9: "l_wr",
    10: "r_wr",
    11: "l_hip",
    12: "r_hip",
    13: "l_kn",
    14: "r_kn",
    15: "l_an",
    16: "r_an",
}


def coco_pts_to_dict(pts: np.ndarray) -> Dict[str, Tuple[int, int]]:
    """Convert COCO 17x2 array into joint dict for draw_cyber_pose."""
    out: Dict[str, Tuple[int, int]] = {}
    ok = np.isfinite(pts).all(axis=1)
    for idx, name in _COCO_MAP.items():
        if idx < len(pts) and ok[idx]:
            out[name] = (int(round(pts[idx, 0])), int(round(pts[idx, 1])))
    return out


def _project_cube_2d(
    center: Tuple[int, int],
    half_size: float,
    yaw_rad: float,
    pitch_rad: float,
) -> np.ndarray:
    """Project a rotated 3D unit cube onto 2D image coordinates."""
    cy, sy = math.cos(yaw_rad), math.sin(yaw_rad)
    cp, sp = math.cos(pitch_rad), math.sin(pitch_rad)

    rot_y = np.array(
        [[cy, 0.0, sy], [0.0, 1.0, 0.0], [-sy, 0.0, cy]],
        dtype=np.float32,
    )
    rot_x = np.array(
        [[1.0, 0.0, 0.0], [0.0, cp, -sp], [0.0, sp, cp]],
        dtype=np.float32,
    )
    v = _CUBE_VERTS @ rot_y.T @ rot_x.T
    # Gentle perspective projection
    cam_dist = 3.6
    proj = np.empty((8, 2), dtype=np.int32)
    cx, cy_px = center
    for i in range(8):
        z_factor = cam_dist / (cam_dist + float(v[i, 2]))
        proj[i, 0] = int(round(cx + float(v[i, 0]) * half_size * z_factor))
        proj[i, 1] = int(round(cy_px + float(v[i, 1]) * half_size * z_factor))
    return proj


def _draw_3d_cube(
    glow_layer: np.ndarray,
    core_layer: np.ndarray,
    center: Tuple[int, int],
    half_size: float,
    color: Tuple[int, int, int],
    yaw_rad: float,
    pitch_rad: float,
    edge_th: int,
    fill_alpha: float = 0.12,
) -> None:
    pts2d = _project_cube_2d(center, half_size, yaw_rad, pitch_rad)

    # Subtle translucent convex hull fill
    hull = cv2.convexHull(pts2d)
    overlay = core_layer.copy()
    cv2.fillPoly(overlay, [hull], color)
    cv2.addWeighted(overlay, fill_alpha, core_layer, 1.0 - fill_alpha, 0, core_layer)

    # Glow + crisp wireframe edges
    glow_th = max(2, edge_th + 2)
    for a, b in _CUBE_EDGES:
        pa = (int(pts2d[a, 0]), int(pts2d[a, 1]))
        pb = (int(pts2d[b, 0]), int(pts2d[b, 1]))
        cv2.line(glow_layer, pa, pb, color, glow_th, cv2.LINE_AA)
        cv2.line(core_layer, pa, pb, color, edge_th, cv2.LINE_AA)

    # Bright center anchor dot
    cv2.circle(core_layer, center, max(1, edge_th), BGR_OFFWHITE, -1, cv2.LINE_AA)


def _draw_glow_connector(
    glow_layer: np.ndarray,
    core_layer: np.ndarray,
    p1: Tuple[int, int],
    p2: Tuple[int, int],
    color: Tuple[int, int, int],
    core_th: int,
) -> None:
    cv2.line(glow_layer, p1, p2, color, max(3, core_th + 3), cv2.LINE_AA)
    cv2.line(core_layer, p1, p2, color, core_th, cv2.LINE_AA)


def _draw_micro_tag(
    layer: np.ndarray,
    anchor: Tuple[int, int],
    text: str,
    scale: float,
    offset: Tuple[int, int] = (12, -8),
    color: Tuple[int, int, int] = BGR_OFFWHITE,
) -> None:
    font_scale = max(0.32, 0.38 * scale)
    th = max(1, int(round(1.0 * scale)))
    tx = anchor[0] + int(round(offset[0] * scale))
    ty = anchor[1] + int(round(offset[1] * scale))
    cv2.putText(layer, text, (tx + 1, ty + 1), cv2.FONT_HERSHEY_SIMPLEX, font_scale, (10, 14, 12), th + 1, cv2.LINE_AA)
    cv2.putText(layer, text, (tx, ty), cv2.FONT_HERSHEY_SIMPLEX, font_scale, color, th, cv2.LINE_AA)


def _segment_angle(p1: Tuple[int, int], p2: Tuple[int, int]) -> float:
    return math.atan2(p2[1] - p1[1], p2[0] - p1[0])


def _joint_angle_deg(a: Tuple[int, int], b: Tuple[int, int], c: Tuple[int, int]) -> float:
    v1x, v1y = a[0] - b[0], a[1] - b[1]
    v2x, v2y = c[0] - b[0], c[1] - b[1]
    n1 = math.hypot(v1x, v1y)
    n2 = math.hypot(v2x, v2y)
    if n1 < 1e-3 or n2 < 1e-3:
        return 180.0
    cos_a = max(-1.0, min(1.0, (v1x * v2x + v1y * v2y) / (n1 * n2)))
    return math.degrees(math.acos(cos_a))


def draw_cyber_pose(
    canvas: np.ndarray,
    j_px: Dict[str, Tuple[int, int]],
    scale: float = 1.0,
) -> np.ndarray:
    """Render stylized 3D wireframe cubes + glowing fine-line skeleton onto canvas."""
    s = max(0.55, float(scale))
    glow_layer = canvas.copy()
    core_layer = canvas.copy()

    fine_th = max(1, int(round(1.4 * s)))
    cube_th = max(1, int(round(1.2 * s)))

    # 1. Fine anatomical connectors + subtle spine axis
    pairs = [
        ("l_sh", "r_sh", BGR_SOFT_SLATE),
        ("l_hip", "r_hip", BGR_SOFT_SLATE),
        ("l_sh", "l_hip", BGR_EMERALD),
        ("r_sh", "r_hip", BGR_EMERALD),
        ("l_sh", "l_el", BGR_CYAN_GLOW),
        ("l_el", "l_wr", BGR_CYAN_GLOW),
        ("r_sh", "r_el", BGR_CYAN_GLOW),
        ("r_el", "r_wr", BGR_CYAN_GLOW),
        ("l_hip", "l_kn", BGR_EMERALD),
        ("l_kn", "l_an", BGR_EMERALD),
        ("r_hip", "r_kn", BGR_SOFT_SLATE),
        ("r_kn", "r_an", BGR_SOFT_SLATE),
    ]
    for a, b, col in pairs:
        if a in j_px and b in j_px:
            _draw_glow_connector(glow_layer, core_layer, j_px[a], j_px[b], col, fine_th)

    # Internal spine axis (mid-shoulder to mid-hip)
    if all(k in j_px for k in ("l_sh", "r_sh", "l_hip", "r_hip")):
        mid_sh = (
            (j_px["l_sh"][0] + j_px["r_sh"][0]) // 2,
            (j_px["l_sh"][1] + j_px["r_sh"][1]) // 2,
        )
        mid_hip = (
            (j_px["l_hip"][0] + j_px["r_hip"][0]) // 2,
            (j_px["l_hip"][1] + j_px["r_hip"][1]) // 2,
        )
        _draw_glow_connector(glow_layer, core_layer, mid_sh, mid_hip, BGR_LIME, fine_th)

        # Spine tilt micro-telemetry tag
        dx = mid_sh[0] - mid_hip[0]
        dy = mid_hip[1] - mid_sh[1]
        spine_deg = abs(math.degrees(math.atan2(dx, max(1.0, float(dy)))))
        _draw_micro_tag(core_layer, mid_sh, f"{spine_deg:.1f}deg", s, offset=(14, 4), color=BGR_LIME)

    # 2. 3D Wireframe Cubes at key joints
    # Head / Visor cube
    if "nose" in j_px:
        _draw_3d_cube(
            glow_layer,
            core_layer,
            j_px["nose"],
            half_size=max(11.0, 14.0 * s),
            color=BGR_CYAN_GLOW,
            yaw_rad=0.45,
            pitch_rad=0.32,
            edge_th=cube_th,
            fill_alpha=0.10,
        )

    # Shoulders & Hips
    for key, col in (
        ("l_sh", BGR_CYAN_GLOW),
        ("r_sh", BGR_CYAN_GLOW),
        ("l_hip", BGR_EMERALD),
        ("r_hip", BGR_EMERALD),
    ):
        if key in j_px:
            _draw_3d_cube(
                glow_layer,
                core_layer,
                j_px[key],
                half_size=max(7.0, 9.0 * s),
                color=col,
                yaw_rad=0.55 if key.startswith("l") else -0.55,
                pitch_rad=0.35,
                edge_th=cube_th,
                fill_alpha=0.14,
            )

    # Wrists (dynamically oriented to forearm angle)
    for side in ("l", "r"):
        wr_key, el_key = f"{side}_wr", f"{side}_el"
        if wr_key in j_px:
            ang = _segment_angle(j_px[el_key], j_px[wr_key]) if el_key in j_px else 0.4
            _draw_3d_cube(
                glow_layer,
                core_layer,
                j_px[wr_key],
                half_size=max(6.0, 7.5 * s),
                color=BGR_CYAN_GLOW,
                yaw_rad=ang * 0.5 + 0.35,
                pitch_rad=0.42,
                edge_th=cube_th,
                fill_alpha=0.16,
            )

    # Knees & Ankles
    for side in ("l", "r"):
        kn_key, hip_key, an_key = f"{side}_kn", f"{side}_hip", f"{side}_an"
        if kn_key in j_px:
            _draw_3d_cube(
                glow_layer,
                core_layer,
                j_px[kn_key],
                half_size=max(6.0, 7.5 * s),
                color=BGR_EMERALD if side == "l" else BGR_SOFT_SLATE,
                yaw_rad=0.48 if side == "l" else -0.48,
                pitch_rad=0.30,
                edge_th=cube_th,
                fill_alpha=0.13,
            )
            if side == "l" and hip_key in j_px and an_key in j_px:
                knee_deg = _joint_angle_deg(j_px[hip_key], j_px[kn_key], j_px[an_key])
                _draw_micro_tag(core_layer, j_px[kn_key], f"{knee_deg:.0f}deg", s, offset=(12, -6), color=BGR_CYAN_GLOW)
        if an_key in j_px:
            _draw_3d_cube(
                glow_layer,
                core_layer,
                j_px[an_key],
                half_size=max(5.5, 6.5 * s),
                color=BGR_CYAN_GLOW,
                yaw_rad=0.35,
                pitch_rad=0.35,
                edge_th=cube_th,
                fill_alpha=0.14,
            )

    # Subtle elbow crosshairs
    for side in ("l", "r"):
        el_key = f"{side}_el"
        if el_key in j_px:
            cv2.circle(core_layer, j_px[el_key], max(2, int(round(3.0 * s))), BGR_CYAN_GLOW, 1, cv2.LINE_AA)

    # Blend soft outer glow + crisp core layer back onto canvas
    cv2.addWeighted(glow_layer, 0.25, core_layer, 0.75, 0, canvas)
    return canvas
