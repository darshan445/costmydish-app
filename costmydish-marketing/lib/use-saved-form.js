'use client';

import { useEffect, useRef, useState } from 'react';

const MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * Keeps a form's values in this browser, so an order started on the page is still there after closing it.
 * values: a plain object. restore(values): puts stored ones back into the form. Nothing is written before the first edit.
 * Returns { kept, clear }: kept is true once something is stored; clear() removes it.
 */
export function useSavedForm(key, values, restore) {
  const text = JSON.stringify(values);
  const start = useRef(text);
  const ready = useRef(false);
  const [kept, setKept] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(key));
      if (stored?.v === 1 && Date.now() - stored.savedAt < MAX_AGE_MS && stored.values && typeof stored.values === 'object') {
        restore(stored.values);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- the stored form is only known in the browser
        setKept(true);
      }
    } catch {
      // Blocked storage or a damaged record: start with an empty form
    }
    // Only when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!ready.current) { ready.current = true; return undefined; }
    if (text === start.current) return undefined;
    const timer = setTimeout(() => {
      try {
        window.localStorage.setItem(key, JSON.stringify({ v: 1, savedAt: Date.now(), values: JSON.parse(text) }));
        setKept(true);
      } catch {
        // Private mode or full storage: the PDF still works
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [key, text]);

  function clear() {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Nothing to clear
    }
    restore(JSON.parse(start.current));
    setKept(false);
  }

  return { kept, clear };
}
