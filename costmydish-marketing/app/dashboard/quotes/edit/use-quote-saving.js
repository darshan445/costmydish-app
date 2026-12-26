'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { dropLocalDraft, writeLocalDraft } from '@/lib/local-draft';
import { businessOf, hasContent } from '@/lib/quote';
import { QuoteLimitError, quoteColumns, saveQuote, saveQuoteBusiness } from '@/lib/quote-store';

const WAIT_MS = 800;

/**
 * Saves the quote by itself, one save at a time. An empty quote is never made. Until it is in the account it is kept in this browser.
 * start: { id, number, stored, full, shared }, stored being the columns the database has (null for a new one), full: no room on the plan,
 * shared: the business details come from My business, so other words on this quote stay on this quote.
 * onId(id): the quote got its place in the database.
 * → { saved: { id, number }, full, status: '' | 'waiting' | 'saving' | 'saved' | 'failed' | 'local', flush, forget }
 */
export function useQuoteSaving({ userId, quote, start, onId }) {
  const [saved, setSaved] = useState({ id: start.id, number: start.number });
  const [full, setFull] = useState(start.full);
  const [status, setStatus] = useState(start.id ? 'saved' : '');
  const now = useRef(null);
  if (now.current === null) now.current = { quote, id: start.id, text: start.stored ? JSON.stringify(start.stored) : '', business: JSON.stringify(start.business), full: start.full, shared: start.shared, queue: Promise.resolve(true), open: true };

  useEffect(() => {
    now.current.quote = quote;
  }, [quote]);

  const flush = useCallback(() => {
    const at = now.current;
    at.queue = at.queue.then(async () => {
      const columns = quoteColumns(at.quote);
      const text = JSON.stringify(columns);
      if (at.gone || text === at.text) return true;
      if (!at.id && !hasContent(at.quote)) return true;
      if (!at.id && at.full) { setStatus('local'); return false; }
      setStatus('saving');
      try {
        const result = await saveQuote(at.id, columns);
        at.text = text;
        if (!at.id) {
          at.id = result.id;
          setSaved(result);
          dropLocalDraft('quote', userId);
          if (at.open) onId(result.id);
        }
        setStatus('saved');
        const business = JSON.stringify(businessOf(columns.doc));
        if (!at.shared && business !== at.business) {
          // Only a convenience for the next quote: this one has its details
          await saveQuoteBusiness(userId, columns.doc).then(() => { at.business = business; }, () => {});
        }
        return true;
      } catch (error) {
        const noRoom = error instanceof QuoteLimitError;
        if (noRoom) { at.full = true; setFull(true); }
        setStatus(noRoom ? 'local' : 'failed');
        return false;
      }
    });
    return at.queue;
  }, [userId, onId]);

  useEffect(() => {
    const at = now.current;
    if (at.gone || JSON.stringify(quoteColumns(quote)) === at.text) return undefined;
    if (!at.id && !hasContent(quote)) { dropLocalDraft('quote', userId); return undefined; }
    if (!at.id) writeLocalDraft('quote', userId, quote);
     
    setStatus(!at.id && at.full ? 'local' : 'waiting');
    const timer = setTimeout(flush, WAIT_MS);
    return () => clearTimeout(timer);
  }, [quote, flush, userId]);

  useEffect(() => {
    const at = now.current;
    at.open = true;
    const warn = (event) => { if (!at.gone && at.id && JSON.stringify(quoteColumns(at.quote)) !== at.text) event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    // Going to another page: the last words typed are still saved
    return () => { at.open = false; window.removeEventListener('beforeunload', warn); flush(); };
  }, [flush]);

  /** It was deleted: nothing may bring it back. */
  const forget = useCallback(() => { now.current.gone = true; }, []);
  return { saved, full, status, flush, forget };
}
