/**
 * Prices from a scanned receipt. item: one line from the scan-receipt function
 * { raw_text, name, kind, packs, pack_size, pack_unit, line_total, unsure }. library: Library items.
 * A row is a line plus what the person decides about it; its number fields are strings, as typed.
 * packaging: her saved boxes and bags (web_packaging). A line that is one of those goes there, priced by the piece, not to the ingredients.
 */
import { isLiquid, sureLibraryMatch } from './dish-rows.js';
import { NAME_MAX_LENGTH, convertQuantity, parseDecimal, positiveNumberError, priceError, unitFamily } from './food-cost.js';
import { findLibraryMatch, nameKey, normalizeName } from './library-match.js';
import { PACKAGING_NAME_MAX, costOfOne, savedPackaging } from './packaging.js';
import { stockRow, tidy } from './stock.js';

const text = (value) => (value == null ? '' : String(tidy(Number(value))));
const near = (a, b, share) => Math.abs(a - b) <= Math.abs(b) * share;

/** What one pack cost. Cents, or four decimals for things that cost less than 1. */
export function packPrice(total, packs) {
  const price = total / packs;
  return Number(price.toFixed(price < 1 ? 4 : 2));
}

// Kinds the reader sometimes drops from a name. "SUGAR POWDERED 10X" read as "sugar" would change the price of the wrong ingredient
const KINDS = [
  [/^sugar$/, [[/\b(powdered|pow?dr?|pwdr?|10x|confectioners?|icing)\b/, 'powdered sugar'], [/\b(brown|brn)\b/, 'brown sugar'], [/\b(gran|granulated)\b/, 'granulated sugar']]],
  [/^flour$/, [[/\b(bread|brd)\b/, 'bread flour'], [/\bcake\b/, 'cake flour'], [/\b(whole wheat|whl wht|ww)\b/, 'whole wheat flour'], [/\balmond\b/, 'almond flour'], [/\b(ap|all[- ]?purpose)\b/, 'all-purpose flour']]],
  [/^brown sugar$/, [[/\b(light|lt)\b/, 'light brown sugar'], [/\b(dark|dk|drk)\b/, 'dark brown sugar']]],
  [/^butter$/, [[/\b(unsalted|unslt?d?|unsltd)\b/, 'unsalted butter'], [/\b(salted|sltd)\b/, 'salted butter'], [/\b(peanut|pnut)\b/, 'peanut butter']]],
];

/** The reader's line with two of its known slips put right, both plain to see in the printed text: a lost kind, and "8OZ" printed so that it reads as 80Z. */
export function mendLine(line) {
  const raw = String(line.raw_text ?? '').toLowerCase();
  let name = normalizeName(line.name);
  for (const [short, kinds] of KINDS) {
    if (short.test(name.toLowerCase())) name = kinds.find(([pattern]) => pattern.test(raw))?.[1] ?? name;
  }
  const size = Number(raw.match(/\b(\d+(?:\.\d+)?)0z\b/)?.[1]);
  return { ...line, name, ...(size > 0 && Number(line.pack_size) === size * 10 ? { pack_size: size, pack_unit: 'oz' } : {}) };
}

/**
 * Shops print OZ for fluid ounces too: "VANILLA EXT 16OZ". Read as a weight, it wouldn't fit a recipe that uses teaspoons.
 * The way the Library buys it decides; a new ingredient goes by its name.
 */
export function receiptUnit(name, unit, item = null) {
  if (unit !== 'oz') return unit;
  return (item ? unitFamily(item.purchase_unit) === 'volume' : isLiquid(name)) ? 'fl_oz' : unit;
}

/** The row for this Library item, or for a new one (null). A pack size that isn't printed is taken from the Library, to be checked. */
export function withTarget(row, item) {
  const next = { ...row, action: item ? 'update' : 'new', libraryId: item?.id ?? null, packagingId: null, checked: false };
  if (row.sizeFrom === 'typed') return next;
  if (row.sizeFrom === 'receipt') return { ...next, unit: receiptUnit(row.name, row.line.pack_unit, item) };
  return item
    ? { ...next, size: text(item.purchase_quantity), unit: item.purchase_unit, sizeFrom: 'library' }
    : { ...next, size: '', unit: '', sizeFrom: 'none' };
}

