import { Field, RemoveButton, SelectField } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { formatMoney } from '@/lib/food-cost';
import { EMPTY_FEE, feeErrors, feePresets, feesOf, feeText, MAX_FEES, normalizeFees, saleFees } from '@/lib/selling-fees';

const chip = 'min-h-10 rounded-full border-2 border-dashed border-primary/30 px-3 text-xs font-bold text-primary transition hover:border-primary hover:bg-primary/5';

/**
 * What a card company, Etsy or the market takes. fees: see lib/selling-fees.js · price: what one sells for, or is suggested at.
 * us: start from the usual US rates · saved: the fees of her last recipe, first among the buttons.
 */
export function SellingFees({ fees, onChange, currency, word, price, us, saved = [] }) {
  const rows = normalizeFees(fees);
  const money = (amount) => formatMoney(amount, currency);
  const update = (index, patch) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const same = (name) => rows.some((row) => row.name.trim().toLowerCase() === name.toLowerCase());
  const starts = [...saved, ...feePresets(us).filter((row) => !saved.some((mine) => mine.name.toLowerCase() === row.name.toLowerCase()))].filter((row) => !same(row.name));
  const add = (row) => {
    track('selling_fee_added', { name: row.name || 'other', fee_count: rows.length + 1 });
    onChange([...rows, row]);
  };
  return (
    <fieldset data-testid="selling-fees">
      <legend className="text-sm font-bold text-text">Selling fees</legend>
      <p className="text-xs leading-relaxed text-text-secondary">What a card company, Etsy or a market takes when you sell. The suggested price pays for them too.</p>
      {rows.length ? (
        <ul className="@container mt-2 space-y-3">
          {rows.map((row, index) => {
            const errors = feeErrors(row);
            const { each } = saleFees({ fees: [row] }, { price });
            const day = row.per === 'day';
            return (
              <li key={index} className="rounded-xl border border-border p-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
                  <Field label="Fee" type="text" value={row.name} onChange={(name) => update(index, { name })} placeholder="e.g. Card payments" maxLength={60} />
                  <RemoveButton label={`Remove ${row.name || `fee ${index + 1}`}`} onClick={() => onChange(rows.filter((_, i) => i !== index))} />
                </div>
                <div className="mt-2 grid grid-cols-2 items-start gap-2 @lg:grid-cols-4">
                  <Field label="% of the price" suffix="%" value={row.percent} onChange={(percent) => update(index, { percent })} error={errors.percent} placeholder="0" />
                  <Field label="Plus" prefix={currency} value={row.amount} onChange={(amount) => update(index, { amount })} error={errors.amount} placeholder="0.00" />
                  <SelectField label="Charged" value={row.per} onChange={(per) => update(index, { per, count: per === 'day' ? '' : '1' })} options={[['sale', 'per order'], ['day', 'per day']]} />
                  <Field label={day ? 'Sold that day' : 'In one order'} value={row.count} onChange={(count) => update(index, { count })} error={errors.count} placeholder={day ? 'e.g. 100' : '1'} />
                </div>
                {each > 0 ? <p className="mt-1.5 text-xs text-text-secondary">{feeText(feesOf({ fees: [row] })[0], money)} takes <strong className="text-text">{money(each)}</strong> of each {word}{price > 0 && Number(row.percent) > 0 ? ` at ${money(price)}` : ''}</p>
                  : day && !row.count.trim() ? <p className="mt-1.5 text-xs text-text-secondary">Say what the table costs and about how many you sell there in a day.</p> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {rows.length < MAX_FEES ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {starts.map((row) => <button key={row.name} type="button" className={chip} onClick={() => add({ ...row })}>+ {row.name}</button>)}
          <button type="button" className={chip} onClick={() => add({ ...EMPTY_FEE })}>+ Other fee</button>
        </div>
      ) : null}
      {us ? <p className="mt-2 text-xs text-text-secondary">The numbers are usual US rates from December 2026. Check yours.</p> : null}
    </fieldset>
  );
}
