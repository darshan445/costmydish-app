/**
 * Prices from a scanned receipt. item: one line from the scan-receipt function
 * { raw_text, name, kind, packs, pack_size, pack_unit, line_total, unsure }. library: Library items.
 * A row is a line plus what the person decides about it; its number fields are strings, as typed.
 */
import { isLiquid, sureLibraryMatch } from './dish-rows.js';
import { NAME_MAX_LENGTH, convertQuantity, ingredientLineCost, parseDecimal, positiveNumberError, priceError, unitFamily } from './food-cost.js';
import { findLibraryMatch, nameKey, normalizeName } from './library-match.js';
import { stockRow, tidy } from './stock.js';

const text = (value) => (value == null ? '' : String(tidy(Number(value))));
const near = (a, b, share) => Math.abs(a - b) <= Math.abs(b) * share;

/** What one pack cost. Cents, or four decimals for things that cost less than 1. */
export function packPrice(total, packs) {
  const price = total / packs;
  return Number(price.toFixed(price < 1 ? 4 : 2));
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
  const next = { ...row, action: item ? 'update' : 'new', libraryId: item?.id ?? null, checked: false };
  if (row.sizeFrom === 'typed') return next;
  if (row.sizeFrom === 'receipt') return { ...next, unit: receiptUnit(row.name, row.line.pack_unit, item) };
  return item
    ? { ...next, size: text(item.purchase_quantity), unit: item.purchase_unit, sizeFrom: 'library' }
    : { ...next, size: '', unit: '', sizeFrom: 'none' };
}

/**
 * Rows to check. Only a sure name match in the same kind of unit is picked already; a likely one is a suggestion.
 * With an empty Library every line starts as new, up to `room`, or a first receipt would take a decision per line.
 */
