/**
 * ARCANA RTX — Persistent Consultation Journal (IndexedDB with localStorage fallback)
 */
import type { ReadingAnalysisReport } from '../data/schema.ts';

const DB_NAME = 'arcana_rtx_journal_v1';
const STORE_NAME = 'readings';
const LS_FALLBACK_KEY = 'arcana_rtx_journal_fallback';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'readingId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveReadingToJournal(report: ReadingAnalysisReport): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(report);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    const existing = await listJournalReadings();
    const updated = [report, ...existing.filter((r) => r.readingId !== report.readingId)].slice(0, 40);
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(updated));
  }
}

export async function listJournalReadings(): Promise<ReadingAnalysisReport[]> {
  try {
    const db = await openDb();
    const items = await new Promise<ReadingAnalysisReport[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as ReadingAnalysisReport[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.timestampIso.localeCompare(a.timestampIso));
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      return raw ? (JSON.parse(raw) as ReadingAnalysisReport[]) : [];
    } catch {
      return [];
    }
  }
}

export async function deleteJournalReading(readingId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(readingId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    const existing = await listJournalReadings();
    localStorage.setItem(
      LS_FALLBACK_KEY,
      JSON.stringify(existing.filter((r) => r.readingId !== readingId)),
    );
  }
}