/** "WINDOW BOX 6CT 50PK": how many fit in one box, and how many boxes there are. The bigger one is the pack. */
const countsIn = (line) => [...new Set([...String(line.raw_text ?? '').matchAll(/\b(\d{1,5})\s*-?(?:ct|cnt|count|pk|pack|pcs?|pieces?)\b/gi)].map((match) => Number(match[1])))].sort((a, b) => a - b);
const twoCounts = (line) => countsIn(line).length > 1;
/** How many are in a pack of boxes. A roll by the foot or a bag by the pound doesn't say. */
const piecesIn = (line) => (twoCounts(line) ? text(countsIn(line).at(-1)) : line.pack_size == null ? '' : line.pack_unit === 'dozen' ? text(line.pack_size * 12) : ['piece', 'each', null, undefined].includes(line.pack_unit) ? text(line.pack_size) : '');

/** The row for this packaging, or for new packaging (null). A pack without a count takes the saved one, to be checked. likely: saved packaging with almost this name. */
export function withPackaging(row, item, likely = null) {
  // "50PK" is one pack of 50, not 50 packs
  const { line } = row;
  const packs = line.packs > 1 && row.packs === text(line.packs) && countsIn(line).includes(Number(line.packs)) ? '1' : row.packs;
  const next = { ...row, packs, action: 'packaging', packagingId: item?.id ?? null, suggestionId: item ? null : likely?.id ?? null, libraryId: null, checked: false, unit: 'piece' };
  if (row.sizeFrom === 'typed') return next;
  const printed = piecesIn(line) || (packs === row.packs ? '' : text(line.packs));
  if (printed) return { ...next, size: printed, sizeFrom: 'receipt' };
  return item?.pack_quantity ? { ...next, size: text(item.pack_quantity), sizeFrom: 'library' } : { ...next, size: '', sizeFrom: 'none' };
}

/**
 * Rows to check. Only a sure name match in the same kind of unit is picked already; a likely one is a suggestion.
 * With an empty Library every line starts as new, up to `room`, or a first receipt would take a decision per line.
 */
export function startRows(items, library, room = Infinity, packaging = []) {
  let left = room;
  return items.map((read, index) => {
    const line = mendLine(read);
    const row = {
      id: `line-${index}`, line, action: 'choose', libraryId: null, packagingId: null, suggestionId: null, checked: false,
      name: normalizeName(line.name).slice(0, NAME_MAX_LENGTH), total: text(line.line_total), packs: text(line.packs ?? 1),
      size: text(line.pack_size), unit: line.pack_unit ?? '', sizeFrom: line.pack_size == null ? 'none' : 'receipt',
    };
    const sure = sureLibraryMatch(row.name, library);
    row.unit = receiptUnit(row.name, row.unit, sure);
    const fits = sure && (!row.unit || unitFamily(row.unit) === unitFamily(sure.purchase_unit));
    row.suggestionId = (sure ?? findLibraryMatch(row.name, library))?.id ?? null;
    if (line.kind === 'other') return { ...row, action: 'skip' };
    if (fits) return withTarget(row, sure);
    if (line.kind === 'packaging') return withPackaging({ ...row, name: row.name.charAt(0).toUpperCase() + row.name.slice(1) }, savedPackaging(row.name, packaging), findLibraryMatch(row.name, packaging));
    if (library.length === 0 && left > 0) {
      left -= 1;
      return withTarget(row, null);
    }
    return row;
  });
}

/** Typed changes ask for a fresh look, and a typed size is no longer the Library's. */
export function editRow(row, patch) {
  return { ...row, ...patch, checked: false, ...('size' in patch || 'unit' in patch ? { sizeFrom: 'typed' } : {}) };
}

const targetKey = (row) => (row.action === 'packaging' ? `pack:${row.packagingId ?? nameKey(row.name)}` : row.action === 'update' ? `lib:${row.libraryId}` : row.action === 'new' ? `new:${nameKey(row.name)}` : null);

/** The part of a row's checks that is about the line itself, for food and packaging. */
function lineChecks({ line }) {
  if (line.line_total == null) return ['We couldn’t read the price'];
  if (line.packs == null) return ['We couldn’t read how many you bought'];
  return line.unsure ? ['We weren’t sure about this line'] : [];
}
function settle(state, row, used) {
  if (!used) return { ...state, status: 'other' };
  if (Object.keys(state.problems).length) return { ...state, status: 'fix', values: null };
  if (state.status === 'same') return state;
  return { ...state, status: state.checks.length && !row.checked ? 'check' : 'ready' };
}

