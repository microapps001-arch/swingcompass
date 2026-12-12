import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { toast } from 'sonner';
import { MobileShell } from './components/layout/MobileShell';
import { LanguageProvider } from './components/ui/LanguageProvider';
import { PwaInstallModal } from './components/ui/PwaInstallModal';
import { SplashScreen } from './components/ui/SplashScreen';
import { STACK_VARIANTS, TAB_VARIANTS } from './components/ui/motion';
import { MOCK_SESSIONS } from './mocks/mockSessions';
import { AICoachScreen } from './screens/AICoachScreen';
import { AnalysisResultScreen } from './screens/AnalysisResultScreen';
import { DrillsScreen } from './screens/DrillsScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LandingPage } from './screens/LandingPage';
import { LoginScreen } from './screens/LoginScreen';
import { RecoveryScreen } from './screens/RecoveryScreen';
import { RegisterScreen } from './screens/RegisterScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { UploadScreen } from './screens/UploadScreen';
import {
  analyzeBatchVideo,
  askAICoach,
  fetchSessions,
  fetchUserProfile,
  type UserProfile,
} from './services/api';
import { supabase } from './services/supabase';
import type { BatchSession, ClubType, ScreenId, ViewMode } from './types/telemetry';

const TAB_SCREENS = new Set<ScreenId>(['home', 'history', 'coach']);
const SCREEN_DEPTH: Record<ScreenId, number> = {
  home: 0,
  history: 0,
  coach: 0,
  upload: 1,
  analysis: 2,
  drills: 3,
  login: 1,
  register: 2,
  recovery: 2,
  settings: 1,
};

