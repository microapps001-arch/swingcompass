from typing import List, Literal, Optional
from pydantic import BaseModel, Field


ViewMode = Literal["lateral", "rear"]
ClubType = Literal["7 Iron", "Driver", "PW"]


class PhaseSnapshotSchema(BaseModel):
    phase: Literal["Address", "Top", "Impact"]
    spineDeg: float
    leadKneeDeg: float
    trailKneeDeg: float
    headRiseCm: float
    pelvisShiftCm: float


class BiomechanicsCurvesSchema(BaseModel):
    headRiseCm: List[float]
    pelvisShiftCm: List[float]
    topNorm: float
    impactNorm: float


class BiomechanicsDetailSchema(BaseModel):
    phases: List[PhaseSnapshotSchema]
    curves: BiomechanicsCurvesSchema


class SwingMetricsSchema(BaseModel):
    shotIndex: int
    label: str
    isMedian: bool = False
    isOutlier: bool = False
    tempo: str
    ballSpeedMph: float
    launchAngleDeg: float
    estCarryYards: float
    swingPlaneDeg: float
    hipSwayCm: float
    headDropCm: float
    spineTiltDeg: float
    shaftLeanDeg: float
    lateralDispersionYards: float
    backswingSec: float = 0.72
    downswingSec: float = 0.24
    clipUrl: Optional[str] = None
    keyframeUrl: Optional[str] = None
    biomechanicsDetail: Optional[BiomechanicsDetailSchema] = None


class DrillItemSchema(BaseModel):
    id: str
    title: str
    duration: str
    reps: str
    instruction: str
    imageUrl: str = ""
    focusTag: str
    visualType: Optional[str] = None


class PracticeSessionSchema(BaseModel):
    sessionNumber: int
    phaseTitle: str
    duration: str
    goal: str
    checkpoint: str


class PracticePlanSchema(BaseModel):
    durationLabel: str
    targetGoal: str
    targetMetric: str
    sessions: List[PracticeSessionSchema]


class CoachFindingSchema(BaseModel):
    strengthTitle: str
    strengthSummary: str
    focusTitle: str
    focusSummary: str
    focusTag: str
    batchSummary: str
    drills: List[DrillItemSchema]
    practicePlan: Optional[PracticePlanSchema] = None


class BatchSessionSchema(BaseModel):
    id: str
    dateLabel: str
    createdAt: str
    clubType: ClubType
    viewMode: ViewMode
    shotCount: int
    consistencyPct: int
    avgCarryYards: float
    carryDeltaLabel: str
    medianKeyframeUrl: str
    medianVideoUrl: Optional[str] = None
    planeAngleDeg: float
    shots: List[SwingMetricsSchema]
    medianMetrics: SwingMetricsSchema
    coach: CoachFindingSchema


class CoachChatRequest(BaseModel):
    session_id: str
    question: str = Field(..., min_length=1, max_length=1000)
    metrics: dict
    language: str = "en"


class CoachChatResponse(BaseModel):
    reply: str
