import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { BRUSH_MAP } from '../lib/brushes';
import {
  CHARACTER_MAP,
  DEFAULT_CHAR,
  LESSONS,
} from '../lib/characters';
import { createDefaultPrefs } from '../lib/defaults';
import { FONT_MAP, DEFAULT_FONT_ID } from '../lib/fonts';
import { normalizeBrushThickness, normalizeGuideSize } from '../lib/adjustments';
import { createId } from '../lib/id';
import {
  clearAttempts,
  clearReports,
  deleteAttemptRecord,
  loadAttempts,
  loadPrefs,
  loadReports,
  putAttempt,
  replaceAllData,
  savePrefs,
  saveReport,
} from '../lib/storage';
import type { Attempt, ExportBundle, MatchReport, Preferences } from '../lib/types';

export interface JianziContextValue {
  ready: boolean;
  prefs: Preferences;
  attempts: Attempt[];
  reports: MatchReport[];
  updatePrefs: (patch: Partial<Preferences>) => void;
  upsertAttempt: (attempt: Attempt) => void;
  removeAttempt: (id: string) => void;
  addReport: (report: MatchReport) => void;
  resetMatchSession: () => string;
  exportBundle: () => ExportBundle;
  importBundle: (bundle: ExportBundle) => Promise<void>;
  clearLocalHistory: () => Promise<void>;
}

const JianziContext = createContext<JianziContextValue | null>(null);

function sanitizePrefs(loaded: Preferences | null): Preferences {
  const defaults = createDefaultPrefs();
  if (!loaded) return defaults;
  const lesson = LESSONS.find((item) => item.id === loaded.lessonId) ?? LESSONS[0];
  const char = lesson.characters.some((entry) => entry.char === loaded.char)
    ? loaded.char
    : DEFAULT_CHAR;
  return {
    ...defaults,
    ...loaded,
    fontId: FONT_MAP[loaded.fontId] ? loaded.fontId : DEFAULT_FONT_ID,
    brush: BRUSH_MAP[loaded.brush] ? loaded.brush : defaults.brush,
    lessonId: lesson.id,
    char,
    matchSessionId: loaded.matchSessionId || createId('match'),
    guideSize: normalizeGuideSize(loaded.guideSize),
    brushThickness: normalizeBrushThickness(loaded.brushThickness),
    hintSeen: Boolean(loaded.hintSeen),
  };
}

function sanitizeAttempts(items: Attempt[]): Attempt[] {
  return items
    .filter((attempt) => attempt && typeof attempt.id === 'string' && CHARACTER_MAP[attempt.char])
    .map((attempt) => ({
      ...attempt,
      source: attempt.source ?? 'practice',
      strokes: Array.isArray(attempt.strokes) ? attempt.strokes : [],
      createdAt: attempt.createdAt ?? Date.now(),
      updatedAt: attempt.updatedAt ?? attempt.createdAt ?? Date.now(),
    }))
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function JianziProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(() => createDefaultPrefs());
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [reports, setReports] = useState<MatchReport[]>([]);
  const [ready, setReady] = useState(false);
  const writeChain = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadAttempts(), loadReports(), loadPrefs()])
      .then(([storedAttempts, storedReports, storedPrefs]) => {
        if (cancelled) return;
        setAttempts(sanitizeAttempts(storedAttempts));
        setReports([...storedReports].sort((a, b) => b.createdAt - a.createdAt));
        setPrefs(sanitizePrefs(storedPrefs));
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      void savePrefs(prefs);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [prefs, ready]);

  const enqueue = useCallback((operation: () => Promise<void>) => {
    writeChain.current = writeChain.current
      .then(operation)
      .catch((error: unknown) => {
        console.warn('[见字] 本地保存失败：', error);
      });
  }, []);

  const updatePrefs = useCallback((patch: Partial<Preferences>) => {
    setPrefs((current) => ({ ...current, ...patch }));
  }, []);

  const upsertAttempt = useCallback(
    (attempt: Attempt) => {
      setAttempts((current) => {
        const index = current.findIndex((item) => item.id === attempt.id);
        if (index < 0) return [...current, attempt].sort((a, b) => a.createdAt - b.createdAt);
        const next = current.slice();
        next[index] = attempt;
        return next;
      });
      enqueue(() => putAttempt(attempt));
    },
    [enqueue],
  );

  const removeAttempt = useCallback(
    (id: string) => {
      setAttempts((current) => current.filter((attempt) => attempt.id !== id));
      enqueue(() => deleteAttemptRecord(id));
    },
    [enqueue],
  );

  const addReport = useCallback(
    (report: MatchReport) => {
      setReports((current) => [report, ...current.filter((item) => item.id !== report.id)]);
      enqueue(() => saveReport(report));
    },
    [enqueue],
  );

  const resetMatchSession = useCallback(() => {
    const sessionId = createId('match');
    setPrefs((current) => ({ ...current, matchSessionId: sessionId }));
    return sessionId;
  }, []);

  const exportBundle = useCallback((): ExportBundle => {
    return {
      app: 'jianzi',
      version: 1,
      exportedAt: new Date().toISOString(),
      attempts,
      reports,
      prefs,
    };
  }, [attempts, prefs, reports]);

  const importBundle = useCallback(async (bundle: ExportBundle) => {
    await replaceAllData(bundle);
    setAttempts(sanitizeAttempts(bundle.attempts));
    setReports([...bundle.reports].sort((a, b) => b.createdAt - a.createdAt));
    setPrefs(sanitizePrefs(bundle.prefs));
    setReady(true);
  }, []);

  const clearLocalHistory = useCallback(async () => {
    await Promise.all([clearAttempts(), clearReports()]);
    setAttempts([]);
    setReports([]);
  }, []);

  const value = useMemo<JianziContextValue>(
    () => ({
      ready,
      prefs,
      attempts,
      reports,
      updatePrefs,
      upsertAttempt,
      removeAttempt,
      addReport,
      resetMatchSession,
      exportBundle,
      importBundle,
      clearLocalHistory,
    }),
    [
      addReport,
      attempts,
      clearLocalHistory,
      exportBundle,
      importBundle,
      prefs,
      ready,
      removeAttempt,
      reports,
      resetMatchSession,
      updatePrefs,
      upsertAttempt,
    ],
  );

  return <JianziContext.Provider value={value}>{children}</JianziContext.Provider>;
}

export function useJianzi(): JianziContextValue {
  const value = useContext(JianziContext);
  if (!value) throw new Error('useJianzi must be used inside JianziProvider');
  return value;
}

export function useTodayCount(): number {
  const { attempts } = useJianzi();
  return useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return attempts.filter((attempt) => attempt.createdAt >= start.getTime()).length;
  }, [attempts]);
}
