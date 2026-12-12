import React from 'react';
import { motion } from 'framer-motion';
import { LanguageTogglePill } from '../components/ui/LanguageProvider';
import { IOS_SPRING, STAGGER_CONTAINER, STAGGER_ITEM } from '../components/ui/motion';
import type { BatchSession, ViewMode } from '../types/telemetry';

interface HomeScreenProps {
  selectedViewMode: ViewMode;
  onSelectViewMode: (mode: ViewMode) => void;
  onStartCapture: () => void;
  onOpenHistory: () => void;
  onOpenAuth: () => void;
  userName?: string | null;
  latestSession: BatchSession;
}

const SPARKLINE_SWINGS = [248, 251, 249, 255, 252, 254];

const RECENT_SESSIONS = [
  {
    id: 'recent-driver',
    title: 'Driver • 5 Swings',
    subtitle: 'Today • Down-The-Line',
    carry: '254y',
    tempo: 'Tempo 3.0:1',
  },
  {
    id: 'recent-iron',
    title: '7 Iron • 5 Swings',
    subtitle: 'Yesterday • Face-On',
    carry: '172y',
    tempo: 'Tempo 3.1:1',
  },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  selectedViewMode,
  onSelectViewMode,
  onStartCapture,
  onOpenHistory,
  onOpenAuth,
  userName,
  latestSession,
}) => {
  const displayFirstName = userName ? userName.trim().split(' ')[0] : null;
  const minSwing = Math.min(...SPARKLINE_SWINGS) - 3;
  const maxSwing = Math.max(...SPARKLINE_SWINGS);

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="relative flex-1 flex flex-col gap-gutter-lg"
    >
      {/* 1. Atmosphere: Topographic Contour Texture + Ambient Emerald Radial Glow */}
      <div
        className="pointer-events-none absolute -inset-x-6 -top-6 -bottom-24 overflow-hidden z-0"
        aria-hidden="true"
      >
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.11]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id="golf-topo-pattern"
              width="220"
              height="220"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M-20 38C22 18 64 54 110 36C156 18 190 4 240 30"
                fill="none"
                stroke="#10B981"
                strokeWidth="1.35"
              />
              <path
                d="M-20 68C30 48 70 86 118 64C166 42 196 34 240 60"
                fill="none"
                stroke="#F5F7F6"
                strokeWidth="1"
                strokeOpacity="0.45"
              />
              <path
                d="M-20 100C36 78 78 120 124 96C170 72 200 68 240 94"
                fill="none"
                stroke="#10B981"
                strokeWidth="1.35"
              />
              <path
                d="M-20 134C26 112 72 152 120 130C168 108 196 100 240 128"
                fill="none"
                stroke="#F5F7F6"
                strokeWidth="1"
                strokeOpacity="0.4"
              />
              <path
                d="M-20 170C34 146 82 188 130 164C178 140 204 136 240 164"
                fill="none"
                stroke="#10B981"
                strokeWidth="1.35"
              />
              <path
                d="M-20 204C32 180 78 220 126 198C174 176 202 168 240 198"
                fill="none"
                stroke="#F5F7F6"
                strokeWidth="1"
                strokeOpacity="0.45"
              />
              <ellipse
                cx="150"
                cy="78"
                rx="42"
                ry="22"
                transform="rotate(-12 150 78)"
                fill="none"
                stroke="#10B981"
                strokeWidth="1.2"
              />
              <ellipse
                cx="150"
                cy="78"
                rx="22"
                ry="11"
                transform="rotate(-12 150 78)"
                fill="none"
                stroke="#F5F7F6"
                strokeWidth="0.9"
                strokeOpacity="0.45"
              />
              <ellipse
                cx="58"
                cy="168"
                rx="44"
                ry="20"
                transform="rotate(10 58 168)"
                fill="none"
                stroke="#10B981"
                strokeWidth="1.2"
              />
              <ellipse
                cx="58"
                cy="168"
                rx="24"
                ry="10"
                transform="rotate(10 58 168)"
                fill="none"
                stroke="#F5F7F6"
                strokeWidth="0.9"
                strokeOpacity="0.4"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#golf-topo-pattern)" />
        </svg>
        <div
          className="absolute left-1/2 top-[26%] -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(16, 185, 129, 0.14) 0%, rgba(16, 185, 129, 0.05) 48%, transparent 72%)',
          }}
        />
      </div>

      {/* Component 1: Minimal Greeting & Quick Controls */}
      <motion.header
        variants={STAGGER_ITEM}
        className="relative z-10 flex items-center justify-between gap-gutter-md pt-gutter-xs"
      >
        <div className="flex flex-col gap-0.5 min-w-0">
          <p className="font-body text-body-sm text-on-surface-muted">SwingCompass Telemetry</p>
          <h1 className="font-headline text-headline-lg text-on-surface truncate">
            {displayFirstName ? `Welcome back, ${displayFirstName}` : 'Welcome to SwingCompass'}
          </h1>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <LanguageTogglePill />
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={IOS_SPRING}
            onClick={onOpenAuth}
            aria-label={userName ? 'Account & Settings' : 'Sign In'}
            title={userName ? `${userName} — Account & Settings` : 'Sign in'}
            className={`inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container/90 border hover-surface card-3d-sm ${
              userName ? 'border-emerald/50 text-emerald' : 'border-white/10 text-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
              {userName ? 'verified_user' : 'person'}
            </span>
          </motion.button>
        </div>
      </motion.header>

      {/* Main Bento Content */}
      <main className="relative z-10 flex flex-col gap-gutter-lg flex-1">
        {/* Component 2: Center Hero Card */}
        <motion.section
          variants={STAGGER_ITEM}
          className="rounded-xl bg-surface-container/90 backdrop-blur-md border border-white/10 p-gutter-xl flex flex-col gap-gutter-lg card-3d"
        >
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-emerald">AI Computer Vision Ready</span>
            <h2 className="font-headline text-headline-md text-on-surface">Capture 1–5 Swings</h2>
            <p className="font-body text-body-md text-on-surface-muted text-pretty">
              Instant tempo, swing plane, and carry dispersion telemetry.
            </p>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            onClick={onStartCapture}
            style={{ boxShadow: '0 0 28px rgba(16, 185, 129, 0.32)' }}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-full bg-emerald text-on-emerald font-label text-label-lg hover-opacity-90"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
              videocam
            </span>
            <span>New Swing Session</span>
          </motion.button>

          {/* Quick Selector Pills (44px min height) */}
          <div className="flex items-center justify-center gap-gutter-sm" role="group" aria-label="Camera angle">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              aria-pressed={selectedViewMode === 'lateral'}
              onClick={() => onSelectViewMode('lateral')}
              className={
                selectedViewMode === 'lateral'
                  ? 'min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-full bg-emerald text-on-emerald font-label text-label-sm whitespace-nowrap'
                  : 'min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-full bg-surface-container border border-white/10 text-on-surface-muted font-label text-label-sm hover-text-light whitespace-nowrap'
              }
            >
              <span>Face-On View</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              aria-pressed={selectedViewMode === 'rear'}
              onClick={() => onSelectViewMode('rear')}
              className={
                selectedViewMode === 'rear'
                  ? 'min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-full bg-emerald text-on-emerald font-label text-label-sm whitespace-nowrap'
                  : 'min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-full bg-surface-container border border-white/10 text-on-surface-muted font-label text-label-sm hover-text-light whitespace-nowrap'
              }
            >
              <span>Down-The-Line View</span>
            </motion.button>
          </div>
        </motion.section>

        {/* Component 3: Bottom Bento Grid (2 cards side-by-side with micro-visualizations) */}
        <motion.section
          variants={STAGGER_ITEM}
          className="grid grid-cols-2 gap-gutter-md items-stretch"
          aria-label="Key telemetry metrics"
        >
          {/* Avg Carry Card + 6-Swing Sparkline */}
          <article className="h-full rounded-xl bg-contrast-card text-on-contrast-card p-gutter-lg flex flex-col justify-between gap-gutter-md card-3d-light">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-md text-on-contrast-card-muted">Avg Carry</span>
              <span
                role="status"
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full bg-emerald-container text-on-emerald-container font-label text-label-sm tabular-nums"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '13px' }} aria-hidden="true">
                  trending_up
                </span>
                <span>{latestSession.carryDeltaLabel}</span>
              </span>
            </div>

            <div className="flex items-end justify-between gap-2">
              <p className="font-display text-display-lg-mobile text-on-contrast-card tabular-nums leading-none">
                {Math.round(latestSession.avgCarryYards)}y
              </p>

              {/* 6-Swing Vertical Bar Sparkline */}
              <div
                className="flex items-end gap-1 h-8 pb-0.5 shrink-0"
                aria-label="Last 6 swings carry trend"
              >
                {SPARKLINE_SWINGS.map((val, idx) => {
                  const pct = Math.max(28, Math.round(((val - minSwing) / (maxSwing - minSwing)) * 100));
                  const isLast = idx === SPARKLINE_SWINGS.length - 1;
                  return (
                    <span
                      key={idx}
                      className={`w-1.5 rounded-full transition-all ${
                        isLast ? 'bg-emerald' : 'bg-[#0F1713]/25'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  );
                })}
              </div>
            </div>
          </article>

          {/* Consistency Card + Minimalist Target Dispersion */}
          <article className="h-full rounded-xl bg-surface-container/90 backdrop-blur-md border border-white/10 p-gutter-lg flex flex-col justify-between gap-gutter-md card-3d">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-muted">Consistency</span>
            </div>

            <div className="flex items-end justify-between gap-2">
              <p className="font-display text-display-lg-mobile text-emerald tabular-nums leading-none">
                {latestSession.consistencyPct}%
              </p>

              {/* Minimalist Shot Dispersion Target */}
              <svg
                width="36"
                height="36"
                viewBox="0 0 36 36"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="shrink-0"
                aria-label="Shot grouping dispersion"
              >
                <circle cx="18" cy="18" r="15" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
                <circle cx="18" cy="18" r="9" stroke="rgba(255,255,255,0.16)" strokeWidth="1" strokeDasharray="2 2" />
                <circle cx="16" cy="17" r="2" fill="#10B981" />
                <circle cx="20" cy="15" r="2" fill="#10B981" fillOpacity="0.85" />
                <circle cx="18" cy="20" r="2" fill="#10B981" fillOpacity="0.9" />
                <circle cx="14" cy="19" r="1.75" fill="#A3E635" fillOpacity="0.85" />
                <circle cx="21" cy="19" r="1.75" fill="#10B981" fillOpacity="0.75" />
              </svg>
            </div>
          </article>
        </motion.section>

        {/* Component 4: Compact Recent Sessions Section */}
        <motion.section variants={STAGGER_ITEM} className="flex flex-col gap-gutter-sm" aria-label="Recent sessions">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="font-title text-title-sm text-on-surface">Recent Sessions</h3>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={IOS_SPRING}
              onClick={onOpenHistory}
              className="min-h-[36px] px-2 -mr-2 inline-flex items-center font-label text-label-sm text-emerald hover-opacity-90"
            >
              See All
            </motion.button>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {RECENT_SESSIONS.map((item) => (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.98 }}
                transition={IOS_SPRING}
                onClick={onOpenHistory}
                className="w-full text-left rounded-xl bg-white/5 backdrop-blur-md border border-white/10 px-gutter-lg py-3 flex items-center justify-between gap-gutter-md hover-surface card-3d-sm"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <div className="w-10 h-10 rounded-full bg-emerald/15 border border-emerald/30 flex items-center justify-center text-emerald shrink-0">
                    <span className="material-symbols-outlined" style={{ fontSize: '20px' }} aria-hidden="true">
                      sports_golf
                    </span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-sm text-on-surface truncate">{item.title}</span>
                    <span className="font-body text-body-sm text-on-surface-muted truncate">{item.subtitle}</span>
                  </div>
                </div>

                <div className="flex flex-col items-end shrink-0 tabular-nums">
                  <span className="font-title text-title-sm text-on-surface">{item.carry}</span>
                  <span className="font-label text-label-sm text-emerald">{item.tempo}</span>
                </div>
              </motion.button>
            ))}
          </div>
        </motion.section>
      </main>
    </motion.div>
  );
};
