'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { clearWizardDraft, writeWizardDraft } from '@/lib/wizard-draft';

const DEBOUNCE_MS = 700;

/**
 * Debounced save of the new-dish draft to this browser.
 * Returns { status: null | 'saving' | 'saved' | 'failed', schedule(dish), clear(), pause() }.
 * pause() stops saving (after the dish is saved) until the next clear().
 */
export function useWizardAutosave(userId) {
  const [status, setStatus] = useState(null);
  const timer = useRef(null);
  const pending = useRef(null);
  const paused = useRef(false);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
  };

  const schedule = useCallback((dish) => {
    if (paused.current) return;
    cancel();
    pending.current = dish;
    setStatus('saving');
    timer.current = setTimeout(() => {
      timer.current = null;
      pending.current = null;
      setStatus(writeWizardDraft(userId, dish) ? 'saved' : 'failed');
    }, DEBOUNCE_MS);
  }, [userId]);

  const clear = useCallback(() => {
    cancel();
    paused.current = false;
    clearWizardDraft(userId);
    setStatus(null);
  }, [userId]);

  const pause = useCallback(() => {
    cancel();
    paused.current = true;
    clearWizardDraft(userId);
    setStatus(null);
  }, [userId]);

  // Leaving the page (or the dashboard route) inside the debounce window still keeps the last edit
  useEffect(() => {
    const flush = () => {
      if (pending.current) writeWizardDraft(userId, pending.current);
      cancel();
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [userId]);

  return { status, schedule, clear, pause };
}
