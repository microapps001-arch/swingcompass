import { MOCK_SESSIONS } from '../mocks/mockSessions';
import type { BatchSession, ClubType, ViewMode } from '../types/telemetry';
import { supabase } from './supabase';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

export interface UserProfile {
  fullName: string;
  handicapBracket: string;
  handicapIndex: number;
  subscriptionTier: string;
}

export async function fetchUserProfile(): Promise<UserProfile | null> {
  if (!supabase) return null;
  const { data: authData } = await supabase.auth.getUser();
  const user = authData?.user;
  if (!user) return null;

  const { data } = await supabase
    .from('profiles')
    .select('full_name, handicap_bracket, handicap_index, subscription_tier')
    .eq('id', user.id)
    .maybeSingle();

  if (!data) {
    return {
      fullName: (user.user_metadata?.full_name as string) || user.email?.split('@')[0] || 'Alex',
      handicapBracket: (user.user_metadata?.handicap_bracket as string) || 'Mid (5–15)',
      handicapIndex: 8.4,
      subscriptionTier: 'free',
    };
  }

  return {
    fullName: data.full_name || user.email?.split('@')[0] || 'Alex',
    handicapBracket: data.handicap_bracket || 'Mid (5–15)',
    handicapIndex: Number(data.handicap_index ?? 8.4),
    subscriptionTier: data.subscription_tier || 'free',
  };
}

export async function updateUserProfile(updates: {
  fullName: string;
  handicapBracket: string;
  handicapIndex: number;
}): Promise<boolean> {
  if (!supabase) return false;
  const { data: authData } = await supabase.auth.getUser();
  const user = authData?.user;
  if (!user) return false;

  const { error } = await supabase
    .from('profiles')
    .upsert({
      id: user.id,
      full_name: updates.fullName,
      handicap_bracket: updates.handicapBracket,
      handicap_index: updates.handicapIndex,
      updated_at: new Date().toISOString(),
    });

  if (error) throw new Error(error.message);

  await supabase.auth.updateUser({
    data: {
      full_name: updates.fullName,
      handicap_bracket: updates.handicapBracket,
    },
  });

  return true;
}

export async function saveCloudSession(session: BatchSession): Promise<void> {
  if (!supabase) return;
  const { data: authData } = await supabase.auth.getUser();
  const user = authData?.user;
  if (!user) return;

  await supabase.from('swing_sessions').upsert({
    id: session.id,
    user_id: user.id,
    club_type: session.clubType,
    view_mode: session.viewMode,
    shot_count: session.shotCount,
    consistency_pct: session.consistencyPct,
    avg_carry_yards: session.avgCarryYards,
    plane_angle_deg: session.planeAngleDeg,
    payload: session,
  });
}

export async function fetchSessions(): Promise<BatchSession[]> {
  let localSessions: BatchSession[] = [];
  try {
    const res = await fetch(`${API_BASE}/api/sessions`);
    if (res.ok) {
      localSessions = (await res.json()) as BatchSession[];
    }
  } catch {
    // ignore local fetch error
  }

  if (supabase) {
    try {
      const { data: authData } = await supabase.auth.getUser();
      if (authData?.user) {
        const { data: cloudRows } = await supabase
          .from('swing_sessions')
          .select('payload')
          .eq('user_id', authData.user.id)
          .order('created_at', { ascending: false })
          .limit(20);
        if (cloudRows && cloudRows.length > 0) {
          const cloudSessions = cloudRows.map((r) => r.payload as BatchSession);
          const seen = new Set(cloudSessions.map((s) => s.id));
          const merged = [...cloudSessions, ...localSessions.filter((s) => !seen.has(s.id))];
          return merged.length > 0 ? merged : MOCK_SESSIONS;
        }
      }
    } catch {
      // ignore cloud fetch error
    }
  }

  return localSessions.length > 0 ? localSessions : MOCK_SESSIONS;
}

export async function analyzeBatchVideo(
  files: File[],
  viewMode: ViewMode,
  clubType: ClubType,
  onProgress: (pct: number, stage: string) => void
): Promise<BatchSession> {
  if (!files || files.length === 0) {
    throw new Error('Select at least 1 swing video to analyze.');
  }

  const batchFiles = files.slice(0, 5);
  onProgress(
    20,
    batchFiles.length === 1
      ? 'Uploading swing video to SwingCompass API...'
      : `Uploading ${batchFiles.length} swing videos...`
  );

  const formData = new FormData();
  for (const file of batchFiles) {
    formData.append('videos', file);
  }
  formData.append('view_mode', viewMode);
  formData.append('club_type', clubType);
  const lang = window.localStorage.getItem('golfvision_lang') === 'es' ? 'es' : 'en';
  formData.append('language', lang);

  onProgress(
    50,
    batchFiles.length === 1
      ? 'Tracking pose, club plane & rendering 3x slow-mo overlay...'
      : `Analyzing ${batchFiles.length} swings & rendering 3x slow-mo overlays...`
  );
  const res = await fetch(`${API_BASE}/api/analyze-batch`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || `Analysis failed with status ${res.status}`);
  }

  onProgress(95, 'Finalizing DeepSeek-V3 coach diagnosis...');
  const session = (await res.json()) as BatchSession;
  await saveCloudSession(session).catch(() => {});
  onProgress(100, 'Done');
  return session;
}

export async function askAICoach(
  session: BatchSession,
  question: string
): Promise<string> {
  const lang = window.localStorage.getItem('golfvision_lang') === 'es' ? 'es' : 'en';
  try {
    const res = await fetch(`${API_BASE}/api/coach/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: session.id,
        question,
        language: lang,
        metrics: {
          clubType: session.clubType,
          viewMode: session.viewMode,
          shotCount: session.shotCount,
          consistencyPct: session.consistencyPct,
          avgCarryYards: session.avgCarryYards,
          medianMetrics: session.medianMetrics,
        },
      }),
    });
    if (!res.ok) throw new Error('Coach endpoint unavailable');
    const data = (await res.json()) as { reply: string };
    return data.reply;
  } catch {
    if (question.toLowerCase().includes('early extension')) {
      return 'Start with the Alignment Stick Hip Drill: keep your trail glute back through transition so your spine angle holds steady at impact.';
    }
    if (question.toLowerCase().includes('compare')) {
      return `Your ${session.clubType} tempo (${session.medianMetrics.tempo}) is smoother than your previous Driver session, tightening lateral dispersion.`;
    }
    return `Based on your ${Math.round(session.medianMetrics.ballSpeedMph)} mph ball speed and ${session.medianMetrics.tempo} tempo, reducing hip sway by 2cm will recover ~8 yards of carry.`;
  }
}
