/**
 * The food label of a saved dish. The form is components/FoodLabelMaker.js; this builds its start values from the dish
 * and what was saved before, and the record to save. The label keeps the recipe it was checked against (`source`),
 * so a later change, on the web or in the app, asks for a new check.
 */
import { jsonbSize, LABEL_MAX_BYTES } from './jsonb-size.js';
import { usedWeight } from './dish-rows.js';
import { countryRules } from './country.js';
import { GRAMS, HOME_KITCHEN_EXAMPLE, labelSheets, LABEL_SHEETS } from './food-label.js';
import { packagingIngredients } from './full-cost.js';
import { flatRows } from './made-recipes.js';
import { quantityLabel } from './batch-plan.js';
import { chosenState } from './cottage-food.js';
import { readNumber } from './tool-number.js';

export const MADE_OF_MAX = 2000;
const text = (value, max = 300) => (typeof value === 'string' ? value : typeof value === 'number' && Number.isFinite(value) ? String(value) : '').slice(0, max);
const object = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
const list = (value) => (Array.isArray(value) ? value : []);

/** Short hash (cyrb53). It only has to tell two recipes apart, not keep a secret. */
export function hash(value) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** The dish's ingredients, those of the recipes inside it included, one entry per Library ingredient: { id, name, uses: [{ quantity, unit }] }. */
export function labelIngredients(dish) {
  const byId = new Map();
  for (const row of flatRows(dish.recipe_ingredients)) {
    if (!row.ingredient) continue;
    const entry = byId.get(row.ingredient.id) ?? { id: row.ingredient.id, name: row.ingredient.name, uses: [] };
    entry.uses.push({ quantity: Number(row.quantity), unit: row.unit });
    byId.set(row.ingredient.id, entry);
  }
  return [...byId.values()];
}

const usesText = (uses) => uses.map(({ quantity, unit }) => quantityLabel(quantity, unit)).join(' + ');
export const usesKey = (uses) => uses.map(({ quantity, unit }) => `${quantity} ${unit}`).sort().join('+');

