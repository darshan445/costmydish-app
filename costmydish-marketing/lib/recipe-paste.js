/**
 * "Paste a recipe" on the dashboard: finds the dish name, the yield and the ingredient lines in pasted text or in
 * rows copied from a spreadsheet. Every ingredient goes through the recipe converter's reader (parseIngredientLine).
 * Nothing is guessed or dropped: a line it can't read comes back in `unread`, and text that isn't an ingredient
 * (method, section titles) comes back in `leftOut`.
 */
import { SELLING_UNITS, parseDecimal } from './food-cost.js';
import { parseIngredientLine } from './recipe-scale.js';

export const MAX_PASTE_LINES = 100;
export const MAX_PASTE_CHARS = 20000;

/** What to tell the user about a line that couldn't be read. */
export const UNREAD_REASONS = {
  no_amount: 'No exact amount. Add one, like “1 tsp salt”, or skip it.',
  check: 'More than one number here. Keep only the amount you use.',
  no_name: 'An amount without an ingredient name.',
  yield: 'Not sure how many this makes. Fill in “Makes” above, then skip this line.',
  name: 'Is this the dish name, or an ingredient without an amount?',
};

const STOP_HEADING = /^(the )?(method|instructions?|directions?|steps?|preparation|how to make.*|procedure|notes?|recipe notes|tips?|nutrition.*|equipment)\s*:?$/i;
const INGREDIENTS_HEADING = /^(the )?ingredients?( list)?\s*:?$/i;
const TIME_LINE = /^(prep|cook|cooking|bake|baking|total|active|rest|resting|chill|ready in|course|cuisine|category|author|calories|difficulty)\b[^:]*:/i;
const VAGUE = /\b(to taste|as needed|for (dusting|greasing|serving|garnish|frying|sprinkling)|optional|pinch|dash|handful|splash|drizzle|sprinkle|some|spray)\b/i;
const TINY_AMOUNT = /^(small |large |big |good |generous )?(pinch(es)?|dash(es)?|handfuls?|splash(es)?|drizzles?|sprinkles?|knobs?)\b/i;

/** "Salt to taste": used, but too vague to cost. */
export const isVagueLine = (text) => VAGUE.test(text);
/** A line kept with the dish on purpose without a cost, so it doesn't make the cost incomplete. */
export const isNotCosted = (line) => line.reason === 'not_costed' || (line.reason === 'no_amount' && isVagueLine(line.text));

const UNIT_FOR_YIELD = {
  people: 'serving', person: 'serving', portion: 'serving', loaf: 'whole', cake: 'whole', pie: 'whole', tart: 'whole', pizza: 'whole',
  cookie: 'piece', cupcake: 'piece', muffin: 'piece', brownie: 'piece', roll: 'piece', bun: 'piece', scone: 'piece', donut: 'piece', doughnut: 'piece',
  pancake: 'piece', taco: 'piece', burger: 'piece', sandwich: 'piece', biscuit: 'piece', bar: 'piece', macaron: 'piece', croissant: 'piece',
};

function singular(word) {
  if (/^loaves$/i.test(word)) return 'loaf';
  if (/(ss|sh|ch|x)es$/i.test(word)) return word.slice(0, -2);
  return word.replace(/([^s])s$/i, '$1');
}

