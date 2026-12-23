/**
 * "What are you making?": turns a dish name, a pasted recipe, a photo or a link into rows of the dish editor.
 * The AI reader (Edge Function read-recipe) is a shortcut into the same list. Pasted text is also read here in the
 * browser, so pasting and typing work without it. The network part lives in recipe-reader-store.js.
 */
import { editorRow, rowFromWords, sureLibraryMatch, withEstimate } from './dish-rows.js';
import { NAME_MAX_LENGTH, UNIT_OPTIONS } from './food-cost.js';
import { normalizeName } from './library-match.js';
import { MAX_PASTE_LINES, isVagueLine, readRecipe, readYield } from './recipe-paste.js';
import { parseIngredientLine } from './recipe-scale.js';
import { splitSpoken } from './recipe-spoken.js';

export const MAX_AI_TEXT = 6000;
const MAX_LIBRARY_NAMES = 200;
const UNITS = new Set(UNIT_OPTIONS.flatMap((group) => group.units.map(([unit]) => unit)));
const CODES = ['signed_out', 'bad_input', 'limit', 'too_many_failed', 'not_readable', 'failed', 'unavailable'];

/** What was typed in the box: 'link', 'text' (at least one ingredient) or 'name' (a dish). '' when it is empty. */
export function kindOf(input) {
  const text = input.trim();
  if (!text) return '';
  if (/^(https?:\/\/|www\.)\S+$/i.test(text)) return 'link';
  if (/[\n\t]/.test(text)) return 'text';
  // "7-layer dip" is a dish
  if (/^\d+-[a-z]/i.test(text)) return 'name';
  // The reader takes a name of up to 120 characters; anything longer is a recipe told in sentences
  if (text.length > 120) return 'text';
  const { lines, unread } = readRecipe(splitSpoken(text));
  return lines.length || unread.some((line) => ['check', 'no_name'].includes(line.reason)) ? 'text' : 'name';
}

