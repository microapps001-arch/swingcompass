import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { IOS_SPRING } from './motion';

export type AppLang = 'en' | 'es';

const STORAGE_KEY = 'golfvision_lang';

const PHRASE_MAP: Record<string, string> = {
  // Navigation & Shell
  Home: 'Inicio',
  Capture: 'Capturar',
  History: 'Historial',
  'AI Coach': 'Coach IA',

  // Home Screen
  'SwingCompass Telemetry': 'Telemetría SwingCompass',
  'Welcome to SwingCompass': 'Bienvenido a SwingCompass',
  'AI Computer Vision Ready': 'Visión Computacional IA Lista',
  'Capture 1–5 Swings': 'Captura 1–5 Swings',
  'Instant tempo, swing plane, and carry dispersion telemetry.':
    'Telemetría instantánea de tempo, plano de swing y dispersión de carry.',
  'New Swing Session': 'Nueva Sesión de Swing',
  'Face-On View': 'Vista Lateral',
  'Down-The-Line View': 'Vista Trasera',
  'Avg Carry': 'Carry Prom.',
  Consistency: 'Consistencia',
  'Recent Sessions': 'Sesiones Recientes',
  'See All': 'Ver Todo',

  // Upload Screen
  'Capture Swing': 'Capturar Swing',
  'Lateral (Technique)': 'Lateral (Técnica)',
  'Rear (Distance & Flight)': 'Trasera (Distancia y Vuelo)',
  'Drop 1–5 swing videos here or tap to import':
    'Suelta de 1 a 5 videos de swing aquí o toca para importar',
  'Upload 1 to 5 swing videos': 'Sube de 1 a 5 videos de swing',
  'First frame verified — analyze now or add up to 4 more':
    'Primer frame verificado — analiza ahora o agrega hasta 4 más',
  'Upload Video': 'Subir Video',
  '5/5 Videos Ready': '5/5 Videos Listos',
  Clear: 'Limpiar',
  'Select Swing Video (1–5)': 'Seleccionar Video de Swing (1–5)',
  'Analyze Swing Video': 'Analizar Video de Swing',
  'Uploading swing video...': 'Subiendo video de swing...',
  'Uploading swing video to SwingCompass API...': 'Subiendo video a SwingCompass API...',
  'Tracking pose, club plane & rendering 3x slow-mo overlay...':
    'Rastreando pose, plano del palo y cámara lenta 3x...',
  'Finalizing DeepSeek-V3 coach diagnosis...': 'Finalizando diagnóstico del Coach IA...',
  'Detecting swing impact & pose landmarks...': 'Detectando impacto y puntos de pose...',
  'Segmenting club & ball with SAM 2.1...': 'Segmentando palo y pelota con SAM 2.1...',
  'Tracking ball flight & rendering 3x slow-mo...': 'Rastreando vuelo y renderizando cámara lenta 3x...',
  'Computing biomechanics & rendering 3x slow-mo...': 'Calculando biomecánica y renderizando cámara lenta 3x...',
  'Consulting DeepSeek-V3 PGA Coach...': 'Consultando al Coach PGA DeepSeek-V3...',

  // Analysis Screen
  'Swing Analysis': 'Análisis de Swing',
  'Median (Avg)': 'Mediana (Prom.)',
  'Analyzed Swing': 'Swing Analizado',
  Tempo: 'Tempo',
  'Ball Speed': 'Vel. Pelota',
  'Est. Speed': 'Vel. Est.',
  'Est. Carry': 'Carry Est.',
  'Spine Tilt': 'Inclin. Columna',
  'Hip Sway': 'Desplaz. Cadera',
  'Head Drop': 'Caída Cabeza',
  'Swing Plane': 'Plano Swing',
  'Shaft Lean': 'Inclin. Vara',
  Launch: 'Lanzamiento',
  'View Targeted Drills': 'Ver Ejercicios y Plan',
  'View AI Coach Breakdown': 'Ver Desglose del Coach IA',
  'Shot Dispersion & Telemetry': 'Dispersión y Telemetría',
  'Kinematics Curves & Phases': 'Curvas Cinemáticas y Fases',
  'Head Stability (Vertical)': 'Estabilidad de Cabeza (Vertical)',
  'Pelvis Toward Ball': 'Pelvis Hacia la Pelota',
  'Hip Lateral Shift': 'Desplazamiento Lateral Cadera',
  Positions: 'Posiciones',
  'Lead Knee': 'Rodilla Líder',
  'Trail Knee': 'Rodilla Trasera',
  'Head Rise': 'Altura Cabeza',
  'Pelvis Shift': 'Desplaz. Pelvis',
  'Hip Shift': 'Desplaz. Cadera',
  'Close': 'Cerrar',

  // Drills & Practice Plan
  'Practice Plan & Drills': 'Plan de Práctica y Drills',
  'Targeted Drills': 'Drills Específicos',
  'Feel & Slow-Mo Control': 'Sensación y Control Lento',
  'Block Range Practice': 'Práctica en Bloque',
  'Transfer & Re-Test': 'Transferencia y Re-Test',

  // History Screen
  'Session History': 'Historial de Sesiones',
  'All Clubs': 'Todos',
  'No sessions yet': 'Aún no hay sesiones',

  // AI Coach Screen
  'SwingCompass AI Coach': 'SwingCompass Coach IA',
  'Ask anything about your swing telemetry...': 'Pregunta cualquier duda sobre tu telemetría...',

  // Auth Screens
  'Welcome back': 'Bienvenido de nuevo',
  'Sign in to sync your swing telemetry, drills, and AI Coach history.':
    'Inicia sesión para sincronizar tu telemetría, drills e historial del Coach IA.',
  Email: 'Correo electrónico',
  Password: 'Contraseña',
  'Forgot password?': '¿Olvidaste tu contraseña?',
  'Sign In': 'Iniciar Sesión',
  'Signing in...': 'Iniciando sesión...',
  'or continue with': 'o continúa con',
  'New to SwingCompass?': '¿Nuevo en SwingCompass?',
  'Create Account': 'Crear Cuenta',
  'Personalize Tour benchmarks and save your swing sessions in the cloud.':
    'Personaliza tus benchmarks Tour y guarda tus sesiones en la nube.',
  'Full Name': 'Nombre Completo',
  'Minimum 6 characters': 'Mínimo 6 caracteres',
  'Current Handicap Bracket': 'Nivel de Handicap Actual',
  'Creating account...': 'Creando cuenta...',
  'Already have an account?': '¿Ya tienes una cuenta?',
  'Reset Password': 'Recuperar Contraseña',
  'Enter your email and we will send you a one-tap recovery link.':
    'Ingresa tu correo y te enviaremos un enlace de recuperación.',
  'Account Email': 'Correo de la Cuenta',
  'Send Recovery Link': 'Enviar Enlace',
  'Back to Sign In': 'Volver a Iniciar Sesión',
  'Check Your Inbox': 'Revisa tu Correo',
  'Resend Email': 'Reenviar Correo',

  // Settings Screen
  'Account & Settings': 'Cuenta y Ajustes',
  'Display Name': 'Nombre visible',
  'Handicap Index': 'Índice Handicap',
  'Save Profile': 'Guardar Perfil',
  Subscription: 'Suscripción',
  'Free Plan': 'Plan Gratuito',
  'Upgrade to Pro': 'Mejorar a Pro',
  'Change Plan': 'Cambiar Plan',
  'Manage / Cancel': 'Gestionar / Cancelar',
  'Permissions & Preferences': 'Permisos y Preferencias',
  'Camera Access': 'Acceso a Cámara',
  'App Language': 'Idioma de la App',
  'Change Password': 'Cambiar Contraseña',
  'Sign Out': 'Cerrar Sesión',
  'Delete Account': 'Eliminar Cuenta',
  'New Password': 'Nueva Contraseña',
  'Confirm Password': 'Confirmar Contraseña',
  'Update Password': 'Actualizar Contraseña',

  // Landing Page & PWA
  'Beyond Telemetry': 'Más Allá de la Telemetría',
  'Computer vision 3D pose biomechanics, SAM 2.1 ball & club tracking, and Tour-benchmarked PGA AI coaching from any smartphone video.':
    'Biomecánica de pose 3D por visión computacional, rastreo de palo y pelota con SAM 2.1 y coaching PGA con IA desde cualquier smartphone.',
  'Explore Telemetry': 'Explorar Telemetría',
  'Open App': 'Abrir App',
  'Install App': 'Instalar App',
  'Install SwingCompass App': 'Instalar App SwingCompass',
  'Full-screen native feel, faster slow-mo playback & instant range access.':
    'Experiencia nativa en pantalla completa, cámara lenta más fluida y acceso directo en el campo.',
  'Not Now': 'Ahora No',
  'Got It': 'Entendido',
  Telemetry: 'Telemetría',
  Pricing: 'Planes',
  'Computer Vision Engine': 'Motor de Visión Computacional',
  'Tour-Grade Biomechanics Without Launch Monitor Hardware':
    'Biomecánica Nivel Tour Sin Hardware de Launch Monitor',
  'Upload 1–5 swings in Face-On or Down-The-Line view. SwingCompass renders a 3x slow-motion 3D wireframe pose overlay and benchmarks every metric against PGA Tour windows.':
    'Sube de 1 a 5 swings en vista lateral o trasera. SwingCompass renderiza cámara lenta 3x con pose wireframe 3D y compara cada métrica contra rangos PGA Tour.',
  '01 • 3D Cyber Pose': '01 • Pose Cyber 3D',
  'Kinematics & Stability': 'Cinemática y Estabilidad',
  'Measures Spine Tilt, Hip Sway (<3.5cm target), Head Drop (<2.5cm target), and Swing Plane directly from joint trajectories.':
    'Mide Inclinación de Columna, Desplazamiento de Cadera (meta <3.5cm), Caída de Cabeza (meta <2.5cm) y Plano de Swing directamente de tus articulaciones.',
  '02 • SAM 2.1 Optical': '02 • Óptica SAM 2.1',
  'Club & Ball Flight': 'Palo y Vuelo de Pelota',
  'Segments club shaft and golf ball in rear view to track Tempo (3.0:1), Launch Angle, Ball Speed, and Carry Dispersion.':
    'Segmenta vara y pelota en vista trasera para rastrear Tempo (3.0:1), Ángulo de Lanzamiento, Velocidad y Dispersión de Carry.',
  '03 • Batch Median': '03 • Mediana por Lote',
  'Outlier Filtering': 'Filtrado de Outliers',
  'Automatically discards mishit outliers across 1–5 swing batches to surface your true repeatable median swing.':
    'Descarta automáticamente golpes atípicos en lotes de 1 a 5 swings para mostrar tu swing mediano real y repetible.',
  'DeepSeek-V3 PGA Specialist': 'Especialista PGA DeepSeek-V3',
  'Diagnose Energy Leaks & Follow a 7-Day Practice Plan':
    'Diagnostica Fugas de Energía y Sigue un Plan de 7 Días',
  'Every session generates a grounded Strength & Focus Area diagnosis benchmarked against TrackMan 4 and Sportsbox 3D targets, plus a 3-session progressive range routine with measurable checkpoints.':
    'Cada sesión genera un diagnóstico de Fortalezas y Áreas de Mejora basado en estándares TrackMan 4 y Sportsbox 3D, más una rutina progresiva de 3 sesiones.',
  '1. Feel & Slow-Mo Control': '1. Sensación y Control Lento',
  '50% speed swings with alignment stick feedback to isolate hip rotation.':
    'Swings al 50% de velocidad con varilla de alineación para aislar la rotación de cadera.',
  '2. Block Range Practice': '2. Práctica en Bloque',
  '20–25 shots at 75% effort reinforcing 3.0:1 tempo transition.':
    '20–25 tiros al 75% de esfuerzo reforzando la transición de tempo 3.0:1.',
  '3. Transfer & Re-Test': '3. Transferencia y Re-Test',
  'Full pre-shot routine + upload 3–5 swings in SwingCompass to verify progress.':
    'Rutina completa pre-golpe + sube 3–5 swings en SwingCompass para verificar tu avance.',
  'Simple Plans': 'Planes Simples',
  "Start Free, Upgrade When You're Ready": 'Empieza Gratis, Mejora Cuando Quieras',
  Starter: 'Inicial',
  '/ month': '/ mes',
  '• Single-swing CV analysis': '• Análisis CV de swing individual',
  '• 3x slow-mo 3D wireframe pose': '• Cámara lenta 3x con pose wireframe 3D',
  '• Core tempo & plane metrics': '• Métricas base de tempo y plano',
  '• Unlimited 1–5 swing batch median analysis': '• Análisis ilimitado en lotes de 1–5 swings',
  '• SAM 2.1 rear ball & club tracking': '• Rastreo trasero de palo y pelota con SAM 2.1',
  '• DeepSeek-V3 PGA Coach + 7-day practice plans': '• Coach PGA DeepSeek-V3 + planes de 7 días',
  '• Cloud session sync across devices': '• Sincronización en la nube entre dispositivos',
  'SWINGCOMPASS • Beyond Telemetry': 'SWINGCOMPASS • Más Allá de la Telemetría',
  'Try SwingCompass Now': 'Probar SwingCompass Ahora',
  'Get Started Free': 'Empezar Gratis',
  'Start Pro Trial': 'Probar Pro',
};