function sellingUnitFor(words) {
  for (const word of words.toLowerCase().replace(/\(.*$/, '').split(/[^a-z]+/).filter(Boolean).reverse()) {
    const one = singular(word);
    if (SELLING_UNITS.some(([value]) => value === one)) return one;
    if (UNIT_FOR_YIELD[one]) return UNIT_FOR_YIELD[one];
  }
  return null;
}

/** "Serves 4", "Makes: 24 cookies", "4 servings" → { qty, unit } · { unclear: true } for "Serves 4–6" · null when it isn't a yield. */
export function readYield(line) {
  const text = line.replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
  const match = text.match(/^(?:this )?(?:recipe )?(serves|servings?|makes|yields?|portions?|batch makes)\b(?: \(.*?\))?\s*:?\s*(.*)$/i);
  const [, word, rest] = match ?? [null, 'servings', text.match(/^\d+ (servings?|portions?|people)$/i)?.[0] ?? ''];
  if (!rest) return null;
  const number = rest.match(/^(?:about|approx\.?|approximately|around|up to)?\s*(\d+)\b(?!\s*(?:-|to|or)\s*\d+\b(?!-))(?![./]\d)\s*(.*)$/i);
  if (!number) return { unclear: true };
  let qty = Number(number[1]);
  let words = number[2];
  if (/^(g|kg|ml|l|oz|lb|lbs|grams?|litres?|liters?)\b/i.test(words) || qty === 0) return { unclear: true };
  if (/^dozen\b/i.test(words)) {
    qty *= 12;
    words = words.replace(/^dozen\s*/i, '') || 'pieces';
  }
  const unit = words ? sellingUnitFor(words) : /^(serv|portion)/i.test(word) ? 'serving' : null;
  return { qty, unit };
}

// ---- Spreadsheet rows ----

/** Tab-separated text as Excel and Google Sheets copy it: cells with line breaks or quotes come wrapped in quotes. */
function parseCells(text) {
  const rows = [[]];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    rows.at(-1).push(cell.replace(/\s+/g, ' ').trim());
    cell = '';
  };
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (char === '"') quoted = false; else cell += char;
    } else if (char === '"' && cell === '' && /"(\t|\n|$)/.test(text.slice(i + 1))) quoted = true;
    else if (char === '\t') endCell();
    else if (char === '\n') { endCell(); rows.push([]); } else cell += char;
  }
  endCell();
  return rows;
}

const COLUMNS = [
  ['buyPrice', /^(price paid|buy(ing)? price|pack (price|cost)|purchased? (price|cost)|case (price|cost))$/],
  ['buyQty', /^(pack (size|qty|quantity)|buy(ing)? (qty|quantity)|purchased? (qty|quantity)|case size)$/],
  ['buyUnit', /^(pack unit|buy(ing)? unit|purchased? unit)$/],
  ['waste', /^(waste|trim|waste or trim)( %)?$/],
  ['name', /^(ingredients?|ingredient name|items?|product|name)$/],
  ['unit', /^(units?|uom|(used|recipe) unit|unit used|unit of measure)$/],
  ['qty', /^(qty|quantity|amount|used|weight|measure|(amount|qty|quantity) used|(used|recipe) (qty|quantity|amount))$/],
];

/** { field: column index, qtyUnit } when the row is a header naming the ingredient and one more known column. */
function readHeader(cells) {
  const columns = {};
  cells.forEach((cell, index) => {
    const unitInHeader = cell.match(/\(([^)]+)\)\s*$/)?.[1];
    const label = cell.toLowerCase().replace(/\([^)]*\)/g, '').replace(/[*:]/g, '').trim();
    const field = COLUMNS.find(([, pattern]) => pattern.test(label))?.[0];
    if (!field || columns[field] != null) return;
    columns[field] = index;
    if (field === 'qty' && unitInHeader) columns.qtyUnit = unitInHeader;
  });
  return columns.name != null && columns.qty != null ? columns : null;
}

