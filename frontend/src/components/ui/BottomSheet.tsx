import React from 'react';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { IOS_SPRING } from './motion';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({ open, onClose, title, children }) => {
  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 75 || info.velocity.y > 450) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed sm:absolute inset-0 z-50 flex items-end justify-center">
          {/* Backdrop with blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Draggable iOS Sheet */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.5 }}
            onDragEnd={handleDragEnd}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={IOS_SPRING}
            className="relative w-full max-w-[430px] rounded-t-xl bg-surface-container border-t border-x border-outline px-page-margin pt-3 pb-8 safe-area-bottom shadow-2xl"
          >
            {/* Drag Handle */}
            <div className="w-10 h-1 rounded-full bg-on-surface/25 mx-auto mb-4" aria-hidden="true" />

            <div className="flex items-center justify-between mb-4">
              <h2 className="font-headline text-title-lg text-on-surface">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container-high border border-outline text-on-surface-muted hover-text-light tactile-press"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
                  close
                </span>
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto no-scrollbar scroll-touch">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
