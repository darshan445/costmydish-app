/**
 * Making a batch of saved dishes: the scaled amounts, and one shopping list in the pack sizes of the Library.
 * dish: from lib/dashboard-data.js. plan: [{ dish, makes }], makes being how many of the dish's main unit to make.
 */
import { typedAmount } from './dish-rows.js';
import { formatMoney, ingredientLineCost, unitFamily } from './food-cost.js';
import { fullCost } from './full-cost.js';
import { flatRows, innerRecipes } from './made-recipes.js';
import { findSize, normalizeSizes } from './sizes.js';
import { packsOf } from './stock.js';
import { esc, printDocument } from './print-doc.js';
import { amountText, kitchenFraction, scalingNote, tidyAmount } from './recipe-scale.js';

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const near = (value, target) => Math.abs(value - target) <= Math.abs(target) * 0.02 + 1e-9;
const decimals = (value) => String(Number(value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2)));

/** "1.5 kg", "2½ cups", "3 dozen", "36". Counted items have no unit word. "about" when a kitchen fraction is off by over 2%. */
export function quantityLabel(qty, unit) {
  const best = tidyAmount(qty, unit);
  if (unitFamily(unit) === 'weight') {
    const { text, about } = amountText(best.qty, best.unit);
    return about ? `${decimals(best.qty)} ${best.unit}` : text;
  }
  if (unitFamily(unit) === 'volume') {
    const { text, about } = amountText(best.qty, best.unit);
    return about ? `about ${text}` : text;
  }
  const { text, value } = kitchenFraction(qty);
  const word = unit === 'dozen' ? ' dozen' : unit === 'loaf' ? (value > 1 ? ' loaves' : ' loaf') : '';
  return `${near(value, qty) ? text : decimals(qty)}${word}`;
}

/** How many times the saved recipe is made. */
export function batchFactor(dish, makes) {
  return makes > 0 ? makes / dish.cost.main.quantity : null;
}

/** "7½ cups (900 g)" when the recipe was typed in cups, else "900 g". */
function lineLabel(row, factor) {
  const saved = quantityLabel(Number(row.quantity) * factor, row.unit);
  const typed = typedAmount({ ...row, name: row.ingredient.name });
  return typed ? `${quantityLabel(typed.quantity * factor, typed.unit)} (${saved})` : saved;
}

/** Vanilla buttercream is not a seasoning: a recipe of her own is used in full. */
const rowNote = (row, factor) => (row.ingredient.made ? null : scalingNote(row.ingredient.name, factor));

/** The dish's ingredients at this factor. Ingredients deleted from the Library are only counted (`removed`). */
export function batchAmounts(dish, factor) {
  const rows = dish.recipe_ingredients ?? [];
  const lines = rows.filter((row) => row.ingredient).map((row) => {
    const saved = dish.cost.lines.find((line) => line.id === row.id);
    return {
      id: row.id,
      name: row.ingredient.name,
      recipe: lineLabel(row, 1),
      batch: lineLabel(row, factor),
      cost: saved?.cost == null ? null : saved.cost * factor,
      note: rowNote(row, factor),
    };
  });
  return { lines, removed: rows.length - lines.length, cost: dish.cost.totalCost * factor };
}

const amountOf = (quantity, unit) => (['piece', 'each'].includes(unit) ? `${quantityLabel(quantity, unit)} ${near(quantity, 1) ? 'piece' : 'pieces'}` : quantityLabel(quantity, unit));

/**
 * The recipes inside the dishes, to make first: [{ id, name, makes: '600 g', times: 0.5, usedFor: ['Vanilla cake'], lines }].
 * plan: [{ dish, factor }]. The same recipe in two dishes is made once, for both.
 */
export function innerBatches(plan) {
  return innerRecipes(plan).map(({ id, name, item, factor, usedFor, rows }) => ({
    id, name, times: factor, usedFor,
    makes: amountOf(Number(item.purchase_quantity) * factor, item.purchase_unit),
    lines: rows.filter((row) => row.ingredient).map((row) => ({ id: row.id, name: row.ingredient.name, batch: lineLabel(row, factor), note: rowNote(row, factor) })),
  }));
}

/** Packs of the ingredient this recipe line uses, waste included, or null when the units don't fit. */
function packsUsed(row) {
  const { purchase_quantity: size, purchase_unit: unit, waste_percent: waste } = row.ingredient;
  return ingredientLineCost({
    buyPrice: '1', buyQty: String(size ?? ''), buyUnit: unit, useQty: String(row.quantity ?? ''), useUnit: row.unit, wastePercent: String(waste ?? 0),
  }).cost;
}

/** "2 × 1 kg", "3 × pack of 4", or just "5" for things bought one by one. */
function packsLabel(packs, size, unit) {
  if (['piece', 'each'].includes(unit)) return size === 1 ? String(packs) : `${packs} × pack of ${decimals(size)}`;
  return `${packs} × ${quantityLabel(size, unit)}`;
}

