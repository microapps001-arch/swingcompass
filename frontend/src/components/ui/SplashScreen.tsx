import React from 'react';
import { Lottie } from 'lottie-react';
import { motion } from 'framer-motion';
import golfGreenAnimation from '../../assets/golf-green.json';

export const SplashScreen: React.FC = () => {
  return (
    <motion.div
      key="splash-screen"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-0 z-50 bg-surface flex flex-col items-center justify-center px-6 select-none"
      aria-label="SwingCompass loading"
    >
      <div className="relative flex flex-col items-center justify-center gap-4">
        <div
          className="absolute w-52 h-52 rounded-full bg-emerald/15 blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div className="relative w-56 h-56 flex items-center justify-center">
          <Lottie
            src={golfGreenAnimation}
            loop
            autoplay
            className="w-full h-full"
          />
        </div>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="font-headline text-headline-md text-on-surface tracking-tight">
            SwingCompass
          </h1>
          <span className="font-label text-label-sm text-emerald tracking-wide uppercase">
            AI Swing Telemetry
          </span>
        </div>
      </div>
    </motion.div>
  );
};
