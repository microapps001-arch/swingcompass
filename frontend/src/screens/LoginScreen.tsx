import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { AuthField, AuthShell } from '../components/ui/AuthShell';
import { IOS_SPRING } from '../components/ui/motion';
import { supabase } from '../services/supabase';

interface LoginScreenProps {
  onBack: () => void;
  onSuccess: () => void;
  onGoRegister: () => void;
  onGoRecovery: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onBack,
  onSuccess,
  onGoRegister,
  onGoRecovery,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim() || !email.includes('@')) {
      nextErrors.email = 'Enter a valid email address';
    }
    if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (!supabase) {
      toast.error('Supabase is not configured in .env');
      return;
    }

    setIsSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setIsSubmitting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success('Signed in to SwingCompass');
    onSuccess();
  };

  const handleOAuth = async (provider: 'apple' | 'google') => {
    if (!supabase) {
      toast.error('Supabase is not configured in .env');
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    });
    if (error) toast.error(error.message);
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to sync your swing telemetry, drills, and AI Coach history."
      onBack={onBack}
      footer={
        <p className="font-body text-body-sm text-on-surface-muted flex items-center gap-1">
          <span>New to SwingCompass?</span>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={IOS_SPRING}
            onClick={onGoRegister}
            className="min-h-[44px] px-1.5 inline-flex items-center font-label text-label-md text-emerald hover-opacity-90"
          >
            Create Account
          </motion.button>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
        <AuthField
          label="Email"
          type="email"
          value={email}
          onChange={(v) => {
            setEmail(v);
            if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
          }}
          placeholder="alex@swingcompass.ai"
          icon="mail"
          autoComplete="email"
          error={errors.email}
        />

        <div className="flex flex-col gap-1">
          <AuthField
            label="Password"
            type="password"
            value={password}
            onChange={(v) => {
              setPassword(v);
              if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
            }}
            placeholder="••••••••"
            icon="lock"
            autoComplete="current-password"
            error={errors.password}
          />
          <div className="flex justify-end">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              onClick={onGoRecovery}
              className="min-h-[44px] px-1 inline-flex items-center font-label text-label-sm text-emerald hover-opacity-90"
            >
              Forgot password?
            </motion.button>
          </div>
        </div>

        <motion.button
          type="submit"
          whileTap={{ scale: 0.97 }}
          transition={IOS_SPRING}
          disabled={isSubmitting}
          style={{ boxShadow: '0 0 28px rgba(16, 185, 129, 0.32)' }}
          className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 px-gutter-xl py-gutter-md rounded-full bg-emerald text-on-emerald font-label text-label-lg hover-opacity-90 disabled:opacity-60"
        >
          <span>{isSubmitting ? 'Signing in...' : 'Sign In'}</span>
        </motion.button>
      </form>

      <div className="flex items-center gap-3 py-0.5">
        <div className="flex-1 h-px bg-white/10" />
        <span className="font-label text-[11px] text-on-surface-muted uppercase tracking-wider">
          or continue with
        </span>
        <div className="flex-1 h-px bg-white/10" />
      </div>

      <div className="grid grid-cols-2 gap-gutter-sm">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={IOS_SPRING}
          onClick={() => handleOAuth('apple')}
          className="min-h-[48px] rounded-full bg-white/5 border border-white/10 text-on-surface font-label text-label-md inline-flex items-center justify-center gap-2 hover-surface card-3d-sm"
        >
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
            ios
          </span>
          <span>Apple</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={IOS_SPRING}
          onClick={() => handleOAuth('google')}
          className="min-h-[48px] rounded-full bg-white/5 border border-white/10 text-on-surface font-label text-label-md inline-flex items-center justify-center gap-2 hover-surface card-3d-sm"
        >
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
            account_circle
          </span>
          <span>Google</span>
        </motion.button>
      </div>
    </AuthShell>
  );
};
