/**
 * What new ingredient prices do to the profit of each dish, and the selling price that brings it back.
 * report: { before: { ingredient id: the Library item as it was }, start: { format id: selling price when the report began } }.
 */
import { convertQuantity, ingredientLineCost, roundPriceUp } from './food-cost.js';
import { formatTitle } from './sizes.js';
import { countsWork, formatCost, fullCost } from './full-cost.js';
import { saleFees } from './selling-fees.js';

/** A new price is only worth asking about when this share of the profit is gone. */
export const DROP_WORTH_ASKING = 0.05;
const EPS = 1e-6;

const lineCost = (row, item) => ingredientLineCost({
  buyPrice: String(item.purchase_price ?? ''), buyQty: String(item.purchase_quantity ?? ''), buyUnit: item.purchase_unit,
  useQty: String(row.quantity ?? ''), useUnit: row.unit, wastePercent: String(item.waste_percent ?? 0),
}).cost;
const cents = (value) => Math.round(value * 100);

/** The Library item as it was before the prices changed. A recipe used as an ingredient cost what its own ingredients cost then. */
function itemBefore(item, before) {
  if (before[item.id]) return before[item.id];
  if (!item.made?.rows.some((row) => changed(row, before))) return item;
  return { ...item, purchase_price: item.made.rows.reduce((sum, row) => sum + ((row.ingredient && lineCost(row, itemBefore(row.ingredient, before))) || 0), 0) };
}
const changed = (row, before) => Boolean(row.ingredient && (before[row.ingredient.id] || row.ingredient.made?.rows.some((part) => changed(part, before))));
const foodCostOf = (total, quantity, price) => Math.round((total / quantity / price) * 10000) / 100;

/** The report with these changed Library items in it, as they were. What it already knows stays, so two edits read as one change. */
export function addToReport(report, items, dishes) {
  const before = { ...report?.before };
  for (const item of items) before[item.id] ??= item;
  const start = { ...report?.start };
  for (const dish of dishes) {
    if (!(dish.recipe_ingredients ?? []).some((row) => changed(row, before))) continue;
    for (const format of dish.cost.formats) if (format.price != null) start[format.id] ??= format.price;
  }
  return { before, start };
}

/** [{ id, name, percent }] of what got dearer or cheaper for the same amount, the biggest change first. */
export function priceMoves({ before }, library) {
  return Object.values(before).flatMap((old) => {
    const item = library.find((entry) => entry.id === old.id);
    const size = item && convertQuantity(Number(old.purchase_quantity), old.purchase_unit, item.purchase_unit);
    if (!size) return [];
    const was = Number(old.purchase_price) / size;
    const percent = ((Number(item.purchase_price) / Number(item.purchase_quantity) - was) / was) * 100;
    return Number.isFinite(percent) && Math.abs(percent) >= 0.05 ? [{ id: item.id, name: item.name, percent }] : [];
  }).sort((a, b) => Math.abs(b.percent) - Math.abs(a.percent));
}

/**
 * One way the dish is sold. earned: profit on one before the prices changed · earns: now, at today's selling price.
 * old, now: what one of it cost and costs. feeAt(price): what selling it takes. offer: the price that brings back what one earned. A dish that already lost money gets the price that covers everything instead.
 */
function formatImpact(format, { title, old, now, broken, start, prices, feeAt }) {
  const price = prices[format.id] ?? format.price;
  const from = start[format.id] ?? format.price;
  const earned = from - old - feeAt(from).each;
  const earns = price - now - feeAt(price).each;
  const lost = earned - earns;
  let offer = null;
  if (!broken && now - old > EPS && lost > EPS) {
    if (earned > EPS) {
      if (lost / earned >= DROP_WORTH_ASKING - EPS) offer = { price: roundPriceUp(price + lost / (1 - feeAt(price).percent / 100)), keeps: true };
    } else if (format.suggestedPrice > price) offer = { price: format.suggestedPrice, keeps: false };
  }
  return { id: format.id, unitName: format.unitName, unitLabel: format.unitLabel, quantity: format.quantity, title: format.isDefault ? null : title, price, from, changed: cents(price) !== cents(from), old, now, earned, earns, offer };
}