const NUMBER_CELL = /^(\d+([.,]\d+)*|\d*\.\d+|\d+\s+\d+\/\d+|\d+\/\d+|\d*\s*[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/;
const MONEY_CELL = /^(?:[$£€¥₹]|[A-Z]{1,3}\$)\s*[\d.,]+$|^[\d.,]+\s*(?:[$£€¥₹])$/;
const COUNT_WORDS = /^(pcs?|pieces?|ea|each|units?|dozen|loaf|loaves|cans?|tins?|jars?|packs?|packets?|bags?|bottles?|cloves?|slices?|sticks?|bunch(es)?|heads?|sprigs?)\.?$/i;

const isUnitCell = (cell) => COUNT_WORDS.test(cell) || Boolean(parseIngredientLine(`1 ${cell} x`).unit && parseIngredientLine(`1 ${cell} x`).name === 'x');
const isAmountCell = (cell) => {
  const line = parseIngredientLine(`${cell} x`);
  return line.status === 'ok' && line.unit != null && line.name === 'x';
};

function moneyValue(cell) {
  const text = String(cell ?? '').replace(/[^\d.,]/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.');
  return parseDecimal(text) > 0 ? String(parseDecimal(text)) : '';
}

/** A spreadsheet row as one line of text for the reader, or null when it isn't clear which cell is the amount. */
function rowAsLine(cells) {
  const texts = cells.filter((cell) => /[a-z]{2}/i.test(cell) && !isUnitCell(cell) && !isAmountCell(cell) && !MONEY_CELL.test(cell));
  if (texts.length === 0) return null;
  const amounts = cells.filter(isAmountCell);
  if (amounts.length === 1) return `${amounts[0]} ${texts[0]}`;
  if (amounts.length > 1) return null;
  const withUnit = cells.flatMap((cell, index) => (NUMBER_CELL.test(cell) && cells[index + 1] && isUnitCell(cells[index + 1]) ? [`${cell} ${cells[index + 1]}`] : []));
  if (withUnit.length === 1) return `${withUnit[0]} ${texts[0]}`;
  const numbers = cells.filter((cell) => NUMBER_CELL.test(cell));
  if (withUnit.length === 0 && numbers.length === 1) return `${numbers[0]} ${texts[0]}`;
  return numbers.length === 0 ? texts[0] : null;
}

/** Turns copied rows into entries the text reader understands: { text, raw, buy } or { unread } or { left }. */
function readSheet(text) {
  const rows = parseCells(text);
  const headerAt = rows.findIndex((cells) => readHeader(cells));
  const columns = headerAt >= 0 ? readHeader(rows[headerAt]) : null;
  const known = columns ? Object.values(columns) : [];
  const ignored = columns ? rows[headerAt].filter((cell, index) => cell && !known.includes(index)) : [];
  const entries = rows.flatMap((cells, rowIndex) => {
    const filled = cells.filter(Boolean);
    const raw = filled.join('  ');
    if (filled.length === 0) return [{ text: '', raw: '' }];
    if (rowIndex === headerAt) return [];
    if (columns && rowIndex < headerAt) {
      // Rows above the header are labels and values: "Recipe name | Brownies", "Batch makes | 12"
      const found = cells.flatMap((cell, index) => {
        const value = cells.slice(index + 1).find(Boolean);
        if (!value) return [];
        if (/^(recipe|dish)( name)?\s*:?$/i.test(cell)) return [{ text: `Recipe: ${value}`, raw }];
        if (/^(batch makes|makes|serves|servings|yield( quantity)?|portions)\b/i.test(cell) && /^\d+$/.test(value)) return [{ text: `Makes ${value}`, raw }];
        return [];
      });
      return found.length ? found : [{ left: 'other', raw }];
    }
    if (/^(sub)?total\b/i.test(filled[0])) return [{ left: 'other', raw }];
    if (filled.length === 1) return [{ text: filled[0], raw }];
    if (columns) {
      const get = (field) => (columns[field] == null ? '' : cells[columns[field]] ?? '');
      if (!get('name') || !get('qty')) return get('name') ? [{ text: get('name'), raw, ingredient: true }] : [{ unread: 'no_name', raw }];
      const amount = isAmountCell(get('qty')) ? get('qty') : `${get('qty')} ${get('unit') || columns.qtyUnit || ''}`;
      // "Pack size | 1 kg" holds the unit as well
      const pack = isAmountCell(get('buyQty')) ? parseIngredientLine(`${get('buyQty')} x`) : null;
      const buy = { buyPrice: moneyValue(get('buyPrice')), buyQty: pack ? String(pack.qty) : moneyValue(get('buyQty')), buyUnit: get('buyUnit') || pack?.unit || '', wastePercent: moneyValue(get('waste')) };
      return [{ text: `${amount} ${get('name')}`, raw, ingredient: true, buy: buy.buyPrice && buy.buyQty && buy.buyUnit ? buy : null }];
    }
    if (readYield(filled.join(' '))) return [{ text: filled.join(' '), raw }];
    if (/^(recipe|dish)( name)?\s*:?$/i.test(filled[0])) return [{ text: `Recipe: ${filled.slice(1).join(' ')}`, raw }];
    const line = rowAsLine(filled);
    return [line ? { text: line, raw, ingredient: true } : { unread: 'check', raw }];
  });
  return { entries, ignored };
}

// ---- The whole paste ----

const cleanTitle = (text) => text.replace(/^#+\s*/, '').replace(/\s+/g, ' ').trim();

/**
 * @returns {{ format: 'text'|'spreadsheet', name: string, yieldQty: string, yieldUnit: string|null,
 *   lines: Array, unread: Array<{ text: string, reason: string }>, leftOut: Array<{ text: string, kind: string }>,
 *   ignoredColumns: string[], tooLong: boolean }}
 * lines: parseIngredientLine results, plus `buy` when the spreadsheet had pack prices.
 * items: `lines` and `unread` together, in the recipe's own order.
 */
export function readRecipe(input) {
  const text = String(input ?? '').replace(/\r\n?/g, '\n').replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u200b\ufeff]/g, '');
  const spreadsheet = text.includes('\t');
  const { entries, ignored } = spreadsheet
    ? readSheet(text)
    : { entries: text.split('\n').map((line) => ({ text: line.trim(), raw: line.trim() })), ignored: [] };
  const result = { format: spreadsheet ? 'spreadsheet' : 'text', name: '', yieldQty: '', yieldUnit: null, lines: [], unread: [], items: [], leftOut: [], ignoredColumns: ignored, tooLong: false };
  // Lines with no letters or digits (lone bullets and tick boxes copied from a web page) count as blank
  const list = entries.map((entry) => (entry.text != null && !/[\p{L}\d½⅓⅔¼¾⅛⅜⅝⅞]/u.test(entry.text) ? { ...entry, text: '' } : entry));
  const firstText = list.findIndex((entry) => entry.text);
  let stopped = false;
  const unread = (text, reason) => { result.unread.push({ text, reason }); result.items.push({ text, reason }); };

  list.forEach((entry, index) => {
    if (entry.left) { result.leftOut.push({ text: entry.raw, kind: entry.left }); return; }
    if (entry.unread) { unread(entry.raw, entry.unread); return; }
    if (entry.text === '') return;
    const plain = cleanTitle(entry.text);

    if (!entry.ingredient) {
      if (INGREDIENTS_HEADING.test(plain)) { stopped = false; return; }
      if (STOP_HEADING.test(plain)) stopped = true;
      if (stopped) { result.leftOut.push({ text: entry.raw, kind: 'method' }); return; }

      const named = plain.match(/^(?:recipe|dish|recipe name|dish name|title|name)\s*:\s*(.+)$/i);
      if (named) {
        if (!result.name) result.name = named[1].slice(0, 80);
        else result.leftOut.push({ text: entry.raw, kind: 'other' });
        return;
      }
      const made = readYield(plain);
      if (made) {
        if (made.unclear || result.yieldQty) unread(entry.raw, 'yield');
        else Object.assign(result, { yieldQty: String(made.qty), yieldUnit: made.unit });
        return;
      }
      if (TIME_LINE.test(plain)) { result.leftOut.push({ text: entry.raw, kind: 'other' }); return; }
    }

    const line = parseIngredientLine(entry.text);
    if (line.status === 'heading') { result.leftOut.push({ text: entry.raw, kind: 'heading' }); return; }
    if (line.status === 'none') {
      if (index === firstText && !entry.ingredient && !VAGUE.test(plain) && plain.length <= 80 && !/[.!?]$/.test(plain) && !/\d/.test(plain)) {
        // A first line on its own is the title when a gap, the yield or "Ingredients" follows; otherwise ask
        const next = list[index + 1]?.text;
        const alone = next === '' || (next && (INGREDIENTS_HEADING.test(cleanTitle(next)) || readYield(next) || TIME_LINE.test(next)));
        if (/^#/.test(entry.text) || (alone && list.slice(index + 1).some((other) => other.text))) result.name = plain;
        else unread(plain, 'name');
        return;
      }
      if (!entry.ingredient && plain.split(' ').length > 12) result.leftOut.push({ text: entry.raw, kind: 'other' });
      else unread(entry.raw, 'no_amount');
      return;
    }
    if (line.name === '') { unread(entry.raw, 'no_name'); return; }
    if (line.status === 'check') { unread(entry.raw, 'check'); return; }
    if (!line.unit && TINY_AMOUNT.test(line.name)) { unread(entry.raw, 'no_amount'); return; }
    const read = { ...line, raw: entry.raw.replace(/^\s*[-*•·▢☐]\s*/, ''), buy: entry.buy ?? null };
    result.lines.push(read);
    result.items.push(read);
  });

  result.tooLong = result.lines.length + result.unread.length > MAX_PASTE_LINES;
  return result;
}
