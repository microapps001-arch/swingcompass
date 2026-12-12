import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { AuthField, AuthShell } from '../components/ui/AuthShell';
import { IOS_SPRING } from '../components/ui/motion';
import { supabase } from '../services/supabase';

interface RecoveryScreenProps {
  onBack: () => void;
  onGoLogin: () => void;
}

export const RecoveryScreen: React.FC<RecoveryScreenProps> = ({ onBack, onGoLogin }) => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);

  const [isSending, setIsSending] = useState(false);

  const sendReset = async () => {
    if (!supabase) {
      toast.error('Supabase is not configured in .env');
      return false;
    }
    setIsSending(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    });
    setIsSending(false);
    if (error) {
      toast.error(error.message);
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('Enter the email linked to your account');
      return;
    }
    setError(undefined);
    const ok = await sendReset();
    if (ok) {
      setSent(true);
      toast.success('Recovery link sent');
    }
  };

  return (
    <AuthShell
      title="Reset Password"
      subtitle={
        sent
          ? 'Follow the secure link we sent to regain access to your SwingCompass account.'
          : 'Enter your email and we will send you a one-tap recovery link.'
      }
      onBack={onBack}
      footer={
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={IOS_SPRING}
          onClick={onGoLogin}
          className="min-h-[44px] px-3 inline-flex items-center gap-1.5 font-label text-label-md text-emerald hover-opacity-90"
        >
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Sign In</span>
        </motion.button>
      }
    >
      {!sent ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg" noValidate>
          <AuthField
            label="Account Email"
            type="email"
            value={email}
            onChange={(v) => {
              setEmail(v);
              if (error) setError(undefined);
            }}
            placeholder="alex@swingcompass.ai"
            icon="mail"
            autoComplete="email"
            error={error}
          />

          <motion.button
            type="submit"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            disabled={isSending}
            style={{ boxShadow: '0 0 28px rgba(16, 185, 129, 0.32)' }}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 px-gutter-xl py-gutter-md rounded-full bg-emerald text-on-emerald font-label text-label-lg hover-opacity-90 disabled:opacity-60"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '19px' }} aria-hidden="true">
              mark_email_read
            </span>
            <span>{isSending ? 'Sending...' : 'Send Recovery Link'}</span>
          </motion.button>
        </form>
      ) : (
        <div className="flex flex-col items-center text-center gap-gutter-md py-2">
          <div className="w-14 h-14 rounded-full bg-emerald/15 border border-emerald/40 flex items-center justify-center text-emerald">
            <span className="material-symbols-outlined" style={{ fontSize: '28px' }} aria-hidden="true">
              forward_to_inbox
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-title-lg text-on-surface">Check Your Inbox</h2>
            <p className="font-body text-body-sm text-on-surface-muted">
              We sent a password reset link to{' '}
              <span className="text-on-surface font-medium">{email}</span>.
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={IOS_SPRING}
            disabled={isSending}
            onClick={async () => {
              const ok = await sendReset();
              if (ok) toast.success('Recovery link resent');
            }}
            className="min-h-[44px] px-gutter-lg rounded-full bg-white/5 border border-white/10 text-on-surface font-label text-label-sm hover-surface card-3d-sm disabled:opacity-60"
          >
            Resend Email
          </motion.button>
        </div>
      )}
    </AuthShell>
  );
};
