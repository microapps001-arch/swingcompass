import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { IOS_SPRING, STAGGER_CONTAINER, STAGGER_ITEM } from '../components/ui/motion';
import type { BatchSession } from '../types/telemetry';

interface HistoryScreenProps {
  sessions: BatchSession[];
  onSelectSession: (session: BatchSession) => void;
}

type HistoryFilter = 'all' | 'driver' | 'irons';

export const HistoryScreen: React.FC<HistoryScreenProps> = ({ sessions, onSelectSession }) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const filteredSessions = sessions.filter((s) => {
    if (filter === 'all') return true;
    if (filter === 'driver') return s.clubType === 'Driver';
    return s.clubType === '7 Iron' || s.clubType === 'PW';
  });

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="flex-1 flex flex-col gap-section"
    >
      {/* Component 1: Top Summary Metric & Horizontal Filter Pills */}
      <motion.header variants={STAGGER_ITEM} className="flex flex-col gap-gutter-lg">
        <h1 className="font-headline text-headline-lg text-on-surface">Session History</h1>
        <span className="font-label text-label-md text-emerald tabular-nums">
          {sessions.length} {sessions.length === 1 ? 'Session' : 'Sessions'} this month
        </span>

        <div className="flex items-center gap-gutter-sm" role="group" aria-label="Filter sessions by club">
          {(
            [
              { id: 'all', label: 'All Clubs' },
              { id: 'driver', label: 'Driver' },
              { id: 'irons', label: 'Irons' },
            ] as const
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <motion.button
                key={pill.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                transition={IOS_SPRING}
                aria-pressed={active}
                onClick={() => setFilter(pill.id)}
                className={
                  active
                    ? 'min-h-[44px] px-gutter-lg py-gutter-sm rounded-full bg-emerald text-on-emerald font-label text-label-md'
                    : 'min-h-[44px] px-gutter-lg py-gutter-sm rounded-full bg-surface-container border border-outline text-on-surface-muted font-label text-label-md hover-text-light'
                }
              >
                <span>{pill.label}</span>
              </motion.button>
            );
          })}
        </div>
      </motion.header>

      {/* Component 2: Spacious Vertical List of Session Cards */}
      <main className="flex flex-col gap-gutter-lg">
        {filteredSessions.map((session) => (
          <motion.button
            key={session.id}
            type="button"
            variants={STAGGER_ITEM}
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            onClick={() => onSelectSession(session)}
            className="w-full text-left rounded-xl bg-surface-container/90 backdrop-blur-md border border-outline p-gutter-xl flex items-center justify-between gap-gutter-lg hover-surface card-3d"
          >
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center gap-gutter-sm">
                <span className="font-title text-title-md text-on-surface">{session.clubType}</span>
                <span
                  className="material-symbols-outlined text-on-surface-muted"
                  style={{ fontSize: '16px' }}
                  title={session.viewMode === 'lateral' ? 'Lateral View' : 'Rear View'}
                  aria-label={session.viewMode === 'lateral' ? 'Lateral View' : 'Rear View'}
                >
                  {session.viewMode === 'lateral' ? 'swap_horiz' : 'straighten'}
                </span>
              </div>
              <span className="font-body text-body-sm text-on-surface-muted">
                {session.dateLabel}
              </span>
            </div>

            <div className="flex items-center gap-gutter-lg">
              {/* Mini Dot-Dispersion Indicator */}
              <svg viewBox="0 0 40 28" className="w-10 h-7" aria-label="Shot dispersion">
                <line x1="20" y1="2" x2="20" y2="26" stroke="#2A3A32" strokeWidth="1" />
                {(session.shots.length > 0 ? session.shots.slice(0, 5) : [session.medianMetrics]).map(
                  (shot, i) => {
                    const cx = Math.max(5, Math.min(35, 20 + shot.lateralDispersionYards * 1.1));
                    const cy = 10 + ((i * 3) % 8);
                    const fill = shot.isOutlier ? '#F59E0B' : i % 2 === 1 ? '#A3E635' : '#10B981';
                    return <circle key={i} cx={cx} cy={cy} r="2.5" fill={fill} />;
                  }
                )}
              </svg>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                {Math.round(session.avgCarryYards)}y
              </span>
            </div>
          </motion.button>
        ))}
      </main>
    </motion.div>
  );
};
