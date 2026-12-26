/**
 * Packaging, labour and overhead of a dish (website only). Food cost % stays ingredients only, as in the app;
 * these add up to the full cost and the real profit. Form values are strings, saved values are numbers or null.
 */
import { formatMoney, parseDecimal, positiveNumberError, roundPriceUp } from './food-cost.js';
import { findSize, formatSize, normalizeSizes, sizeHolds, sizePackaging, sizeRecords, sizesAreValid } from './sizes.js';
import { feeRecords, feesAreValid, feesFromRecord, hasFees, normalizeFees, saleFees } from './selling-fees.js';
import { numberError } from './tool-number.js';

export const MAX_PACKAGING_ROWS = 20;
export const EMPTY_EXTRAS = { packaging: [], labourMinutes: '', labourRate: '', overheadType: 'amount', overheadValue: '' };

// "Profit you want": a share of the price, or money on every one sold. Without it the price comes from the food cost target
const PROFIT_TYPES = ['percent', 'amount'];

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
    ...(extras?.fees?.length ? { fees: normalizeFees(extras.fees) } : {}),
    ...(PROFIT_TYPES.includes(extras?.profitType) ? { profitType: extras.profitType, profitValue: text(extras.profitValue) } : {}),
    ...(extras?.sizes?.length ? { sizes: normalizeSizes(extras.sizes) } : {}),
  };
}

/** Packaging, labor or overhead is filled in: what it costs to make is known. The saved hourly rate alone doesn't count. */
export function countsWork(extras) {
  const e = normalizeExtras(extras);
  return e.packaging.some((row) => row.name.trim() || row.cost.trim()) || Boolean(e.labourMinutes.trim() || e.overheadValue.trim());
}
/** The user has filled something in, also when it is only a selling fee. */
export const hasExtras = (extras) => countsWork(extras) || hasFees(extras);

/** There is something in it to keep with the recipe: a cost, a profit goal or a size. */
export const keepsExtras = (extras) => Boolean(extras) && (hasExtras(extras) || profitGoal(extras) != null || Boolean(extras.sizes?.length));

export function extrasAreValid(extras) {
  const e = normalizeExtras(extras);
  return sizesAreValid(e.sizes ?? []) && feesAreValid(e) && !e.packaging.some((row) => extraCostError(row.cost, 'cost') || extraCostError(row.quantity, 'quantity'))
    && !extraCostError(e.labourMinutes, 'minutes') && !extraCostError(e.labourRate, 'rate')
    && !extraCostError(e.overheadValue, e.overheadType)
    && !(e.profitType && e.profitValue.trim() && profitError(e.profitType, e.profitValue));
}

/**
 * Costs per batch and per item. price is what one item sells for (or null).
 * packaging per item × items made; labour = minutes ÷ 60 × rate; overhead is an amount per batch or a % of ingredients.
 * total and perItem are what it costs to make. fees are what selling one takes at this price (lib/selling-fees.js); only the profit and the lowest price count them.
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
  const fees = saleFees(e, { price });
  return {
    packagingRows, packaging, minutes, rate, labour, overheadType: e.overheadType, overheadValue, overhead, total, perItem, fees,
    /** Selling below this loses money once everything is counted. */
    breakEvenPrice: total > 0 ? roundPriceUp(payFees(perItem, fees)) : null,
    realProfit: price != null && Number(price) > 0 ? Number(price) - perItem - fees.each : null,
  };
}

/**
 * What one of a size costs with everything in it: { holds, food, cost, packaging, own }. size: see lib/sizes.js, or null when it isn't known here,
 * then it holds `holds` single ones with their packaging. packaging: its own box · own: the packaging of the single ones in it.
 */
