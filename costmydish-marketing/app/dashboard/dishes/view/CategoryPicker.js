'use client';

import { useEffect, useState } from 'react';
import { track } from '@/lib/analytics';
import { CATEGORY_MAX, COMMON_CATEGORIES, categoryOf, readCategory } from '@/lib/recipe-category';
import { loadOwnCategories, saveMethod } from '@/lib/recipe-method';

const OWN = '\u0000own';

/** The category of a recipe, changed right where it stands. onSaved(category) gives the page the new one. */
export function CategoryPicker({ dish, user, onSaved }) {
  const [known, setKnown] = useState([]);
  // null, or the text of a category she writes herself
  const [typed, setTyped] = useState(null);
  const [state, setState] = useState('');
  const current = categoryOf(dish);
  useEffect(() => {
    let live = true;
    loadOwnCategories().then((list) => { if (live) setKnown(list); }, () => {});
    return () => { live = false; };
  }, []);

  async function save(category) {
    setState('saving');
    try {
      await saveMethod(user.id, dish.id, { category });
      track('recipe_category_set', { own: !COMMON_CATEGORIES.includes(category) });
      onSaved(category);
      setTyped(null);
      setState('');
    } catch {
      setState('failed');
    }
  }

  const failed = state === 'failed' ? <span role="alert" className="text-xs font-semibold text-red-600">Not saved. Try again.</span> : null;
  if (typed != null) {
    const category = readCategory(typed, known);
    return (
      <form className="inline-flex flex-wrap items-center gap-2" onSubmit={(event) => { event.preventDefault(); if (category) save(category); }}>
        <input
          autoFocus value={typed} onChange={(event) => setTyped(event.target.value)} maxLength={CATEGORY_MAX} aria-label="Your own category" placeholder="e.g. Wedding cakes"
          className="h-9 w-44 rounded-lg border border-border bg-surface px-3 text-base text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 sm:text-sm"
        />
        <button type="submit" disabled={!category || state === 'saving'} className="min-h-9 text-sm font-semibold text-primary underline disabled:opacity-50">{state === 'saving' ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={() => setTyped(null)} className="min-h-9 text-sm font-semibold text-text-secondary underline">Cancel</button>
        {failed}
      </form>
    );
  }
  const options = [...new Set([current, ...known, ...COMMON_CATEGORIES])].sort((a, b) => a.localeCompare(b));
  return (
    <span className="inline-flex items-center gap-2">
      <select
        aria-label="Category" value={current} disabled={state === 'saving'} onChange={(event) => (event.target.value === OWN ? setTyped('') : save(event.target.value))}
        className="h-8 max-w-52 cursor-pointer rounded-full border border-border bg-surface pl-3 pr-1 text-xs font-semibold text-text outline-none transition hover:border-primary/40 focus:border-primary focus:ring-2 focus:ring-primary/15"
      >
        {options.map((name) => <option key={name} value={name}>{name}</option>)}
        <option value={OWN}>Write my own…</option>
      </select>
      {failed}
    </span>
  );
}
