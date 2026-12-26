'use client';

import { DashboardError, loadTier, updateIngredient } from '@/lib/dashboard-data';
import { planLimits, UPGRADE_HINT } from '@/lib/plans';
import { getSupabase } from '@/lib/supabase';

const AT_ONCE = 50;
const FAILED = 'Not saved. Check your connection and try again.';

/**
 * Saves the checked rows of an import: new ones many at a time, changed ones one by one. One that fails doesn't stop the rest, and saving again only repeats those.
 * states: from lib/ingredient-import.js reviewList, with status 'new' or 'update'. → { saved: Set of row ids, errors: { row id: text } }
 */
export async function saveImport(userId, states, onProgress = () => {}) {
  const table = () => getSupabase().from('ingredients');
  const saved = new Set();
  const errors = {};
  const step = () => onProgress(saved.size + Object.keys(errors).length);
  const fresh = states.filter((state) => state.status === 'new');
  if (fresh.length) {
    const [tier, count] = await Promise.all([loadTier(userId), table().select('id', { count: 'exact', head: true }).eq('is_archived', false)]);
    if (count.error) throw new DashboardError('failed', FAILED);
    const plan = planLimits(tier);
    if ((count.count ?? 0) + fresh.length > plan.ingredients) throw new DashboardError('limit', `The ${plan.name} plan includes ${plan.ingredients} ingredients. ${UPGRADE_HINT}`);
  }
  const rowOf = ({ values }) => ({ ...values, user_id: userId, category_id: null });
  for (let at = 0; at < fresh.length; at += AT_ONCE) {
    const part = fresh.slice(at, at + AT_ONCE);
    const { error } = await table().insert(part.map(rowOf));
    if (!error) part.forEach(({ row }) => saved.add(row.id));
    else {
      // One of them doesn't fit: find out which, and save the others
      for (const state of part) {
        const single = await table().insert(rowOf(state));
        if (!single.error) saved.add(state.row.id);
        else errors[state.row.id] = single.error.code === '23505' ? 'You already have an ingredient with this name.' : single.error.code === '23514' ? 'Some values are out of range. Check the price, size and waste.' : FAILED;
      }
    }
    step();
  }
  const changed = states.filter((state) => state.status === 'update');
  for (let at = 0; at < changed.length; at += 5) {
    await Promise.all(changed.slice(at, at + 5).map(({ row, item, values }) => updateIngredient(item.id, values).then(() => saved.add(row.id), (error) => { errors[row.id] = error instanceof DashboardError ? error.message : FAILED; })));
    step();
  }
  return { saved, errors };
}