/** [[id, name, amounts, hash of made-of]] in a fixed order. Prices are left out: they don't change a label. */
export function recipeSource(dish, madeOf = {}) {
  return labelIngredients(dish)
    .map(({ id, name, uses }) => [id, name, usesKey(uses), madeOf[id]?.trim() ? hash(madeOf[id].trim()) : ''])
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

export const recipeFingerprint = (dish, madeOf) => `v1:${hash(JSON.stringify(recipeSource(dish, madeOf)))}`;

/** What is different from the recipe the label was checked against, in words. */
export function recipeChanges(source, current) {
  const before = new Map(list(source).filter(Array.isArray).map((row) => [row[0], row]));
  const now = new Map(current.map((row) => [row[0], row]));
  const changes = [];
  for (const [id, [, name, amounts, madeOf]] of now) {
    const old = before.get(id);
    if (!old) changes.push(`${name} was added`);
    else {
      if (old[1] !== name) changes.push(`${old[1]} is now called ${name}`);
      if (old[2] !== amounts) changes.push(`The amount of ${name} changed`);
      if (old[3] !== madeOf) changes.push(`What ${name} is made of changed`);
    }
  }
  for (const [id, [, name]] of before) if (!now.has(id)) changes.push(`${name} was removed`);
  return changes;
}

/** Weight of the whole amount used, or null when any part of it has no weight we can trust. */
export function weightOf({ name, uses }) {
  const weights = uses.map(({ quantity, unit }) => usedWeight(name, quantity, unit));
  if (weights.some((item) => !item)) return null;
  if (weights.length === 1) return weights[0];
  const grams = weights.reduce((sum, item) => sum + Number(item.weight) * GRAMS[item.unit], 0);
  return { weight: String(Number(grams.toFixed(1))), unit: 'g', estimated: weights.some((item) => item.estimated) };
}

/** A weight typed for this ingredient earlier, kept in step when the dish now uses more or less of it. */
function savedWeight(saved, uses) {
  const weight = readNumber(saved?.weight, { allowZero: false });
  if (weight == null || !['g', 'kg', 'oz', 'lb'].includes(saved.unit)) return null;
  if (saved.uses === usesKey(uses)) return { weight: text(saved.weight), unit: saved.unit };
  const [quantity, unit] = String(saved.uses ?? '').split(' ');
  if (uses.length === 1 && uses[0].unit === unit && Number(quantity) > 0) return { weight: String(Number(((weight * uses[0].quantity) / Number(quantity)).toFixed(2))), unit: saved.unit };
  return null;
}

/**
 * Start values for the form.
 * country: where the person sells ('' works as the US); it only fills in what the label has no choice for yet.
 * record: the row of recipe_labels or null · madeOf: { ingredientId: text } · settings: from loadLabelSettings, or null.
 */
export function labelStart(dish, { record = null, madeOf = {}, settings = null } = {}, country = '') {
  const rules = countryRules(country);
  const saved = object(record?.label);
  const state = chosenState(settings?.state, settings?.statement);
  const names = object(saved.names);
  const weights = object(saved.weights);
  const ingredients = labelIngredients(dish);
  const packaging = new Set(packagingIngredients(ingredients.map((item) => item.name)));
  const offIds = new Set(list(saved.off));
  const onIds = new Set(list(saved.on));
  const rows = ingredients.map((item) => {
    const auto = weightOf(item);
    const typed = savedWeight(weights[item.id], item.uses);
    return {
      id: item.id,
      ingredientId: item.id,
      name: text(names[item.id], 120) || item.name,
      weight: (typed ?? auto)?.weight ?? '',
      unit: (typed ?? auto)?.unit ?? 'g',
      sub: text(madeOf[item.id], MADE_OF_MAX),
      used: usesText(item.uses),
      estimated: !typed && Boolean(auto?.estimated),
    };
  });
  // A cake box saved as an ingredient isn't food
  const isOff = (row) => offIds.has(row.id) || (packaging.has(dishName(row, ingredients)) && !onIds.has(row.id));
  const source = recipeSource(dish, madeOf);
  const checked = Boolean(record?.checked_at && record.recipe_fingerprint);
  const changed = checked && record.recipe_fingerprint !== recipeFingerprint(dish, madeOf);
  // An allergen unticked for another recipe could hide one that is in this one
  const stale = JSON.stringify(list(saved.source)) !== JSON.stringify(source);
  const overrides = Object.fromEntries(Object.entries(object(saved.allergens)).filter(([, on]) => typeof on === 'boolean' && (on || !stale)));
  return {
    changed,
    changes: changed ? recipeChanges(saved.source, source) : [],
    removed: flatRows(dish.recipe_ingredients).filter((row) => !row.ingredient).length,
    values: {
      // Follows a renamed dish until the label has its own name
      name: saved.name && saved.name !== saved.dishName ? text(saved.name, 80) : text(dish.name, 80),
      rows: [
        ...rows.filter((row) => !isOff(row)),
        ...list(saved.extra).slice(0, 30).map((row, index) => ({ id: `extra-${index}`, name: text(row?.name, 120), weight: text(row?.weight), unit: text(row?.unit) || 'g', sub: text(row?.sub, MADE_OF_MAX) })),
      ],
      off: rows.filter(isOff),
      overrides,
      details: Object.fromEntries(Object.entries(object(saved.details)).map(([id, value]) => [id, text(value)])),
      confirmed: checked && !changed,
      weight: text(saved.weight),
      weightUnit: text(saved.weightUnit) || rules.weightUnit,
      dateLabel: text(saved.dateLabel) || rules.dateLabel,
      price: text(saved.price, 20),
      sheetId: LABEL_SHEETS.some((sheet) => sheet.id === saved.sheetId) ? saved.sheetId : labelSheets(rules.paper)[0].id,
      nutrition: saved.nutrition === true,
      front: saved.front === true,
      logo: saved.logo === true,
      // The text of My business, or null without one. A label with other words keeps its own
      shared: settings?.shared ? text(settings.business, 500) : null,
      business: (settings?.shared && text(saved.business, 500)) || text(settings?.business, 500),
      homeKitchen: Boolean(settings?.home_kitchen),
      homeState: state?.id ?? '',
      statement: state && !state.own ? state.text : text(settings?.statement, 1000) || state?.text || HOME_KITCHEN_EXAMPLE,
    },
  };
}

const dishName = (row, ingredients) => ingredients.find((item) => item.id === row.ingredientId)?.name;

/** What to store for the form's values: { label, madeOf, settings, confirmed, fingerprint }. The date isn't kept: it differs for every batch. */
export function labelRecord(dish, values) {
  const ingredients = labelIngredients(dish);
  const packaging = new Set(packagingIngredients(ingredients.map((item) => item.name)));
  const all = [...values.rows, ...values.off];
  const names = {};
  const weights = {};
  const madeOf = {};
  for (const item of ingredients) {
    const row = all.find((entry) => entry.ingredientId === item.id);
    if (!row) continue;
    if (row.name.trim() && row.name.trim() !== item.name) names[item.id] = row.name.trim();
    const auto = weightOf(item);
    if (row.weight.trim() && (row.weight !== auto?.weight || row.unit !== auto?.unit)) weights[item.id] = { weight: row.weight, unit: row.unit, uses: usesKey(item.uses) };
    madeOf[item.id] = row.sub.trim();
  }
  const label = {
    v: 1,
    dishName: dish.name,
    name: values.name.trim(),
    names,
    weights,
    off: values.off.map((row) => row.id),
    on: values.rows.filter((row) => row.ingredientId && packaging.has(dishName(row, ingredients))).map((row) => row.id),
    extra: values.rows.filter((row) => !row.ingredientId && row.name.trim()).map(({ name, weight, unit, sub }) => ({ name: name.trim(), weight, unit, sub: sub.trim() })),
    allergens: values.overrides,
    details: values.details,
    weight: values.weight,
    weightUnit: values.weightUnit,
    dateLabel: values.dateLabel,
    price: values.price.trim(),
    sheetId: values.sheetId,
    ...(values.nutrition ? { nutrition: true } : {}),
    ...(values.front ? { front: true } : {}),
    ...(values.logo ? { logo: true } : {}),
    ...(values.shared != null && values.business.trim() !== values.shared.trim() ? { business: values.business.trim() } : {}),
    source: recipeSource(dish, madeOf),
  };
  // Without the source only the wording of what changed is lost, and unticked allergens come back to be checked
  if (jsonbSize(label) > LABEL_MAX_BYTES) delete label.source;
  return {
    label,
    madeOf,
    settings: {
      ...(values.shared == null ? { business: values.business.trim() } : { shared: true }),
      home_kitchen: values.homeKitchen,
      statement: values.statement.trim() === HOME_KITCHEN_EXAMPLE ? null : values.statement.trim(),
      state: values.homeState || null,
    },
    confirmed: values.confirmed,
    fingerprint: recipeFingerprint(dish, madeOf),
    tooLong: jsonbSize(label) > LABEL_MAX_BYTES,
  };
}
