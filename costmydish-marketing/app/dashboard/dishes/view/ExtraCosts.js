import { OverheadHelper } from '@/components/OverheadHelper';
import { PackagingName, PackagingNote } from '@/components/PackagingName';
import { SellingFees } from '@/components/SellingFees';
import { addButton, Field, RemoveButton, SelectField } from '@/components/ToolKit';
import { MAX_PACKAGING_ROWS, extraCostError, packagingIngredients } from '@/lib/full-cost';

const EMPTY_PACKAGING = { name: '', cost: '', quantity: '1', per: 'item' };

/** Fields for the packaging, labour, overhead and selling fees of a saved dish. extras: see lib/full-cost.js. full: the calculated costs. saved: the person's packaging to pick from. fees: { price, us, saved } for SellingFees. */
export function ExtraCosts({ extras, onChange, full, currency, word, ingredientNames, saved, fees }) {
  const update = (patch) => onChange({ ...extras, ...patch });
  const packaging = extras.packaging.length ? extras.packaging : [EMPTY_PACKAGING];
  const updatePackaging = (index, patch) => update({ packaging: packaging.map((row, i) => (i === index ? { ...row, ...patch } : row)) });
  const doubled = packagingIngredients(ingredientNames);
  const minutesWithoutRate = full.minutes > 0 && !(full.rate > 0) && !extraCostError(extras.labourRate, 'rate');

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="text-sm font-bold text-text">Packaging</legend>
        {doubled.length ? (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
            {doubled.map((name) => `“${name}”`).join(', ')} {doubled.length === 1 ? 'is' : 'are'} already in your ingredients. Don’t add {doubled.length === 1 ? 'it' : 'them'} here too, or you count {doubled.length === 1 ? 'it' : 'them'} twice.
          </p>
        ) : null}
        <ul className="mt-2 space-y-4 sm:space-y-3">
          {packaging.map((row, index) => (
            <li key={index} className="relative grid grid-cols-[1fr_0.8fr_1.3fr] items-start gap-2 @lg:grid-cols-[minmax(0,1.6fr)_1fr_0.8fr_1.1fr_auto]">
              <PackagingName className="col-span-3 pr-12 @lg:col-span-1 @lg:pr-0" label="What" row={row} onChange={(patch) => updatePackaging(index, patch)} saved={saved} currency={currency} placeholder="e.g. Cake box" />
              <Field label="Cost each" prefix={currency} value={row.cost} onChange={(cost) => updatePackaging(index, { cost })} error={extraCostError(row.cost, 'cost')} placeholder="0.00" />
              <Field label="How many" value={row.quantity} onChange={(quantity) => updatePackaging(index, { quantity })} error={extraCostError(row.quantity, 'quantity')} placeholder="1" />
              <SelectField label="Used" value={row.per} onChange={(per) => updatePackaging(index, { per })} options={[['item', `per ${word}`], ['batch', 'per batch']]} />
              <span className="absolute right-0 top-5 @lg:static @lg:pt-5"><RemoveButton label={`Remove packaging ${row.name || index + 1}`} onClick={() => update({ packaging: packaging.filter((_, i) => i !== index) })} /></span>
              <PackagingNote className="col-span-full" row={row} onChange={(patch) => updatePackaging(index, patch)} saved={saved} currency={currency} />
            </li>
          ))}
        </ul>
        {packaging.length < MAX_PACKAGING_ROWS ? (
          <button type="button" onClick={() => update({ packaging: [...packaging, EMPTY_PACKAGING] })} className={`mt-3 ${addButton}`}>+ Add more packaging</button>
        ) : null}
      </fieldset>

      <fieldset>
        <legend className="text-sm font-bold text-text">Labor</legend>
        <div className="mt-2 grid grid-cols-2 items-start gap-3">
          <Field label="Minutes per batch" value={extras.labourMinutes} onChange={(labourMinutes) => update({ labourMinutes })} error={extraCostError(extras.labourMinutes, 'minutes')} placeholder="e.g. 45" />
          <Field label="Pay per hour" prefix={currency} value={extras.labourRate} onChange={(labourRate) => update({ labourRate })} error={extraCostError(extras.labourRate, 'rate')} placeholder="0.00" />
        </div>
        <p className={`mt-1 text-xs leading-relaxed ${minutesWithoutRate ? 'font-semibold text-amber-800' : 'text-text-secondary'}`}>
          {minutesWithoutRate ? 'Add the pay per hour to count this time.' : 'We remember your hourly pay for the next recipe.'}
        </p>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-bold text-text">Overhead</legend>
        <p className="text-xs leading-relaxed text-text-secondary">Your share of rent, energy and other running costs.</p>
        <div className="mt-2 grid grid-cols-2 items-start gap-3">
          <SelectField label="Work it out as" value={extras.overheadType} onChange={(overheadType) => update({ overheadType })} options={[['amount', 'Per batch'], ['percent', '% of ingredients']]} />
          <Field
            label={extras.overheadType === 'percent' ? 'Percent' : 'Amount'}
            prefix={extras.overheadType === 'percent' ? undefined : currency}
            suffix={extras.overheadType === 'percent' ? '%' : undefined}
            value={extras.overheadValue}
            onChange={(overheadValue) => update({ overheadValue })}
            error={extraCostError(extras.overheadValue, extras.overheadType)}
            placeholder={extras.overheadType === 'percent' ? 'e.g. 10' : '0.00'}
          />
        </div>
        <div className="mt-1"><OverheadHelper currency={currency} onUse={(overheadValue) => update({ overheadType: 'amount', overheadValue })} /></div>
      </fieldset>

      <SellingFees fees={extras.fees} onChange={(next) => update({ fees: next })} currency={currency} word={word} {...fees} />
    </div>
  );
}
