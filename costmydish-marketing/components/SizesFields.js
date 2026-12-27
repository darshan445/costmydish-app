'use client';

import { EasyPrices } from '@/components/EasyPrices';
import { PackagingName, PackagingNote } from '@/components/PackagingName';
import { CheckField, Field, RemoveButton, Row, SelectField, addButton } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { SELLING_UNITS, formatMoney, formatPercent, parsePositive } from '@/lib/food-cost';
import { fullCost, sizeCost, sizePrice } from '@/lib/full-cost';
import { saleFees } from '@/lib/selling-fees';
import { EMPTY_BOX, MAX_SIZES, MAX_SIZE_PACKAGING, isPart, newSize, quickSizes, sizeErrors, sizeHolds, sizeName, sizesAreValid } from '@/lib/sizes';

const typed = (value, error) => (value.trim() ? error : null);

/** One size: what it holds, its box, what it costs and its price. single: the packaging every single one has: { names, each }. */
function SizeCard({ size, others, onChange, onRemove, extras, currency, ingredientCost, makes, word, unit, target, single, saved }) {
  const money = (amount) => formatMoney(amount, currency);
  const errors = sizeErrors(size, others);
  const holds = sizeHolds(size);
  const name = holds ? sizeName(size.unit, holds) : SELLING_UNITS.find(([value]) => value === size.unit)?.[1];
  const cost = holds && ingredientCost > 0 ? sizeCost(extras, size, { ingredientCost, makes }) : null;
  const suggested = cost ? sizePrice(extras, cost, target) : null;
  const price = errors.price ? null : parsePositive(size.price);
  const profit = cost && (price ?? suggested) ? (price ?? suggested) - cost.cost - saleFees(extras, { price: price ?? suggested, holds }).each : null;
  const setRow = (index, patch) => onChange({ packaging: size.packaging.map((row, i) => (i === index ? { ...row, ...patch } : row)) });
  const changeUnit = (next) => onChange({ unit: next, split: isPart(next, unit), ...(next === 'dozen' ? { count: '12' } : isPart(next, unit) !== size.split ? { count: '' } : {}) });
  return (
    <li className="rounded-xl border border-border bg-surface-alt/60 p-3" data-testid="size">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-text">{name}</h4>
        <RemoveButton label={`Remove ${name}`} onClick={onRemove} className="-my-2 -mr-2" />
      </div>
      <div className="mt-1 grid items-start gap-x-5 gap-y-1 @xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div>
          <div className="grid grid-cols-2 items-start gap-2">
            <SelectField label="Sold as" value={size.unit} onChange={changeUnit} options={SELLING_UNITS.filter(([value]) => value !== unit || value === size.unit)} />
            <Field label={size.split ? `How many from one ${word}` : 'How many in it'} value={size.count} onChange={(count) => onChange({ count })} error={typed(size.count, errors.count)} placeholder={size.split ? '12' : '6'} maxLength={6} />
          </div>
          {size.packaging.map((row, index) => (
            <div key={index} className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
              {saved?.length
                ? <PackagingName className="col-span-2" label={index ? 'More packaging' : 'Its box or bag'} row={row} onChange={(patch) => setRow(index, patch)} saved={saved} currency={currency} placeholder="e.g. Window box" />
                : <Field className="col-span-2" label={index ? 'More packaging' : 'Its box or bag'} type="text" value={row.name} onChange={(value) => setRow(index, { name: value })} placeholder="e.g. Window box" maxLength={80} />}
              <RemoveButton label={`Remove packaging ${row.name || index + 1}`} onClick={() => onChange({ packaging: size.packaging.filter((_, i) => i !== index) })} />
              <Field label="Cost each" prefix={currency} value={row.cost} onChange={(value) => setRow(index, { cost: value })} error={errors.packaging[index].cost} placeholder="0.00" />
              <Field label="How many" value={row.quantity} onChange={(quantity) => setRow(index, { quantity })} error={errors.packaging[index].quantity} placeholder="1" />
              <PackagingNote className="col-span-3" row={row} onChange={(patch) => setRow(index, patch)} saved={saved} currency={currency} />
            </div>
          ))}
          {size.packaging.length < MAX_SIZE_PACKAGING ? <button type="button" onClick={() => onChange({ packaging: [...size.packaging, EMPTY_BOX] })} className="min-h-11 text-sm font-semibold text-primary underline">+ {size.packaging.length ? 'More packaging for it' : 'Add its packaging'}</button> : null}
          {single.each > 0 ? (
            <CheckField label={`Each ${word} in it also has its own ${single.names.join(', ')}`} checked={size.each} onChange={(each) => onChange({ each })} hint={`${money(single.each)} each. Leave it off when they go in loose.`} />
          ) : null}
        </div>
        <div>
          {cost ? (
            <div aria-live="polite">
              <Row label="It costs you" value={money(cost.cost)} />
              <Row label="Suggested price" value={money(suggested)} tone="good" />
            </div>
          ) : <p className="py-1 text-xs text-text-secondary">{holds ? 'Its cost shows when an ingredient has a price.' : 'Fill in how many to see what it costs.'}</p>}
          <Field className="mt-1" label={`Your price for a ${(name ?? 'size').toLowerCase()}`} prefix={currency} value={size.price} onChange={(value) => onChange({ price: value })} error={typed(size.price, errors.price)} placeholder={suggested ? suggested.toFixed(2) : 'Optional'} />
          {suggested && price == null ? <button type="button" onClick={() => onChange({ price: suggested.toFixed(2) })} className="min-h-11 text-sm font-semibold text-primary underline">Use {money(suggested)}</button> : null}
          {suggested ? <EasyPrices suggested={suggested} price={price} currency={currency} onPick={(easy) => onChange({ price: easy.toFixed(2) })} /> : null}
          {profit != null ? (
            <p className={`mt-1 text-sm font-semibold ${profit < 0 ? 'text-red-700' : 'text-emerald-700'}`} data-testid="size-profit">
              {profit < 0 ? `You lose ${money(-profit)} on each one` : `You earn ${money(profit)} on each one (${formatPercent((profit / (price ?? suggested)) * 100)})`}{price == null ? ' at the suggested price' : ''}
            </p>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/**
 * The other sizes a recipe is sold in: each one gets its own box and price, from the same batch.
 * extras: the recipe's extra costs with their sizes (lib/sizes.js). unit: the unit of the single one, word: how it reads. target: food cost %, for a recipe without a profit goal.
 */
export function SizesFields({ extras, onChange, currency, ingredientCost, makes, word, unit, target, saved }) {
  const sizes = extras.sizes ?? [];
  const update = (next) => onChange({ ...extras, sizes: next });
  const full = fullCost(extras, { ingredientCost, makes, price: null });
  const own = full.packagingRows.filter((row) => row.per === 'item' && row.each > 0);
  const single = { names: own.map((row) => row.name.toLowerCase()), each: own.reduce((sum, row) => sum + row.each * row.quantity, 0) };
  const add = (size) => {
    track('size_added', { unit: size.unit, count: Number(size.count) || null, size_count: sizes.length + 1 });
    update([...sizes, size]);
  };
  return (
    <div className="space-y-3 pb-4">
      <p className="text-xs leading-relaxed text-text-secondary">Sell the same recipe in more than one size. Each one gets its own box and price.</p>
      {sizes.length ? (
        <ul className="space-y-3">
          {sizes.map((size, index) => (
            <SizeCard
              key={index} size={size} others={sizes.slice(0, index)} extras={extras} currency={currency} ingredientCost={ingredientCost} makes={makes} word={word} unit={unit} target={target} single={single} saved={saved}
              onChange={(patch) => update(sizes.map((other, i) => (i === index ? { ...other, ...patch } : other)))} onRemove={() => update(sizes.filter((_, i) => i !== index))}
            />
          ))}
        </ul>
      ) : null}
      {sizes.length < MAX_SIZES ? (
        <div className="flex flex-wrap gap-2">
          {quickSizes(unit, sizes).map(([label, size]) => <button key={label} type="button" className={addButton} onClick={() => add(size)}>+ {label}</button>)}
          <button type="button" className={addButton} onClick={() => add(newSize(unit === 'box' ? 'pack' : 'box', unit))}>+ Other size</button>
        </div>
      ) : null}
      {sizesAreValid(sizes) ? null : <p className="text-xs font-semibold text-amber-800">Fix the marked size to save. Each one needs how many are in it, and can be in the list once.</p>}
    </div>
  );
}