export function startRows(items, library, room = Infinity) {
  let left = room;
  return items.map((line, index) => {
    const row = {
      id: `line-${index}`, line, action: 'choose', libraryId: null, suggestionId: null, checked: false,
      name: normalizeName(line.name).slice(0, NAME_MAX_LENGTH), total: text(line.line_total), packs: text(line.packs ?? 1),
      size: text(line.pack_size), unit: line.pack_unit ?? '', sizeFrom: line.pack_size == null ? 'none' : 'receipt',
    };
    const sure = sureLibraryMatch(row.name, library);
    row.unit = receiptUnit(row.name, row.unit, sure);
    const fits = sure && (!row.unit || unitFamily(row.unit) === unitFamily(sure.purchase_unit));
    row.suggestionId = (sure ?? findLibraryMatch(row.name, library))?.id ?? null;
    if (line.kind === 'other') return { ...row, action: 'skip' };
    if (fits) return withTarget(row, sure);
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

const targetKey = (row) => (row.action === 'update' ? `lib:${row.libraryId}` : row.action === 'new' ? `new:${nameKey(row.name)}` : null);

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
  const { line } = row;
  if (row.action === 'new') {
    const twin = library.find((entry) => nameKey(entry.name) === nameKey(row.name));
    if (!row.name.trim()) problems.name = 'Enter a name';
    else if (row.name.trim().length > NAME_MAX_LENGTH) problems.name = `Keep it under ${NAME_MAX_LENGTH} characters`;
    else if (twin) problems.name = `“${twin.name}” is already in your Library. Pick it above to update its price`;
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
      if (converted == null) checks.push(`Your Library buys this by ${unitFamily(item.purchase_unit)}, the receipt by ${unitFamily(unit)}. Dishes that use it by ${unitFamily(item.purchase_unit)} lose this cost until you change them`);
      else {
        // 1000 g and 1 kg are one pack: the Library keeps the way it is written there
        state.samePack = near(converted, oldSize, 0.001);
        state.change = price / converted / (oldPrice / oldSize) - 1;
        if (state.samePack) ({ purchase_quantity: quantity, purchase_unit: unit } = { ...item, purchase_quantity: oldSize });
        if (state.change > 0.5 || state.change < -0.5) checks.push(`The price for the same amount ${state.change > 0 ? 'goes up' : 'goes down'} by ${Math.round(Math.abs(state.change) * 100)}%`);
      }
      if (state.samePack && Math.abs(price - oldPrice) < 1e-9) state.status = 'same';
    }
    state.values = { purchase_price: price, purchase_quantity: tidy(quantity), purchase_unit: unit };
    if (row.sizeFrom === 'library') checks.unshift('No pack size on the receipt. We used the one in your Library');
    if (line.line_total == null) checks.unshift('We couldn’t read the price');
    else if (line.packs == null) checks.unshift('We couldn’t read how many you bought');
    else if (line.unsure) checks.unshift('We weren’t sure about this line');
  }

  if (!used) return { ...state, status: 'other' };
  if (Object.keys(problems).length) return { ...state, status: 'fix', values: null };
  if (state.status === 'same') return state;
  return { ...state, status: checks.length && !row.checked ? 'check' : 'ready' };
}

/**
 * Every row with its status. Of several lines for one ingredient, `picked` ({ target key: row id }) sets the price, or else the last line.
 * twins: how many lines the ingredient has.
 */
export function reviewRows(rows, library, picked = {}) {
  const groups = new Map();
  for (const row of rows) {
    const key = targetKey(row);
    if (key && !row.saved) groups.set(key, [...(groups.get(key) ?? []), row.id]);
  }
  return rows.map((row) => {
    const key = targetKey(row);
    const ids = groups.get(key) ?? [];
    const chosen = ids.includes(picked[key]) ? picked[key] : ids.at(-1);
    return { ...rowState(row, library, chosen === row.id), key, twins: ids.length };
  });
}

/** What a save writes for a new ingredient, in the shape of the Library's own form. */
export const newIngredient = (state) => ({ name: normalizeName(state.row.name), ...state.values, waste_percent: 0, notes: null });

/** True when this Library item already is what the save would write: an earlier try went through after all. */
export function alreadySaved(item, values) {
  return Number(item.purchase_price) === values.purchase_price && Number(item.purchase_quantity) === values.purchase_quantity && item.purchase_unit === values.purchase_unit;
}

// ---- Dishes after a price change ----

const lineCost = (row, item) => ingredientLineCost({
  buyPrice: String(item.purchase_price ?? ''), buyQty: String(item.purchase_quantity ?? ''), buyUnit: item.purchase_unit,
  useQty: String(row.quantity ?? ''), useUnit: row.unit, wastePercent: String(item.waste_percent ?? 0),
}).cost;
const percentOf = (total, format) => Math.round((total / format.quantity / format.price) * 10000) / 100;

/**
 * Dishes whose ingredient cost changed, the ones over target first. dishes: from loadDishes, after the change.
 * before: Map of ingredient id → the Library item as it was. broken: an ingredient's new unit doesn't fit the recipe.
 */
export function dishImpact(dishes, before) {
  const out = [];
  for (const dish of dishes) {
    let old = 0;
    let now = 0;
    let broken = false;
    for (const row of dish.recipe_ingredients ?? []) {
      if (!row.ingredient) continue;
      const cost = lineCost(row, row.ingredient);
      const oldCost = before.has(row.ingredient.id) ? lineCost(row, before.get(row.ingredient.id)) : cost;
      if (cost == null && oldCost != null) broken = true;
      old += oldCost ?? 0;
      now += cost ?? 0;
    }
    if (!broken && Math.abs(now - old) < 1e-6) continue;
    const { main, formats } = dish.cost;
    const priced = formats.filter((format) => format.price != null);
    const over = priced.filter((format) => percentOf(now, format) > format.target);
    const shown = over.length ? over.reduce((worst, format) => (percentOf(now, format) > percentOf(now, worst) ? format : worst)) : main.price != null ? main : null;
    // Half a cent on a cookie reads as nothing, so then it is the whole batch
    const each = main.quantity !== 1 && now / main.quantity >= 0.1 && Math.abs(Math.round((now / main.quantity) * 100) - Math.round((old / main.quantity) * 100)) >= 1;
    const share = each ? main.quantity : 1;
    out.push({
      id: dish.id, name: dish.name, broken, each: each || main.quantity === 1, unitName: main.unitName, unitLabel: main.unitLabel,
      // To be back on target: only from a complete cost, and only when the dish has a price of its own
      raise: over.length > 0 && !broken && !dish.cost.missing && shown.suggestedPrice > shown.price ? { formatId: shown.id, from: shown.price, to: shown.suggestedPrice, ...(dish.cost.pricedInFull ? { full: true } : {}) } : null,
      before: old / share, after: now / share, percent: old > 0 ? (now / old - 1) * 100 : null,
      over: over.length > 0, newlyOver: over.some((format) => percentOf(old, format) <= format.target),
      foodCost: shown && !broken ? percentOf(now, shown) : null, target: shown?.target ?? null,
    });
  }
  return out.sort((a, b) => Number(b.broken) - Number(a.broken) || Number(b.over) - Number(a.over) || Math.abs(b.after - b.before) - Math.abs(a.after - a.before) || a.name.localeCompare(b.name));
}

// ---- Bought amounts on the stock count ----

/**
 * bought: [{ item, packs, size, unit }], numbers; several lines of one ingredient add up. stock: Map of ingredient id → entry.
 * Same shape as batchStock, with `used` as the amount that comes in. Never counted stays never counted: what was there is unknown.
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
    if (entry.state === 'none') skipped.push({ id, name: item.name, reason: 'none' });
    else if (entry.state === 'unit' || amount == null) skipped.push({ id, name: item.name, reason: 'unit' });
    else changes.push({ id, name: item.name, unit: entry.unit, before: entry.quantity, used: tidy(amount), after: tidy(entry.quantity + amount) });
  }
  const byName = (a, b) => a.name.localeCompare(b.name);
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
