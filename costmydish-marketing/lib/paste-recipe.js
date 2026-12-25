/**
 * A recipe pasted as text, as rows for the dish form. The reading is lib/recipe-text.js, with the wording of US recipes put into plain
 * amounts first (sticks, "1 (8 oz) package", a pinch). Nothing is guessed or dropped: a line that can't be read keeps its own words.
 * The AI is only asked when this finds nothing useful, and only to split the text into lines: every amount it returns has to be in the text.
 */
import { anyGramsPerCup, dishRow, sureLibraryMatch, tidyIngredientName, unitCanStay, usedOfLine, usedQuantity } from './dish-rows.js';
import { convertQuantity } from './food-cost.js';
import { libraryRowFields, nameKey, normalizeName } from './library-match.js';
import { decimalQuantity, parseIngredientLine, parseQuantity } from './recipe-scale.js';
import { UNREAD_REASONS, readRecipe, readYield } from './recipe-text.js';
import { startUnits } from './unit-system.js';

export const MAX_PASTE = 8000;
const GLYPH = '½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞';
const NUMBER = `\\d+\\s+\\d+\\s*/\\s*\\d+|\\d+\\s*[${GLYPH}]|\\d+/\\d+|\\d*\\.\\d+|\\d+|[${GLYPH}]`;
const COUNT_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
const count = (text) => COUNT_WORDS[String(text ?? '').toLowerCase()] ?? parseQuantity(text);
const short = (value) => decimalQuantity(String(Number(value.toFixed(4))));

const BULLET = /^\s*(?:[-*•·▢☐◦‣]|\d+[.)](?=\s))\s*/;
const STICKS = new RegExp(`^(${NUMBER}|an?|one|two|three|four)\\s+sticks?\\s+(?:of\\s+)?(.*\\b(?:butter|margarine)\\b.*)$`, 'i');
const PACK = new RegExp(`^(${NUMBER}|an?|one|two|three|four)?\\s*(?:x\\s*)?\\(?\\s*(\\d+(?:\\.\\d+)?)\\s*-?\\s*(fl\\.? oz|ounces?|oz|grams?|g|ml|pounds?|lbs?)\\.?\\s*\\)?\\s*(?:packages?|pkgs?\\.?|packs?|packets?|cans?|tins?|jars?|bags?|box(?:es)?|containers?|blocks?|bottles?|tubs?|cartons?|bars?|envelopes?)\\s+(?:of\\s+)?(.+)$`, 'i');
const PINCH = new RegExp(`^(${NUMBER}|an?|one|two|three)?\\s*(?:(?:small|large|big|good|generous)\\s+)?(?:pinch(?:es)?|dash(?:es)?)\\s+(?:of\\s+)?(.+)$`, 'i');
const HOW_IT_IS_MEASURED = /^(?:(?:firmly|lightly|loosely)\s+)?(?:packed|heaping|heaped|level|scant|sifted|softened|melted|cold|warm|room[- ]temperature|pure)\s+/i;

/** A line with US kitchen wording as a plain amount: { text, note }. The same text when there is nothing to change. */
export function plainWording(line) {
  const text = normalizeName(line.replace(BULLET, ''));
  const noBrackets = normalizeName(text.replace(/\s*\([^)]*\)/g, ' '));
  const sticks = noBrackets.match(STICKS);
  if (sticks) return { text: `${short(count(sticks[1]) / 2)} cup ${sticks[2]}`, note: 'A stick is ½ cup.' };
  const pack = text.match(PACK);
  if (pack && count(pack[1] ?? 1) > 0) return { text: `${short(count(pack[1] ?? 1) * Number(pack[2]))} ${pack[3]} ${pack[4]}`, note: '' };
  const pinch = text.match(PINCH);
  if (pinch) return { text: `${short(count(pinch[1] ?? 1) / 8)} tsp ${pinch[2]}`, note: 'A pinch counts as ⅛ tsp.' };
  // "1 cup (2 sticks) butter", "2 cups berries (about 300 g, frozen)": the note in brackets repeats or explains the amount
  if (noBrackets !== text && parseIngredientLine(text).status === 'check' && parseIngredientLine(text).unit && parseIngredientLine(noBrackets).status === 'ok') return { text: noBrackets, note: '' };
  return { text: line, note: '' };
}

