import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BiomechanicsLab } from '../components/ui/BiomechanicsLab';
import { BottomSheet } from '../components/ui/BottomSheet';
import { IOS_SPRING, STAGGER_CONTAINER, STAGGER_ITEM } from '../components/ui/motion';
import type { BatchSession, ClubType } from '../types/telemetry';

const CLUB_BENCHMARKS: Record<
  ClubType,
  {
    spineRange: [number, number];
    planeRange: [number, number];
    leanRange: [number, number];
    launchRange: [number, number];
  }
> = {
  Driver: {
    spineRange: [28, 36],
    planeRange: [44, 52],
    leanRange: [1, 4],
    launchRange: [10.5, 13.5],
  },
  '7 Iron': {
    spineRange: [32, 40],
    planeRange: [48, 55],
    leanRange: [5, 9],
    launchRange: [15, 18],
  },
  PW: {
    spineRange: [35, 42],
    planeRange: [52, 59],
    leanRange: [7, 11],
    launchRange: [22, 26],
  },
};

function inRange(val: number, [min, max]: [number, number]): boolean {
  return val >= min && val <= max;
}

interface AnalysisResultScreenProps {
  session: BatchSession;
  onBack: () => void;
  onOpenDrills: () => void;
  onOpenCoach: () => void;
}