export const App: React.FC = () => {
  const [isAppRoute, setIsAppRoute] = useState<boolean>(() =>
    window.location.pathname.startsWith('/app')
  );
  const [showSplash, setShowSplash] = useState<boolean>(() =>
    window.location.pathname.startsWith('/app')
  );
  const [activeScreen, setActiveScreen] = useState<ScreenId>('home');
  const [navDirection, setNavDirection] = useState<number>(1);
  const [isStackTransition, setIsStackTransition] = useState<boolean>(false);
  const [sessions, setSessions] = useState<BatchSession[]>(MOCK_SESSIONS);
  const [currentSession, setCurrentSession] = useState<BatchSession>(MOCK_SESSIONS[0]);
  const [viewMode, setViewMode] = useState<ViewMode>('lateral');
  const [clubType, setClubType] = useState<ClubType>('7 Iron');
  const [userName, setUserName] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [handicapIndex, setHandicapIndex] = useState<number>(8.4);
  const [installModalOpen, setInstallModalOpen] = useState<boolean>(false);

  useEffect(() => {
    const onPopState = () => {
      const inApp = window.location.pathname.startsWith('/app');
      setIsAppRoute(inApp);
      if (!inApp) setShowSplash(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!isAppRoute || !showSplash) return;
    const timer = window.setTimeout(() => {
      setShowSplash(false);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [isAppRoute, showSplash]);

  const launchApp = (initialScreen: ScreenId = 'home') => {
    setActiveScreen(initialScreen);
    setShowSplash(initialScreen === 'home');
    if (!window.location.pathname.startsWith('/app')) {
      window.history.pushState({}, '', '/app');
    }
    setIsAppRoute(true);
  };

  useEffect(() => {
    if (!supabase) return;
    const syncAuth = async () => {
      const { data: authData } = supabase ? await supabase.auth.getUser() : { data: null };
      setUserEmail(authData?.user?.email ?? null);
      const profile = await fetchUserProfile();
      setUserProfile(profile);
      if (profile) {
        setUserName(profile.fullName);
        setHandicapIndex(profile.handicapIndex);
      } else {
        setUserName(null);
        setHandicapIndex(8.4);
      }
      const loaded = await fetchSessions();
      if (loaded.length > 0) {
        setSessions(loaded);
        setCurrentSession(loaded[0]);
      }
    };
    syncAuth();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      syncAuth();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    fetchSessions().then((loaded) => {
      if (loaded.length > 0) {
        setSessions(loaded);
        setCurrentSession(loaded[0]);
      }
    });
  }, []);

  const navigateTo = (next: ScreenId) => {
    if (next === activeScreen) return;
    const bothTabs = TAB_SCREENS.has(activeScreen) && TAB_SCREENS.has(next);
    setIsStackTransition(!bothTabs);
    setNavDirection(SCREEN_DEPTH[next] >= SCREEN_DEPTH[activeScreen] ? 1 : -1);
    setActiveScreen(next);
  };

  const handleAnalyzeBatch = async (
    files: File[],
    onProgress: (pct: number, stage: string) => void
  ) => {
    const newSession = await analyzeBatchVideo(files, viewMode, clubType, onProgress);
    setSessions((prev) => [newSession, ...prev.filter((s) => s.id !== newSession.id)]);
    setCurrentSession(newSession);
    toast.success(`${newSession.clubType} analysis ready`);
    navigateTo('analysis');
  };

  const showBottomNav = TAB_SCREENS.has(activeScreen);

  return (
    <LanguageProvider>
      <MotionConfig reducedMotion="user">
        {!isAppRoute ? (
          <LandingPage onLaunchApp={launchApp} />
        ) : (
          <MobileShell
        activeScreen={activeScreen}
        onNavigate={navigateTo}
        showBottomNav={showBottomNav}
        overlay={
          <AnimatePresence>
            {showSplash && <SplashScreen />}
          </AnimatePresence>
        }
      >
        <AnimatePresence mode="wait" custom={navDirection}>
          <motion.div
            key={activeScreen}
            custom={navDirection}
            variants={isStackTransition ? STACK_VARIANTS : TAB_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="flex-1 flex flex-col"
          >
            {activeScreen === 'home' && (
              <HomeScreen
                selectedViewMode={viewMode}
                onSelectViewMode={setViewMode}
                onStartCapture={() => navigateTo('upload')}
                onOpenHistory={() => navigateTo('history')}
                onOpenAuth={() => {
                  if (userName) {
                    navigateTo('settings');
                  } else {
                    navigateTo('login');
                  }
                }}
                userName={userName}
                latestSession={currentSession}
              />
            )}

            {activeScreen === 'upload' && (
              <UploadScreen
                viewMode={viewMode}
                clubType={clubType}
                onChangeViewMode={setViewMode}
                onChangeClubType={setClubType}
                onBack={() => navigateTo('home')}
                onAnalyzeBatch={handleAnalyzeBatch}
              />
            )}

            {activeScreen === 'analysis' && (
              <AnalysisResultScreen
                session={currentSession}
                onBack={() => navigateTo('home')}
                onOpenDrills={() => navigateTo('drills')}
                onOpenCoach={() => navigateTo('coach')}
              />
            )}

            {activeScreen === 'history' && (
              <HistoryScreen
                sessions={sessions}
                onSelectSession={(session) => {
                  setCurrentSession(session);
                  navigateTo('analysis');
                }}
              />
            )}

            {activeScreen === 'drills' && (
              <DrillsScreen
                session={currentSession}
                onBack={() => navigateTo('analysis')}
              />
            )}

            {activeScreen === 'coach' && (
              <AICoachScreen session={currentSession} onSendMessage={askAICoach} />
            )}

            {activeScreen === 'login' && (
              <LoginScreen
                onBack={() => navigateTo('home')}
                onSuccess={() => navigateTo('home')}
                onGoRegister={() => navigateTo('register')}
                onGoRecovery={() => navigateTo('recovery')}
              />
            )}

            {activeScreen === 'register' && (
              <RegisterScreen
                onBack={() => navigateTo('login')}
                onSuccess={() => navigateTo('home')}
                onGoLogin={() => navigateTo('login')}
              />
            )}

            {activeScreen === 'recovery' && (
              <RecoveryScreen
                onBack={() => navigateTo('login')}
                onGoLogin={() => navigateTo('login')}
              />
            )}

            {activeScreen === 'settings' && (
              <SettingsScreen
                profile={userProfile}
                userEmail={userEmail}
                onBack={() => navigateTo('home')}
                onProfileUpdated={(updated) => {
                  if (updated.fullName) setUserName(updated.fullName);
                  if (typeof updated.handicapIndex === 'number') setHandicapIndex(updated.handicapIndex);
                  setUserProfile((prev) => (prev ? { ...prev, ...updated } : null));
                }}
                onSignedOut={() => navigateTo('home')}
              />
            )}
          </motion.div>
        </AnimatePresence>
        <PwaInstallModal
          forceOpen={installModalOpen}
          onCloseExternal={() => setInstallModalOpen(false)}
        />
      </MobileShell>
        )}
    </MotionConfig>
    </LanguageProvider>
  );
};

export default App;
