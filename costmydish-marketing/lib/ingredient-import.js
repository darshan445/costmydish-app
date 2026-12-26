/**
 * A list of ingredient prices from a spreadsheet: which column is what, what every row says, and what it would change in the Library.
 * Nothing is guessed silently: what can't be read stays in the list with the reason, and nothing is saved from here.
 */
import { parseDecimal, priceError, wastePercentError, NAME_MAX_LENGTH } from './food-cost.js';
import { nameKey, normalizeName } from './library-match.js';
import { decimalQuantity, quantityError } from './recipe-scale.js';

/** What a column can be. The first two are needed. */
export const IMPORT_FIELDS = [
  ['name', 'Ingredient'], ['price', 'Price paid'], ['size', 'Pack size'], ['unit', 'Unit'], ['waste', 'Waste %'], ['supplier', 'Store or supplier'], ['notes', 'Notes'],
];
export const MAX_IMPORT_ROWS = 1000;
const NOTES_MAX = 200;

const UNITS = [
  ['fl_oz', /^(fl\.? ?oz\.?|floz|fluid (oz|ounces?))$/], ['oz', /^(oz\.?|ozs|ounces?)$/], ['lb', /^(lbs?\.?|pounds?|#)$/], ['kg', /^(kgs?\.?|kilos?|kilograms?|kilogrammes?)$/], ['g', /^(g|gr|gms?|grams?|grammes?)\.?$/],
  ['ml', /^(mls?|millilit(er|re)s?)\.?$/], ['l', /^(l|lt|ltrs?|lit(er|re)s?)\.?$/], ['tsp', /^(tsps?|teaspoons?)\.?$/], ['tbsp', /^(tbsps?|tablespoons?|tbs)\.?$/], ['cup', /^(c|cups?)$/],
  ['pint', /^(pts?|pints?)\.?$/], ['quart', /^(qts?|quarts?)\.?$/], ['gallon', /^(gals?|gallons?)\.?$/], ['dozen', /^(dz|doz|dozens?)\.?$/], ['each', /^(ea|each)\.?$/], ['loaf', /^(loaf|loaves)$/],
  ['piece', /^(pcs?|pieces?|ct|count|units?|items?|eggs?)\.?$/],
];
const CONTAINER = /^(bags?|box(es)?|cans?|tins?|jars?|bottles?|packs?|packets?|packages?|pkgs?|cartons?|cases?|tubs?|pails?|buckets?|jugs?|sleeves?|rolls?|bunch(es)?|sticks?|sacks?|containers?|trays?|flats?)\.?$/;
/** { unit, container } for a word: 'lbs' → lb. container: "bag" says nothing about what is in it, so it counts as one piece. */
export function readUnit(word) {
  const text = String(word ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  const unit = UNITS.find(([, pattern]) => pattern.test(text))?.[0];
  if (unit) return { unit };
  return CONTAINER.test(text) ? { unit: 'piece', container: text.replace(/\.$/, '') } : null;
}

/** "$1,250.50", "1.250,50 €", "12,5" → the number as plain text, or '' when there is none. */
export function readAmount(cell) {
  const text = String(cell ?? '').replace(/[^\d.,-]/g, '').replace(/^-+$/, '');
  if (!/\d/.test(text) || text.startsWith('-')) return '';
  const [dot, comma] = [text.lastIndexOf('.'), text.lastIndexOf(',')];
  let plain = text;
  if (dot >= 0 && comma >= 0) plain = dot > comma ? text.replace(/,/g, '') : text.replace(/\./g, '').replace(',', '.');
  else if (comma >= 0) plain = /,\d{3}$/.test(text) || text.split(',').length > 2 ? text.replace(/,/g, '') : text.replace(',', '.');
  else if (text.split('.').length > 2) plain = text.replace(/\./g, '');
  const value = parseDecimal(plain.replace(/\.$/, ''));
  return Number.isFinite(value) ? String(value) : '';
}

const NUMBER = String.raw`\d+(?:[.,]\d+)*|\.\d+`;
const FRACTION = String.raw`(?:\d+\s+)?\d+\s*\/\s*\d+|\d*\s*[½⅓⅔¼¾⅛⅜⅝⅞]`;
/** "25 lb", "12 x 16 oz", "4/1 gal", "5 lb bag", "1 dozen", "½ gal" → { quantity, unit, container }; quantity or unit is '' when it isn't said. null when it isn't a size. */
export function readSize(cell) {
  let text = String(cell ?? '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/×/g, 'x').replace(/(\d)\s*-\s*(?=[a-z])/g, '$1 ').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  // "bag, 25 lb" and "25 lb bag": the bag says nothing the weight doesn't
  const bare = text.replace(new RegExp(String.raw`^[a-z]+[\s,:]+(?=\d)`), (word) => (CONTAINER.test(word.replace(/[\s,:]+$/, '')) ? '' : word)).replace(/\s+([a-z]+)$/, (all, word) => (CONTAINER.test(word) && /\d\s*[a-z#]/.test(text.slice(0, -all.length)) ? '' : all));
  if (bare) text = bare;
  const packs = text.match(new RegExp(String.raw`^(\d+)\s*(?:x|\/|ct\s*\/|packs? of|@)\s*(${NUMBER})\s*([a-z#][a-z. ]*)?$`));
  // "1/2 lb" is half a pound, "12/16 oz" is twelve times 16 oz
  const half = packs && text.includes('/') && Number(packs[1]) < Number(packs[2]) && ['2', '3', '4', '8', '16'].includes(packs[2]) && Number(packs[1]) < 4;
  if (packs && !half) {
    const unit = packs[3] ? readUnit(packs[3]) : { unit: '' };
    if (!unit) return null;
    return { quantity: String(Number((Number(packs[1]) * Number(readAmount(packs[2]))).toFixed(4))), ...unit };
  }
  const plain = text.match(new RegExp(String.raw`^(${FRACTION}|${NUMBER})?\s*([a-z#][a-z. ]*)?$`));
  if (!plain || (!plain[1] && !plain[2])) return null;
  const unit = plain[2] ? readUnit(plain[2]) : { unit: '' };
  if (!unit) return null;
  if (!plain[1]) return { quantity: '1', ...unit };
  const quantity = /[/½⅓⅔¼¾⅛⅜⅝⅞]/.test(plain[1]) ? decimalQuantity(plain[1].replace(/\s*\/\s*/, '/')) : readAmount(plain[1]);
  return quantity && parseDecimal(quantity) > 0 ? { quantity: String(Number(parseDecimal(quantity).toFixed(4))), ...unit } : null;
}

// ---- Columns ----

const BUY = '(?:buy(?:ing)?|purchased?|pack(?:age|et)?|case|bag|container|total|last|current|latest|supplier|wholesale)';
const HEADERS = [
  ['name', /^(ingredients?|items?|products?|materials?|raw materials?|description|names?)( (names?|descriptions?))?$/],
  ['each', /^((unit|per unit) (price|cost)|(price|cost) ?(per|\/) ?(unit|each|ea|[a-z ]+))$/],
  ['price', new RegExp(`^(?:${BUY} )?(?:price|cost|amount)(?: paid)?$|^(?:price|cost|amount|you|i)? ?paid$|^${BUY} (?:price|cost)$`)],
  ['size', new RegExp(`^(?:${BUY} |unit )?(?:size|qty|quantity|amount|weight|volume|net weight|contents?)(?: (?:purchased|bought))?$|^pack(?:age|aging)?$`)],
  ['unit', new RegExp(`^(?:${BUY} |size |measure(?:ment)? )?(?:units?|uom|u\\/m|measure|unit of measure(?:ment)?)$`)],
  ['yield', /^(yield|usable|usable yield)( ?%| percent(age)?)?$/],
  ['waste', /^(waste|trim|loss|shrinkage|waste or trim)( ?%| percent(age)?)?$/],
  ['supplier', /^(suppliers?|vendors?|brands?|stores?|shops?|source|bought (at|from)|where)( names?)?$/],
  ['notes', /^(notes?|comments?|remarks?)$/],
];
const PER_PACK = /^(price|cost) ?(per|\/) ?(pack(age)?|case|bag|box|container|carton)$/;
const label = (cell) => String(cell ?? '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[*:$€£₹]/g, ' ').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();

/** { field: column } of a header row, with unit from "Price per lb" or "Size (oz)"; null when it doesn't name the ingredient and a price. */
function readHeader(cells) {
  const columns = {};
  cells.forEach((cell, index) => {
    const text = label(cell);
    const field = PER_PACK.test(text) ? 'price' : HEADERS.find(([, pattern]) => pattern.test(text))?.[0];
    if (!field || columns[field] != null) return;
    columns[field] = index;
    const inHead = field === 'each' ? text.replace(/^.*(?:per|\/) ?/, '') : field === 'size' ? String(cell).match(/\(([^)]+)\)/)?.[1] : '';
    if (inHead && readUnit(inHead)?.unit && !readUnit(inHead).container) columns.headUnit ??= readUnit(inHead).unit;
  });
  if (columns.name == null || (columns.price == null && columns.each == null)) return null;
  // "Unit price" next to a price for the pack says the same again; on its own it is the price of one unit
  if (columns.price == null) { columns.price = columns.each; columns.perUnit = true; }
  delete columns.each;
  if (columns.waste == null && columns.yield != null) { columns.waste = columns.yield; columns.isYield = true; }
  delete columns.yield;
  return columns;
}

const isMoney = (cell) => /^\s*(?:[$€£₹]|rs\.?|[a-z]{3}\s)\s*[\d.,]+\s*$/i.test(cell) || /^\s*[\d.,]+\s*(?:[$€£₹]|usd|eur|gbp|inr)\s*$/i.test(cell);
/** The columns of a list without a header, from what is in them. */
function guessColumns(rows) {
  const width = Math.max(0, ...rows.map((cells) => cells.length));
  const share = (index, test) => { const filled = rows.map((cells) => cells[index] ?? '').filter(Boolean); return filled.length ? filled.filter(test).length / filled.length : 0; };
  const taken = new Set();
  const best = (test, least) => {
    const [index, score] = Array.from({ length: width }, (_, i) => [i, taken.has(i) ? 0 : share(i, test)]).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] ?? [];
    if (!(score >= least)) return undefined;
    taken.add(index);
    return index;
  };
  const size = best((cell) => /\d/.test(cell) && Boolean(readSize(cell)?.unit), 0.6);
  const unit = best((cell) => !/\d/.test(cell) && Boolean(readUnit(cell)), 0.6);
  const name = best((cell) => /[a-z]{2}/i.test(cell) && !isMoney(cell), 0.6);
  const price = best(isMoney, 0.5) ?? best((cell) => /^[\d.,]*[.,]\d{2}$/.test(cell), 0.5) ?? best((cell) => readAmount(cell) !== '' && !/[a-z]/i.test(cell), 0.6);
  const amount = size ?? best((cell) => readAmount(cell) !== '' && !/[a-z]/i.test(cell), 0.6);
  return name == null || price == null ? null : Object.fromEntries(Object.entries({ name, price, size: amount, unit }).filter(([, value]) => value != null));
}

/**
 * The list in a file: the sheet whose titles tell us most, then the one with most rows. sheets: from lib/xlsx-read.js.
 * → { sheet, head: names of the columns, columns, rows: string[][], guessed } or null when there is nothing in it. columns is null when they have to be picked by hand.
 */
export function findList(sheets) {
  const lists = sheets.flatMap(({ name, rows }) => {
    let at = rows.slice(0, 40).findIndex((cells) => readHeader(cells));
    const known = at >= 0;
    // Titles in words we don't know: a first row without a number, above rows that have them
    const top = rows.findIndex((cells) => cells.filter(Boolean).length > 1);
    if (!known && top >= 0 && !rows[top].some((cell) => /\d/.test(cell)) && rows.slice(top + 1).some((cells) => cells.some((cell) => /\d/.test(cell)))) at = top;
    const body = rows.slice(at + 1).map((cells, index) => ({ cells, line: at + 2 + index })).filter(({ cells }) => cells.some(Boolean));
    if (!body.length) return [];
    const width = Math.max(...body.map(({ cells }) => cells.length), at >= 0 ? rows[at].length : 0);
    const head = Array.from({ length: width }, (_, i) => (at >= 0 && rows[at][i]) || `Column ${String.fromCharCode(65 + (i % 26))}`);
    const columns = known ? readHeader(rows[at]) : guessColumns(body.map(({ cells }) => cells));
    return [{ sheet: name, head, columns, rows: body.slice(0, MAX_IMPORT_ROWS), tooLong: body.length > MAX_IMPORT_ROWS, headed: known, guessed: !known && Boolean(columns) }];
  });
  const known = ({ columns }) => Object.keys(columns ?? {}).length;
  return lists.sort((a, b) => Number(b.headed) - Number(a.headed) || known(b) - known(a) || b.rows.length - a.rows.length)[0] ?? null;
}

/** The rows as the person can check and change them: { id, line, name, price, quantity, unit, waste, notes, container }, all as text. defaultUnit: 'lb' or 'kg'. */
export function readList({ columns, rows }) {
  if (columns?.name == null || columns.price == null) return [];
  const get = (cells, field) => (columns[field] == null ? '' : String(cells[columns[field]] ?? '').trim());
  return rows.flatMap(({ cells, line }) => {
    const name = normalizeName(get(cells, 'name'));
    const price = readAmount(get(cells, 'price'));
    const sizeText = get(cells, 'size');
    // Titles between the rows, totals and a header that comes again
    if (!name || /^(sub ?|grand )?total\b/i.test(name) || readHeader(cells) || (!price && !sizeText && cells.filter(Boolean).length === 1)) return [];
    const size = readSize(sizeText);
    const said = readUnit(get(cells, 'unit'));
    const unitCell = readSize(get(cells, 'unit'));
    // "16 oz" in the unit column with "2" as the size: two of 16 oz
    const pair = unitCell && /\d/.test(get(cells, 'unit')) ? { quantity: String(Number(((Number(size?.quantity) || 1) * Number(unitCell.quantity)).toFixed(4))), unit: unitCell.unit, container: unitCell.container } : null;
    const unit = pair?.unit || size?.unit || said?.unit || columns.headUnit || '';
    const waste = readAmount(get(cells, 'waste'));
    // Excel keeps 5% as 0.05, and a yield of 100% as 1
    const percent = waste === '' ? '' : Number(waste) > 0 && (Number(waste) < 1 || (columns.isYield && Number(waste) === 1)) && !get(cells, 'waste').includes('%') ? Number((Number(waste) * 100).toFixed(2)) : Number(waste);
    const store = get(cells, 'supplier');
    const notes = [store, get(cells, 'notes')].filter(Boolean).join('. ').slice(0, NOTES_MAX);
    return [{
      id: `row-${line}`, line, name: name.slice(0, NAME_MAX_LENGTH), price,
      quantity: pair?.quantity ?? (columns.perUnit ? '1' : size?.quantity ?? (sizeText ? readAmount(sizeText) : unit ? '1' : '')), unit,
      waste: percent === '' ? '' : String(columns.isYield ? Math.max(0, Number((100 - percent).toFixed(2))) : percent), notes,
      ...((pair ?? size)?.container || (said?.container && !size?.unit) ? { container: (pair ?? size)?.container || said.container } : {}),
      ...(sizeText && !size && !readAmount(sizeText) ? { wrote: sizeText } : {}),
    }];
  });
}

/** Under each field of a row, or null. */
export function rowErrors(row) {
  return {
    name: row.name.trim() ? null : 'Enter a name',
    price: row.price.trim() ? priceError(row.price) : 'What did you pay?',
    quantity: row.quantity.trim() ? quantityError(row.quantity) : row.wrote ? `We couldn’t read “${row.wrote}”` : 'How much is in it?',
    unit: row.unit ? null : 'Pick a unit',
    waste: wastePercentError(row.waste),
  };
}

const near = (a, b) => Math.abs(Number(a) - Number(b)) < 0.00005;
/**
 * What saving each row does. status: 'fix' (something is missing), 'new', 'update', 'same', 'twice' (its name came before in the list) or 'made' (one of her own recipes).
 * values: ready for the database. item: the ingredient it changes.
 */
export function reviewList(rows, library) {
  const items = new Map(library.map((item) => [nameKey(item.name), item]));
  const seen = new Set();
  return rows.map((row) => {
    const key = nameKey(row.name);
    const errors = rowErrors(row);
    const item = items.get(key) ?? null;
    if (item?.made) return { row, item, errors, status: 'made', values: null };
    if (key && seen.has(key)) return { row, item, errors, status: 'twice', values: null };
    if (Object.values(errors).some(Boolean)) return { row, item, errors, status: 'fix', values: null };
    seen.add(key);
    const values = {
      name: item?.name ?? normalizeName(row.name), purchase_price: parseDecimal(row.price), purchase_quantity: parseDecimal(decimalQuantity(row.quantity)), purchase_unit: row.unit,
      // What the list doesn't say stays as it is
      waste_percent: row.waste.trim() ? parseDecimal(row.waste) : Number(item?.waste_percent ?? 0), notes: row.notes.trim() || item?.notes || null,
    };
    const same = item && near(item.purchase_price, values.purchase_price) && near(item.purchase_quantity, values.purchase_quantity) && item.purchase_unit === values.purchase_unit
      && near(item.waste_percent ?? 0, values.waste_percent) && (item.notes ?? null) === values.notes;
    return { row, item, errors, status: !item ? 'new' : same ? 'same' : 'update', values };
  });
}

/** An empty list to fill in, with two rows that show how. */
export const importTemplate = (us) => `\ufeff${[
  ['Ingredient', 'Price paid', 'Pack size', 'Unit', 'Waste %', 'Store', 'Notes'],
  ...(us ? [['All-purpose flour', '16.50', '25', 'lb', '0', 'Costco', ''], ['Eggs', '4.20', '1', 'dozen', '0', '', 'Large']] : [['Plain flour', '12.50', '10', 'kg', '0', '', ''], ['Eggs', '3.20', '1', 'dozen', '0', '', 'Large']]),
].map((row) => row.join(',')).join('\n')}\n`;
