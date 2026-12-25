/**
 * Persistent, best-effort consultation journal. Storage must never block play.
 */
import type { ReadingAnalysisReport } from '../data/schema.ts';

const DB_NAME = 'arcana_rtx_journal_v1';
const STORE_NAME = 'readings';
const LS_FALLBACK_KEY = 'arcana_rtx_journal_fallback';
const TIMEOUT_MS = 1800;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    let settled = false;
    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    };
    const timer = setTimeout(() => fail(new Error('Journal opening timed out')), TIMEOUT_MS);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME, { keyPath: 'readingId' });
      }
    };
    req.onblocked = () => fail(new Error('Journal opening blocked'));
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      const db = req.result;
      if (settled) { db.close(); return; }
      settled = true;
      clearTimeout(timer);
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

async function transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const req = action(tx.objectStore(STORE_NAME));
      const timer = setTimeout(() => {
        try { tx.abort(); } catch { /* Already inactive. */ }
        reject(new Error('Journal transaction timed out'));
      }, TIMEOUT_MS);
      tx.oncomplete = () => { clearTimeout(timer); resolve(req.result); };
      tx.onerror = tx.onabort = () => { clearTimeout(timer); reject(tx.error); };
    });
  } finally { db.close(); }
}

function validReports(value: unknown): ReadingAnalysisReport[] {
  if (!Array.isArray(value)) return [];
  return value.filter((r): r is ReadingAnalysisReport =>
    r && typeof r.readingId === 'string' && typeof r.timestampIso === 'string' &&
    typeof r.question === 'string' && typeof r.spreadId === 'string' &&
    typeof r.polaritySummary?.overallClimate === 'string' &&
    Array.isArray(r.drawnCards) && r.drawnCards.every((d: unknown) =>
      !!d && typeof (d as {card?: {nameFr?: unknown}}).card?.nameFr === 'string'));
}

function fallbackRead(): ReadingAnalysisReport[] {
  try { return validReports(JSON.parse(localStorage.getItem(LS_FALLBACK_KEY) ?? '[]')); }
  catch { return []; }
}

function fallbackWrite(items: ReadingAnalysisReport[]): boolean {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(items));
    return true;
  } catch { return false; }
}

export async function saveReadingToJournal(report: ReadingAnalysisReport): Promise<boolean> {
  try {
    await transaction('readwrite', store => store.put(report));
    return true;
  } catch {
    // Do not copy the full IndexedDB journal into the smaller fallback store.
    return fallbackWrite([report, ...fallbackRead().filter(r => r.readingId !== report.readingId)].slice(0, 40));
  }
}

export async function listJournalReadings(): Promise<ReadingAnalysisReport[]> {
  let records: ReadingAnalysisReport[] = [];
  try { records = validReports(await transaction('readonly', store => store.getAll())); }
  catch { /* The fallback can contain reads from an earlier unavailable database. */ }
  const merged = new Map<string, ReadingAnalysisReport>();
  for (const report of [...fallbackRead(), ...records]) {
    const previous = merged.get(report.readingId);
    if (!previous || report.timestampIso >= previous.timestampIso) merged.set(report.readingId, report);
  }
  return [...merged.values()].sort((a, b) => b.timestampIso.localeCompare(a.timestampIso));
}

export async function deleteJournalReading(readingId: string): Promise<boolean> {
  const fallback = fallbackRead();
  const fallbackContains = fallback.some(r => r.readingId === readingId);
  const localDeleted = !fallbackContains || fallbackWrite(fallback.filter(r => r.readingId !== readingId));
  try {
    await transaction('readwrite', store => store.delete(readingId));
    return localDeleted;
  } catch {
    return fallbackContains && localDeleted;
  }
}
