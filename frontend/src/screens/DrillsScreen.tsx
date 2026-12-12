import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { IOS_SPRING, STAGGER_CONTAINER, STAGGER_ITEM } from '../components/ui/motion';
import type { BatchSession, PracticePlan } from '../types/telemetry';

function getDrillIcon(visualType?: string, focusTag?: string): string {
  const key = `${visualType || ''} ${focusTag || ''}`.toLowerCase();
  if (key.includes('tempo') || key.includes('rhythm')) return 'timer';
  if (key.includes('hip') || key.includes('sway')) return 'accessibility_new';
  if (key.includes('spine') || key.includes('head') || key.includes('posture')) return 'straighten';
  if (key.includes('plane') || key.includes('path')) return 'architecture';
  if (key.includes('impact') || key.includes('lean')) return 'sports_golf';
  return 'fitness_center';
}

interface DrillsScreenProps {
  session: BatchSession;
  onBack: () => void;
}

function buildFallbackPlan(session: BatchSession): PracticePlan {
  const m = session.medianMetrics;
  const targetMetric =
    m.hipSwayCm > 3.5
      ? 'Hip Sway < 3.5cm'
      : m.headDropCm > 2.5
        ? 'Head Drop < 2.5cm'
        : 'Tempo 3.0:1';
  const targetGoal =
    m.hipSwayCm > 3.5
      ? `Reduce hip sway from ${m.hipSwayCm.toFixed(1)}cm to < 3.5cm across 3 focused ${session.clubType} sessions.`
      : `Lock in ${m.tempo} tempo and ${m.swingPlaneDeg.toFixed(1)}° swing plane across 3 short range sessions.`;

  return {
    durationLabel: '7-Day • 3 Sessions',
    targetGoal,
    targetMetric,
    sessions: [
      {
        sessionNumber: 1,
        phaseTitle: 'Feel & Slow-Mo Control',
        duration: '15 mins',
        goal: 'Rehearse 50% speed swings without a ball to isolate lower-body stability.',
        checkpoint: 'Maintain centered head & zero lateral hip slide.',
      },
      {
        sessionNumber: 2,
        phaseTitle: 'Block Range Practice',
        duration: '20 mins',
        goal: `Hit 20–25 ${session.clubType} shots at 75% effort using your top-of-backswing cue.`,
        checkpoint: 'Consistent center-face strike and balanced finish.',
      },
      {
        sessionNumber: 3,
        phaseTitle: 'Transfer & Re-Test',
        duration: '15 mins',
        goal: `Run your full pre-shot routine and record 3–5 new ${session.clubType} swings in SwingCompass.`,
        checkpoint: `Verify ${targetMetric} on your next telemetry scan.`,
      },
    ],
  };
}

