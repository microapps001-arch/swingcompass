import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { LanguageTogglePill } from './LanguageProvider';
import { IOS_SPRING, STAGGER_CONTAINER, STAGGER_ITEM } from './motion';

interface AuthShellProps {
  title: string;
  subtitle: string;
  onBack?: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const AuthShell: React.FC<AuthShellProps> = ({
  title,
  subtitle,
  onBack,
  children,
  footer,
}) => {
  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="relative flex-1 flex flex-col justify-between gap-gutter-lg pb-4"
    >
      {/* Topographic Atmosphere + Ambient Emerald Radial Glow (matches HomeScreen) */}
      <div
        className="pointer-events-none absolute -inset-x-6 -top-6 -bottom-24 overflow-hidden z-0"
        aria-hidden="true"
      >
        <svg className="absolute inset-0 w-full h-full opacity-[0.10]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="golf-auth-topo" width="220" height="220" patternUnits="userSpaceOnUse">
              <path
                d="M-20 38C22 18 64 54 110 36C156 18 190 4 240 30"
                fill="none"
                stroke="#10B981"
                strokeWidth="1.35"
              />
              <path
                d="M-20 100C36 78 78 120 124 96C170 72 200 68 240 94"
                fill="none"
                stroke="#10B981"
                strokeWidth="1.35"
              />
              <path
                d="M-20 170C34 146 82 188 130 164C178 140 204 136 240 164"
                fill="none"
                stroke="#F5F7F6"
                strokeWidth="1"
                strokeOpacity="0.4"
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
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#golf-auth-topo)" />
        </svg>
        <div
          className="absolute left-1/2 top-[28%] -translate-x-1/2 -translate-y-1/2 w-[320px] h-[320px] rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(16, 185, 129, 0.14) 0%, rgba(16, 185, 129, 0.04) 48%, transparent 72%)',
          }}
        />
      </div>

      {/* Top Navigation & Brand Header */}
      <motion.header variants={STAGGER_ITEM} className="relative z-10 flex flex-col gap-gutter-md pt-gutter-xs">
        <div className="flex items-center justify-between">
          {onBack ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={IOS_SPRING}
              onClick={onBack}
              aria-label="Back"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container/90 border border-white/10 text-on-surface hover-surface card-3d-sm"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
                arrow_back
              </span>
            </motion.button>
          ) : (
            <div className="w-11 h-11" aria-hidden="true" />
          )}

          <div className="flex items-center gap-2">
            <LanguageTogglePill />
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container/90 border border-white/10 card-3d-sm">
              <span className="w-2 h-2 rounded-full bg-emerald" aria-hidden="true" />
              <span className="font-label text-label-sm text-on-surface">SwingCompass ID</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1 pt-1">
          <h1 className="font-headline text-headline-lg text-on-surface tracking-tight">{title}</h1>
          <p className="font-body text-body-md text-on-surface-muted text-pretty">{subtitle}</p>
        </div>
      </motion.header>

      {/* Main 3D Auth Card */}
      <motion.main variants={STAGGER_ITEM} className="relative z-10 flex-1 flex flex-col justify-center">
        <div className="rounded-xl bg-surface-container/90 backdrop-blur-md border border-white/10 p-gutter-xl flex flex-col gap-gutter-lg card-3d">
          {children}
        </div>
      </motion.main>

      {/* Bottom Switcher Footer (Thumb Zone) */}
      {footer && (
        <motion.footer variants={STAGGER_ITEM} className="relative z-10 flex items-center justify-center">
          {footer}
        </motion.footer>
      )}
    </motion.div>
  );
};

interface AuthFieldProps {
  label: string;
  type?: 'text' | 'email' | 'password';
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  icon: string;
  autoComplete?: string;
  error?: string;
}

export const AuthField: React.FC<AuthFieldProps> = ({
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  icon,
  autoComplete,
  error,
}) => {
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (revealed ? 'text' : 'password') : type;

  return (
    <div className="flex flex-col gap-1.5">
      <label className="font-label text-label-sm text-on-surface-muted px-0.5">{label}</label>
      <div
        className={`flex items-center gap-2.5 rounded-xl bg-[#0B120E]/90 border px-3.5 min-h-[48px] transition-colors ${
          error ? 'border-error/80' : 'border-white/10 focus-within:border-emerald'
        }`}
      >
        <span className="material-symbols-outlined text-on-surface-muted shrink-0" style={{ fontSize: '19px' }} aria-hidden="true">
          {icon}
        </span>
        <input
          type={inputType}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="flex-1 bg-transparent border-0 outline-none focus:ring-0 text-on-surface placeholder:text-on-surface-muted/50 font-body text-body-md py-2.5"
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((prev) => !prev)}
            aria-label={revealed ? 'Hide password' : 'Show password'}
            className="w-9 h-9 -mr-1 inline-flex items-center justify-center rounded-full text-on-surface-muted hover-text-light tactile-press"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
              {revealed ? 'visibility_off' : 'visibility'}
            </span>
          </button>
        )}
      </div>
      {error && <span className="font-label text-[11px] text-error px-0.5">{error}</span>}
    </div>
  );
};
