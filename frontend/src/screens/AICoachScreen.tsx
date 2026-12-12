import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { IOS_SPRING, STAGGER_CONTAINER, STAGGER_ITEM } from '../components/ui/motion';
import type { BatchSession, ChatMessage } from '../types/telemetry';

interface AICoachScreenProps {
  session: BatchSession;
  onSendMessage: (session: BatchSession, question: string) => Promise<string>;
}

export const AICoachScreen: React.FC<AICoachScreenProps> = ({ session, onSendMessage }) => {
  const [input, setInput] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const askCoach = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || isLoading) return;
    setIsLoading(true);
    try {
      const answer = await onSendMessage(session, trimmed);
      setReply(answer);
      setHistory((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          role: 'user',
          content: trimmed,
          timestamp: 'Now',
        },
        {
          id: `a-${Date.now() + 1}`,
          role: 'assistant',
          content: answer,
          timestamp: 'Now',
        },
      ]);
    } catch {
      toast.error('AI Coach is temporarily unavailable');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const q = input;
    setInput('');
    await askCoach(q);
  };

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="flex-1 flex flex-col justify-between gap-section"
    >
      {/* Component 1: Minimal Header with Subtle Green Status Dot */}
      <motion.header variants={STAGGER_ITEM} className="flex items-center justify-between gap-gutter-md pt-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span
            role="status"
            aria-label="Online"
            className="inline-block w-2.5 h-2.5 rounded-full bg-emerald"
          />
          <h1 className="font-headline text-headline-md text-on-surface">SwingCompass AI Coach</h1>
        </div>
        <span className="font-label text-label-sm text-on-surface-muted">
          {session.clubType} {session.shotCount === 1 ? 'Swing' : 'Batch'}
        </span>
      </motion.header>

      {/* Component 2: Structured Conversational Interface */}
      <main className="flex flex-col gap-gutter-xl flex-1 justify-start">
        {/* Summarized Insight Card from Latest Batch */}
        <motion.article
          variants={STAGGER_ITEM}
          className="rounded-xl bg-surface-container/90 backdrop-blur-md border border-outline p-gutter-xl flex flex-col gap-gutter-md card-3d"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-emerald">
              {session.shotCount === 1
                ? 'Latest Swing Summary'
                : `Latest ${session.shotCount}-Shot Summary`}
            </span>
            <span className="font-label text-label-sm text-on-surface-muted tabular-nums">
              Just now
            </span>
          </div>
          <p className="font-body text-body-lg text-on-surface text-pretty">
            {session.coach.batchSummary}
          </p>
        </motion.article>

        {/* Dynamic Reply Container / Skeleton Loader */}
        {(reply || isLoading) && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={IOS_SPRING}
            className="rounded-xl bg-surface-container-high border border-emerald p-gutter-xl flex flex-col gap-gutter-xs card-3d"
          >
            <span className="font-label text-label-sm text-emerald">
              AI Coach {history.length > 0 && !isLoading ? `• ${history[history.length - 2]?.content}` : ''}
            </span>
            {isLoading ? (
              <div className="flex flex-col gap-2 pt-1 animate-pulse">
                <div className="h-3.5 w-11/12 rounded-full bg-surface-container" />
                <div className="h-3.5 w-4/5 rounded-full bg-surface-container" />
              </div>
            ) : (
              <p className="font-body text-body-md text-on-surface text-pretty">{reply}</p>
            )}
          </motion.div>
        )}

        {/* 2 Tappable Quick-Prompt Pills (44px+ hit targets) */}
        <motion.div
          variants={STAGGER_ITEM}
          className="flex flex-col items-start gap-gutter-sm"
          role="group"
          aria-label="Quick prompts"
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            disabled={isLoading}
            onClick={() => askCoach('How do I fix my primary focus area?')}
            className="min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-md rounded-full bg-surface-container border border-outline text-on-surface font-label text-label-md hover-border-emerald text-left"
          >
            <span>How do I fix my primary focus area?</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            disabled={isLoading}
            onClick={() => askCoach('How can I gain more carry yards safely?')}
            className="min-h-[44px] inline-flex items-center justify-center px-gutter-lg py-gutter-md rounded-full bg-surface-container border border-outline text-on-surface font-label text-label-md hover-border-emerald text-left"
          >
            <span>How can I gain more carry yards safely?</span>
          </motion.button>
        </motion.div>
      </main>

      {/* Component 3: Clean Bottom Input Bar */}
      <motion.form
        variants={STAGGER_ITEM}
        onSubmit={handleSubmit}
        className="flex items-center gap-gutter-sm rounded-full bg-surface-container border border-outline p-gutter-xs pl-gutter-lg"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about your swing..."
          aria-label="Ask SwingCompass AI Coach"
          className="flex-1 min-h-[40px] bg-transparent border-0 text-on-surface placeholder-on-surface-muted font-body text-body-md focus:ring-0 p-0"
        />
        <motion.button
          type="submit"
          whileTap={{ scale: 0.92 }}
          transition={IOS_SPRING}
          disabled={isLoading}
          aria-label="Send message"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-lime text-on-lime hover-opacity-90 shrink-0 disabled:opacity-50"
        >
          <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
            arrow_upward
          </span>
        </motion.button>
      </motion.form>
    </motion.div>
  );
};