export const DrillsScreen: React.FC<DrillsScreenProps> = ({ session, onBack }) => {
  const plan = session.coach.practicePlan ?? buildFallbackPlan(session);
  const [completed, setCompleted] = useState<Record<number, boolean>>({});

  const toggleSession = (num: number) => {
    setCompleted((prev) => {
      const next = { ...prev, [num]: !prev[num] };
      const doneCount = plan.sessions.filter((s) => next[s.sessionNumber]).length;
      if (doneCount === plan.sessions.length && next[num]) {
        toast.success('7-day practice block complete — ready for your re-test!');
      }
      return next;
    });
  };

  const completedCount = plan.sessions.filter((s) => completed[s.sessionNumber]).length;

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="flex-1 flex flex-col gap-gutter-xl pb-4"
    >
      {/* Header + Focus Tag */}
      <motion.header variants={STAGGER_ITEM} className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={IOS_SPRING}
            onClick={onBack}
            aria-label="Back to Analysis"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline text-on-surface hover-surface"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
              arrow_back
            </span>
          </motion.button>
          <span className="px-gutter-md py-1 rounded-full bg-surface-container border border-outline text-on-surface-muted font-label text-label-sm tabular-nums">
            {completedCount}/{plan.sessions.length} Sessions
          </span>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Practice Plan & Drills</h1>
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <span
              role="status"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-amber-container text-on-amber-container font-label text-label-sm"
            >
              <span>{session.coach.focusTag}</span>
            </span>
            <span className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-emerald-container text-on-emerald-container font-label text-label-sm">
              {plan.targetMetric}
            </span>
          </div>
        </div>
      </motion.header>

      {/* Short-Term 3-Session Practice Plan */}
      <motion.section variants={STAGGER_ITEM} className="flex flex-col gap-gutter-sm" aria-label="Short-term practice plan">
        <div className="rounded-xl bg-surface-container/90 backdrop-blur-md border border-emerald/40 p-gutter-lg flex flex-col gap-gutter-md card-3d">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-sm text-emerald uppercase tracking-wide">
              {plan.durationLabel}
            </span>
            <span className="font-label text-label-sm text-on-surface-muted">{session.clubType}</span>
          </div>
          <p className="font-body text-body-md text-on-surface">{plan.targetGoal}</p>

          <div className="flex flex-col gap-gutter-xs pt-1">
            {plan.sessions.map((item) => {
              const isDone = Boolean(completed[item.sessionNumber]);
              return (
                <motion.button
                  key={item.sessionNumber}
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  transition={IOS_SPRING}
                  onClick={() => toggleSession(item.sessionNumber)}
                  className={`w-full text-left rounded-lg border p-gutter-md flex items-start gap-gutter-md transition-colors ${
                    isDone
                      ? 'bg-emerald/10 border-emerald/50'
                      : 'bg-white/5 border-white/10 hover-surface'
                  }`}
                >
                  <span
                    className={`mt-0.5 w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      isDone
                        ? 'bg-emerald border-emerald text-on-emerald'
                        : 'border-outline text-transparent'
                    }`}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>
                      check
                    </span>
                  </span>
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-title text-title-sm ${
                          isDone ? 'text-emerald line-through' : 'text-on-surface'
                        }`}
                      >
                        {item.sessionNumber}. {item.phaseTitle}
                      </span>
                      <span className="font-label text-[11px] text-on-surface-muted shrink-0 tabular-nums">
                        {item.duration}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-on-surface-muted">{item.goal}</p>
                    <span className="font-label text-[11px] text-lime pt-0.5">
                      Checkpoint: {item.checkpoint}
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>
      </motion.section>

      {/* Targeted Biomechanical Drills (with local SVG diagrams — no broken external URLs) */}
      <main className="flex flex-col gap-gutter-lg">
        <h2 className="font-title text-title-md text-on-surface px-0.5">Targeted Drills</h2>
        {session.coach.drills.map((drill, idx) => (
          <motion.article
            key={drill.id}
            variants={STAGGER_ITEM}
            className="rounded-xl bg-surface-container/90 backdrop-blur-md border border-white/10 p-gutter-xl flex flex-col gap-gutter-sm card-3d"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-gutter-sm">
                <div className="w-10 h-10 rounded-full bg-emerald/15 border border-emerald/30 flex items-center justify-center text-emerald shrink-0">
                  <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
                    {getDrillIcon(drill.visualType, drill.focusTag)}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-label text-[11px] text-on-surface-muted uppercase tracking-wider tabular-nums">
                    Drill 0{idx + 1} • {drill.duration}
                  </span>
                  <span className="font-label text-label-sm text-emerald tabular-nums">
                    {drill.reps}
                  </span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 font-label text-[11px] text-on-surface-muted whitespace-nowrap shrink-0">
                {drill.focusTag}
              </span>
            </div>

            <h3 className="font-headline text-title-lg text-on-surface pt-1">{drill.title}</h3>
            <p className="font-body text-body-md text-on-surface-muted leading-relaxed">
              {drill.instruction}
            </p>
          </motion.article>
        ))}
      </main>
    </motion.div>
  );
};