export function sizeCost(extras, size, { ingredientCost, makes, holds = sizeHolds(size) }) {
  const full = fullCost(extras, { ingredientCost, makes, price: null });
  const items = Number(makes) > 0 ? Number(makes) : 1;
  const single = full.packagingRows.reduce((sum, row) => sum + (row.per === 'item' ? row.cost : 0), 0) / items;
  const own = size?.each === false ? 0 : single * holds;
  const packaging = size ? sizePackaging(size) : 0;
  return { holds, food: (ingredientCost / items) * holds, own, packaging, cost: (full.perItem - single) * holds + own + packaging };
}

/** What one of a row of dish.cost.formats costs at this ingredient cost, with its size's own box when it has one. */
export function formatCost(format, main, extras, ingredientCost) {
  const size = format.isDefault ? null : findSize(extras?.sizes, formatSize(format, main));
  if (size) return sizeCost(extras, size, { ingredientCost, makes: main.quantity }).cost;
  return (extras && hasExtras(extras) ? fullCost(extras, { ingredientCost, makes: main.quantity, price: null }).total : ingredientCost) / format.quantity;
}

/** The price for one of a size: from the profit she wants on each single one, or from the food cost target. */
export const sizePrice = (extras, { holds, food, cost }, target) => {
  const goal = profitGoal(extras);
  const fee = saleFees(extras, { holds });
  return goal ? goalPrice(cost, goal, holds, fee) : fullPrice(food, target, cost - food, fee);
};

/** The price that leaves `amount` after the fees of a sale. */
const payFees = (amount, { fixed = 0, percent = 0 } = {}) => (amount + fixed) / (1 - percent / 100);

/**
 * A price at the food cost target that also pays for packaging, time and overhead.
 * costEach: ingredients of one item · addedEach: everything else for one item · fee: what selling it takes, from saleFees.
 */
export const fullPrice = (costEach, target, addedEach = 0, fee = undefined) => (costEach > 0 ? roundPriceUp(payFees(costEach / (target / 100) + addedEach, fee)) : null);

// ---- The profit she wants ----

/** Error under "Profit you want", or null. */
export function profitError(type, value) {
  const base = positiveNumberError(value, type === 'percent' ? '%' : 'amount', 1000000);
  if (base) return base;
  return type === 'percent' && parseDecimal(value) > 95 ? 'Enter 95% or less' : null;
}

/** { type: 'percent' | 'amount', value } when she chose a profit, else null. It sits with the extra costs, on the form and in the database. */
export function profitGoal(extras) {
  const { profitType: type, profitValue: value } = extras ?? {};
  return PROFIT_TYPES.includes(type) && text(value).trim() !== '' && !profitError(type, value) ? { type, value: parseDecimal(value) } : null;
}

/** "40% profit", "$1.50 profit per cookie" */
export const goalText = (goal, symbol, word) => (goal.type === 'percent' ? `${goal.value}% profit` : `${formatMoney(goal.value, symbol)} profit per ${word}`);

/** The same extra costs without a profit goal. */
export const withoutGoal = ({ profitType, profitValue, ...extras }) => extras;

/** The price that leaves this profit after costEach and the fees. share: how many single items one of it holds, for a goal in money. null when the fees leave no room for it. */
export function goalPrice(costEach, goal, share = 1, fee = { fixed: 0, percent: 0 }) {
  if (!(costEach > 0)) return null;
  if (goal.type === 'amount') return roundPriceUp(payFees(costEach + goal.value * share, fee));
  const left = 1 - (goal.value + fee.percent) / 100;
  return left > 0.01 ? roundPriceUp((costEach + fee.fixed) / left) : null;
}

/** The food cost target that suggests the same price. Saved with the dish, because the phone app only knows that one. */
export const goalTarget = (ingredientEach, price) => (ingredientEach > 0 && price > 0 ? Math.min(100, Math.max(1, Math.round((ingredientEach / price) * 10000) / 100)) : null);

/** As close to her goal as the food cost statuses are to their target. */
const goalStatus = (price, wanted) => (price >= wanted - 0.005 ? 'good' : price >= wanted * 0.95 ? 'warning' : 'danger');

