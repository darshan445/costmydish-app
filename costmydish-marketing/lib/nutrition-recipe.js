/**
 * A recipe's lines with the food and weight of each, for the public nutrition pages and a saved dish.
 *
 * A choice is what the person decided about one ingredient, and the only part that is saved:
 * { food: USDA id, packet: { per100, grams, typed }, typed: { cup, each, loaf }, off: true | false }. Everything else is looked up again.
 */
import { jsonbSize, LABEL_MAX_BYTES } from './jsonb-size.js';
import { quantityLabel } from './batch-plan.js';
import { labelIngredients, hash, recipeChanges, recipeSource } from './dish-label.js';
import { packagingIngredients } from './full-cost.js';
import { nameKey, normalizeName } from './library-match.js';
import { lineWeight, NUTRIENT_KEYS, packetFood, weightBase } from './nutrition.js';
import { LABEL_START } from './nutrition-form.js';
import { parseIngredientLine } from './recipe-scale.js';
import { readNumber } from './tool-number.js';

const object = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
const list = (value) => (Array.isArray(value) ? value : []);
const positive = (value) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null);

/** A typed amount: "2", "2.25", "1/2" or "2 1/4". null when it isn't one. */
export function readAmount(value) {
  const typed = String(value ?? '').trim();
  const number = readNumber(typed, { allowZero: false, max: 1000000 });
  if (number) return number;
  if (!/^\d*\s*(?:\d+\s*\/\s*\d+|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/.test(typed)) return null;
  const { qty } = parseIngredientLine(`${typed} g x`);
  return qty > 0 && Number.isFinite(qty) ? qty : null;
}

/**
 * Lines from the ingredient rows of the public tools: [{ id, name, amount, unit }]. The same ingredient twice shares one key, so
 * one choice covers both. waiting: names of the rows that can't be counted yet. Empty rows are ignored.
 */
export function linesFromRows(rows) {
  const lines = [];
  const waiting = [];
  for (const row of rows) {
    const name = normalizeName(row.name);
    const qty = readAmount(row.amount);
    if (name && qty) lines.push({ id: row.id, key: nameKey(name), name, qty, unit: row.unit, amount: quantityLabel(qty, row.unit) });
    else if (name) waiting.push(name);
    else if (String(row.amount).trim()) waiting.push(`${row.amount} ${row.unit}, no name`);
  }
  return { lines, waiting };
}

/** Lines of a saved dish, keyed by Library ingredient. */
export function linesFromDish(dish) {
  return labelIngredients(dish).flatMap(({ id, name, uses }) => uses.map(({ quantity, unit }, index) => ({
    id: `${id}-${index}`, key: id, name, qty: quantity, unit, amount: quantityLabel(quantity, unit),
  })));
}

/**
 * Every line with its food, weight and state:
 * 'ok' counted · 'check' a guess to confirm · 'none' no food · 'weight' no weight · 'off' left out · 'loading' not looked up yet.
 * foods: { id: food } · matches: { name key: { id, sure, one } | null }
 */
export function resolveLines(lines, { choices, foods, matches }) {
  return lines.map((line) => {
    const choice = choices[line.key] ?? {};
    const match = matches[nameKey(line.name)];
    const isPackaging = packagingIngredients([line.name]).length > 0;
    const base = { ...line, choice, base: weightBase(line.unit), isPackaging, grams: null };
    if (choice.off ?? isPackaging) return { ...base, state: 'off', food: null };
    let food = null;
    let state = 'ok';
    if (choice.packet) food = packetFood(line.name, choice.packet.per100);
    else if (choice.food) {
      food = foods[choice.food] ?? null;
      if (!food) state = choice.food in foods ? 'none' : 'loading';
    } else if (match === undefined) state = 'loading';
    else if (match === null || !foods[match.id]) state = 'none';
    else {
      food = foods[match.id];
      if (!match.sure) state = 'check';
    }
    const weight = lineWeight({ name: line.name, qty: line.qty, unit: line.unit, food, one: match?.one, typed: choice.typed });
    if (state === 'ok' && weight.ask) state = 'weight';
    return { ...base, state, food, grams: weight.grams ?? null, weightSource: weight.source ?? null, ask: weight.ask ?? null };
  });
}

/** The lines that count, for recipeTotals. */
export const countedLines = (resolved) => resolved.filter((line) => line.state === 'ok');
/** Lines the person still has to sort out before the numbers are complete. */
export const openLines = (resolved) => resolved.filter((line) => ['check', 'none', 'weight', 'loading'].includes(line.state));

// ---- Saving with a dish ----

/** ingredient_nutrition rows → choices. */
export function choicesFromRows(rows) {
  return Object.fromEntries(list(rows).map((row) => {
    const typed = Object.fromEntries(['cup', 'each', 'loaf'].flatMap((key) => (positive(object(row.unit_grams)[key]) ? [[key, positive(row.unit_grams[key])]] : [])));
    const { grams, ...per100 } = object(row.per_100g);
    return [row.ingredient_id, { typed, ...(row.source === 'packet' ? { packet: { per100, grams: positive(grams) ?? 100 } } : { food: Number(row.fdc_id) }) }];
  }));
}

/** The row to store for one ingredient, or null when there is nothing decided (a guess that wasn't confirmed). */
export function rowForChoice(line) {
  const { choice, food, state } = line;
  const typed = choice.typed ?? {};
  if (choice.packet) return { source: 'packet', fdc_id: null, per_100g: { ...choice.packet.per100, grams: choice.packet.grams }, unit_grams: typed };
  if (!food || !(state === 'ok' || state === 'weight')) return null;
  return { source: 'usda', fdc_id: food.id, per_100g: null, unit_grams: typed };
}

const choiceKey = (choice) => {
  if (!choice) return '';
  const typed = object(choice.typed);
  return hash(JSON.stringify([choice.food ?? 0, choice.packet ? NUTRIENT_KEYS.map((key) => choice.packet.per100?.[key] ?? null) : 0, ['cup', 'each', 'loaf'].map((key) => typed[key] ?? 0)]));
};

/** [[id, name, amounts, hash of the food choice]] plus how many the dish makes: what a checked label was based on. */
export function nutritionSource(dish, choices) {
  return { rows: recipeSource(dish).map(([id, name, amounts]) => [id, name, amounts, choiceKey(choices[id])]), makes: Number(dish.cost?.main?.quantity) || null };
}
/** servings: typed for this dish, or null to follow what the dish makes. */
export const nutritionFingerprint = (source, { servings = null, finished = null } = {}) => `n1:${hash(JSON.stringify([source.rows, servings ?? source.makes, finished]))}`;

/** What changed since the label was checked, in words. */
export function nutritionChanges(before, now) {
  const changes = recipeChanges(object(before).rows, now.rows).map((text) => text.replace(/^What (.+) is made of changed$/, 'The nutrition numbers of $1 changed'));
  if (object(before).makes && before.makes !== now.makes) changes.push(`The recipe now makes ${now.makes} instead of ${before.makes}`);
  return changes;
}

const text = (value, max = 40) => (value == null ? '' : String(value).slice(0, max));
const LABEL_TEXTS = ['size', 'container', 'package', 'layout', 'sheetId'];

/**
 * Values of a dish's nutrition page. loaded: { record, rows } (nothing saved: empty) · work: kept from the public calculator, or null.
 * Numbers typed over the label and its check belong to the recipe they were made for, so a changed recipe starts them again.
 */
export function nutritionStart(dish, { record = null, rows = [] } = {}, work = null) {
  const saved = object(record?.label);
  const choices = choicesFromRows(rows);
  const source = nutritionSource(dish, choices);
  const numbers = { servings: positive(record?.servings), finished: positive(record?.finished_grams) };
  const checked = Boolean(record?.checked_at);
  const changed = checked && record.recipe_fingerprint !== nutritionFingerprint(source, numbers);
  const mark = (ids, off) => list(ids).forEach((id) => { choices[id] = { ...choices[id], off }; });
  mark(saved.off, true);
  mark(saved.on, false);
  const fresh = !record && work;
  const from = fresh ? work.label : saved;
  return {
    changed,
    changes: changed ? nutritionChanges(saved.source, source) : [],
    clearedTyped: changed && Object.keys(object(saved.typed)).length > 0,
    values: {
      choices: fresh ? { ...choices, ...Object.fromEntries(Object.entries(work.choices).filter(([id]) => !choices[id])) } : choices,
      servings: text(fresh && work.servings ? work.servings : numbers.servings ?? source.makes ?? ''),
      finished: fresh ? work.finished : text(numbers.finished),
      finishedUnit: fresh ? work.finishedUnit : 'g',
      label: {
        ...LABEL_START,
        ...Object.fromEntries(LABEL_TEXTS.filter((key) => typeof from[key] === 'string').map((key) => [key, text(from[key])])),
        typed: changed || fresh ? {} : Object.fromEntries(Object.entries(object(saved.typed)).map(([key, value]) => [key, text(value)])),
        confirmed: checked && !changed,
        addedConfirmed: checked && !changed,
      },
    },
  };
}

/**
 * What to store: { rows: { ingredient id: row }, next: recipe_nutrition columns }.
 * lines: from resolveLines · printed: the finished label data, or null · made: a label was printed or saved as checked.
 */
export function nutritionRecord(dish, { values, lines, finished, printed, savedRows = [], record = null, made = false, now = new Date().toISOString() }) {
  const before = Object.fromEntries(savedRows.map((row) => [row.ingredient_id, row]));
  const decided = Object.fromEntries(lines.flatMap((line) => { const row = rowForChoice(line); return row ? [[line.key, row]] : []; }));
  const all = Object.values({ ...before, ...Object.fromEntries(Object.entries(decided).map(([id, row]) => [id, { ingredient_id: id, ...row }])) });
  const same = (id) => before[id] && JSON.stringify(choicesFromRows([before[id]])) === JSON.stringify(choicesFromRows([{ ingredient_id: id, ...decided[id] }]));
  const source = nutritionSource(dish, choicesFromRows(all));
  const typedServings = readNumber(values.servings, { allowZero: false, max: 100000 });
  const servings = typedServings === source.makes ? null : typedServings;
  const { confirmed, addedConfirmed, typed, servingGrams, ...texts } = values.label;
  const checked = Boolean(printed && confirmed && addedConfirmed);
  const ids = (off) => [...new Set(lines.filter((line) => line.choice.off === off).map((line) => line.key))];
  const label = { ...texts, typed, off: ids(true), on: ids(false), source, ...(checked ? { facts: printed } : {}) };
  // Without the source only the wording of what changed is lost
  if (jsonbSize(label) > LABEL_MAX_BYTES) delete label.source;
  return {
    rows: Object.fromEntries(Object.entries(decided).filter(([id]) => !same(id))),
    all,
    next: {
      servings,
      finished_grams: finished,
      label,
      recipe_fingerprint: checked ? nutritionFingerprint(source, { servings, finished }) : null,
      checked_at: checked ? now : null,
      label_made_at: record?.label_made_at ?? (made && checked ? now : null),
    },
  };
}