/** "3 cups flour, 1 cup butter, 2 eggs" on one line, as its parts. Only when every part is an amount with a name. */
function splitList(line) {
  const parts = line.split(new RegExp(`[,;]\\s+(?:and\\s+)?(?=(?:${NUMBER})\\s*[a-z])`, 'i'));
  return parts.length > 1 && parts.every((part) => { const read = parseIngredientLine(plainWording(part).text); return read.status === 'ok' && read.name && read.name.split(' ').length <= 6; }) ? parts : [line];
}

/** The first line as "name" and "makes": "Brown sugar cookies, makes 24", "Cookies (24)". */
function splitTitle(line) {
  const text = normalizeName(line.replace(/^#+\s*/, ''));
  const [, title, made] = text.match(/^([^\d]{3,80}?)\s*(?:[,(:–—-]\s*)((?:makes|serves|yields?)\b.+?)\)?$/i) ?? [];
  if (title && readYield(made)) return [`Recipe: ${title}`, made];
  const [, name, number] = text.match(/^([^\d]{3,80}?)\s*\((\d{1,4})\)$/) ?? [];
  return name ? [`Recipe: ${name}`, `Makes ${number}`] : [line];
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const cleanName = (name) => {
  const tidy = tidyIngredientName(name).replace(HOW_IT_IS_MEASURED, '');
  // "2 tsp vanilla" always means the extract
  return /^vanilla$/i.test(tidy) ? 'Vanilla extract' : capital(tidy);
};
const VAGUE_WORDS = /\b(?:to taste|as needed|optional|for (?:dusting|greasing|serving|garnish|frying|sprinkling)(?: the \w+)?|(?:a |some )?(?:handful|splash|drizzle|sprinkle|knob|glug|touch)(?: of)?|some)\b/gi;
// "A splash of vanilla" is not one vanilla
const NO_REAL_AMOUNT = /^(?:small |large |big |good |generous |little )?(?:handfuls?|splash(?:es)?|drizzles?|sprinkles?|knobs?|glugs?|touch|bit)\b/i;

/** The ingredient's name in a line whose amount can't be read: "3 large eggs plus 1 egg yolk" → "Large eggs", "Salt to taste" → "Salt". */
const guessName = (words) => cleanName(words.replace(BULLET, '').replace(VAGUE_WORDS, ' ').split(/\s+(?:plus|and|or|\+)\s+(?=\d)/i)[0].replace(new RegExp(NUMBER, 'g'), ' '));
const rangeNote = (line) => (line.qtyMax != null ? 'We took the higher end.' : '');

/** One line: { words, name, quantity, unit, note } or { words, name, reason } when its amount can't be read. */
export function readLine(words) {
  const { text, note } = plainWording(words);
  const line = parseIngredientLine(text);
  const reason = line.status === 'none' || (!line.unit && NO_REAL_AMOUNT.test(line.name ?? '')) ? 'no_amount' : line.status === 'check' ? (line.name ? 'check' : 'no_name') : line.status === 'ok' ? null : 'no_amount';
  if (reason) return { words, name: guessName(words), reason: UNREAD_REASONS[reason] };
  const used = usedOfLine(line);
  return { words, name: cleanName(used.name), quantity: used.quantity, unit: used.unit, note: note || rangeNote(line) };
}

/** "Buttercream" on its own between two parts of a recipe is a heading, also without a colon. */
function isHeading(line, before, after) {
  return line !== '' && before === '' && after !== '' && !/\d/.test(line) && line.split(' ').length <= 5 && line.search(VAGUE_WORDS) < 0
    && anyGramsPerCup(line) == null && parseIngredientLine(plainWording(line).text).status === 'none' && parseIngredientLine(plainWording(after).text).status === 'ok';
}

/**
 * The pasted text: { name, yieldQty, yieldUnit, lines, leftOut, tooLong }. lines are in the recipe's order, as readLine gives them.
 * leftOut counts the steps and headings that aren't ingredients.
 */
export function readPasted(input) {
  const source = String(input ?? '').slice(0, MAX_PASTE).replace(/\r\n?/g, '\n').split('\n').map((line) => line.trim());
  const first = source.findIndex(Boolean);
  const notes = new Map();
  const originals = new Map();
  const lines = source.flatMap((line, index) => (index === first ? splitTitle(line) : isHeading(line, source[index - 1], source[index + 1] ?? '') ? [`${line}:`] : [line]).flatMap(splitList)).map((line) => {
    const { text, note } = plainWording(line);
    originals.set(text.replace(BULLET, ''), line.replace(BULLET, ''));
    if (note) notes.set(text, note);
    return text;
  });
  const recipe = readRecipe(lines.join('\n'));
  let { name } = recipe;
  const wordsOf = (text) => originals.get(text.replace(BULLET, '')) ?? text;
  const read = recipe.items.flatMap((item) => {
    if (item.reason === 'name' && !name && !anyGramsPerCup(item.text)) {
      // A first line without an amount is the dish, unless it is something people cook with
      name = item.text;
      return [];
    }
    if (item.reason) {
      const words = wordsOf(item.text);
      return [{ words, name: guessName(words), reason: UNREAD_REASONS[item.reason] }];
    }
    const used = usedOfLine(item);
    return [{ words: wordsOf(item.raw), name: cleanName(used.name), quantity: used.quantity, unit: used.unit, note: notes.get(item.raw) ?? rangeNote(item) }];
  });
  return { name: capital(name), yieldQty: recipe.yieldQty, yieldUnit: recipe.yieldUnit, lines: read, leftOut: recipe.leftOut.length, tooLong: recipe.tooLong || String(input ?? '').length > MAX_PASTE };
}

/** The normal reading isn't enough: nothing was found, or more lines failed than were read. */
export function needsAi({ lines }) {
  const read = lines.filter((line) => !line.reason).length;
  return read === 0 || lines.length - read > read;
}

const flat = (text) => normalizeName(String(text ?? '').replace(new RegExp(`(\\d)([${GLYPH}])`, 'g'), '$1 $2')).toLowerCase();

/**
 * The AI's answer { name, makes, ingredients: [{ amount, name }] }, read like a pasted recipe. It only splits the text:
 * an amount that isn't in the text is taken off, so the person fills it in, and an ingredient that isn't there is left out.
 */
export function readAiAnswer(answer, source) {
  const text = ` ${flat(source)} `;
  const isThere = (part) => part !== '' && text.includes(flat(part));
  const lines = (Array.isArray(answer?.ingredients) ? answer.ingredients : []).flatMap((entry) => {
    const name = normalizeName(entry?.name).slice(0, 80);
    const known = flat(name).split(/[^\p{L}]+/u).filter((word) => word.length > 2);
    if (!known.length || !known.some((word) => text.includes(word))) return [];
    const amount = normalizeName(entry?.amount).slice(0, 40);
    return [isThere(amount) && /[\p{L}\d½⅓⅔¼¾⅛]/u.test(amount) ? `${amount} ${name}` : name];
  });
  const makes = isThere(normalizeName(answer?.makes)) ? normalizeName(answer.makes) : '';
  const read = lines.map(readLine);
  const made = makes ? readYield(/^\D*(?:makes|serves|yields?)\b/i.test(makes) ? makes : `Makes ${makes}`) : null;
  return { name: isThere(normalizeName(answer?.name)) ? normalizeName(answer.name).slice(0, 80) : '', yieldQty: made?.qty ? String(made.qty) : '', yieldUnit: made?.unit ?? null, lines: read, leftOut: 0, tooLong: false };
}

/**
 * Rows for the dish form. Something the Library certainly has brings its price; the same ingredient on two lines (cake and frosting) is
 * added up when the units allow it. pasted: the person's own words, shown on the card.
 */
export function pastedRows(lines, library, unitSystem) {
  const rows = [];
  for (const line of lines) {
    const match = sureLibraryMatch(line.name, library);
    const name = match?.name ?? line.name;
    const twin = line.reason ? null : rows.find((row) => nameKey(row.name) === nameKey(name) && row.quantity != null && convertQuantity(line.quantity, line.unit, row.useUnit) != null);
    if (twin) {
      twin.quantity += convertQuantity(line.quantity, line.unit, twin.useUnit);
      twin.useQty = usedQuantity(twin.quantity, twin.useUnit);
      twin.pasted = `${twin.pasted} + ${line.words}`;
      continue;
    }
    const [buyUnit, useUnit] = startUnits(unitSystem);
    const start = line.reason ? { name, buyPrice: '', buyQty: '1', buyUnit, useUnit, wastePercent: '' } : dishRow({ name, qty: line.quantity, unit: line.unit }, { unitSystem });
    const row = {
      ...start, ...(match ? libraryRowFields(match) : {}), quantity: line.quantity ?? null, pasted: line.words,
      useQty: line.reason ? '' : usedQuantity(line.quantity, line.unit),
    };
    // Counted in the recipe and weighed in the shop, or the other way round: she picks the unit, the card says why
    if (match && !line.reason && !unitCanStay(row, row.buyUnit) && line.unit !== row.useUnit) row.useUnit = line.unit;
    rows.push(row);
  }
  return rows.map(({ quantity, ...row }) => row);
}