export const AnalysisResultScreen: React.FC<AnalysisResultScreenProps> = ({
  session,
  onBack,
  onOpenDrills,
  onOpenCoach,
}) => {
  const [selectedShotKey, setSelectedShotKey] = useState<'median' | number>('median');
  const [dispersionOpen, setDispersionOpen] = useState(false);
  const [strengthExpanded, setStrengthExpanded] = useState(true);
  const [focusExpanded, setFocusExpanded] = useState(true);
  const [hudExpanded, setHudExpanded] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoTimeSec, setVideoTimeSec] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  const bench = CLUB_BENCHMARKS[session.clubType] ?? CLUB_BENCHMARKS.Driver;

  const activeMetrics =
    selectedShotKey === 'median'
      ? session.medianMetrics
      : session.shots.find((s) => s.shotIndex === selectedShotKey) ?? session.medianMetrics;

  const activeVideoUrl =
    activeMetrics.clipUrl ||
    session.medianVideoUrl ||
    session.shots.find((s) => s.isMedian)?.clipUrl;

  const keyframeImage = activeMetrics.keyframeUrl || session.medianKeyframeUrl;

  const backswingSec = activeMetrics.backswingSec ?? 0.72;
  const downswingSec = activeMetrics.downswingSec ?? 0.24;

  const phaseProgress = videoProgress <= 0.25 ? videoProgress / 0.25 : (videoProgress - 0.25) / 0.75;
  const isSlowMoPass = videoProgress > 0.25;

  const currentPhase =
    phaseProgress < 0.18
      ? { name: 'ADDRESS', color: '#F59E0B' }
      : phaseProgress < 0.52
        ? { name: 'BACKSWING', color: '#38BDF8' }
        : phaseProgress < 0.68
          ? { name: 'DOWNSWING', color: '#F59E0B' }
          : { name: 'FOLLOW-THROUGH', color: '#10B981' };

  const liveBackswing =
    phaseProgress < 0.18
      ? '—'
      : phaseProgress < 0.52
        ? `${(((phaseProgress - 0.18) / 0.34) * backswingSec).toFixed(2)} s`
        : `${backswingSec.toFixed(2)} s`;

  const liveDownswing =
    phaseProgress < 0.52
      ? '—'
      : phaseProgress < 0.68
        ? `${(((phaseProgress - 0.52) / 0.16) * downswingSec).toFixed(2)} s`
        : `${downswingSec.toFixed(2)} s`;

  const liveTempo = phaseProgress >= 0.67 ? activeMetrics.tempo : '—';

  const togglePlayPause = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play();
      setIsPaused(false);
    } else {
      v.pause();
      setIsPaused(true);
    }
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v || !v.duration) return;
    setVideoTimeSec(v.currentTime);
    setVideoProgress(Math.min(1, Math.max(0, v.currentTime / v.duration)));
  };

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="flex-1 flex flex-col gap-gutter-xl pb-4"
    >
      {/* Minimal Contextual Header */}
      <motion.header variants={STAGGER_ITEM} className="flex items-center justify-between gap-gutter-md">
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          transition={IOS_SPRING}
          onClick={onBack}
          aria-label="Back to Home"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline text-on-surface hover-surface"
        >
          <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
            arrow_back
          </span>
        </motion.button>
        <h1 className="font-headline text-title-lg text-on-surface">Swing Analysis</h1>
        <span
          role="status"
          className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-surface-container border border-outline text-on-surface font-label text-label-sm tabular-nums"
        >
          <span>
            {session.clubType} • {session.shotCount} {session.shotCount === 1 ? 'Shot' : 'Shots'}
          </span>
        </span>
      </motion.header>

      {/* Main 3-Component Bento Stack */}
      <main className="flex flex-col gap-gutter-xl flex-1">
        {/* Component 1: 3x Slow-Motion Analyzed Swing Video with Retractable Phase/Tempo HUD */}
        <motion.section
          variants={STAGGER_ITEM}
          className="relative rounded-xl overflow-hidden border border-outline bg-[#0A100D] card-3d"
        >
          {activeVideoUrl ? (
            <div className="relative w-full flex items-center justify-center bg-[#0A100D]">
              <video
                key={activeVideoUrl}
                ref={videoRef}
                src={activeVideoUrl}
                poster={keyframeImage}
                autoPlay
                loop
                muted
                playsInline
                onClick={togglePlayPause}
                onTimeUpdate={handleTimeUpdate}
                className="w-full max-h-[540px] object-contain cursor-pointer"
              />

              {/* Top floating telemetry badges + Play/Pause inline */}
              <div className="absolute top-2 left-2.5 right-2.5 flex items-center justify-between gap-1.5 pointer-events-none">
                <span className="px-2.5 py-0.5 rounded-full bg-surface/85 backdrop-blur-md border border-outline text-lime font-label text-[11px] leading-tight whitespace-nowrap">
                  {selectedShotKey === 'median'
                    ? '3x Slow-Mo • CV'
                    : `${activeMetrics.label} • 3x`}
                </span>
                <div className="flex items-center gap-1.5 pointer-events-auto">
                  <span className="px-2.5 py-0.5 rounded-full bg-surface/85 backdrop-blur-md border border-outline text-on-surface font-label text-[11px] leading-tight whitespace-nowrap tabular-nums">
                    Plane {activeMetrics.swingPlaneDeg.toFixed(1)}°
                  </span>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    transition={IOS_SPRING}
                    onClick={togglePlayPause}
                    aria-label={isPaused ? 'Play slow-mo video' : 'Pause slow-mo video'}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface/85 backdrop-blur-md border border-outline text-on-surface hover-border-lime"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                      {isPaused ? 'play_arrow' : 'pause'}
                    </span>
                  </motion.button>
                </div>
              </div>

              {/* Retractable Bottom Phase & Tempo HUD */}
              <AnimatePresence mode="wait">
                {hudExpanded ? (
                  <motion.div
                    key="hud-expanded"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={IOS_SPRING}
                    className="absolute bottom-3 left-3 right-3 rounded-lg bg-surface/80 backdrop-blur-md border border-outline/80 px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-label text-label-sm tracking-wide font-semibold"
                        style={{ color: currentPhase.color }}
                      >
                        {currentPhase.name}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-label text-label-sm text-on-surface-muted tabular-nums">
                          {videoTimeSec.toFixed(2)}s{isSlowMoPass ? ' · 3x slow-mo' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => setHudExpanded(false)}
                          aria-label="Collapse swing HUD"
                          title="Hide overlay bar"
                          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container border border-outline text-on-surface-muted hover-text-light tactile-press"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                            keyboard_arrow_down
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="relative w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-75"
                        style={{
                          width: `${Math.round(phaseProgress * 100)}%`,
                          backgroundColor: currentPhase.color,
                        }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-on-surface/80"
                        style={{ left: '68%' }}
                        title="Impact"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-0.5">
                      <div className="flex flex-col">
                        <span className="text-[10px] font-label text-on-surface-muted uppercase">Tempo</span>
                        <span className="font-headline text-label-lg text-on-surface tabular-nums">
                          {liveTempo}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] font-label text-[#38BDF8] uppercase">Backswing</span>
                        <span className="font-headline text-label-lg text-on-surface tabular-nums">
                          {liveBackswing}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] font-label text-amber uppercase">Downswing</span>
                        <span className="font-headline text-label-lg text-on-surface tabular-nums">
                          {liveDownswing}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.button
                    key="hud-collapsed"
                    type="button"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    whileTap={{ scale: 0.95 }}
                    transition={IOS_SPRING}
                    onClick={() => setHudExpanded(true)}
                    aria-label="Expand swing HUD"
                    className="absolute bottom-3 left-3 min-h-[44px] inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-surface/85 backdrop-blur-md border border-outline text-on-surface font-label text-label-sm hover-border-lime"
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: currentPhase.color }}
                    />
                    <span className="tabular-nums">
                      {currentPhase.name} • {activeMetrics.tempo}
                    </span>
                    <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                      keyboard_arrow_up
                    </span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="relative">
              <img
                src={keyframeImage}
                alt="Median golf swing keyframe with AR telemetry overlays"
                className="w-full h-64 object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-surface/80 via-transparent to-surface/30 pointer-events-none" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
                <span className="px-gutter-md py-gutter-xs rounded-full bg-surface/85 backdrop-blur-md text-lime font-label text-label-sm">
                  {selectedShotKey === 'median' ? 'Median Keyframe • Impact' : `${activeMetrics.label} • Impact`}
                </span>
                <span className="px-gutter-md py-gutter-xs rounded-full bg-surface/85 backdrop-blur-md text-on-surface font-label text-label-sm tabular-nums">
                  Plane {activeMetrics.swingPlaneDeg.toFixed(1)}°
                </span>
              </div>
            </div>
          )}
        </motion.section>

        {/* Compact Horizontal Shot Switcher + Dispersion BottomSheet Trigger */}
        <motion.section
          variants={STAGGER_ITEM}
          className="flex items-center justify-between gap-gutter-sm"
          aria-label="Shot selector"
        >
          <div
            className="flex items-center gap-gutter-xs overflow-x-auto no-scrollbar flex-1 py-gutter-xs"
            role="group"
            aria-label="Select swing shot"
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={IOS_SPRING}
              aria-pressed={selectedShotKey === 'median'}
              onClick={() => {
                setSelectedShotKey('median');
                setIsPaused(false);
              }}
              className={
                selectedShotKey === 'median'
                  ? 'min-h-[44px] shrink-0 whitespace-nowrap px-gutter-lg py-gutter-xs rounded-full bg-lime text-on-lime font-label text-label-sm'
                  : 'min-h-[44px] shrink-0 whitespace-nowrap px-gutter-lg py-gutter-xs rounded-full bg-surface-container border border-outline text-on-surface-muted font-label text-label-sm hover-text-light'
              }
            >
              <span>{session.shots.length > 1 ? 'Median (Avg)' : 'Analyzed Swing'}</span>
            </motion.button>

            {session.shots.length > 1 &&
              session.shots.map((shot) => {
                const active = selectedShotKey === shot.shotIndex;
                return (
                  <motion.button
                    key={shot.shotIndex}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    transition={IOS_SPRING}
                    aria-pressed={active}
                    onClick={() => {
                      setSelectedShotKey(shot.shotIndex);
                      setIsPaused(false);
                    }}
                    className={
                      active
                        ? 'min-h-[44px] shrink-0 whitespace-nowrap px-gutter-lg py-gutter-xs rounded-full bg-lime text-on-lime font-label text-label-sm'
                        : 'min-h-[44px] shrink-0 whitespace-nowrap px-gutter-lg py-gutter-xs rounded-full bg-surface-container border border-outline text-on-surface-muted font-label text-label-sm hover-text-light'
                    }
                  >
                    <span>{shot.label}</span>
                  </motion.button>
                );
              })}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={IOS_SPRING}
            aria-label="Shot Dispersion & Breakdown"
            title="Shot Dispersion"
            onClick={() => setDispersionOpen(true)}
            className="shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline text-on-surface-muted hover-text-light hover-border-emerald"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
              scatter_plot
            </span>
          </motion.button>
        </motion.section>

        {/* Component 2: 3-Column Compact Telemetry Row */}
        <motion.section
          variants={STAGGER_ITEM}
          className="grid grid-cols-3 gap-gutter-md items-stretch"
          aria-label="Core swing telemetry"
        >
          <article className="rounded-lg bg-surface-container border border-outline p-gutter-lg flex flex-col justify-between gap-gutter-xs card-3d-sm">
            <span className="font-label text-label-sm text-on-surface-muted">Tempo</span>
            <p className="font-headline text-headline-md text-on-surface tabular-nums">
              {activeMetrics.tempo}
            </p>
            <span className="font-label text-[10px] text-on-surface-muted/80">Tour 3.0:1</span>
          </article>

          <article className="rounded-lg bg-surface-container border border-outline p-gutter-lg flex flex-col justify-between gap-gutter-xs card-3d-sm">
            <span className="font-label text-label-sm text-on-surface-muted">
              {session.viewMode === 'lateral' ? 'Est. Speed' : 'Ball Speed'}
            </span>
            <p className="font-headline text-headline-md text-on-surface tabular-nums">
              <span>{Math.round(activeMetrics.ballSpeedMph)}</span>{' '}
              <span className="text-label-sm text-on-surface-muted font-body">mph</span>
            </p>
            <span className="font-label text-[10px] text-on-surface-muted/80">
              {session.viewMode === 'lateral' ? 'CV Est.' : 'Optical'}
            </span>
          </article>

          <article className="rounded-lg bg-contrast-card text-on-contrast-card p-gutter-lg flex flex-col justify-between gap-gutter-xs card-3d-light">
            <span className="font-label text-label-sm text-on-contrast-card-muted">Est. Carry</span>
            <p className="font-headline text-headline-md text-on-contrast-card tabular-nums">
              {Math.round(activeMetrics.estCarryYards)}y
            </p>
            <span className="font-label text-[10px] text-on-contrast-card-muted/80">
              {session.clubType}
            </span>
          </article>
        </motion.section>

        {/* Detailed Biomechanics & Ballistics Telemetry Grid (Lateral & Rear) */}
        <motion.section
          variants={STAGGER_ITEM}
          className="grid grid-cols-3 gap-gutter-sm items-stretch"
          aria-label="Biomechanical details"
        >
          <article className="rounded-lg bg-surface-container border border-outline p-gutter-md flex flex-col justify-between gap-gutter-xs card-3d-sm">
            <span className="font-label text-label-sm text-on-surface-muted">Spine Tilt</span>
            <p
              className={`font-title text-title-md tabular-nums ${
                inRange(activeMetrics.spineTiltDeg, bench.spineRange) ? 'text-emerald' : 'text-on-surface'
              }`}
            >
              {activeMetrics.spineTiltDeg.toFixed(1)}°
            </p>
            <span className="font-label text-[10px] text-on-surface-muted/75">
              Tour {bench.spineRange[0]}–{bench.spineRange[1]}°
            </span>
          </article>
          <article className="rounded-lg bg-surface-container border border-outline p-gutter-md flex flex-col justify-between gap-gutter-xs card-3d-sm">
            <span className="font-label text-label-sm text-on-surface-muted">Hip Sway</span>
            <p
              className={`font-title text-title-md tabular-nums ${
                activeMetrics.hipSwayCm > 3.5 ? 'text-amber' : 'text-emerald'
              }`}
            >
              {activeMetrics.hipSwayCm.toFixed(1)}cm
            </p>
            <span className="font-label text-[10px] text-on-surface-muted/75">Target &lt;3.5cm</span>
          </article>
          <article className="rounded-lg bg-surface-container border border-outline p-gutter-md flex flex-col justify-between gap-gutter-xs card-3d-sm">
            <span className="font-label text-label-sm text-on-surface-muted">Head Drop</span>
            <p
              className={`font-title text-title-md tabular-nums ${
                activeMetrics.headDropCm > 2.5 ? 'text-amber' : 'text-emerald'
              }`}
            >
              {activeMetrics.headDropCm.toFixed(1)}cm
            </p>
            <span className="font-label text-[10px] text-on-surface-muted/75">Target &lt;2.5cm</span>
          </article>
          <article className="rounded-lg bg-surface-container border border-outline p-gutter-md flex flex-col justify-between gap-gutter-xs card-3d-sm">
            <span className="font-label text-label-sm text-on-surface-muted">Swing Plane</span>
            <p
              className={`font-title text-title-md tabular-nums ${
                inRange(activeMetrics.swingPlaneDeg, bench.planeRange) ? 'text-emerald' : 'text-on-surface'
              }`}
            >
              {activeMetrics.swingPlaneDeg.toFixed(1)}°
            </p>
            <span className="font-label text-[10px] text-on-surface-muted/75">
              Tour {bench.planeRange[0]}–{bench.planeRange[1]}°
            </span>
          </article>
          <article className="rounded-lg bg-surface-container border border-outline p-gutter-md flex flex-col justify-between gap-gutter-xs card-3d-sm">
            <span className="font-label text-label-sm text-on-surface-muted">Shaft Lean</span>
            <p
              className={`font-title text-title-md tabular-nums ${
                inRange(activeMetrics.shaftLeanDeg, bench.leanRange) ? 'text-emerald' : 'text-on-surface'
              }`}
            >
              {activeMetrics.shaftLeanDeg.toFixed(1)}°
            </p>
            <span className="font-label text-[10px] text-on-surface-muted/75">
              Tour {bench.leanRange[0]}–{bench.leanRange[1]}°
            </span>
          </article>
          <article className="rounded-lg bg-surface-container border border-outline p-gutter-md flex flex-col justify-between gap-gutter-xs card-3d-sm">
            <span className="font-label text-label-sm text-on-surface-muted">Launch</span>
            <p
              className={`font-title text-title-md tabular-nums ${
                inRange(activeMetrics.launchAngleDeg, bench.launchRange) ? 'text-emerald' : 'text-on-surface'
              }`}
            >
              {activeMetrics.launchAngleDeg.toFixed(1)}°
            </p>
            <span className="font-label text-[10px] text-on-surface-muted/75">
              Tour {bench.launchRange[0]}–{bench.launchRange[1]}°
            </span>
          </article>
        </motion.section>

        {/* Synced Kinematics Curves & Address -> Top -> Impact Table */}
        <motion.section variants={STAGGER_ITEM} aria-label="Kinematics curves and phases">
          <BiomechanicsLab
            metrics={activeMetrics}
            viewMode={session.viewMode}
            videoProgress={videoProgress}
          />
        </motion.section>

        {/* Component 3: Two Concise Expandable Cards + AI Coach Breakdown Button */}
        <motion.section variants={STAGGER_ITEM} className="flex flex-col gap-gutter-md" aria-label="Biomechanical findings">
          <article className="rounded-xl bg-surface-container border border-emerald p-gutter-lg flex flex-col gap-gutter-sm card-3d">
            <button
              type="button"
              aria-expanded={strengthExpanded}
              onClick={() => setStrengthExpanded((prev) => !prev)}
              className="w-full min-h-[44px] flex items-center justify-between gap-gutter-md text-left tactile-press"
            >
              <div className="flex items-center gap-gutter-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald shrink-0" aria-hidden="true" />
                <span className="font-title text-title-md text-on-surface">
                  {session.coach.strengthTitle}
                </span>
              </div>
              <span
                className={`material-symbols-outlined text-emerald transition-transform duration-150 ${
                  strengthExpanded ? 'rotate-180' : ''
                }`}
                style={{ fontSize: '20px' }}
              >
                expand_more
              </span>
            </button>
            {strengthExpanded && (
              <p className="font-body text-body-sm text-on-surface-muted pt-gutter-xs">
                {session.coach.strengthSummary}
              </p>
            )}
          </article>

          <article className="rounded-xl bg-surface-container border border-amber p-gutter-lg flex flex-col gap-gutter-sm card-3d">
            <button
              type="button"
              aria-expanded={focusExpanded}
              onClick={() => setFocusExpanded((prev) => !prev)}
              className="w-full min-h-[44px] flex items-center justify-between gap-gutter-md text-left tactile-press"
            >
              <div className="flex items-center gap-gutter-sm">
                <span className="w-2.5 h-2.5 rounded-full bg-amber shrink-0" aria-hidden="true" />
                <span className="font-title text-title-md text-on-surface">
                  {session.coach.focusTitle}
                </span>
              </div>
              <span
                className={`material-symbols-outlined text-amber transition-transform duration-150 ${
                  focusExpanded ? 'rotate-180' : ''
                }`}
                style={{ fontSize: '20px' }}
              >
                expand_more
              </span>
            </button>
            {focusExpanded && (
              <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
                <p className="font-body text-body-sm text-on-surface-muted">
                  {session.coach.focusSummary}
                </p>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  transition={IOS_SPRING}
                  onClick={onOpenDrills}
                  className="min-h-[44px] inline-flex items-center gap-gutter-xs text-amber font-label text-label-md text-left"
                >
                  <span>View Targeted Drills</span>
                  <span className="material-symbols-outlined" style={{ fontSize: '16px' }} aria-hidden="true">
                    arrow_forward
                  </span>
                </motion.button>
              </div>
            )}
          </article>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            onClick={onOpenCoach}
            className="mt-gutter-xs w-full min-h-[52px] inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-lg rounded-full bg-lime text-on-lime font-label text-label-lg hover-opacity-90"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
              smart_toy
            </span>
            <span>View AI Coach Breakdown</span>
          </motion.button>
        </motion.section>
      </main>

      {/* Native iOS Draggable Bottom Sheet for Shot Dispersion */}
      <BottomSheet
        open={dispersionOpen}
        onClose={() => setDispersionOpen(false)}
        title="Shot Dispersion & Telemetry"
      >
        <div className="flex flex-col gap-4">
          <div className="rounded-xl bg-surface border border-outline p-3">
            <svg viewBox="0 0 320 160" className="w-full h-36" aria-label="Dispersion plot">
              <line x1="160" y1="12" x2="160" y2="148" stroke="#2A3A32" strokeWidth="1.5" strokeDasharray="4 4" />
              <line x1="20" y1="80" x2="300" y2="80" stroke="#2A3A32" strokeWidth="1.5" strokeDasharray="4 4" />
              {session.shots.map((shot) => {
                const cx = 160 + shot.lateralDispersionYards * 6;
                const cy = 80 - (shot.estCarryYards - session.medianMetrics.estCarryYards) * 2.5;
                return (
                  <g key={shot.shotIndex}>
                    <circle
                      cx={Math.max(24, Math.min(296, cx))}
                      cy={Math.max(18, Math.min(142, cy))}
                      r={shot.isMedian ? 7 : 5}
                      fill={shot.isOutlier ? '#F59E0B' : shot.isMedian ? '#A3E635' : '#10B981'}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-col gap-2">
            {session.shots.map((shot) => (
              <button
                key={shot.shotIndex}
                type="button"
                onClick={() => {
                  setSelectedShotKey(shot.shotIndex);
                  setDispersionOpen(false);
                }}
                className="w-full min-h-[44px] rounded-lg bg-surface border border-outline px-4 py-2.5 flex items-center justify-between text-left tactile-press"
              >
                <span className="font-label text-label-md text-on-surface">
                  {shot.label} {shot.isMedian ? '(Median)' : shot.isOutlier ? '(Outlier)' : ''}
                </span>
                <span className="font-label text-label-sm text-emerald tabular-nums">
                  {Math.round(shot.estCarryYards)}y • {shot.tempo}
                </span>
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>
    </motion.div>
  );
};
