'use client';
import { useCallback, useMemo, useRef, useState } from 'react';
import type { AnyDoc, SavedDoc } from '../types';
import { draft, putDoc } from './store';

/** The document on the table: current version, undo, and automatic drafts. */
export function useWorkspace() {
  const [record, setRecord] = useState<SavedDoc | null>(null);
  const [past, setPast] = useState<AnyDoc[]>([]);
  // The voice assistant acts between renders, so the latest version is in a ref.
  const latest = useRef<SavedDoc | null>(null);
  const history = useRef<AnyDoc[]>([]);

  const commit = useCallback((next: SavedDoc) => {
    latest.current = next;
    setRecord(next);
    return putDoc(next);
  }, []);
  const setHistory = useCallback((next: AnyDoc[]) => {
    history.current = next.slice(-20);
    setPast(history.current);
  }, []);

  /** Puts a stored document on the table. */
  const open = useCallback(
    (next: SavedDoc) => {
      latest.current = next;
      setRecord(next);
      setHistory([]);
    },
    [setHistory],
  );
  /** Starts a new document; the previous one stays in the folder. */
  const start = useCallback(
    (doc: AnyDoc) => {
      setHistory([]);
      return commit(draft(doc));
    },
    [commit, setHistory],
  );
  const change = useCallback(
    (update: (doc: AnyDoc) => AnyDoc) => {
      const now = latest.current;
      if (!now) return;
      const doc = update(now.doc);
      if (doc === now.doc) return;
      setHistory([...history.current, now.doc]);
      void commit({ ...now, doc, updatedAt: Date.now() });
    },
    [commit, setHistory],
  );
  const undo = useCallback(() => {
    const previous = history.current.at(-1);
    if (!previous || !latest.current) return;
    setHistory(history.current.slice(0, -1));
    void commit({ ...latest.current, doc: previous, updatedAt: Date.now() });
  }, [commit, setHistory]);
  const save = useCallback(async () => {
    if (!latest.current) return false;
    return commit({ ...latest.current, saved: true, updatedAt: Date.now() });
  }, [commit]);
  const current = useCallback(() => latest.current, []);

  return useMemo(
    () => ({ record, canUndo: past.length > 0, open, start, change, undo, save, current }),
    [record, past.length, open, start, change, undo, save, current],
  );
}
export type Workspace = ReturnType<typeof useWorkspace>;