/**
 * The cost picture of a dish (lib/dashboard-data.js dishCost) with its extra costs counted in: every suggested price pays for them,
 * and a price that loses money once everything is counted says so. Food cost % stays ingredients only.
 * With a profit goal the suggested price and the status follow that profit instead of the food cost target.
 * fullCostPerUnit is what one costs to make; feeEach is what selling it takes, at her price or else the suggested one.
 */
export function withFullCost(cost, extras) {
  const goal = profitGoal(extras);
  const counted = Boolean(extras) && hasExtras(extras);
  const sizes = extras?.sizes ?? [];
  if ((!counted && !goal && !sizes.length) || !(cost.totalCost > 0)) return cost;
  const added = counted ? fullCost(extras, { ingredientCost: cost.totalCost, makes: cost.main.quantity, price: null }).total - cost.totalCost : 0;
  const charged = hasFees(extras);
  if (!(added > 0) && !goal && !sizes.length && !charged) return cost;
  const update = (format) => {
    const size = format.isDefault ? null : findSize(sizes, formatSize(format, cost.main));
    const costEach = formatCost(format, cost.main, extras, cost.totalCost);
    const each = costEach - format.costPerUnit;
    if (!(each > 1e-9) && !goal && !charged) return format;
    const holds = cost.main.quantity / format.quantity;
    const fee = saleFees(extras, { price: format.price, holds });
    const realProfit = format.price == null ? null : format.price - costEach - fee.each;
    const suggestedPrice = goal ? goalPrice(costEach, goal, holds, fee) : fullPrice(format.costPerUnit, format.target, each, fee);
    const status = realProfit != null && realProfit < -0.000001 ? 'loss' : goal && format.price != null ? goalStatus(format.price, suggestedPrice) : format.status;
    return { ...format, fullCostPerUnit: costEach, suggestedPrice, realProfit, status, ...(charged ? { feeEach: format.price == null ? saleFees(extras, { price: suggestedPrice, holds }).each : fee.each } : {}), ...(goal ? { goal } : {}), ...(size ? { size } : {}) };
  };
  const formats = cost.formats.map(update);
  return {
    ...cost, formats, main: formats[0] ?? update(cost.main), pricedInFull: added > 0, ...(charged ? { feesCounted: true } : {}), ...(goal ? { goal } : {}),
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
    profit_type: profitGoal(extras)?.type ?? null,
    profit_value: profitGoal(extras)?.value ?? null,
    sizes: sizeRecords(e.sizes ?? []),
    fees: feeRecords(e.fees),
  };
}

/** What one of a row of dish.cost.formats costs her in all, with what selling it takes. */
export const costOfOne = (format) => (format.fullCostPerUnit ?? format.costPerUnit) + (format.feeEach ?? 0);

export function extrasFromRecord(record) {
  if (!record) return EMPTY_EXTRAS;
  return normalizeExtras({
    packaging: (Array.isArray(record.packaging) ? record.packaging : []).map((row) => ({ ...row, cost: text(row?.cost), quantity: text(row?.quantity) })),
    labourMinutes: text(record.labour_minutes),
    labourRate: text(record.labour_hourly_rate),
    overheadType: record.overhead_type,
    overheadValue: text(record.overhead_value),
    profitType: record.profit_type,
    profitValue: text(record.profit_value),
    sizes: record.sizes,
    fees: feesFromRecord(record.fees),
  });
}

const PACKAGING_WORD = /\b(packaging|(cake |pizza |take ?out |gift )?box(es)?|containers?|cartons?|wrappers?|cupcake liners?|liners?|stickers?|labels?|ribbons?|cling film|napkins?|cake boards?|lids?|(paper|plastic|carrier|gift|cello(phane)?) bags?)\b/i;

/** Names of ingredients that look like packaging, so it isn't counted twice. */
export function packagingIngredients(names) {
  return names.filter((name) => PACKAGING_WORD.test(name));
}
