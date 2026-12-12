import React from 'react';
import { motion } from 'framer-motion';
import { useLanguage } from '../components/ui/LanguageProvider';
import { IOS_SPRING } from '../components/ui/motion';

interface LandingPageProps {
  onLaunchApp: (initialScreen?: 'home' | 'login' | 'register') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onLaunchApp }) => {
  const { lang, setLang } = useLanguage();

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#080E0B] text-on-surface selection:bg-lime selection:text-on-lime overflow-x-hidden">
      {/* HERO SECTION (DRIVE Beyond Golf inspired aesthetic) */}
      <section className="relative min-h-screen flex flex-col justify-between px-5 sm:px-10 py-6 overflow-hidden">
        {/* Aerial Golf Green + Topographic Atmosphere */}
        <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
          <img
            src="/assets/hero-golf-aerial.jpg"
            alt=""
            className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 80% 65% at 50% 48%, rgba(8, 16, 11, 0.35) 0%, rgba(8, 14, 11, 0.72) 65%, #070C09 100%)',
            }}
          />
          {/* Subtle Topographic Course Contours */}
          <svg className="absolute inset-0 w-full h-full opacity-[0.14]" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="landing-topo" width="320" height="320" patternUnits="userSpaceOnUse">
                <path
                  d="M-30 55C40 20 95 85 165 50C235 15 280 10 350 45"
                  fill="none"
                  stroke="#A3E635"
                  strokeWidth="1.2"
                  strokeOpacity="0.6"
                />
                <path
                  d="M-30 135C45 95 110 165 180 125C250 85 295 85 350 125"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="1.2"
                  strokeOpacity="0.7"
                />
                <path
                  d="M-30 225C50 185 120 250 190 215C260 180 300 175 350 210"
                  fill="none"
                  stroke="#F5F7F6"
                  strokeWidth="0.9"
                  strokeOpacity="0.3"
                />
                <ellipse
                  cx="210"
                  cy="115"
                  rx="64"
                  ry="32"
                  transform="rotate(-14 210 115)"
                  fill="none"
                  stroke="#A3E635"
                  strokeWidth="1.1"
                  strokeOpacity="0.55"
                />
                <ellipse
                  cx="210"
                  cy="115"
                  rx="36"
                  ry="16"
                  transform="rotate(-14 210 115)"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="1"
                  strokeOpacity="0.5"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#landing-topo)" />
          </svg>
          {/* Putting Green Focal Halo */}
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full blur-3xl opacity-30"
            style={{ background: 'radial-gradient(circle, #10B981 0%, transparent 70%)' }}
          />
        </div>

        {/* Top Pill Navigation + Language Switcher */}
        <header className="relative z-10 flex items-center justify-between gap-4 max-w-6xl w-full mx-auto">
          <div className="hidden md:flex items-center gap-2 text-lime font-label text-label-md">
            <span className="w-2 h-2 rounded-full bg-lime" />
            <span>SWINGCOMPASS</span>
          </div>

          <nav
            aria-label="Primary"
            className="mx-auto md:mx-0 flex items-center gap-1 sm:gap-2 px-2 py-1.5 rounded-full border border-lime/55 bg-[#0B130E]/75 backdrop-blur-md overflow-x-auto no-scrollbar"
          >
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="px-3.5 py-1.5 rounded-full border border-lime text-lime font-label text-xs tracking-wider uppercase whitespace-nowrap"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollTo('telemetry')}
              className="px-3.5 py-1.5 rounded-full text-lime/80 hover:text-lime font-label text-xs tracking-wider uppercase whitespace-nowrap transition-colors"
            >
              Telemetry
            </button>
            <button
              type="button"
              onClick={() => scrollTo('coaching')}
              className="px-3.5 py-1.5 rounded-full text-lime/80 hover:text-lime font-label text-xs tracking-wider uppercase whitespace-nowrap transition-colors"
            >
              AI Coach
            </button>
            <button
              type="button"
              onClick={() => scrollTo('pricing')}
              className="px-3.5 py-1.5 rounded-full text-lime/80 hover:text-lime font-label text-xs tracking-wider uppercase whitespace-nowrap transition-colors"
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => onLaunchApp('home')}
              className="px-3.5 py-1.5 rounded-full bg-lime text-on-lime font-label text-xs font-semibold tracking-wider uppercase whitespace-nowrap"
            >
              Open App
            </button>
          </nav>

          {/* Language Switcher (EN / ES) */}
          <div
            data-no-translate="true"
            className="hidden sm:flex items-center gap-1.5 font-label text-xs tracking-wider"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                lang === 'en'
                  ? 'border border-lime text-lime bg-lime/10'
                  : 'text-lime/65 hover:text-lime'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('es')}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                lang === 'es'
                  ? 'border border-lime text-lime bg-lime/10'
                  : 'text-lime/65 hover:text-lime'
              }`}
            >
              ES
            </button>
          </div>
        </header>

        {/* Center Topographic Emblem + SWINGCOMPASS Wordmark */}
        <div className="relative z-10 flex flex-col items-center justify-center text-center my-auto py-12 gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-5">
            {/* Circular Topographic Logo Mark */}
            <svg
              width="92"
              height="92"
              viewBox="0 0 100 100"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="shrink-0 drop-shadow-[0_0_24px_rgba(163,230,53,0.28)]"
              aria-hidden="true"
            >
              <mask id="swingcompass-logo-mask">
                <circle cx="50" cy="50" r="46" fill="white" />
              </mask>
              <g mask="url(#swingcompass-logo-mask)" stroke="#A3E635" strokeWidth="2.1" strokeLinecap="round">
                <path d="M-5 24 C25 10, 45 45, 78 18 C92 8, 102 15, 110 22" />
                <path d="M-5 38 C22 24, 48 56, 82 32 C96 22, 105 28, 110 35" />
                <path d="M-5 52 C20 40, 46 68, 84 48 C98 40, 105 44, 110 50" />
                <path d="M-5 66 C24 56, 48 80, 86 64 C98 58, 105 62, 110 68" />
                <path d="M-5 80 C28 72, 52 92, 88 80 C98 76, 105 80, 110 85" />
                <ellipse cx="64" cy="60" rx="18" ry="11" transform="rotate(-18 64 60)" />
                <ellipse cx="64" cy="60" rx="9" ry="5" transform="rotate(-18 64 60)" />
              </g>
            </svg>

            <div className="flex flex-col items-center sm:items-start text-center sm:text-left leading-none">
              <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-tight text-lime">
                SWINGCOMPASS
              </h1>
              <span className="font-headline text-2xl sm:text-4xl font-light text-lime/90 tracking-tight mt-1">
                Beyond Telemetry
              </span>
            </div>
          </div>

          <p className="font-body text-base sm:text-lg text-lime/80 max-w-xl text-pretty">
            Computer vision 3D pose biomechanics, SAM 2.1 ball &amp; club tracking, and Tour-benchmarked PGA AI coaching from any smartphone video.
          </p>
        </div>

        {/* Bottom Pill Action Bar (DRIVE Layout) */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 max-w-6xl w-full mx-auto pb-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={IOS_SPRING}
            onClick={() => scrollTo('telemetry')}
            className="inline-flex items-center gap-3 pl-5 pr-2 py-2 rounded-full border border-lime/60 bg-[#0B130E]/75 backdrop-blur-md text-lime font-label text-xs tracking-wider uppercase hover:border-lime"
          >
            <span>Explore Telemetry</span>
            <span className="w-8 h-8 rounded-full border border-lime/60 flex items-center justify-center">
              <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                north_east
              </span>
            </span>
          </motion.button>

          <div className="flex flex-wrap items-center gap-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              onClick={() => onLaunchApp('home')}
              style={{ boxShadow: '0 0 28px rgba(163, 230, 53, 0.25)' }}
              className="inline-flex items-center gap-3 pl-5 pr-2 py-2 rounded-full bg-lime text-on-lime font-label text-xs font-semibold tracking-wider uppercase"
            >
              <span>Open App</span>
              <span className="w-8 h-8 rounded-full bg-on-lime/15 flex items-center justify-center">
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                  north_east
                </span>
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              onClick={() => onLaunchApp('register')}
              className="inline-flex items-center gap-3 pl-5 pr-2 py-2 rounded-full border border-lime/60 bg-[#0B130E]/75 backdrop-blur-md text-lime font-label text-xs tracking-wider uppercase hover:border-lime"
            >
              <span>Create Account</span>
              <span className="w-8 h-8 rounded-full border border-lime/60 flex items-center justify-center">
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                  north_east
                </span>
              </span>
            </motion.button>
          </div>
        </div>
      </section>

      {/* TELEMETRY SECTION */}
      <section id="telemetry" className="relative py-20 px-5 sm:px-10 border-t border-white/10 bg-[#0B120E]">
        <div className="max-w-6xl mx-auto flex flex-col gap-10">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="font-label text-xs uppercase tracking-widest text-emerald">
              Computer Vision Engine
            </span>
            <h2 className="font-headline text-3xl sm:text-4xl text-on-surface">
              Tour-Grade Biomechanics Without Launch Monitor Hardware
            </h2>
            <p className="font-body text-body-md text-on-surface-muted">
              Upload 1–5 swings in Face-On or Down-The-Line view. SwingCompass renders a 3x slow-motion 3D wireframe pose overlay and benchmarks every metric against PGA Tour windows.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <article className="rounded-xl bg-surface-container/90 border border-white/10 p-6 flex flex-col gap-3 card-3d">
              <span className="font-label text-xs text-lime uppercase tracking-wider">01 • 3D Cyber Pose</span>
              <h3 className="font-headline text-xl text-on-surface">Kinematics &amp; Stability</h3>
              <p className="font-body text-sm text-on-surface-muted">
                Measures Spine Tilt, Hip Sway (&lt;3.5cm target), Head Drop (&lt;2.5cm target), and Swing Plane directly from joint trajectories.
              </p>
            </article>

            <article className="rounded-xl bg-surface-container/90 border border-white/10 p-6 flex flex-col gap-3 card-3d">
              <span className="font-label text-xs text-emerald uppercase tracking-wider">02 • SAM 2.1 Optical</span>
              <h3 className="font-headline text-xl text-on-surface">Club &amp; Ball Flight</h3>
              <p className="font-body text-sm text-on-surface-muted">
                Segments club shaft and golf ball in rear view to track Tempo (3.0:1), Launch Angle, Ball Speed, and Carry Dispersion.
              </p>
            </article>

            <article className="rounded-xl bg-surface-container/90 border border-white/10 p-6 flex flex-col gap-3 card-3d">
              <span className="font-label text-xs text-lime uppercase tracking-wider">03 • Batch Median</span>
              <h3 className="font-headline text-xl text-on-surface">Outlier Filtering</h3>
              <p className="font-body text-sm text-on-surface-muted">
                Automatically discards mishit outliers across 1–5 swing batches to surface your true repeatable median swing.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* AI COACH & PRACTICE PLAN SECTION */}
      <section id="coaching" className="relative py-20 px-5 sm:px-10 border-t border-white/10 bg-[#080E0B] overflow-hidden">
        {/* Subtle background telemetry numbers (inspired by FittingPros studio banner) */}
        <div
          className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 hidden lg:grid grid-cols-3 gap-8 font-display text-4xl text-white/[0.04] select-none tabular-nums"
          aria-hidden="true"
        >
          <span>158.4</span>
          <span>3.0:1</span>
          <span>51.5°</span>
          <span>254.0</span>
          <span>12.2°</span>
          <span>-2.4</span>
          <span>2.2°</span>
          <span>31.8°</span>
          <span>96%</span>
        </div>

        <div className="relative z-10 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="flex flex-col gap-4">
            <span className="font-label text-xs uppercase tracking-widest text-emerald">
              DeepSeek-V3 PGA Specialist
            </span>
            <h2 className="font-headline text-3xl sm:text-4xl text-on-surface">
              Diagnose Energy Leaks &amp; Follow a 7-Day Practice Plan
            </h2>
            <p className="font-body text-body-md text-on-surface-muted">
              Every session generates a grounded Strength &amp; Focus Area diagnosis benchmarked against TrackMan 4 and Sportsbox 3D targets, plus a 3-session progressive range routine with measurable checkpoints.
            </p>
            <div className="pt-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={IOS_SPRING}
                onClick={() => onLaunchApp('home')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-emerald text-on-emerald font-label text-sm font-semibold"
              >
                <span>Try SwingCompass Now</span>
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                  arrow_forward
                </span>
              </motion.button>
            </div>
          </div>

          <div className="rounded-xl bg-surface-container/90 border border-emerald/35 p-6 flex flex-col gap-4 card-3d">
            <div className="flex items-center justify-between">
              <span className="font-label text-xs text-emerald uppercase tracking-wider">
                7-Day • 3 Sessions
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald/15 text-emerald font-label text-xs">
                Hip Sway &lt; 3.5cm
              </span>
            </div>
            <div className="flex flex-col gap-2.5">
              <div className="rounded-lg bg-white/5 border border-white/10 p-3.5">
                <p className="font-title text-sm text-on-surface">1. Feel &amp; Slow-Mo Control</p>
                <p className="font-body text-xs text-on-surface-muted mt-0.5">
                  50% speed swings with alignment stick feedback to isolate hip rotation.
                </p>
              </div>
              <div className="rounded-lg bg-white/5 border border-white/10 p-3.5">
                <p className="font-title text-sm text-on-surface">2. Block Range Practice</p>
                <p className="font-body text-xs text-on-surface-muted mt-0.5">
                  20–25 shots at 75% effort reinforcing 3.0:1 tempo transition.
                </p>
              </div>
              <div className="rounded-lg bg-white/5 border border-white/10 p-3.5">
                <p className="font-title text-sm text-on-surface">3. Transfer &amp; Re-Test</p>
                <p className="font-body text-xs text-on-surface-muted mt-0.5">
                  Full pre-shot routine + upload 3–5 swings in SwingCompass to verify progress.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PRICING SECTION */}
      <section id="pricing" className="py-20 px-5 sm:px-10 border-t border-white/10 bg-[#0B120E]">
        <div className="max-w-4xl mx-auto flex flex-col gap-10">
          <div className="text-center flex flex-col gap-2">
            <span className="font-label text-xs uppercase tracking-widest text-lime">
              Simple Plans
            </span>
            <h2 className="font-headline text-3xl sm:text-4xl text-on-surface">
              Start Free, Upgrade When You&apos;re Ready
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <article className="rounded-xl bg-surface-container/90 border border-white/10 p-7 flex flex-col justify-between gap-6 card-3d">
              <div className="flex flex-col gap-2">
                <span className="font-label text-xs text-on-surface-muted uppercase">Starter</span>
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-4xl text-on-surface">$0</span>
                  <span className="font-body text-sm text-on-surface-muted">/ month</span>
                </div>
                <ul className="flex flex-col gap-2 pt-3 font-body text-sm text-on-surface-muted">
                  <li>• Single-swing CV analysis</li>
                  <li>• 3x slow-mo 3D wireframe pose</li>
                  <li>• Core tempo &amp; plane metrics</li>
                </ul>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={IOS_SPRING}
                onClick={() => onLaunchApp('register')}
                className="w-full min-h-[46px] rounded-full bg-white/5 border border-white/15 text-on-surface font-label text-sm hover:bg-white/10"
              >
                Get Started Free
              </motion.button>
            </article>

            <article className="rounded-xl bg-surface-container/90 border border-lime/50 p-7 flex flex-col justify-between gap-6 card-3d">
              <div className="flex flex-col gap-2">
                <span className="font-label text-xs text-lime uppercase">SwingCompass Pro</span>
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-4xl text-lime">$14.99</span>
                  <span className="font-body text-sm text-on-surface-muted">/ month</span>
                </div>
                <ul className="flex flex-col gap-2 pt-3 font-body text-sm text-on-surface-muted">
                  <li>• Unlimited 1–5 swing batch median analysis</li>
                  <li>• SAM 2.1 rear ball &amp; club tracking</li>
                  <li>• DeepSeek-V3 PGA Coach + 7-day practice plans</li>
                  <li>• Cloud session sync across devices</li>
                </ul>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={IOS_SPRING}
                onClick={() => onLaunchApp('register')}
                style={{ boxShadow: '0 0 24px rgba(163, 230, 53, 0.25)' }}
                className="w-full min-h-[46px] rounded-full bg-lime text-on-lime font-label text-sm font-semibold"
              >
                Start Pro Trial
              </motion.button>
            </article>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="py-10 px-5 sm:px-10 border-t border-white/10 bg-[#070C09]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-on-surface-muted font-body">
          <div className="flex items-center gap-2 text-lime font-label">
            <span className="w-2 h-2 rounded-full bg-lime" />
            <span>SWINGCOMPASS • Beyond Telemetry</span>
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => onLaunchApp('home')} className="hover:text-lime">
              Open App
            </button>
            <button type="button" onClick={() => onLaunchApp('login')} className="hover:text-lime">
              Sign In
            </button>
            <span>© {new Date().getFullYear()} SwingCompass</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