/**
 * Dishes whose cost changed, the ones that lost most first. dishes: from loadDishes, after the change.
 * prices: selling prices changed since the dishes were loaded, by format id.
 * cost and profit are for one item, or for the batch when the change is under a cent an item. full: they count packaging, labor and overhead.
 * broken: an ingredient's new unit doesn't fit the recipe · missing: an ingredient has no cost, so the profit isn't known.
 */
export function dishImpact(dishes, { before, start = {} }, prices = {}) {
  const out = [];
  for (const dish of dishes) {
    let oldFood = 0;
    let food = 0;
    let broken = false;
    for (const row of dish.recipe_ingredients ?? []) {
      if (!row.ingredient) continue;
      const cost = lineCost(row, row.ingredient);
      const oldCost = changed(row, before) ? lineCost(row, itemBefore(row.ingredient, before)) : cost;
      if (cost == null && oldCost != null) broken = true;
      oldFood += oldCost ?? 0;
      food += cost ?? 0;
    }
    if (!broken && Math.abs(food - oldFood) < EPS) continue;

    const { main } = dish.cost;
    const full = countsWork(dish.extras);
    // Overhead can be a share of the ingredients, so it is counted again for each
    const batch = (ingredientCost) => (full ? fullCost(dish.extras, { ingredientCost, makes: main.quantity, price: null }).total : ingredientCost);
    const [old, now] = [batch(oldFood), batch(food)];
    const missing = !broken && Boolean(dish.cost.missing);
    const formats = dish.cost.formats.filter((format) => format.price != null).map((format) => formatImpact(format, {
      title: formatTitle(format, main).toLowerCase(), old: formatCost(format, main, dish.extras, oldFood), now: formatCost(format, main, dish.extras, food), broken: broken || missing, start, prices,
      feeAt: (price) => saleFees(dish.extras, { price, holds: main.quantity / format.quantity }),
    }));
    const shown = formats.find((format) => format.id === main.id) ?? formats[0] ?? null;
    const quantity = shown?.quantity ?? main.quantity;
    // What one costs, with its own box when it is another size
    const [was, is] = shown ? [shown.old, shown.now] : [old / quantity, now / quantity];
    // Half a cent on a cookie reads as nothing, so then it is the whole batch
    const each = quantity === 1 || cents(is) !== cents(was);
    const times = each ? 1 : quantity;
    // A dish priced by the profit she wants has no food cost target to be over
    const over = broken || dish.cost.goal ? [] : dish.cost.formats.filter((format) => format.price != null && foodCostOf(food, format.quantity, prices[format.id] ?? format.price) > format.target);
    const worst = over.reduce((top, format) => (top && foodCostOf(food, top.quantity, top.price) >= foodCostOf(food, format.quantity, format.price) ? top : format), null);
    out.push({
      id: dish.id, name: dish.name, broken, missing, full, each,
      unitName: shown?.unitName ?? main.unitName, unitLabel: shown?.unitLabel ?? main.unitLabel, title: shown?.title ?? null,
      cost: { before: was * times, after: is * times },
      profit: shown && !broken && !missing ? { before: shown.earned * times, after: shown.earns * times } : null,
      formats,
      over: worst ? { foodCost: foodCostOf(food, worst.quantity, prices[worst.id] ?? worst.price), target: worst.target } : null,
    });
  }
  const lost = (dish) => (dish.profit ? (dish.profit.before - dish.profit.after) / Math.max(Math.abs(dish.profit.before), 0.01) : dish.cost.after > dish.cost.before ? 0.0001 : -1);
  return out.sort((a, b) => Number(b.broken) - Number(a.broken) || lost(b) - lost(a) || a.name.localeCompare(b.name));
}
