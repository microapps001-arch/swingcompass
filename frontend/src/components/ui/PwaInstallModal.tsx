import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { BottomSheet } from './BottomSheet';
import { IOS_SPRING } from './motion';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'swingcompass_pwa_dismissed';

interface PwaInstallModalProps {
  forceOpen?: boolean;
  onCloseExternal?: () => void;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({
  forceOpen = false,
  onCloseExternal,
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [open, setOpen] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua) && !('MSStream' in window);
    setIsIos(iosDevice);

    const dismissed = window.localStorage.getItem(DISMISS_KEY) === '1';

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!dismissed) {
        window.setTimeout(() => setOpen(true), 1200);
      }
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    // Show iOS Add-to-Home-Screen guide once after Splash finishes
    let iosTimer: number | undefined;
    if (iosDevice && !dismissed) {
      iosTimer = window.setTimeout(() => setOpen(true), 4600);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      if (iosTimer) window.clearTimeout(iosTimer);
    };
  }, []);

  useEffect(() => {
    if (forceOpen) setOpen(true);
  }, [forceOpen]);

  const handleClose = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
    onCloseExternal?.();
  };

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        toast.success('SwingCompass installed!');
        setDeferredPrompt(null);
        handleClose();
      }
      return;
    }
    if (isIos) {
      toast('Tap Share below and select "Add to Home Screen"');
    } else {
      toast('Use your browser menu → "Install SwingCompass"');
    }
  };

  return (
    <BottomSheet open={open} onClose={handleClose} title="Install SwingCompass App">
      <div className="flex flex-col gap-gutter-md">
        <div className="flex items-center gap-gutter-md rounded-xl bg-white/5 border border-white/10 p-gutter-md">
          <img
            src="/assets/swingcompass-icon.svg"
            alt="SwingCompass Icon"
            className="w-12 h-12 rounded-xl shrink-0"
          />
          <div className="flex flex-col min-w-0">
            <span className="font-headline text-title-md text-on-surface">SwingCompass</span>
            <span className="font-body text-body-sm text-on-surface-muted">
              Full-screen native feel, faster slow-mo playback &amp; instant range access.
            </span>
          </div>
        </div>

        {isIos ? (
          <div className="rounded-xl bg-emerald/10 border border-emerald/30 p-gutter-md flex flex-col gap-1.5 font-body text-body-sm text-on-surface">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald" style={{ fontSize: '18px' }}>
                ios_share
              </span>
              <span>1. Tap the Share button in Safari</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald" style={{ fontSize: '18px' }}>
                add_box
              </span>
              <span>2. Select &ldquo;Add to Home Screen&rdquo;</span>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-gutter-sm pt-1">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            onClick={handleClose}
            className="min-h-[46px] rounded-full bg-white/5 border border-white/10 text-on-surface-muted font-label text-label-md"
          >
            Not Now
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            onClick={handleInstall}
            style={{ boxShadow: '0 0 24px rgba(16, 185, 129, 0.3)' }}
            className="min-h-[46px] rounded-full bg-emerald text-on-emerald font-label text-label-md"
          >
            {isIos ? 'Got It' : 'Install App'}
          </motion.button>
        </div>
      </div>
    </BottomSheet>
  );
};
