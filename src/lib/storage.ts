import { STORAGE_DB_NAME, STORAGE_VERSION } from './defaults';
import type { Attempt, ExportBundle, MatchReport, Preferences } from './types';

/**
 * Local-only persistence. IndexedDB is the primary store; if it is blocked
 * (some private browsing modes), the same API transparently falls back to
 * localStorage. No network request is ever made.
 */
type PrefsRecord = { key: 'prefs'; value: Preferences };

const FALLBACK_KEYS = {
  attempts: 'jianzi.attempts.v1',
  reports: 'jianzi.reports.v1',
  prefs: 'jianzi.prefs.v1',
};

let databasePromise: Promise<IDBDatabase | null> | null = null;
const fallbackMemory: Record<string, string> = {};

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!databasePromise) {
    databasePromise = new Promise((resolve) => {
      let request: IDBOpenDBRequest;
      try {
        request = indexedDB.open(STORAGE_DB_NAME, STORAGE_VERSION);
      } catch {
        resolve(null);
        return;
      }
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains('attempts')) {
          const attempts = database.createObjectStore('attempts', { keyPath: 'id' });
          attempts.createIndex('byCreatedAt', 'createdAt');
          attempts.createIndex('byChar', 'char');
        }
        if (!database.objectStoreNames.contains('prefs')) {
          database.createObjectStore('prefs', { keyPath: 'key' });
        }
        if (!database.objectStoreNames.contains('reports')) {
          const reports = database.createObjectStore('reports', { keyPath: 'id' });
          reports.createIndex('byCreatedAt', 'createdAt');
        }
      };
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => database.close();
        resolve(database);
      };
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    });
  }
  return databasePromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function readFallback<T>(key: string, fallback: T): T {
  try {
    const value = window.localStorage.getItem(key) ?? fallbackMemory[key];
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeFallback(key: string, value: unknown): void {
  const serialised = JSON.stringify(value);
  fallbackMemory[key] = serialised;
  try {
    window.localStorage.setItem(key, serialised);
  } catch {
    // Memory fallback still keeps the session usable.
  }
}

export async function loadAttempts(): Promise<Attempt[]> {
  const database = await openDatabase();
  if (!database) return readFallback<Attempt[]>(FALLBACK_KEYS.attempts, []);
  try {
    const transaction = database.transaction('attempts', 'readonly');
    const records = await requestToPromise(transaction.objectStore('attempts').getAll());
    return (records as Attempt[]).sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return readFallback<Attempt[]>(FALLBACK_KEYS.attempts, []);
  }
}

export async function putAttempt(attempt: Attempt): Promise<void> {
  const database = await openDatabase();
  if (!database) {
    const attempts = readFallback<Attempt[]>(FALLBACK_KEYS.attempts, []);
    const index = attempts.findIndex((item) => item.id === attempt.id);
    if (index >= 0) attempts[index] = attempt;
    else attempts.push(attempt);
    writeFallback(FALLBACK_KEYS.attempts, attempts);
    return;
  }
  try {
    const transaction = database.transaction('attempts', 'readwrite');
    transaction.objectStore('attempts').put(attempt);
    await transactionDone(transaction);
  } catch {
    const attempts = readFallback<Attempt[]>(FALLBACK_KEYS.attempts, []);
    const index = attempts.findIndex((item) => item.id === attempt.id);
    if (index >= 0) attempts[index] = attempt;
    else attempts.push(attempt);
    writeFallback(FALLBACK_KEYS.attempts, attempts);
  }
}

export async function deleteAttemptRecord(id: string): Promise<void> {
  const database = await openDatabase();
  if (!database) {
    const attempts = readFallback<Attempt[]>(FALLBACK_KEYS.attempts, []).filter(
      (attempt) => attempt.id !== id,
    );
    writeFallback(FALLBACK_KEYS.attempts, attempts);
    return;
  }
  try {
    const transaction = database.transaction('attempts', 'readwrite');
    transaction.objectStore('attempts').delete(id);
    await transactionDone(transaction);
  } catch {
    const attempts = readFallback<Attempt[]>(FALLBACK_KEYS.attempts, []).filter(
      (attempt) => attempt.id !== id,
    );
    writeFallback(FALLBACK_KEYS.attempts, attempts);
  }
}

export async function clearAttempts(): Promise<void> {
  const database = await openDatabase();
  if (!database) {
    writeFallback(FALLBACK_KEYS.attempts, []);
    return;
  }
  try {
    const transaction = database.transaction('attempts', 'readwrite');
    transaction.objectStore('attempts').clear();
    await transactionDone(transaction);
  } catch {
    writeFallback(FALLBACK_KEYS.attempts, []);
  }
}

export async function loadPrefs(): Promise<Preferences | null> {
  const database = await openDatabase();
  if (!database) return readFallback<Preferences | null>(FALLBACK_KEYS.prefs, null);
  try {
    const transaction = database.transaction('prefs', 'readonly');
    const record = (await requestToPromise(
      transaction.objectStore('prefs').get('prefs'),
    )) as PrefsRecord | undefined;
    return record?.value ?? null;
  } catch {
    return readFallback<Preferences | null>(FALLBACK_KEYS.prefs, null);
  }
}

export async function savePrefs(prefs: Preferences): Promise<void> {
  const database = await openDatabase();
  if (!database) {
    writeFallback(FALLBACK_KEYS.prefs, prefs);
    return;
  }
  try {
    const transaction = database.transaction('prefs', 'readwrite');
    transaction.objectStore('prefs').put({ key: 'prefs', value: prefs } satisfies PrefsRecord);
    await transactionDone(transaction);
  } catch {
    writeFallback(FALLBACK_KEYS.prefs, prefs);
  }
}

export async function loadReports(): Promise<MatchReport[]> {
  const database = await openDatabase();
  if (!database) return readFallback<MatchReport[]>(FALLBACK_KEYS.reports, []);
  try {
    const transaction = database.transaction('reports', 'readonly');
    const records = await requestToPromise(transaction.objectStore('reports').getAll());
    return (records as MatchReport[]).sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return readFallback<MatchReport[]>(FALLBACK_KEYS.reports, []);
  }
}

export async function saveReport(report: MatchReport): Promise<void> {
  const database = await openDatabase();
  if (!database) {
    const reports = readFallback<MatchReport[]>(FALLBACK_KEYS.reports, []);
    reports.unshift(report);
    writeFallback(FALLBACK_KEYS.reports, reports.slice(0, 20));
    return;
  }
  try {
    const transaction = database.transaction('reports', 'readwrite');
    transaction.objectStore('reports').put(report);
    await transactionDone(transaction);
  } catch {
    const reports = readFallback<MatchReport[]>(FALLBACK_KEYS.reports, []);
    reports.unshift(report);
    writeFallback(FALLBACK_KEYS.reports, reports.slice(0, 20));
  }
}

export async function clearReports(): Promise<void> {
  const database = await openDatabase();
  if (!database) {
    writeFallback(FALLBACK_KEYS.reports, []);
    return;
  }
  try {
    const transaction = database.transaction('reports', 'readwrite');
    transaction.objectStore('reports').clear();
    await transactionDone(transaction);
  } catch {
    writeFallback(FALLBACK_KEYS.reports, []);
  }
}

export async function replaceAllData(bundle: ExportBundle): Promise<void> {
  const database = await openDatabase();
  if (!database) {
    writeFallback(FALLBACK_KEYS.attempts, bundle.attempts);
    writeFallback(FALLBACK_KEYS.reports, bundle.reports);
    writeFallback(FALLBACK_KEYS.prefs, bundle.prefs);
    return;
  }
  try {
    const transaction = database.transaction(['attempts', 'reports', 'prefs'], 'readwrite');
    const attempts = transaction.objectStore('attempts');
    const reports = transaction.objectStore('reports');
    const prefs = transaction.objectStore('prefs');
    attempts.clear();
    reports.clear();
    for (const attempt of bundle.attempts) attempts.put(attempt);
    for (const report of bundle.reports) reports.put(report);
    prefs.put({ key: 'prefs', value: bundle.prefs } satisfies PrefsRecord);
    await transactionDone(transaction);
  } catch {
    writeFallback(FALLBACK_KEYS.attempts, bundle.attempts);
    writeFallback(FALLBACK_KEYS.reports, bundle.reports);
    writeFallback(FALLBACK_KEYS.prefs, bundle.prefs);
  }
}

export function validateImportedBundle(input: unknown): ExportBundle {
  if (!input || typeof input !== 'object') throw new Error('导入文件不是有效的 JSON 对象。');
  const value = input as Partial<ExportBundle>;
  if (value.app !== 'jianzi') throw new Error('这不是「见字」导出的数据文件。');
  if (!Array.isArray(value.attempts) || !Array.isArray(value.reports)) {
    throw new Error('导入文件缺少练习记录或测字结果。');
  }
  const prefs = value.prefs;
  if (
    !prefs ||
    typeof prefs !== 'object' ||
    typeof prefs.fontId !== 'string' ||
    typeof prefs.brush !== 'string' ||
    typeof prefs.lessonId !== 'string' ||
    typeof prefs.char !== 'string'
  ) {
    throw new Error('导入文件中的偏好设置格式不正确。');
  }
  return {
    app: 'jianzi',
    version: 1,
    exportedAt:
      typeof value.exportedAt === 'string' ? value.exportedAt : new Date().toISOString(),
    attempts: value.attempts as Attempt[],
    reports: value.reports as MatchReport[],
    prefs: prefs as Preferences,
  };
}
