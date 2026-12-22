'use client';

import { usePathname } from 'next/navigation';
import { useRef, useState } from 'react';
import { track } from '@/lib/analytics';
import { INGREDIENTS, TBSP_PER_CUP, capitalize, cupsToGrams, parseCups } from '@/lib/baking-conversions';

const inputClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15';

/** Cups ↔ grams for baking ingredients, in the browser. `initial` = an ingredient slug. */
export function CupsToGramsConverter({ initial = 'all-purpose-flour' }) {
  const pathname = usePathname();
  const used = useRef(false);
  const [slug, setSlug] = useState(initial);
  const [cupsText, setCupsText] = useState('1');
  const [gramsText, setGramsText] = useState('');

  const item = INGREDIENTS.find((i) => i.slug === slug) ?? INGREDIENTS[0];
  const cups = parseCups(cupsText);
  const grams = cups == null ? null : cupsToGrams(cups, item);
  const gramsIn = String(gramsText).trim() === '' ? null : Number(gramsText);
  const cupsOut = gramsIn != null && Number.isFinite(gramsIn) && gramsIn >= 0 ? gramsIn / item.gramsPerCup : null;

  function markUsed() {
    if (used.current) return;
    used.current = true;
    track('calculator_used', { calculator: 'cups-to-grams', title: 'Cups to grams converter', page: pathname });
  }

  return (
    <section id="calculator" onChangeCapture={markUsed} className="scroll-mt-20 rounded-3xl border border-border bg-surface-alt p-4 sm:p-6">
      <h2 className="mb-5 text-xl font-extrabold text-text">Cups to grams converter</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-text-secondary">Ingredient</span>
          <select className={inputClass} value={slug} onChange={(event) => setSlug(event.target.value)}>
            {INGREDIENTS.map((i) => (
              <option key={i.slug} value={i.slug}>{capitalize(i.name)}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-text-secondary">Cups, e.g. 1 1/2</span>
          <input className={inputClass} inputMode="decimal" value={cupsText} onChange={(event) => setCupsText(event.target.value)} />
          {cups == null && String(cupsText).trim() !== '' ? <span className="mt-1 block text-xs font-semibold text-red-600">Enter cups like 1, 0.5 or 1 1/2</span> : null}
        </label>
        <div className="col-span-2 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:col-span-1" aria-live="polite">
          <p className="text-xs font-semibold text-text-secondary">Grams</p>
          <p className="text-2xl font-extrabold text-text">{grams == null ? '—' : `${grams} g`}</p>
          <p className="mt-1 text-xs text-text-secondary">{cups == null ? '' : `${(cups * TBSP_PER_CUP).toFixed(cups * TBSP_PER_CUP % 1 ? 1 : 0)} tbsp`}</p>
        </div>
        <label className="col-span-2 block">
          <span className="mb-1 block text-xs font-semibold text-text-secondary">Or grams to cups</span>
          <input className={inputClass} inputMode="decimal" placeholder="e.g. 250" value={gramsText} onChange={(event) => setGramsText(event.target.value)} />
        </label>
        <div className="col-span-2 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:col-span-1" aria-live="polite">
          <p className="text-xs font-semibold text-text-secondary">Cups</p>
          <p className="text-2xl font-extrabold text-text">{cupsOut == null ? '—' : `${cupsOut.toFixed(2)} cups`}</p>
        </div>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-text-secondary">
        1 US cup = 240 ml. {capitalize(item.name)}: {item.gramsPerCup} g per cup{item.note ? ` (${item.note})` : ''}. Weighing is more accurate than cups.
      </p>
    </section>
  );
}
