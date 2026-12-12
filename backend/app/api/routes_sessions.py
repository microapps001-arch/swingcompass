from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import BatchSessionModel
from app.schemas.analysis import BatchSessionSchema, CoachFindingSchema, SwingMetricsSchema

router = APIRouter(prefix="/api", tags=["sessions"])


def _to_schema(row: BatchSessionModel) -> BatchSessionSchema:
    shots = [SwingMetricsSchema(**s.metrics_json) for s in sorted(row.swings, key=lambda x: x.shot_index)]
    med = SwingMetricsSchema(**row.median_metrics_json)
    med_vid = med.clipUrl or next((s.clipUrl for s in shots if s.isMedian and s.clipUrl), None)
    return BatchSessionSchema(
        id=row.id,
        dateLabel=row.date_label,
        createdAt=row.created_at.isoformat(),
        clubType=row.club_type,  # type: ignore[arg-type]
        viewMode=row.view_mode,  # type: ignore[arg-type]
        shotCount=row.shot_count,
        consistencyPct=row.consistency_pct,
        avgCarryYards=row.avg_carry_yards,
        carryDeltaLabel=row.carry_delta_label,
        medianKeyframeUrl=row.median_keyframe_url,
        medianVideoUrl=med_vid,
        planeAngleDeg=row.plane_angle_deg,
        shots=shots,
        medianMetrics=med,
        coach=CoachFindingSchema(**row.coach_json),
    )


@router.get("/sessions", response_model=List[BatchSessionSchema])
def list_sessions(db: Session = Depends(get_db)):
    rows = db.query(BatchSessionModel).order_by(BatchSessionModel.created_at.desc()).all()
    return [_to_schema(r) for r in rows]


@router.get("/sessions/{session_id}", response_model=BatchSessionSchema)
def get_session(session_id: str, db: Session = Depends(get_db)):
    row = db.query(BatchSessionModel).filter(BatchSessionModel.id == session_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Session not found")
    return _to_schema(row)
