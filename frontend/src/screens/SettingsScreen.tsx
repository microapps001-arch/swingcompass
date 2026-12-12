import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { AuthField } from '../components/ui/AuthShell';
import { BottomSheet } from '../components/ui/BottomSheet';
import { LanguageTogglePill } from '../components/ui/LanguageProvider';
import { IOS_SPRING, STAGGER_CONTAINER, STAGGER_ITEM } from '../components/ui/motion';
import { updateUserProfile, type UserProfile } from '../services/api';
import { supabase } from '../services/supabase';

interface SettingsScreenProps {
  profile: UserProfile | null;
  userEmail: string | null;
  onBack: () => void;
  onProfileUpdated: (updated: Partial<UserProfile>) => void;
  onSignedOut: () => void;
}

const HANDICAP_BRACKETS = ['Scratch (<5)', 'Mid (5–15)', 'High (15+)'] as const;

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  profile,
  userEmail,
  onBack,
  onProfileUpdated,
  onSignedOut,
}) => {
  const [fullName, setFullName] = useState(profile?.fullName || 'Alex');
  const [handicapBracket, setHandicapBracket] = useState(profile?.handicapBracket || 'Mid (5–15)');
  const [handicapIndex, setHandicapIndex] = useState<number>(profile?.handicapIndex ?? 8.4);
  const [savingProfile, setSavingProfile] = useState(false);

  const [cameraStatus, setCameraStatus] = useState<'granted' | 'prompt' | 'denied'>('prompt');
  const [passwordSheetOpen, setPasswordSheetOpen] = useState(false);
  const [planSheetOpen, setPlanSheetOpen] = useState(false);
  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const tier = profile?.subscriptionTier || 'free';
  const isPro = tier.toLowerCase() !== 'free';

  useEffect(() => {
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'camera' as PermissionName })
        .then((res) => {
          if (res.state === 'granted' || res.state === 'denied' || res.state === 'prompt') {
            setCameraStatus(res.state);
          }
        })
        .catch(() => {});
    }
  }, []);

  const handleRequestCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
      setCameraStatus('granted');
      toast.success('Camera permission granted');
    } catch {
      setCameraStatus('denied');
      toast.error('Camera access denied in browser/device settings');
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      await updateUserProfile({
        fullName: fullName.trim() || 'Alex',
        handicapBracket,
        handicapIndex,
      });
      onProfileUpdated({
        fullName: fullName.trim() || 'Alex',
        handicapBracket,
        handicapIndex,
      });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (!supabase) return;

    setUpdatingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setUpdatingPassword(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    setPasswordSheetOpen(false);
    toast.success('Password updated successfully');
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    toast('Signed out of SwingCompass');
    onSignedOut();
  };

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="flex-1 flex flex-col gap-gutter-lg pb-6"
    >
      {/* Header */}
      <motion.header variants={STAGGER_ITEM} className="flex items-center justify-between gap-gutter-md">
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          transition={IOS_SPRING}
          onClick={onBack}
          aria-label="Back to Home"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-white/10 text-on-surface hover-surface card-3d-sm"
        >
          <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
            arrow_back
          </span>
        </motion.button>

        <h1 className="font-headline text-title-lg text-on-surface">Account & Settings</h1>

        <span
          className={`px-3 py-1 rounded-full font-label text-label-sm border ${
            isPro
              ? 'bg-emerald/15 border-emerald/40 text-emerald'
              : 'bg-white/5 border-white/10 text-on-surface-muted'
          }`}
        >
          {isPro ? 'Pro' : 'Free'}
        </span>
      </motion.header>

      {/* 1. Profile & Handicap Card */}
      <motion.section
        variants={STAGGER_ITEM}
        className="rounded-xl bg-surface-container/90 backdrop-blur-md border border-white/10 p-gutter-xl flex flex-col gap-gutter-md card-3d"
      >
        <div className="flex items-center gap-gutter-md">
          <div className="w-12 h-12 rounded-full bg-emerald/15 border border-emerald/40 flex items-center justify-center text-emerald shrink-0">
            <span className="material-symbols-outlined" style={{ fontSize: '24px' }} aria-hidden="true">
              verified_user
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-title-md text-on-surface truncate">{fullName}</span>
            <span className="font-body text-body-sm text-on-surface-muted truncate">
              {userEmail || 'Signed in with SwingCompass ID'}
            </span>
          </div>
        </div>

        <AuthField
          label="Display Name"
          value={fullName}
          onChange={setFullName}
          placeholder="Your name"
          icon="person"
        />

        {/* Handicap Stepper + Bracket */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="font-label text-label-sm text-on-surface-muted">Handicap Index</span>
          <div className="flex items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={IOS_SPRING}
              onClick={() => setHandicapIndex((h) => Math.max(0, Number((h - 0.5).toFixed(1))))}
              aria-label="Decrease handicap"
              className="w-10 h-10 rounded-full bg-white/5 border border-white/10 text-on-surface inline-flex items-center justify-center"
            >
              −
            </motion.button>
            <span className="font-headline text-title-md text-emerald tabular-nums w-12 text-center">
              {handicapIndex.toFixed(1)}
            </span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={IOS_SPRING}
              onClick={() => setHandicapIndex((h) => Math.min(36, Number((h + 0.5).toFixed(1))))}
              aria-label="Increase handicap"
              className="w-10 h-10 rounded-full bg-white/5 border border-white/10 text-on-surface inline-flex items-center justify-center"
            >
              +
            </motion.button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Handicap bracket">
          {HANDICAP_BRACKETS.map((tierLabel) => {
            const active = handicapBracket === tierLabel;
            return (
              <motion.button
                key={tierLabel}
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={IOS_SPRING}
                onClick={() => setHandicapBracket(tierLabel)}
                className={
                  active
                    ? 'min-h-[42px] px-2 rounded-full bg-emerald text-on-emerald font-label text-[11px] whitespace-nowrap'
                    : 'min-h-[42px] px-2 rounded-full bg-white/5 border border-white/10 text-on-surface-muted font-label text-[11px] hover-text-light whitespace-nowrap'
                }
              >
                {tierLabel}
              </motion.button>
            );
          })}
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={IOS_SPRING}
          disabled={savingProfile}
          onClick={handleSaveProfile}
          className="w-full min-h-[46px] rounded-full bg-emerald text-on-emerald font-label text-label-md hover-opacity-90 disabled:opacity-60"
        >
          {savingProfile ? 'Saving...' : 'Save Profile'}
        </motion.button>
      </motion.section>

      {/* 2. Subscription & Billing Card */}
      <motion.section
        variants={STAGGER_ITEM}
        className="rounded-xl bg-surface-container/90 backdrop-blur-md border border-white/10 p-gutter-xl flex flex-col gap-gutter-md card-3d"
      >
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-emerald uppercase tracking-wide">
              Subscription
            </span>
            <h2 className="font-headline text-title-lg text-on-surface">
              {isPro ? 'SwingCompass Pro' : 'Free Plan'}
            </h2>
          </div>
          <span className="material-symbols-outlined text-lime" style={{ fontSize: '26px' }} aria-hidden="true">
            workspace_premium
          </span>
        </div>

        <p className="font-body text-body-sm text-on-surface-muted">
          {isPro
            ? 'Unlimited 5-swing batches, 3D cyber pose overlays, and DeepSeek-V3 PGA coaching.'
            : 'Upgrade to SwingCompass Pro for unlimited cloud swing history, 5-shot batches, and Tour coaching.'}
        </p>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            onClick={() => setPlanSheetOpen(true)}
            className="min-h-[46px] px-3 rounded-full bg-lime text-on-lime font-label text-label-sm hover-opacity-90"
          >
            {isPro ? 'Change Plan' : 'Upgrade to Pro'}
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            onClick={() =>
              toast('Billing portal will connect via Supabase Edge Function')
            }
            className="min-h-[46px] px-3 rounded-full bg-white/5 border border-white/10 text-on-surface font-label text-label-sm hover-surface card-3d-sm"
          >
            Manage / Cancel
          </motion.button>
        </div>
      </motion.section>

      {/* 3. Permissions & Preferences */}
      <motion.section
        variants={STAGGER_ITEM}
        className="rounded-xl bg-surface-container/90 backdrop-blur-md border border-white/10 p-gutter-xl flex flex-col gap-gutter-md card-3d"
      >
        <span className="font-label text-label-sm text-on-surface-muted uppercase tracking-wide">
          Permissions & Preferences
        </span>

        <div className="flex items-center justify-between gap-2 min-h-[44px]">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-emerald" style={{ fontSize: '20px' }} aria-hidden="true">
              videocam
            </span>
            <div className="flex flex-col">
              <span className="font-title text-title-sm text-on-surface">Camera Access</span>
              <span className="font-body text-body-sm text-on-surface-muted capitalize">
                Status: {cameraStatus}
              </span>
            </div>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            transition={IOS_SPRING}
            onClick={handleRequestCamera}
            className="min-h-[40px] px-3.5 rounded-full bg-white/5 border border-white/10 text-on-surface font-label text-label-sm hover-surface"
          >
            {cameraStatus === 'granted' ? 'Verified' : 'Allow'}
          </motion.button>
        </div>

        <div className="h-px bg-white/10" />

        <div className="flex items-center justify-between gap-2 min-h-[44px]">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-emerald" style={{ fontSize: '20px' }} aria-hidden="true">
              language
            </span>
            <span className="font-title text-title-sm text-on-surface">App Language</span>
          </div>
          <LanguageTogglePill />
        </div>
      </motion.section>

      {/* 4. Security & Account Actions */}
      <motion.section
        variants={STAGGER_ITEM}
        className="rounded-xl bg-surface-container/90 backdrop-blur-md border border-white/10 p-gutter-xl flex flex-col gap-gutter-sm card-3d"
      >
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          transition={IOS_SPRING}
          onClick={() => setPasswordSheetOpen(true)}
          className="w-full min-h-[46px] flex items-center justify-between px-2 rounded-lg hover-surface"
        >
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-on-surface-muted" style={{ fontSize: '20px' }}>
              lock_reset
            </span>
            <span className="font-title text-title-sm text-on-surface">Change Password</span>
          </div>
          <span className="material-symbols-outlined text-on-surface-muted" style={{ fontSize: '18px' }}>
            chevron_right
          </span>
        </motion.button>

        <div className="h-px bg-white/10" />

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          transition={IOS_SPRING}
          onClick={handleSignOut}
          className="w-full min-h-[46px] flex items-center justify-between px-2 rounded-lg hover-surface text-amber"
        >
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
              logout
            </span>
            <span className="font-title text-title-sm">Sign Out</span>
          </div>
        </motion.button>

        <div className="h-px bg-white/10" />

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          transition={IOS_SPRING}
          onClick={() => setDeleteSheetOpen(true)}
          className="w-full min-h-[46px] flex items-center justify-between px-2 rounded-lg hover-surface text-error"
        >
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
              delete_forever
            </span>
            <span className="font-title text-title-sm">Delete Account</span>
          </div>
        </motion.button>
      </motion.section>

      {/* Change Password BottomSheet */}
      <BottomSheet
        open={passwordSheetOpen}
        onClose={() => setPasswordSheetOpen(false)}
        title="Change Password"
      >
        <form onSubmit={handleUpdatePassword} className="flex flex-col gap-gutter-md">
          <AuthField
            label="New Password"
            type="password"
            value={newPassword}
            onChange={setNewPassword}
            placeholder="Minimum 6 characters"
            icon="lock"
            autoComplete="new-password"
          />
          <AuthField
            label="Confirm Password"
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Repeat new password"
            icon="lock"
            autoComplete="new-password"
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            disabled={updatingPassword}
            className="w-full min-h-[50px] mt-1 rounded-full bg-emerald text-on-emerald font-label text-label-lg hover-opacity-90 disabled:opacity-60"
          >
            {updatingPassword ? 'Updating...' : 'Update Password'}
          </motion.button>
        </form>
      </BottomSheet>

      {/* Plan Upgrade BottomSheet */}
      <BottomSheet
        open={planSheetOpen}
        onClose={() => setPlanSheetOpen(false)}
        title="SwingCompass Plans"
      >
        <div className="flex flex-col gap-gutter-md">
          <div className="rounded-xl bg-emerald/10 border border-emerald/40 p-gutter-lg flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-headline text-title-lg text-on-surface">SwingCompass Pro</span>
              <span className="font-headline text-title-md text-emerald">$14.99 / mo</span>
            </div>
            <p className="font-body text-body-sm text-on-surface-muted">
              Unlimited 5-shot batches, cloud history sync, 3D cyber pose overlays, and 7-day PGA practice plans.
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            onClick={() => {
              setPlanSheetOpen(false);
              toast('Checkout Edge Function ready to connect');
            }}
            className="w-full min-h-[50px] rounded-full bg-lime text-on-lime font-label text-label-lg hover-opacity-90"
          >
            Continue to Checkout
          </motion.button>
        </div>
      </BottomSheet>

      {/* Delete Account Confirmation BottomSheet */}
      <BottomSheet
        open={deleteSheetOpen}
        onClose={() => setDeleteSheetOpen(false)}
        title="Delete Account"
      >
        <div className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-sm text-on-surface-muted">
            Account deletion will execute via a secure Supabase Edge Function with service-role permissions.
          </p>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={IOS_SPRING}
              onClick={() => setDeleteSheetOpen(false)}
              className="min-h-[48px] rounded-full bg-white/5 border border-white/10 text-on-surface font-label text-label-md"
            >
              Keep Account
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={IOS_SPRING}
              onClick={() => {
                setDeleteSheetOpen(false);
                toast('Delete account Edge Function pending setup');
              }}
              className="min-h-[48px] rounded-full bg-error text-white font-label text-label-md"
            >
              Confirm Delete
            </motion.button>
          </div>
        </div>
      </BottomSheet>
    </motion.div>
  );
};
