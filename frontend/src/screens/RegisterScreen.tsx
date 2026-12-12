import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { AuthField, AuthShell } from '../components/ui/AuthShell';
import { IOS_SPRING } from '../components/ui/motion';
import { supabase } from '../services/supabase';

interface RegisterScreenProps {
  onBack: () => void;
  onSuccess: () => void;
  onGoLogin: () => void;
}

const HANDICAP_TIERS = ['Scratch (<5)', 'Mid (5–15)', 'High (15+)'] as const;

export const RegisterScreen: React.FC<RegisterScreenProps> = ({
  onBack,
  onSuccess,
  onGoLogin,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [handicapTier, setHandicapTier] = useState<(typeof HANDICAP_TIERS)[number]>('Mid (5–15)');
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const strengthLevel =
    password.length === 0 ? 0 : password.length < 6 ? 1 : password.length < 9 ? 2 : /[0-9!@#$%^&*]/.test(password) ? 4 : 3;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; email?: string; password?: string } = {};
    if (fullName.trim().length < 2) {
      nextErrors.name = 'Enter your name';
    }
    if (!email.trim() || !email.includes('@')) {
      nextErrors.email = 'Enter a valid email address';
    }
    if (password.length < 6) {
      nextErrors.password = 'Use at least 6 characters';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (!supabase) {
      toast.error('Supabase is not configured in .env');
      return;
    }

    setIsSubmitting(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: fullName.trim(),
          handicap_bracket: handicapTier,
        },
      },
    });
    setIsSubmitting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    const firstName = fullName.trim().split(' ')[0];
    if (data.session) {
      toast.success(`Welcome to SwingCompass, ${firstName}!`);
      onSuccess();
    } else {
      toast.success(`Account created! Check ${email.trim()} to confirm.`);
      onGoLogin();
    }
  };

  return (
    <AuthShell
      title="Create Account"
      subtitle="Personalize Tour benchmarks and save your swing sessions in the cloud."
      onBack={onBack}
      footer={
        <p className="font-body text-body-sm text-on-surface-muted flex items-center gap-1">
          <span>Already have an account?</span>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={IOS_SPRING}
            onClick={onGoLogin}
            className="min-h-[44px] px-1.5 inline-flex items-center font-label text-label-md text-emerald hover-opacity-90"
          >
            Sign In
          </motion.button>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
        <AuthField
          label="Full Name"
          type="text"
          value={fullName}
          onChange={(v) => {
            setFullName(v);
            if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
          }}
          placeholder="Alex Rivera"
          icon="person"
          autoComplete="name"
          error={errors.name}
        />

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

        <div className="flex flex-col gap-1.5">
          <AuthField
            label="Password"
            type="password"
            value={password}
            onChange={(v) => {
              setPassword(v);
              if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
            }}
            placeholder="Minimum 6 characters"
            icon="lock"
            autoComplete="new-password"
            error={errors.password}
          />
          {password.length > 0 && (
            <div className="grid grid-cols-4 gap-1.5 px-0.5 pt-0.5" aria-label="Password strength">
              {[1, 2, 3, 4].map((step) => (
                <span
                  key={step}
                  className={`h-1 rounded-full transition-colors ${
                    strengthLevel >= step
                      ? strengthLevel <= 1
                        ? 'bg-amber'
                        : 'bg-emerald'
                      : 'bg-white/10'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Handicap Benchmark Selector (Selection over manual input) */}
        <div className="flex flex-col gap-1.5 pt-0.5">
          <span className="font-label text-label-sm text-on-surface-muted px-0.5">
            Current Handicap Bracket
          </span>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Handicap bracket">
            {HANDICAP_TIERS.map((tier) => {
              const active = handicapTier === tier;
              return (
                <motion.button
                  key={tier}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={IOS_SPRING}
                  onClick={() => setHandicapTier(tier)}
                  className={
                    active
                      ? 'min-h-[44px] px-2 rounded-full bg-emerald text-on-emerald font-label text-[11px] whitespace-nowrap'
                      : 'min-h-[44px] px-2 rounded-full bg-white/5 border border-white/10 text-on-surface-muted font-label text-[11px] hover-text-light whitespace-nowrap'
                  }
                >
                  {tier}
                </motion.button>
              );
            })}
          </div>
        </div>

        <motion.button
          type="submit"
          whileTap={{ scale: 0.97 }}
          transition={IOS_SPRING}
          disabled={isSubmitting}
          style={{ boxShadow: '0 0 28px rgba(163, 230, 53, 0.25)' }}
          className="w-full min-h-[50px] mt-1 inline-flex items-center justify-center gap-2 px-gutter-xl py-gutter-md rounded-full bg-lime text-on-lime font-label text-label-lg hover-opacity-90 disabled:opacity-60"
        >
          <span>{isSubmitting ? 'Creating account...' : 'Create Account'}</span>
        </motion.button>
      </form>
    </AuthShell>
  );
};
