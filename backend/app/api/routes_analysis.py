import asyncio
from datetime import datetime, timezone
import time
from typing import List, Optional
import uuid
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import settings
from app.db.database import get_db
from app.db.models import BatchSessionModel, SwingModel
from app.schemas.analysis import BatchSessionSchema, ClubType, ViewMode
from app.services.batch_splitter import SwingWindow, extract_primary_swing_window, split_batch_video
from app.services.deepseek_coach import generate_coach_diagnosis
from app.services.overlay_renderer import render_slowmo_swing_video
from app.services.storage import storage_service
from app.services.vision_pipeline import analyze_swing_batch
from app.services.vlmrun_pipeline import run_hybrid_sam2_golf_engine

router = APIRouter(prefix="/api", tags=["analysis"])


@router.post("/analyze-batch", response_model=BatchSessionSchema)
async def analyze_batch(
    videos: Optional[List[UploadFile]] = File(None),
    video: Optional[UploadFile] = File(None),
    view_mode: ViewMode = Form("lateral"),
    club_type: ClubType = Form("7 Iron"),
    language: str = Form("en"),
    db: Session = Depends(get_db),
):
    incoming: List[UploadFile] = []
    if videos:
        incoming.extend([v for v in videos if v and v.filename])
    if video and video.filename:
        incoming.append(video)

    if not incoming:
        raise HTTPException(status_code=400, detail="Please upload between 1 and 5 swing videos.")

    incoming = incoming[:5]
    session_id = f"session-{uuid.uuid4().hex[:10]}"
    processed_dir = storage_service.session_processed_dir(session_id)

    saved_paths = []
    for up_file in incoming:
        saved_paths.append(await storage_service.save_upload(up_file, session_id))

    t0 = time.perf_counter()
    try:
        # Each uploaded video corresponds to 1 swing (no auto-splitting a single video)
        windows: List[SwingWindow] = await asyncio.to_thread(
            lambda: [
                extract_primary_swing_window(p, processed_dir, idx)
                for idx, p in enumerate(saved_paths, start=1)
            ]
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    t1 = time.perf_counter()

    shots, median_metrics, consistency_pct, pose_map = await asyncio.to_thread(
        analyze_swing_batch,
        windows=windows,
        club_type=club_type,
        view_mode=view_mode,
    )
    t2 = time.perf_counter()

    # Render 3x slow-motion overlay video + poster keyframe for each detected swing
    # Prefer VLM Run (ViTPose + SAM 3.1 + faint ball + 3D flight) when VLMRUN_API_KEY is configured
    for idx, (w, s) in enumerate(zip(windows, shots)):
        shot_vid_path = processed_dir / f"shot_{s.shotIndex}_overlay.mp4"
        shot_img_path = processed_dir / f"shot_{s.shotIndex}_keyframe.jpg"

        try:
            vlm_metrics = await asyncio.to_thread(
                run_hybrid_sam2_golf_engine,
                clip_path=w.clip_path,
                pose_local=pose_map[w.shot_index],
                out_video_path=shot_vid_path,
                out_keyframe_path=shot_img_path,
                shot_index=s.shotIndex,
                club_type=club_type,
                view_mode=view_mode,
            )
        except Exception:
            vlm_metrics = None

        if vlm_metrics is not None:
            vlm_metrics.isMedian = s.isMedian
            vlm_metrics.isOutlier = s.isOutlier
            shots[idx] = vlm_metrics
            s = vlm_metrics
        else:
            await asyncio.to_thread(
                render_slowmo_swing_video,
                clip_path=w.clip_path,
                pose=pose_map[w.shot_index],
                view_mode=view_mode,
                output_video_path=shot_vid_path,
                output_keyframe_path=shot_img_path,
                slow_factor=3,
            )

        if shot_vid_path.exists():
            s.clipUrl = storage_service.public_media_url(shot_vid_path)
        if shot_img_path.exists():
            s.keyframeUrl = storage_service.public_media_url(shot_img_path)

    median_shot = next((s for s in shots if s.isMedian), shots[0])
    median_metrics = median_shot.model_copy(update={"shotIndex": 0, "label": "Median (Avg)"})
    keyframe_url = median_shot.keyframeUrl or ""
    median_video_url = median_shot.clipUrl
    median_metrics.clipUrl = median_video_url
    median_metrics.keyframeUrl = keyframe_url

    t3 = time.perf_counter()
    coach = await generate_coach_diagnosis(
        club_type=club_type,
        view_mode=view_mode,
        consistency_pct=consistency_pct,
        median=median_metrics,
        shots=shots,
        language=language,
    )
    t4 = time.perf_counter()
    print(
        f"[TIMING] session={session_id} win={t1-t0:.2f}s pose={t2-t1:.2f}s render={t3-t2:.2f}s coach={t4-t3:.2f}s total={t4-t0:.2f}s",
        flush=True,
    )

    now = datetime.now(timezone.utc)
    date_label = now.strftime("%b %-d, %Y")
    avg_carry = round(median_metrics.estCarryYards, 1)

    db_session = BatchSessionModel(
        id=session_id,
        date_label=date_label,
        created_at=now,
        club_type=club_type,
        view_mode=view_mode,
        shot_count=len(shots),
        consistency_pct=consistency_pct,
        avg_carry_yards=avg_carry,
        carry_delta_label="+4y",
        median_keyframe_url=keyframe_url,
        plane_angle_deg=median_metrics.swingPlaneDeg,
        median_metrics_json=median_metrics.model_dump(),
        coach_json=coach.model_dump(),
        raw_video_path=str(saved_paths[0]),
    )
    db.add(db_session)
    for shot in shots:
        db.add(
            SwingModel(
                session_id=session_id,
                shot_index=shot.shotIndex,
                metrics_json=shot.model_dump(),
            )
        )
    db.commit()

    return BatchSessionSchema(
        id=session_id,
        dateLabel=date_label,
        createdAt=now.isoformat(),
        clubType=club_type,
        viewMode=view_mode,
        shotCount=len(shots),
        consistencyPct=consistency_pct,
        avgCarryYards=avg_carry,
        carryDeltaLabel="+4y",
        medianKeyframeUrl=keyframe_url,
        medianVideoUrl=median_video_url,
        planeAngleDeg=median_metrics.swingPlaneDeg,
        shots=shots,
        medianMetrics=median_metrics,
        coach=coach,
    )