/** The web address to open, or null. Only ordinary web pages; the server checks it again. */
export function readLink(text) {
  try {
    const url = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`);
    return url.hostname.includes('.') && !url.username ? url.href : null;
  } catch {
    return null;
  }
}

export function readerRequest(source, { currency, region, unitSystem, library = [] }) {
  return {
    kind: source.kind,
    ...(source.text ? { text: source.text } : {}), ...(source.url ? { url: source.url } : {}), ...(source.files ? { files: source.files } : {}),
    currency, region, unit_system: unitSystem === 'imperial' ? 'us' : 'metric',
    library_names: library.slice(0, MAX_LIBRARY_NAMES).map((item) => item.name),
  };
}

// ---- The reader's answer: only well-formed values get through ----

const words = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const above0 = (value, max) => (typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max ? value : null);

function cleanEstimate(value) {
  const price = above0(value?.price, 1_000_000);
  const size = above0(value?.pack_size, 100_000);
  return price && size && UNITS.has(value.pack_unit) ? { price: Number(price.toFixed(2)) || null, pack_size: Number(size.toFixed(3)), pack_unit: value.pack_unit } : null;
}

export function cleanAllowance(value) {
  const limit = Number(value?.limit);
  const remaining = Number(value?.remaining);
  return Number.isInteger(limit) && Number.isInteger(remaining) && limit > 0 ? { limit, remaining: Math.max(0, remaining), period: value.period === 'month' ? 'month' : 'total' } : null;
}

/** The answer in our own shape, or null when it holds no ingredients. */
export function cleanAnswer(data) {
  if (!Array.isArray(data?.ingredients)) return null;
  const ingredients = data.ingredients.slice(0, MAX_PASTE_LINES).map((item) => ({
    raw: words(item?.raw_text, 160), name: words(item?.name, NAME_MAX_LENGTH), libraryName: words(item?.library_name, 200),
    amount: above0(item?.amount, 1_000_000), unit: UNITS.has(item?.unit) ? item.unit : null,
    toTaste: item?.to_taste === true, unsure: item?.unsure === true, estimate: cleanEstimate(item?.estimate),
  })).filter((item) => item.name || item.raw);
  if (!ingredients.length) return null;
  const count = Number.isInteger(data.makes?.count) ? above0(data.makes.count, 100_000) : null;
  return {
    name: words(data.dish_name, NAME_MAX_LENGTH), makes: count ? { count, item: words(data.makes.item, 40) } : null, ingredients,
    suggested: data.amounts_are_suggested === true, truncated: data.truncated === true || data.ingredients.length > MAX_PASTE_LINES,
  };
}

export const errorCode = (value) => (CODES.includes(value) ? value : 'failed');

// ---- Checking the reader's answer with our own ----

const wordsOf = (text) => normalizeName(text).toLowerCase().replace(/[^\p{L}\d ]+/gu, ' ').split(' ').filter(Boolean).map((word) => word.replace(/(?<=.{3})s$/, ''));
const NOT_BOUGHT = /^(?:(?:cold|warm|hot|boiling|lukewarm|iced?|tap) )*(?:water|ice)\b/i;

/** The one ingredient with a clear amount in these words, or null. */
function clearLine(text) {
  const { lines, unread } = readRecipe(splitSpoken(text));
  return lines.length === 1 && unread.length === 0 ? lines[0] : null;
}

/** An amount the reader lost or called "to taste" comes back from the recipe's own words. */
function withAmount(item) {
  if (item.amount && !item.toTaste) return item;
  const line = clearLine(item.raw);
  return line ? { ...item, line, toTaste: false, unsure: false } : item;
}

/** Ingredients with a clear amount in the pasted text that the answer misses, put back in the recipe's order. */
function withMissingLines(items, text) {
  const own = readRecipe(splitSpoken(text)).lines.filter((line) => !NOT_BOUGHT.test(line.name));
  const free = new Set(items);
  const found = new Map();
  const pair = (matches) => own.forEach((line) => {
    if (found.has(line)) return;
    const item = items.find((other) => free.has(other) && matches(wordsOf(line.name), wordsOf(`${other.raw} ${other.name} ${other.libraryName}`)));
    if (item) { free.delete(item); found.set(line, item); }
  });
  // All words first, so "white sugar" isn't taken for the brown sugar that is missing
  pair((line, item) => line.every((word) => item.includes(word)));
  pair((line, item) => item.includes(line.at(-1)));
  pair((line, item) => line.some((word) => word.length > 3 && item.includes(word)));
  const next = [...items];
  let at = 0;
  for (const line of own) {
    if (found.has(line)) at = next.indexOf(found.get(line)) + 1;
    else { next.splice(at, 0, { raw: line.raw, name: line.name, libraryName: '', line, estimate: null }); at += 1; }
  }
  return next;
}

// ---- Into the dish editor ----

/** { name, makes, yieldUnit, rows, notCosted, leftOut, ... } with everything in the recipe's own order. options: { library, unitSystem }. text: the pasted recipe, to check the answer against. */
export function dishFromAnswer(answer, options, text = '') {
  const rows = [];
  const notCosted = [];
  const checked = answer.suggested ? answer.ingredients : answer.ingredients.map(withAmount);
  for (const item of text ? withMissingLines(checked, text) : checked) {
    const said = item.raw || item.name;
    if (item.toTaste && !item.amount) { notCosted.push(said); continue; }
    const name = item.name || item.raw.slice(0, NAME_MAX_LENGTH);
    // The Library's own spelling, when the reader recognised one of its items
    const known = sureLibraryMatch(item.libraryName, options.library) ?? sureLibraryMatch(name, options.library);
    const line = item.line ? { ...item.line, raw: said, name: known?.name ?? name } : { raw: said, status: 'ok', qty: item.amount, qtyMax: null, unit: item.unit === 'piece' ? 'each' : item.unit, name: known?.name ?? name };
    const row = item.line ? editorRow(line, options) : item.amount && !(item.unit === null && item.unsure) ? editorRow(line, options) : rowFromWords(known?.name ?? name, options);
    rows.push({ ...withEstimate(row, item.estimate), said: answer.suggested ? '' : said, ...(item.unsure ? { unsure: true } : {}) });
  }
  const made = answer.makes ? readYield(`Makes ${answer.makes.count} ${answer.makes.item}`) : null;
  return {
    name: answer.name, makes: answer.makes ? String(answer.makes.count) : '', yieldUnit: made?.unit ?? null, rows, notCosted, leftOut: [], ignoredColumns: [],
    makesNote: '', ai: true, suggested: answer.suggested, truncated: answer.truncated, format: 'ai',
  };
}

/** The same from text, without the AI reader. { error } when there is nothing to add. hasName: the dish already has a name. */
export function dishFromText(text, options, { hasName = false } = {}) {
  const recipe = readRecipe(splitSpoken(text));
  if (recipe.tooLong) return { error: `That’s a long list. Paste up to ${MAX_PASTE_LINES} ingredients at a time.` };
  let { name } = recipe;
  let makesNote = '';
  const rows = [];
  const notCosted = [];
  for (const item of recipe.items) {
    if (!item.reason) rows.push(editorRow(item, options));
    else if (item.reason === 'yield') makesNote = item.text;
    else if (item.reason === 'name' && !name && !hasName) name = item.text;
    else if (item.reason === 'no_amount' && isVagueLine(item.text)) notCosted.push(item.text);
    else rows.push(editorRow({ ...parseIngredientLine(item.text), raw: item.text }, options));
  }
  if (!rows.length && !notCosted.length) return { error: 'We couldn’t find ingredients in this text. Put one on each line, like “200 g butter”.', name };
  return {
    name, makes: recipe.yieldQty, yieldUnit: recipe.yieldUnit, rows, notCosted, leftOut: recipe.leftOut, ignoredColumns: recipe.ignoredColumns,
    makesNote, ai: false, suggested: false, truncated: false, format: recipe.format,
  };
}

/** Unread lines of a draft or a saved dish from before the list had its own place for them. */
export function rowsFromUnread(unread, options) {
  const text = unread.map((line) => line.text).join('\n');
  return text.trim() ? dishFromText(text, options, { hasName: true }) : { rows: [], notCosted: [] };
}