const PATTERN_MAP: Array<[RegExp, (...args: string[]) => string]> = [
  [/^Welcome back, (.+)$/, (name) => `Bienvenido, ${name}`],
  [/^(\d+) videos? ready$/, (n) => `${n} ${n === '1' ? 'video listo' : 'videos listos'}`],
  [/^Add Video \((\d+)\/5\)$/, (n) => `Agregar Video (${n}/5)`],
  [/^Analyze (\d+) Swing Videos$/, (n) => `Analizar ${n} Swings`],
  [/^(\d+) videos queued for batch analysis$/, (n) => `${n} videos en cola para análisis`],
  [/^(\d+)\/(\d+) Sessions$/, (a, b) => `${a}/${b} Sesiones`],
  [/^Today • Down-The-Line$/, () => 'Hoy • Vista Trasera'],
  [/^Yesterday • Face-On$/, () => 'Ayer • Vista Lateral'],
  [/^Target <([\d.]+cm)$/, (v) => `Meta <${v}`],
  [/^Checkpoint: (.+)$/, (rest) => `Meta: ${rest}`],
  [/^Based on your (.+)$/, (rest) => `Basado en tu ${rest}`],
  [/^Strength: (.+)$/, (rest) => `Fortaleza: ${rest}`],
  [/^Focus Area: (.+)$/, (rest) => `Área de Mejora: ${rest}`],
];