/** A line that is a box, bag or label. values: { name, cost, pack_price, pack_quantity } as Packaging saves them, cost being one of it. */
function packagingRow(row, packaging, used) {
  const item = packaging.find((entry) => entry.id === row.packagingId) ?? null;
  const state = { row, item: null, packagingItem: item, status: row.saved ? 'saved' : 'packaging', problems: {}, checks: [], values: null, change: null, samePack: false, fluid: false };
  if (row.saved) return state;
  const { problems, checks } = state;
  const name = item?.name ?? normalizeName(row.name);
  const twin = item ? null : savedPackaging(row.name, packaging);
  if (!name) problems.name = 'Enter a name';
  else if (name.length > PACKAGING_NAME_MAX) problems.name = `Keep it under ${PACKAGING_NAME_MAX} characters`;
  else if (twin) problems.name = `“${twin.name}” is already in your packaging. Pick it above to update its price`;
  const total = priceError(row.total);
  const packs = positiveNumberError(row.packs, 'number of packs');
  const size = positiveNumberError(row.size, 'number in a pack');
  if (total) problems.total = total;
  if (packs) problems.packs = packs;
  if (size) problems.size = size;
  if (!total && !packs && !size) {
    const price = packPrice(parseDecimal(row.total), parseDecimal(row.packs));
    const cost = costOfOne(price, parseDecimal(row.size));
    if (!(cost > 0)) problems.total = 'That price is too small. Check the number';
    state.values = { name, cost, pack_price: price, pack_quantity: tidy(parseDecimal(row.size)) };
    if (item) {
      state.change = Number(item.cost) > 0 ? cost / Number(item.cost) - 1 : null;
      if (Math.abs(cost - Number(item.cost)) < 1e-9 && Number(item.pack_quantity) === state.values.pack_quantity) state.status = 'same';
      else if (state.change > 0.5 || state.change < -0.5) checks.push(`The price of one ${state.change > 0 ? 'goes up' : 'goes down'} by ${Math.round(Math.abs(state.change) * 100)}%`);
    }
    if (row.sizeFrom === 'receipt' && twoCounts(row.line)) checks.unshift(`This line has more than one count: ${countsIn(row.line).join(' and ')}. We took ${parseDecimal(row.size)} as the number in the pack`);
    if (row.sizeFrom === 'library') checks.unshift('The receipt doesn’t say how many are in a pack. We used the number you saved');
    checks.unshift(...lineChecks(row));
    const likely = item ? null : packaging.find((entry) => entry.id === row.suggestionId);
    if (likely) checks.unshift(`You already have “${likely.name}”. If this is the same one, pick it above`);
  }
  return settle(state, row, used);
}

/**
 * One row with everything the screen needs. status:
 * saved · skip · choose (no ingredient picked) · other (another line of the same ingredient sets the price) ·
 * fix (something is missing or wrong) · check (needs the person's tick) · same (nothing to change) · ready.
 */
function rowState(row, library, used) {
  const item = row.action === 'update' ? library.find((entry) => entry.id === row.libraryId) ?? null : null;
  const state = { row, item, status: row.saved ? 'saved' : row.action, problems: {}, checks: [], values: null, change: null, samePack: false, fluid: row.sizeFrom === 'receipt' && row.line.pack_unit === 'oz' && row.unit === 'fl_oz' };
  if (row.saved || row.action === 'skip' || row.action === 'choose') return state;
  if (row.action === 'update' && !item) return { ...state, status: 'choose' };

  const { problems, checks } = state;
  if (row.action === 'new') {
    const twin = library.find((entry) => nameKey(entry.name) === nameKey(row.name));
    if (!row.name.trim()) problems.name = 'Enter a name';
    else if (row.name.trim().length > NAME_MAX_LENGTH) problems.name = `Keep it under ${NAME_MAX_LENGTH} characters`;
    else if (twin) problems.name = `“${twin.name}” is already in your ingredients. Pick it above to update its price`;
  }
  const total = priceError(row.total);
  const packs = positiveNumberError(row.packs, 'number of packs');
  const size = positiveNumberError(row.size, 'pack size');
  if (total) problems.total = total;
  if (packs) problems.packs = packs;
  if (size) problems.size = size;
  if (!row.unit) problems.unit = 'Pick a unit';

  if (!total && !packs && !size && row.unit) {
    const price = packPrice(parseDecimal(row.total), parseDecimal(row.packs));
    if (!(price > 0)) problems.total = 'That price is too small. Check the number';
    let quantity = parseDecimal(row.size);
    let { unit } = row;
    if (item) {
      const converted = convertQuantity(quantity, unit, item.purchase_unit);
      const oldSize = Number(item.purchase_quantity);
      const oldPrice = Number(item.purchase_price);
      if (converted == null) checks.push(`You saved this by ${unitFamily(item.purchase_unit)}, the receipt by ${unitFamily(unit)}. Recipes that use it by ${unitFamily(item.purchase_unit)} lose this cost until you change them`);
      else {
        // 1000 g and 1 kg are one pack: the Library keeps the way it is written there
        state.samePack = near(converted, oldSize, 0.001);
        state.change = price / converted / (oldPrice / oldSize) - 1;
        if (state.samePack) ({ purchase_quantity: quantity, purchase_unit: unit } = { ...item, purchase_quantity: oldSize });
        if (state.change > 0.5 || state.change < -0.5) checks.push(`The price for the same amount ${state.change > 0 ? 'goes up' : 'goes down'} by ${Math.round(Math.abs(state.change) * 100)}%${state.change > 0 && parseDecimal(row.packs) === 1 ? '. If you bought more than one, change “Packs bought”' : ''}`);
      }
      if (state.samePack && Math.abs(price - oldPrice) < 1e-9) state.status = 'same';
    }
    state.values = { purchase_price: price, purchase_quantity: tidy(quantity), purchase_unit: unit };
    if (row.sizeFrom === 'library') checks.unshift('No pack size on the receipt. We used the one you saved');
    checks.unshift(...lineChecks(row));
  }
  return settle(state, row, used);
}

