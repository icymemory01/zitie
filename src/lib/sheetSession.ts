const STORAGE_KEY = 'jianzi.sheet.sessions.v1';

export function getRemainingChars(lessonChars: string[], usedChars: string[]): string[] {
  const used = new Set(usedChars);
  return lessonChars.filter((char) => !used.has(char));
}

function readSessions(): Record<string, unknown> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

function writeSessions(sessions: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  } catch {
    // Storage may be disabled or full; the page still works for this session.
  }
}

export function loadUsedChars(lessonId: string, lessonChars: string[]): string[] {
  const stored = readSessions()[lessonId];
  if (!Array.isArray(stored)) return [];
  const valid = new Set(lessonChars);
  const used = new Set<string>();
  for (const value of stored) {
    if (typeof value === 'string' && valid.has(value)) used.add(value);
  }
  return lessonChars.filter((char) => used.has(char));
}

export function saveUsedChars(lessonId: string, usedChars: string[]): void {
  const sessions = readSessions();
  sessions[lessonId] = usedChars;
  writeSessions(sessions);
}

export function clearUsedChars(lessonId: string): void {
  const sessions = readSessions();
  delete sessions[lessonId];
  writeSessions(sessions);
}
