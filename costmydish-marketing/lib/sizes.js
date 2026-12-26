/**
 * The other sizes one recipe is sold in: a box of 6, a dozen, the slices of a cake.
 * A size on the form is { unit, count, split, price, packaging: [{ name, cost, quantity }], each }, all typed text except split and each.
 * count: how many single ones are in it. split: the other way round, how many of it one gives (12 slices from a cake).
 * each: the single ones keep their own packaging inside it. True for the liner of a cupcake, false for the bag of one cookie.
 * The price and how many a batch makes are a selling format in the database, which the phone app shows too. The rest is only on the website.
 */
import { SELLING_UNITS, parsePositive, priceError } from './food-cost.js';
import { numberError, readNumber } from './tool-number.js';

export const MAX_SIZES = 8;
export const MAX_SIZE_PACKAGING = 6;
export const EMPTY_BOX = { name: '', cost: '', quantity: '1' };

const PARTS = ['slice', 'piece', 'serving', 'plate', 'cup'];
const WHOLES = ['whole', 'box', 'pack', 'jar', 'dozen'];
const HOLDERS = ['box', 'pack', 'jar', 'plate', 'cup'];
const COUNT_RULE = { allowZero: false, max: 100000 };
const COST_RULE = { optional: true, max: 1000000 };
const text = (value) => (typeof value === 'string' ? value : typeof value === 'number' && Number.isFinite(value) ? String(value) : '');
const tidy = (value) => Number(value.toFixed(4));
const label = (unit) => SELLING_UNITS.find(([value]) => value === unit)?.[1] ?? 'Size';
const same = (a, b) => Math.abs(a - b) <= Math.max(a, b) * 0.001;

/** A slice of a cake is a part of it; a box holds more of them. */
export const isPart = (unit, mainUnit) => unit !== mainUnit && (unit === 'slice' || (PARTS.includes(unit) && WHOLES.includes(mainUnit)));

/** How many single ones are in it (1/12 for a slice of a cake that gives 12), or null while the number isn't right. */
export function sizeHolds(size) {
  const count = readNumber(size.count, COUNT_RULE);
  return count ? (size.split ? 1 / count : count) : null;
}

/** { count, split } for a number of single ones. */
const countOf = (holds) => (holds < 1 && !same(holds, 1) ? { count: String(tidy(1 / holds)), split: true } : { count: String(tidy(holds)), split: false });

const plural = (word) => (/(s|x|z|ch|sh)$/.test(word) ? `${word}es` : `${word}s`);

/** "Box of 6", "Dozen", "Slice", "6 pieces". */
export function sizeName(unit, holds) {
  const name = label(unit);
  if (unit === 'whole') return 'Whole dish';
  if (!(holds > 1) || (unit === 'dozen' && same(holds, 12))) return name;
  const count = tidy(holds);
  if (unit === 'dozen') return `Dozen (${count})`;
  return HOLDERS.includes(unit) ? `${name} of ${count}` : `${count} ${plural(name.toLowerCase())}`;
}

/** The same for a row of dish.cost.formats, next to its main one. The main one is just "Piece". */
export const formatSize = (format, main) => (format.isDefault || !(format.quantity > 0) ? { unit: format.unitName, holds: 1 } : { unit: format.unitName, holds: main.quantity / format.quantity });
export const formatTitle = (format, main) => (format.unitName ? sizeName(format.unitName, formatSize(format, main).holds) : format.unitLabel ?? 'Size');

/** Only known fields, as text: for drafts and what comes from the database. */
export function normalizeSizes(sizes) {
  return (Array.isArray(sizes) ? sizes : []).filter((size) => size && typeof size === 'object' && SELLING_UNITS.some(([unit]) => unit === size.unit)).slice(0, MAX_SIZES).map((size) => ({
    unit: size.unit,
    ...(Number(size.holds) > 0 ? countOf(Number(size.holds)) : { count: text(size.count), split: size.split === true }),
    price: text(size.price),
    packaging: (Array.isArray(size.packaging) ? size.packaging : []).filter((row) => row && typeof row === 'object').slice(0, MAX_SIZE_PACKAGING).map((row) => ({ name: text(row.name).slice(0, 80), cost: text(row.cost), quantity: text(row.quantity) })),
    each: size.each !== false,
  }));
}

