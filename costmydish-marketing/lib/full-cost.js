/**
 * Packaging, labour and overhead of a dish (website only). Food cost % stays ingredients only, as in the app;
 * these add up to the full cost and the real profit. Form values are strings, saved values are numbers or null.
 */
import { parseDecimal, roundPriceUp } from './food-cost.js';
import { numberError } from './tool-number.js';

export const MAX_PACKAGING_ROWS = 20;
export const EMPTY_EXTRAS = { packaging: [], labourMinutes: '', labourRate: '', overheadType: 'amount', overheadValue: '' };

const text = (value) => (value == null ? '' : typeof value === 'number' ? (Number.isFinite(value) ? String(value) : '') : typeof value === 'string' ? value : '');
const LIMITS = { cost: 1000000, quantity: 100000, minutes: 100000, rate: 100000, amount: 1000000, percent: 1000 };

/** Error under an extra-cost field, or null. All of them may be empty or 0. kind: a key of LIMITS. */
export function extraCostError(value, kind) {
  return numberError(value, { optional: true, max: LIMITS[kind] });
}

const number = (value, kind) => (text(value).trim() === '' || extraCostError(value, kind) ? null : parseDecimal(value));

/** Only known fields, as strings: used for the autosaved draft. */
export function normalizeExtras(extras) {
  return {
    packaging: (Array.isArray(extras?.packaging) ? extras.packaging : []).filter((row) => row && typeof row === 'object').slice(0, MAX_PACKAGING_ROWS)
      .map((row) => ({ name: text(row.name).slice(0, 80), cost: text(row.cost), quantity: text(row.quantity), per: row.per === 'batch' ? 'batch' : 'item' })),
    labourMinutes: text(extras?.labourMinutes),
    labourRate: text(extras?.labourRate),
    overheadType: extras?.overheadType === 'percent' ? 'percent' : 'amount',
    overheadValue: text(extras?.overheadValue),
  };
}

/** The user has filled something in. The saved hourly rate alone doesn't count. */
export function hasExtras(extras) {
  const e = normalizeExtras(extras);
  return e.packaging.some((row) => row.name.trim() || row.cost.trim()) || Boolean(e.labourMinutes.trim() || e.overheadValue.trim());
}

export function extrasAreValid(extras) {
  const e = normalizeExtras(extras);
  return !e.packaging.some((row) => extraCostError(row.cost, 'cost') || extraCostError(row.quantity, 'quantity'))
    && !extraCostError(e.labourMinutes, 'minutes') && !extraCostError(e.labourRate, 'rate')
    && !extraCostError(e.overheadValue, e.overheadType);
}

/**
 * Costs per batch and per item. price is what one item sells for (or null).
 * packaging per item × items made; labour = minutes ÷ 60 × rate; overhead is an amount per batch or a % of ingredients.
 */
export function fullCost(extras, { ingredientCost, makes, price }) {
  const e = normalizeExtras(extras);
  const items = Number(makes) > 0 ? Number(makes) : 1;
  const packagingRows = e.packaging.map((row) => {
    const each = number(row.cost, 'cost') ?? 0;
    const quantity = row.quantity.trim() === '' ? 1 : number(row.quantity, 'quantity') ?? 0;
    return { name: row.name.trim() || 'Packaging', each, quantity, per: row.per, cost: each * quantity * (row.per === 'item' ? items : 1) };
  }).filter((row, index) => e.packaging[index].name.trim() || row.each > 0);
  const packaging = packagingRows.reduce((sum, row) => sum + row.cost, 0);
  const minutes = number(e.labourMinutes, 'minutes') ?? 0;
  const rate = number(e.labourRate, 'rate') ?? 0;
  const labour = (minutes / 60) * rate;
  const overheadValue = number(e.overheadValue, e.overheadType) ?? 0;
  const overhead = e.overheadType === 'percent' ? (ingredientCost * overheadValue) / 100 : overheadValue;
  const total = ingredientCost + packaging + labour + overhead;
  const perItem = total / items;
  return {
    packagingRows, packaging, minutes, rate, labour, overheadType: e.overheadType, overheadValue, overhead, total, perItem,
    /** Selling below this loses money once everything is counted. */
    breakEvenPrice: total > 0 ? roundPriceUp(perItem) : null,
    realProfit: price != null && Number(price) > 0 ? Number(price) - perItem : null,
  };
}

/**
 * A price at the food cost target that also pays for packaging, time and overhead.
 * costEach: ingredients of one item · addedEach: everything else for one item.
 */
export const fullPrice = (costEach, target, addedEach = 0) => (costEach > 0 ? roundPriceUp(costEach / (target / 100) + addedEach) : null);

/**
 * The cost picture of a dish (lib/dashboard-data.js dishCost) with its extra costs counted in: every suggested price pays for them,
 * and a price that loses money once everything is counted says so. Food cost % stays ingredients only.
 */
export function withFullCost(cost, extras) {
  if (!extras || !hasExtras(extras) || !(cost.totalCost > 0)) return cost;
  const added = fullCost(extras, { ingredientCost: cost.totalCost, makes: cost.main.quantity, price: null }).total - cost.totalCost;
  if (!(added > 0)) return cost;
  const update = (format) => {
    const each = added / format.quantity;
    const realProfit = format.price == null ? null : format.price - format.costPerUnit - each;
    return { ...format, fullCostPerUnit: format.costPerUnit + each, suggestedPrice: fullPrice(format.costPerUnit, format.target, each), realProfit, status: realProfit != null && realProfit < -0.000001 ? 'loss' : format.status };
  };
  const formats = cost.formats.map(update);
  return {
    ...cost, formats, main: formats[0] ?? update(cost.main), pricedInFull: true,
    listStatus: formats.some((format) => format.status && format.status !== 'good') ? 'over_target' : cost.listStatus,
  };
}

// ---- Database shape (public.recipe_extra_costs) ----

export function extrasToRecord(extras) {
  const e = normalizeExtras(extras);
  return {
    packaging: e.packaging.filter((row) => row.name.trim() || row.cost.trim())
      .map((row) => ({ name: row.name.trim() || 'Packaging', cost: number(row.cost, 'cost'), quantity: row.quantity.trim() === '' ? 1 : number(row.quantity, 'quantity'), per: row.per })),
    labour_minutes: number(e.labourMinutes, 'minutes'),
    // The rate only belongs to the dish when it has minutes to multiply
    labour_hourly_rate: number(e.labourMinutes, 'minutes') == null ? null : number(e.labourRate, 'rate'),
    overhead_type: e.overheadType,
    overhead_value: number(e.overheadValue, e.overheadType),
  };
}

export function extrasFromRecord(record) {
  if (!record) return EMPTY_EXTRAS;
  return normalizeExtras({
    packaging: (Array.isArray(record.packaging) ? record.packaging : []).map((row) => ({ ...row, cost: text(row?.cost), quantity: text(row?.quantity) })),
    labourMinutes: text(record.labour_minutes),
    labourRate: text(record.labour_hourly_rate),
    overheadType: record.overhead_type,
    overheadValue: text(record.overhead_value),
  });
}

const PACKAGING_WORD = /\b(packaging|(cake |pizza |take ?out |gift )?box(es)?|containers?|cartons?|wrappers?|cupcake liners?|liners?|stickers?|labels?|ribbons?|cling film|napkins?|cake boards?|lids?|(paper|plastic|carrier|gift|cello(phane)?) bags?)\b/i;

/** Names of ingredients that look like packaging, so it isn't counted twice. */
export function packagingIngredients(names) {
  return names.filter((name) => PACKAGING_WORD.test(name));
}