function translateText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return raw;
  const direct = PHRASE_MAP[trimmed];
  if (direct) {
    return raw.replace(trimmed, direct);
  }
  for (const [regex, replacer] of PATTERN_MAP) {
    const match = trimmed.match(regex);
    if (match) {
      return raw.replace(trimmed, replacer(...match.slice(1)));
    }
  }
  return raw;
}

const originalTextMap = new WeakMap<Text, string>();
const originalAttrMap = new WeakMap<Element, Record<string, string>>();

function isExcluded(node: Node | null): boolean {
  let el: Element | null =
    node instanceof Element ? node : node?.parentElement ?? null;
  while (el) {
    if (
      el.hasAttribute('data-no-translate') ||
      el.classList.contains('material-symbols-outlined') ||
      el.tagName === 'SCRIPT' ||
      el.tagName === 'STYLE'
    ) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

function applyTranslation(root: Node, lang: AppLang) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  while (node) {
    if (!isExcluded(node)) {
      const current = node.nodeValue ?? '';
      if (lang === 'es') {
        if (!originalTextMap.has(node)) {
          originalTextMap.set(node, current);
        }
        const orig = originalTextMap.get(node) ?? current;
        const translated = translateText(orig);
        if (translated !== current) {
          node.nodeValue = translated;
        }
      } else {
        const orig = originalTextMap.get(node);
        if (orig !== undefined && orig !== current) {
          node.nodeValue = orig;
        }
      }
    }
    node = walker.nextNode() as Text | null;
  }

  if (root instanceof Element) {
    const elements = [root, ...Array.from(root.querySelectorAll('[placeholder]'))];
    for (const el of elements) {
      if (isExcluded(el)) continue;
      const ph = el.getAttribute('placeholder');
      if (!ph) continue;
      if (lang === 'es') {
        const saved = originalAttrMap.get(el) ?? {};
        if (!saved.placeholder) {
          saved.placeholder = ph;
          originalAttrMap.set(el, saved);
        }
        const translated = translateText(saved.placeholder);
        if (translated !== ph) el.setAttribute('placeholder', translated);
      } else {
        const saved = originalAttrMap.get(el);
        if (saved?.placeholder && saved.placeholder !== ph) {
          el.setAttribute('placeholder', saved.placeholder);
        }
      }
    }
  }
}

interface LanguageContextValue {
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
});

export const useLanguage = () => useContext(LanguageContext);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLang>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'es' ? 'es' : 'en';
    } catch {
      return 'en';
    }
  });

  const setLang = useCallback((next: AppLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: AppLang = prev === 'en' ? 'es' : 'en';
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    applyTranslation(document.body, lang);

    if (lang === 'en') return;

    let rafId = 0;
    const observer = new MutationObserver(() => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        applyTranslation(document.body, lang);
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const LanguageTogglePill: React.FC = () => {
  const { lang, toggleLang } = useLanguage();

  return (
    <motion.button
      type="button"
      data-no-translate="true"
      whileTap={{ scale: 0.92 }}
      transition={IOS_SPRING}
      onClick={toggleLang}
      aria-label="Switch language EN / ES"
      className="inline-flex items-center gap-1 px-2.5 h-10 rounded-full bg-surface-container/90 border border-white/10 text-on-surface font-label text-label-sm hover-surface card-3d-sm shrink-0"
    >
      <span className="material-symbols-outlined text-emerald" style={{ fontSize: '16px' }} aria-hidden="true">
        translate
      </span>
      <span className="uppercase tracking-wide">{lang}</span>
    </motion.button>
  );
};