/** [{ name, each, count }] of bags and boxes. packs: [{ unit, holds, count }] that go out in another size, each in its own box. */
function packagingUsed(dish, makes, factor, packs = []) {
  if (!dish.extras) return [];
  const sizes = normalizeSizes(dish.extras.sizes);
  const boxed = packs.map((pack) => ({ ...pack, size: findSize(sizes, pack) })).filter(({ size }) => size);
  // What goes into a box without its own bag
  const loose = boxed.reduce((sum, { size, holds, count }) => sum + (size.each ? 0 : holds * count), 0);
  return [
    ...fullCost(dish.extras, { ingredientCost: 0, makes, price: null }).packagingRows.map((row) => ({ name: row.name, each: row.each, count: row.quantity * (row.per === 'item' ? Math.max(0, makes - loose) : factor) })),
    ...boxed.flatMap(({ size, count }) => size.packaging.filter((row) => row.name.trim()).map((row) => ({ name: row.name.trim(), each: Number(row.cost) || 0, count: (row.quantity.trim() === '' ? 1 : Number(row.quantity) || 0) * count }))),
  ];
}

/**
 * What to buy, whole packs only, the same ingredient added up across dishes.
 * plan: [{ dish, makes, packs }], packs being the boxes of a quote (see packagingUsed).
 * low: [{ item, packs }] from the stock count, a Library row and the packs to add for the shelf (parts of a pack are fine).
 * stock: Map of ingredient id → counted entry, to buy only what is missing. Never counted is not zero, so it is bought in full.
 * items: [{ key, name, need, buy, left, cost, low, check, packaging, home, covered }]; cost null means no price or no pack size to go by.
 * home: what the stock count has of it. covered: that is enough, nothing to buy.
 * check: part of the amount doesn't fit the pack, so it isn't in the packs to buy.
 */
