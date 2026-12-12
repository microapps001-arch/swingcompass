import React from 'react';
import { Toaster } from 'sonner';
import type { ScreenId } from '../../types/telemetry';
import { BottomNav } from './BottomNav';

interface MobileShellProps {
  children: React.ReactNode;
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  showBottomNav?: boolean;
  overlay?: React.ReactNode;
  className?: string;
}

export const MobileShell: React.FC<MobileShellProps> = ({
  children,
  activeScreen,
  onNavigate,
  showBottomNav = true,
  overlay,
  className = '',
}) => {
  return (
    <div className="min-h-screen w-full sm:bg-[#090E0B] sm:flex sm:items-center sm:justify-center sm:p-6">
      {/* Realistic Mobile Phone Frame on Desktop, Full-Screen Native on Mobile */}
      <div
        className={`relative min-h-screen sm:min-h-0 sm:h-[856px] sm:max-h-[92vh] w-full sm:w-[412px] max-w-[430px] mx-auto bg-surface sm:rounded-[46px] sm:border-[8px] sm:border-[#1E2B24] sm:shadow-[0_32px_90px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden ${className}`}
      >
        {overlay}
        {/* Native-style Toast Notifications */}
        <Toaster
          position="top-center"
          offset={56}
          toastOptions={{
            style: {
              background: '#1A2620',
              color: '#F5F7F6',
              border: '1px solid #2A3A32',
              borderRadius: '9999px',
              fontSize: '13px',
              fontFamily: 'Inter, sans-serif',
            },
          }}
        />

        {/* Simulated Mobile Status Bar (Desktop Preview Only) */}
        <div
          className="hidden sm:flex items-center justify-between px-7 pt-3.5 pb-1.5 shrink-0 select-none text-on-surface"
          aria-hidden="true"
        >
          <span className="font-label text-[13px] font-semibold tracking-tight tabular-nums">
            9:41
          </span>
          <div className="w-24 h-5 rounded-full bg-[#060907] border border-outline/40" />
          <div className="flex items-center gap-1.5 text-on-surface">
            <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>
              signal_cellular_alt
            </span>
            <span className="material-symbols-outlined" style={{ fontSize: '15px' }}>
              wifi
            </span>
            <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
              battery_full
            </span>
          </div>
        </div>

        {/* Scrollable App Viewport */}
        <div
          className={`flex-1 flex flex-col overflow-y-auto overflow-x-hidden no-scrollbar scroll-touch px-page-margin safe-area-top sm:pt-3 ${
            showBottomNav ? 'pb-28' : 'safe-area-bottom sm:pb-8'
          }`}
        >
          {children}
        </div>

        {showBottomNav && <BottomNav activeScreen={activeScreen} onNavigate={onNavigate} />}

        {/* Simulated Home Indicator Bar (Desktop Preview Only) */}
        <div
          className="hidden sm:flex items-center justify-center pb-2 pt-1 shrink-0 pointer-events-none"
          aria-hidden="true"
        >
          <div className="w-32 h-1 rounded-full bg-on-surface/25" />
        </div>
      </div>
    </div>
  );
};
