import { createStore, del, entries, get, set } from 'idb-keyval';
import type { AnyDoc, SavedDoc } from '../types';

// Documents live in this browser (IndexedDB). The in-memory copy keeps the
// site usable when the browser blocks storage.
const memory = new Map<string, SavedDoc>();
const db = () => createStore('yad-lamore', 'documents');

export const newDocId = () => crypto.randomUUID();

export async function putDoc(record: SavedDoc): Promise<boolean> {
  memory.set(record.id, record);
  try {
    await set(record.id, record, db());
    return true;
  } catch {
    return false;
  }
}

export async function getDoc(id: string): Promise<SavedDoc | null> {
  const cached = memory.get(id);
  if (cached) return cached;
  try {
    return (await get<SavedDoc>(id, db())) ?? null;
  } catch {
    return null;
  }
}

export async function listDocs(): Promise<SavedDoc[]> {
  const all = new Map(memory);
  try {
    for (const [id, record] of await entries<string, SavedDoc>(db())) if (!all.has(id)) all.set(id, record);
  } catch {
    // storage blocked: show what this visit created
  }
  return [...all.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function removeDoc(id: string): Promise<void> {
  memory.delete(id);
  try {
    await del(id, db());
  } catch {
    // nothing stored
  }
}

export const draft = (doc: AnyDoc): SavedDoc => ({ id: newDocId(), doc, saved: false, updatedAt: Date.now() });

export function remember(key: string, value?: string): string | null {
  try {
    if (value !== undefined) localStorage.setItem(`yad:${key}`, value);
    return localStorage.getItem(`yad:${key}`);
  } catch {
    return null;
  }
}