/**
 * Every row with its status. Of several lines for one ingredient, `picked` ({ target key: row id }) sets the price, or else the last line.
 * twins: how many lines the ingredient has.
 */
export function reviewRows(rows, library, picked = {}, packaging = []) {
  const groups = new Map();
  for (const row of rows) {
    const key = targetKey(row);
    if (key && !row.saved) groups.set(key, [...(groups.get(key) ?? []), row.id]);
  }
  return rows.map((row) => {
    const key = targetKey(row);
    const ids = groups.get(key) ?? [];
    const chosen = ids.includes(picked[key]) ? picked[key] : ids.at(-1);
    return { ...(row.action === 'packaging' ? packagingRow(row, packaging, chosen === row.id) : rowState(row, library, chosen === row.id)), key, twins: ids.length };
  });
}

/** What a save writes for a new ingredient, in the shape of the Library's own form. */
export const newIngredient = (state) => ({ name: normalizeName(state.row.name), ...state.values, waste_percent: 0, notes: null });

/** True when this Library item already is what the save would write: an earlier try went through after all. */
export function alreadySaved(item, values) {
  return Number(item.purchase_price) === values.purchase_price && Number(item.purchase_quantity) === values.purchase_quantity && item.purchase_unit === values.purchase_unit;
}

// ---- Bought amounts on the stock count ----

/**
 * bought: [{ item, packs, size, unit }], numbers; several lines of one ingredient add up. stock: Map of ingredient id → entry.
 * Same shape as batchStock, with `used` as the amount that comes in. first: never counted before, so its count starts with what was bought.
 */
export function receiptStock(bought, stock) {
  const amounts = new Map();
  for (const { item, packs, size, unit } of bought) {
    const entry = stockRow(item, stock.get(item.id));
    const amount = convertQuantity(packs * size, unit, entry.unit);
    const known = amounts.get(item.id);
    amounts.set(item.id, { item, entry, amount: amount == null || known?.amount === null ? null : (known?.amount ?? 0) + amount });
  }
  const changes = [];
  const skipped = [];
  for (const [id, { item, entry, amount }] of amounts) {
    if (entry.state === 'unit' || amount == null) skipped.push({ id, name: item.name, reason: 'unit' });
    else if (entry.state === 'none') changes.push({ id, name: item.name, unit: entry.unit, before: null, used: tidy(amount), after: tidy(amount), first: true });
    else changes.push({ id, name: item.name, unit: entry.unit, before: entry.quantity, used: tidy(amount), after: tidy(entry.quantity + amount) });
  }
  const byName = (a, b) => Number(Boolean(a.first)) - Number(Boolean(b.first)) || a.name.localeCompare(b.name);
  return { changes: changes.sort(byName), skipped: skipped.sort(byName) };
}

/** Saved rows whose amounts can go on the count. `stocked`: row ids that already did. */
export function boughtRows(rows, library, stocked = []) {
  return rows.filter((row) => row.saved && !stocked.includes(row.id)).flatMap((row) => {
    const item = library.find((entry) => entry.id === row.libraryId);
    const [packs, size] = [parseDecimal(row.packs), parseDecimal(row.size)];
    return item && packs > 0 && size > 0 && row.unit ? [{ rowId: row.id, item, packs, size, unit: row.unit }] : [];
  });
}

// ---- Allowance ----

/** { limit, used, remaining, period: 'total' | 'month' } as the server sent it, or null. */
export function readAllowance(value) {
  return value && Number.isFinite(value.limit) && Number.isFinite(value.remaining) ? { limit: value.limit, used: value.used, remaining: value.remaining, period: value.period === 'month' ? 'month' : 'total' } : null;
}

export function allowanceText(allowance) {
  return `${allowance.remaining} of ${allowance.limit} ${allowance.period === 'month' ? 'scans left this month' : 'free scans left'}`;
}
