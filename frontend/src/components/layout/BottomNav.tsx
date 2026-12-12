import React from 'react';
import { motion } from 'framer-motion';
import type { ScreenId } from '../../types/telemetry';
import { IOS_SPRING } from '../ui/motion';

interface BottomNavProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
}

const NAV_ITEMS: { id: ScreenId; label: string; icon: string }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'upload', label: 'Capture', icon: 'videocam' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'coach', label: 'AI Coach', icon: 'smart_toy' },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeScreen, onNavigate }) => {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed sm:absolute safe-area-nav-bottom sm:bottom-5 left-1/2 -translate-x-1/2 w-full max-w-[372px] px-page-margin z-30"
    >
      <div className="rounded-full bg-surface-container/95 backdrop-blur-md border border-outline px-gutter-sm py-1.5 grid grid-cols-4 items-center dock-3d">
        {NAV_ITEMS.map((item) => {
          const isActive = activeScreen === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={IOS_SPRING}
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[44px] gap-gutter-xs py-1.5 rounded-full transition-colors duration-100 ${
                isActive ? 'text-emerald' : 'text-on-surface-muted hover-text-light'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="bottom-nav-pill"
                  transition={IOS_SPRING}
                  className="absolute inset-0 rounded-full bg-emerald/10 border border-emerald/25 -z-10"
                />
              )}
              <span
                className="material-symbols-outlined"
                style={{
                  fontSize: '22px',
                  fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0",
                }}
              >
                {item.icon}
              </span>
              <span className="font-label text-label-sm">{item.label}</span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
};
