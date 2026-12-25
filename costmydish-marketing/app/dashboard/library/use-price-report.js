'use client';

import { useCallback, useEffect, useState } from 'react';
import { loadDishes } from '@/lib/dashboard-data';
import { dropLocalDraft, readLocalDraft, writeLocalDraft } from '@/lib/local-draft';
import { addToReport, dishImpact } from '@/lib/price-impact';

const KEY = 'prices';

/**
 * What the last price changes did to the dishes, shared by the Library and the receipt scan. It is kept in this browser until the
 * person closes it, so a reload or a look at a dish doesn't lose it. shown: { report, dishes, at }, { failed: true }, or null.
 */
export function usePriceReport(userId) {
  const [shown, setShown] = useState(null);

  useEffect(() => {
    const report = readLocalDraft(KEY, userId);
    if (!report?.before) return undefined;
    let current = true;
    loadDishes().then((dishes) => {
      if (!current) return;
      if (dishImpact(dishes, report).length) setShown((now) => now ?? { report, dishes, at: 0 });
      else dropLocalDraft(KEY, userId);
    }, () => {});
    return () => { current = false; };
  }, [userId]);

  /** items: the changed Library items as they were. fresh: a new receipt starts a new report, an edit by hand adds to the open one. */
  const add = useCallback(async (items, { fresh = false } = {}) => {
    const kept = fresh ? null : readLocalDraft(KEY, userId);
    // The prices are saved either way: without this panel the dishes are still right
    const dishes = await loadDishes().catch(() => null);
    const report = addToReport(kept, items, dishes ?? []);
    writeLocalDraft(KEY, userId, report);
    setShown(dishes ? { report, dishes, at: Date.now() } : { failed: true });
  }, [userId]);

  const close = useCallback(() => {
    dropLocalDraft(KEY, userId);
    setShown(null);
  }, [userId]);

  return { shown, add, close };
}
