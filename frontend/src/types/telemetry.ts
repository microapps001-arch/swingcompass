export type ScreenId =
  | 'home'
  | 'upload'
  | 'analysis'
  | 'history'
  | 'drills'
  | 'coach'
  | 'login'
  | 'register'
  | 'recovery'
  | 'settings';

export type ViewMode = 'lateral' | 'rear';
export type ClubType = '7 Iron' | 'Driver' | 'PW';

export interface PhaseSnapshot {
  phase: 'Address' | 'Top' | 'Impact';
  spineDeg: number;
  leadKneeDeg: number;
  trailKneeDeg: number;
  headRiseCm: number;
  pelvisShiftCm: number;
}

export interface BiomechanicsCurves {
  headRiseCm: number[];
  pelvisShiftCm: number[];
  topNorm: number;
  impactNorm: number;
}

export interface BiomechanicsDetail {
  phases: PhaseSnapshot[];
  curves: BiomechanicsCurves;
}

export interface SwingMetrics {
  shotIndex: number;
  label: string;
  isMedian: boolean;
  isOutlier: boolean;
  tempo: string;
  ballSpeedMph: number;
  launchAngleDeg: number;
  estCarryYards: number;
  swingPlaneDeg: number;
  hipSwayCm: number;
  headDropCm: number;
  spineTiltDeg: number;
  shaftLeanDeg: number;
  lateralDispersionYards: number;
  backswingSec?: number;
  downswingSec?: number;
  clipUrl?: string;
  keyframeUrl?: string;
  biomechanicsDetail?: BiomechanicsDetail;
}

export interface DrillItem {
  id: string;
  title: string;
  duration: string;
  reps: string;
  instruction: string;
  imageUrl?: string;
  focusTag: string;
  visualType?: 'hip_wall' | 'tempo_metronome' | 'spine_posture' | 'swing_plane' | 'impact_bag' | string;
}

export interface PracticeSession {
  sessionNumber: number;
  phaseTitle: string;
  duration: string;
  goal: string;
  checkpoint: string;
}

export interface PracticePlan {
  durationLabel: string;
  targetGoal: string;
  targetMetric: string;
  sessions: PracticeSession[];
}

export interface CoachFinding {
  strengthTitle: string;
  strengthSummary: string;
  focusTitle: string;
  focusSummary: string;
  focusTag: string;
  batchSummary: string;
  drills: DrillItem[];
  practicePlan?: PracticePlan;
}

export interface BatchSession {
  id: string;
  dateLabel: string;
  createdAt: string;
  clubType: ClubType;
  viewMode: ViewMode;
  shotCount: number;
  consistencyPct: number;
  avgCarryYards: number;
  carryDeltaLabel: string;
  medianKeyframeUrl: string;
  medianVideoUrl?: string;
  planeAngleDeg: number;
  shots: SwingMetrics[];
  medianMetrics: SwingMetrics;
  coach: CoachFinding;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}
