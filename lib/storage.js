// "התיקייה שלי" — saved work lives in the browser (IndexedDB), no account needed.
import { get, set, del, keys } from 'idb-keyval';

const PREFIX = 'item:';

export async function saveItem(item) {
  const id = item.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const record = { ...item, id, savedAt: Date.now() };
  await set(PREFIX + id, record);
  return record;
}

export async function listItems() {
  const all = (await keys()).filter((k) => String(k).startsWith(PREFIX));
  const items = await Promise.all(all.map((k) => get(k)));
  return items.filter(Boolean).sort((a, b) => b.savedAt - a.savedAt);
}

export const getItem = (id) => get(PREFIX + id);
export const deleteItem = (id) => del(PREFIX + id);

// Hand-off between pages (e.g. "open this in the live assistant").
export function stash(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
export function unstash(key) {
  try {
    const v = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}