const isTyped = (row) => row.name.trim() || row.cost.trim();
const boxCost = (row) => (readNumber(row.cost, COST_RULE) ?? 0) * (row.quantity.trim() === '' ? 1 : readNumber(row.quantity, COUNT_RULE) ?? 0);
/** What its own packaging costs for one. */
export const sizePackaging = (size) => size.packaging.reduce((sum, row) => sum + boxCost(row), 0);
export const packagingNames = (size) => size.packaging.filter(isTyped).map((row) => row.name.trim() || 'Packaging');

/** The size's own entry for this many of this unit, or null. */
export const findSize = (sizes, { unit, holds }) => (sizes ?? []).find((size) => size.unit === unit && sizeHolds(size) != null && same(sizeHolds(size), holds)) ?? null;

/** The row of dish.cost.formats for { unit, holds }, or null when the recipe isn't sold that way any more. */
export const findFormat = (dish, { unit, holds }) => (dish.cost.formats ?? []).find((format) => !format.isDefault && format.unitName === unit && same(formatSize(format, dish.cost.main).holds, holds)) ?? null;

/** Messages under the fields of a size, or null: { count, price, packaging: [{ cost, quantity }] }. others: the sizes before it. */
export function sizeErrors(size, others = []) {
  const holds = sizeHolds(size);
  return {
    count: numberError(size.count, COUNT_RULE) ?? (findSize(others, { unit: size.unit, holds }) ? 'You have this size already' : null),
    price: size.price.trim() ? priceError(size.price) : null,
    packaging: size.packaging.map((row) => ({ cost: numberError(row.cost, COST_RULE), quantity: row.quantity.trim() ? numberError(row.quantity, COUNT_RULE) : null })),
  };
}
export const sizesAreValid = (sizes) => sizes.every((size, index) => {
  const { count, price, packaging } = sizeErrors(size, sizes.slice(0, index));
  return !count && !price && !packaging.some((row) => row.cost || row.quantity);
});

/** A size to start from. Its box still needs a name and a price. */
export function newSize(unit, mainUnit, count = '') {
  const split = isPart(unit, mainUnit);
  return { unit, count, split, price: '', packaging: split ? [] : [EMPTY_BOX], each: true };
}

/** The buttons that add one with a tap: [[label, size]]. */
export function quickSizes(mainUnit, sizes) {
  const holders = (list) => list.map(([label, unit, count]) => [label, newSize(unit, mainUnit, count)]);
  const all = mainUnit === 'whole' ? holders([['Slices', 'slice', '12']]) : mainUnit === 'dozen' ? holders([['Single piece', 'piece', '12']]) : WHOLES.includes(mainUnit) ? []
    : ['piece', 'slice'].includes(mainUnit) ? holders([['Box of 6', 'box', '6'], ['Dozen', 'dozen', '12']]) : holders([['Pack of 2', 'pack', '2'], ['Pack of 4', 'pack', '4']]);
  return all.filter(([, size]) => !findSize(sizes, { unit: size.unit, holds: sizeHolds(size) }));
}

/** The sizes of a saved recipe for the form: its other selling formats, each with what the website knows about it. */
export function sizesOf(dish) {
  const [main, ...others] = dish.cost.formats;
  return normalizeSizes(others.filter((format) => format.unitName).map((format) => {
    const size = formatSize(format, main);
    const entry = findSize(dish.extras?.sizes, size);
    return { unit: size.unit, holds: size.holds, price: format.price == null ? '' : String(format.price), packaging: entry?.packaging, each: entry?.each };
  }));
}

/** The selling formats to save: [{ unitName, unitQuantity, sellingPrice }]. A batch of 24 makes 4 boxes of 6. */
export const sizeFormats = (sizes, makes) => normalizeSizes(sizes).filter((size) => sizeHolds(size)).map((size) => ({ unitName: size.unit, unitQuantity: Number((makes / sizeHolds(size)).toFixed(6)), sellingPrice: parsePositive(size.price) }));

/** The website's part of the sizes for the database. A size without its own packaging has nothing to keep there. */
export const sizeRecords = (sizes) => normalizeSizes(sizes).filter((size) => sizeHolds(size) && (!size.each || size.packaging.some(isTyped))).map((size) => ({
  unit: size.unit,
  holds: Number(sizeHolds(size).toFixed(6)),
  packaging: size.packaging.filter(isTyped).map((row) => ({ name: row.name.trim() || 'Packaging', cost: readNumber(row.cost, COST_RULE), quantity: row.quantity.trim() === '' ? 1 : readNumber(row.quantity, COUNT_RULE) })),
  each: size.each,
}));
