'use client';

import { useState } from 'react';
import { addButton, CheckField, Choice, Field, PrintButton, quietButton, RemoveButton, Row, SelectField, ToolGrid, ToolShell, nextId, useExamplePrice, useToolTracking } from '@/components/ToolKit';
import { CAKES, cakeName, cakeTotals, getCake, SHAPES, suggestTiers } from '@/lib/cake-servings';
import { getCurrency } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { esc, printDocument } from '@/lib/print-doc';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

const OPTIONS = SHAPES.map(([shape, group]) => ({ group, units: CAKES.filter((cake) => cake.shape === shape).map((cake) => [cake.id, cakeName(cake)]) }));
const optional = { optional: true };
const whole = { allowZero: false };

/** The whole chart on one page, for the kitchen wall. */
function chartHtml() {
  const table = (shape, label) => `<section><h2>${esc(label)}</h2><table><thead><tr><th>Size</th><th>Party</th><th>Wedding</th></tr></thead><tbody>${CAKES.filter((cake) => cake.shape === shape).map((cake) => `<tr><td>${esc(cake.size)} in</td><td>${cake.party}</td><td>${cake.wedding}</td></tr>`).join('')}</tbody></table></section>`;
  return printDocument({
    title: 'Cake serving chart',
    page: 'size:auto;margin:12mm',
    css: '.cols{display:grid;grid-template-columns:1fr 1fr;gap:0 8mm;align-items:start}h1{margin-bottom:1mm}h2{margin:4mm 0 1mm}td,th{padding:1mm 2mm}',
    body: `<h1>Cake serving chart</h1><p class="muted">Two layers, about 4 in high. Party slice 1½ × 2 in, wedding slice 1 × 2 in. Source: Wilton. costmydish.com</p><div class="cols"><div>${table('round', 'Round')}${table('sheet', 'Sheet')}</div><div>${table('square', 'Square')}${table('heart', 'Heart')}${table('oval', 'Oval')}</div></div>`,
  });
}

export function CakeServingCalculator() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed, event } = useToolTracking('cake-serving', 'Cake serving calculator');
  const [guests, setGuests] = useState('50');
  const [cut, setCut] = useState('party');
  const [shape, setShape] = useState('round');
  const [keepTop, setKeepTop] = useState(false);
  const [custom, setCustom] = useState(null);
  const [cost, setCost] = useExamplePrice('60', code);

  const topKept = keepTop && shape !== 'sheet';
  const guestCount = readNumber(guests, whole);
  // Until a size is changed by hand, the cakes follow the guest count
  const tiers = custom ?? (suggestTiers(guestCount, cut, shape, { keepTop: topKept }) ?? []).map((tier, index) => ({ key: `auto-${index}`, id: tier.id, qty: String(tier.qty) }));
  const totals = cakeTotals(tiers.map((tier) => ({ id: tier.id, qty: readNumber(tier.qty, optional) })), cut, { keepTop: topKept });
  const spare = guestCount == null ? null : totals.servings - guestCount;
  const costValue = readNumber(cost, optional);
  const pick = (setter) => (value) => { setter(value); setCustom(null); };
  const change = (key, patch) => setCustom(tiers.map((tier) => (tier.key === key ? { ...tier, ...patch } : tier)));

  return (
    <ToolShell title="Cake serving calculator" currency onUse={markUsed}>
      <ToolGrid
        result={(
          <>
            <Row label="Servings" value={totals.servings} strong tone={spare != null && spare < 0 ? 'bad' : 'good'} />
            {spare != null ? <Row label={spare < 0 ? 'Short by' : 'To spare'} value={Math.abs(spare)} tone={spare < 0 ? 'bad' : undefined} /> : null}
            {totals.batter != null ? <Row label="Batter, two layers each" value={`about ${Math.round(totals.batter * 2) / 2} cups`} /> : null}
            <Row label="Cost per serving" value={costValue != null && totals.servings > 0 ? formatMoney(costValue / totals.servings, symbol) : '—'} />
            <p className="mb-4 mt-3 text-xs leading-relaxed text-text-secondary">
              {cut === 'party' ? 'Party slices are about 1½ × 2 in.' : 'Wedding slices are about 1 × 2 in.'} Cakes 3 to 6 in high count the same. A single layer under 3 in gives half.
            </p>
            <PrintButton build={chartHtml} title="Cake serving chart" event={event}>Print the full chart</PrintButton>
          </>
        )}
      >
        <div className="space-y-5">
          <Field label="Guests who will have cake" type="numeric" value={guests} onChange={pick(setGuests)} error={numberError(guests, whole)} />
          <Choice legend="Slice" name="cake-cut" value={cut} onChange={pick(setCut)} options={[['party', 'Party'], ['wedding', 'Wedding']]} />
          <Choice legend="Suggest" name="cake-shape" value={shape} onChange={pick(setShape)} options={[['round', 'Round'], ['square', 'Square'], ['sheet', 'Sheet']]} />
          {shape === 'sheet' ? null : <CheckField label="Keep the top tier (don’t serve the smallest cake)" checked={keepTop} onChange={pick(setKeepTop)} />}
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-text">{custom ? 'Your cakes' : `Suggested for ${guestCount ?? '—'} guests`}</legend>
            <div className="space-y-2">
              {tiers.map((tier, index) => (
                <div key={tier.key} className="flex items-end gap-1.5 rounded-xl border border-border bg-surface p-3">
                  <SelectField className="min-w-0 flex-1" label="Cake" value={tier.id} onChange={(id) => change(tier.key, { id })} options={OPTIONS} />
                  <Field className="w-14" label="Qty" type="numeric" value={tier.qty} onChange={(qty) => change(tier.key, { qty })} error={numberError(tier.qty, optional) ? 'Check' : null} />
                  <span className="w-8 pb-3 text-right text-sm font-bold text-text">{(getCake(tier.id)?.[cut] ?? 0) * (readNumber(tier.qty, optional) ?? 0)}</span>
                  <RemoveButton label={`Remove cake ${index + 1}`} onClick={() => setCustom(tiers.filter((item) => item.key !== tier.key))} />
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={addButton} onClick={() => setCustom([...tiers, { key: nextId('cake'), id: 'round-8', qty: '1' }])}>+ Add a cake</button>
              {custom ? <button type="button" className={quietButton} onClick={() => setCustom(null)}>Suggest again</button> : null}
            </div>
          </fieldset>
          <Field label="What the whole cake costs you" prefix={symbol} value={cost} onChange={setCost} error={numberError(cost, optional)} />
        </div>
      </ToolGrid>
    </ToolShell>
  );
}