export function shoppingList(plan, low = [], stock = null) {
  const ingredients = new Map(low.map(({ item, packs }) => [item.id, { ingredient: item, packs, unknown: [], low: true }]));
  const packaging = new Map();
  for (const { dish, makes, packs } of plan) {
    const factor = batchFactor(dish, makes);
    if (!factor) continue;
    for (const row of flatRows(dish.recipe_ingredients, { waste: true })) {
      if (!row.ingredient) continue;
      const item = ingredients.get(row.ingredient.id) ?? { ingredient: row.ingredient, packs: 0, unknown: [] };
      const packs = packsUsed(row);
      if (packs == null) item.unknown.push(quantityLabel(Number(row.quantity) * factor, row.unit));
      else item.packs += packs * factor;
      ingredients.set(row.ingredient.id, item);
    }
    for (const row of packagingUsed(dish, makes, factor, packs)) {
      const key = `${row.name.toLowerCase()}|${row.each}`;
      const item = packaging.get(key) ?? { name: row.name, each: row.each, count: 0 };
      item.count += row.count;
      packaging.set(key, item);
    }
  }

  const items = [...ingredients.values()].map(({ ingredient, packs, unknown, low: isLow }) => {
    const size = Number(ingredient.purchase_quantity);
    const unit = ingredient.purchase_unit;
    const price = Number(ingredient.purchase_price);
    const base = { key: ingredient.id, name: ingredient.name, ...(isLow ? { low: true } : {}) };
    // Part of the amount can't be turned into packs, so any pack count would be too low. Packs for the shelf are still worth buying
    if (unknown.length && !isLow) return { ...base, need: [...(packs > 0 ? [quantityLabel(packs * size, unit)] : []), ...unknown].join(' + '), buy: null, left: '', cost: null };
    // Eggs bought by the dozen are still counted one by one
    const amount = (value) => {
      const quantity = Number((value * size).toFixed(6));
      return unit === 'dozen' ? quantityLabel(quantity * 12, 'piece') : quantityLabel(quantity, unit);
    };
    // Low items are already counted against the shelf. An amount we can't convert may need more than it looks, so it is bought in full
    const entry = isLow || unknown.length ? null : stock?.get(ingredient.id);
    const home = packsOf(ingredient, entry?.quantity == null ? null : Number(entry.quantity), entry?.unit);
    const missing = packs - (home ?? 0);
    const shelf = home > 0 ? { home: amount(home) } : {};
    if (home > 0 && missing <= 1e-6) return { ...base, ...shelf, covered: true, need: amount(packs), buy: '', left: '', cost: 0 };
    const whole = Math.max(1, Math.ceil(missing - 1e-6));
    return {
      ...base,
      ...shelf,
      ...(unknown.length ? { check: true } : {}),
      need: [amount(packs), ...unknown].join(' + '),
      buy: packsLabel(whole, size, unit),
      left: !unknown.length && whole - missing > 0.01 ? amount(whole - missing) : '',
      cost: price > 0 ? whole * price : null,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
  const boxes = [...packaging.entries()].filter(([, item]) => item.count > 0).map(([key, { name, each, count }]) => {
    const whole = Math.ceil(count - 1e-6);
    return { key: `packaging:${key}`, name, need: '', buy: String(whole), left: '', cost: each > 0 ? whole * each : null, packaging: true };
  });
  return [...items, ...boxes];
}

/** Total to spend, leaving out what is at home already. unpriced: how many items are not in the total. */
export function shoppingTotal(items, have = new Set()) {
  const wanted = items.filter((item) => !item.covered && !have.has(item.key));
  return { count: wanted.length, total: wanted.reduce((sum, item) => sum + (item.cost ?? 0), 0), unpriced: wanted.filter((item) => item.cost == null).length };
}

const totalLine = ({ total, unpriced }, symbol) => `Estimated total: ${formatMoney(total, symbol)}${unpriced ? ` (${plural(unpriced, 'item', 'items')} without a price not included)` : ''}`;

/** sections: [{ title, yields, lines, removed }]. Plain text to paste into a note or message. */
export function batchText({ sections, items, have, symbol }) {
  const wanted = items.filter((item) => !item.covered && !have.has(item.key));
  return [
    ...(wanted.length ? ['SHOPPING LIST', ...wanted.map((item) => `- ${item.name}: ${item.buy ?? item.need}${item.cost == null ? '' : ` (${formatMoney(item.cost, symbol)})`}`), totalLine(shoppingTotal(items, have), symbol), ''] : []),
    ...sections.flatMap(({ title, yields, lines }) => [`${title.toUpperCase()}: makes ${yields}`, ...lines.map((line) => `- ${line.batch} ${line.name}`), '']),
  ].join('\n').trim();
}

export function batchHtml({ sections, items, have, symbol }) {
  const wanted = items.filter((item) => !item.covered && !have.has(item.key));
  const shopping = wanted.length ? `<h1>Shopping list</h1><p class="muted">For ${[...sections.map(({ title, yields }) => `${esc(title)} (${esc(yields)})`), ...(items.some((item) => item.low) ? ['low stock'] : [])].join(', ')}</p>
<table><thead><tr><th class="box"></th><th>Item</th><th>Need</th><th>Buy</th><th class="num">Cost</th></tr></thead><tbody>${wanted.map((item) => `<tr><td>☐</td><td>${esc(item.name)}</td><td>${esc(item.need || item.buy)}</td><td>${esc(item.buy ?? 'Check the pack')}</td><td class="num">${esc(formatMoney(item.cost, symbol))}</td></tr>`).join('')}</tbody></table>
<p><strong>${esc(totalLine(shoppingTotal(items, have), symbol))}</strong></p>` : '';
  const prep = sections.map(({ title, yields, lines }) => `<section><h1>${esc(title)}</h1><p class="muted">Makes ${esc(yields)}</p>
<table><thead><tr><th class="box"></th><th>Ingredient</th><th>Amount</th></tr></thead><tbody>${lines.map((line) => `<tr><td>☐</td><td>${esc(line.name)}${line.note ? `<br><span class="muted">${esc(line.note)}</span>` : ''}</td><td>${esc(line.batch)}</td></tr>`).join('')}</tbody></table></section>`).join('');
  return printDocument({
    title: 'Batch and shopping list',
    body: `${shopping}${prep}${sections.length ? '<p class="muted">Baking time, pan size, baking powder, yeast and seasoning may need adjusting.</p>' : ''}`,
    css: 'section{margin-top:8mm}h1{break-after:avoid}.box{width:9mm}',
  });
}

// ---- Address: ?dishes=<id>:<makes>,<id>:<makes>:<unit>_<holds>_<count>-<unit>_<holds>_<count> ----

const readPacks = (text) => text.split('-').flatMap((part) => {
  const [, unit, holds, count] = part.match(/^([a-z]{2,10})_(\d{1,6}(?:\.\d{1,6})?)_(\d{1,6}(?:\.\d{1,3})?)$/) ?? [];
  return Number(holds) > 0 && Number(count) > 0 ? [{ unit, holds: Number(holds), count: Number(count) }] : [];
});

export function readPlanParam(text) {
  const seen = new Set();
  return String(text ?? '').split(',').map((part) => {
    const [id, makes = '', packed = ''] = part.split(':');
    const packs = readPacks(packed);
    return { id: id.trim(), makes: /^\d{0,6}(\.\d{1,3})?$/.test(makes) ? makes : '', ...(packs.length ? { packs } : {}) };
  }).filter(({ id }) => id && !seen.has(id) && seen.add(id));
}

export function planParam(entries) {
  return entries.map(({ id, makes, packs }) => (Number(makes) > 0 ? `${id}:${makes}${packs?.length ? `:${packs.map(({ unit, holds, count }) => `${unit}_${Number(holds.toFixed(6))}_${Number(count.toFixed(3))}`).join('-')}` : ''}` : id)).join(',');
}
