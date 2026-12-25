/**
 * A recipe pasted as text, as rows for the dish form. The reading is lib/recipe-text.js, with the wording of US recipes put into plain
 * amounts first (sticks, "1 (8 oz) package", a pinch). Nothing is guessed or dropped: a line that can't be read keeps its own words.
 * She can write anything. The AI is asked when this can't read all of it, and only to split the text: every amount it returns has to be in
 * the text, next to its ingredient.
 */
import { anyGramsPerCup, dishRow, plainName, sureLibraryMatch, tidyIngredientName, unitCanStay, unitsFor, usedOfLine, usedQuantity, withOpenSize } from './dish-rows.js';
import { convertQuantity } from './food-cost.js';
import { libraryRowFields, nameKey, normalizeName } from './library-match.js';
import { decimalQuantity, parseIngredientLine, parseQuantity } from './recipe-scale.js';
import { UNREAD_REASONS, readRecipe, readYield } from './recipe-text.js';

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

const MEASURE = '(?=(?:cups?|tea|table|tsps?|tbsps?|pounds?|lbs?|ounces?|oz|pints?|quarts?|gallons?|sticks?|dozen|kilos?|kg|lit)\\b|teaspoons?|tablespoons?)';
const SHARES = { half: '1/2', quarter: '1/4', fourth: '1/4', third: '1/3', eighth: '1/8', 'three quarter': '3/4', 'three fourth': '3/4', 'two third': '2/3' };
const SHARE = 'three[- ](?:quarter|fourth)s?|two[- ]thirds?|half|quarter|fourth|third|eighth';
const WHOLE_NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const share = (word) => SHARES[word.toLowerCase().replace('-', ' ').replace(/s$/, '')];

/** Amounts as people say them, in digits: "two and a half cups" → "2 1/2 cups", "three quarters of a cup" → "3/4 cup". */
export function spokenAmounts(text) {
  return String(text ?? '')
    .replace(new RegExp(`\\b(${WHOLE_NUMBERS.join('|')}|an?|\\d+)\\s+and\\s+(?:an?\\s+|one\\s+)?(${SHARE})\\s+(?:of\\s+)?(?:an?\\s+)?`, 'gi'), (all, whole, part) => `${/^an?$/i.test(whole) ? 1 : WHOLE_NUMBERS.indexOf(whole.toLowerCase()) + 1 || whole} ${share(part)} `)
    // "a cup and a half of milk", "a cup and three quarters", but not "one egg and a half cup of milk"
    .replace(new RegExp(`\\b(${WHOLE_NUMBERS.join('|')}|an?|\\d+)\\s+(?:(\\w+)\\s+and\\s+an?|(cups?|teaspoons?|tablespoons?|pounds?|sticks?)\\s+and)\\s+(${SHARE})\\b(?!\\s+(?:of\\s+)?(?:an?\\s+)?${MEASURE})`, 'gi'), (all, whole, unit, measure, part) => `${/^an?$/i.test(whole) ? 1 : WHOLE_NUMBERS.indexOf(whole.toLowerCase()) + 1 || whole} ${share(part)} ${unit ?? measure}`)
    .replace(new RegExp(`\\b(?:an?\\s+|one\\s+)?(${SHARE})\\s+(?:of\\s+)?(?:an?\\s+)?${MEASURE}`, 'gi'), (all, part) => `${share(part)} `)
    .replace(/\ba couple (?:of )?/gi, '2 ')
    .replace(/^(eleven)\b/i, '11');
}

/** A line with US kitchen wording as a plain amount: { text, note }. The same text when there is nothing to change. */
export function plainWording(written) {
  const line = spokenAmounts(written);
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
const VAGUE_WORDS = /\b(?:to taste|as needed|optional|for (?:dusting|greasing|serving|garnish|frying|sprinkling)(?: the \w+)?|(?:a |some )?(?:(?:little |tiny )?bit|handful|splash|drizzle|sprinkle|knob|glug|touch|dusting)(?: of)?|a (?:little|few)|lots of|plenty of|some)\b/gi;
// "A splash of vanilla" is not one vanilla
const NO_REAL_AMOUNT = /^(?:small |large |big |good |generous |little )?(?:handfuls?|splash(?:es)?|drizzles?|sprinkles?|knobs?|glugs?|touch|bit|little|few)\b/i;

/** The ingredient's name in a line whose amount can't be read: "3 large eggs plus 1 egg yolk" → "Large eggs", "Salt to taste" → "Salt". */
const guessName = (words) => cleanName(words.replace(BULLET, '').replace(VAGUE_WORDS, ' ').split(/\s+(?:plus|and|or|\+)\s+(?=\d)/i)[0].replace(new RegExp(NUMBER, 'g'), ' '));
const rangeNote = (line) => (line.qtyMax != null ? 'We took the higher end.' : '');

/** One line: { words, name, quantity, unit, note } or { words, name, reason } when its amount can't be read. */
export function readLine(words) {
  // The name of a cream, not half of something
  if (/^\W*half\s*(?:and|&|-)\s*half\b/i.test(words)) return { words, name: 'Half and half', reason: UNREAD_REASONS.no_amount };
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
  return { name: capital(name), yieldQty: recipe.yieldQty, yieldUnit: recipe.yieldUnit, lines: read, leftOut: recipe.leftOut.length, prose: recipe.leftOut.filter((entry) => entry.kind === 'other').map((entry) => entry.text), tooLong: recipe.tooLong || String(input ?? '').length > MAX_PASTE };
}

const HAS_AMOUNT = new RegExp(`${NUMBER}|\\b(?:${WHOLE_NUMBERS.join('|')}|an?|${SHARE})\\s+(?:${SHARE}|cups?|teaspoons?|tablespoons?|tsps?|tbsps?|sticks?|pounds?|lbs?|ounces?|oz|dozen|eggs?|cans?)\\b`, 'i');
/** The same with a kitchen measure, so "Prep time: 15 min" in a line of prose isn't one. */
const HAS_MEASURE = new RegExp(`(?:${NUMBER}|\\b(?:${WHOLE_NUMBERS.join('|')}|an?|${SHARE}))\\s*(?:(?:and\\s+an?|an?|of|of\\s+an?)\\s+)?(?:(?:${SHARE})\\s+)?(?:cups?|teaspoons?|tablespoons?|tsps?|tbsps?|sticks?|pounds?|lbs?|ounces?|oz|grams?|g|kg|ml|pints?|quarts?|eggs?|cans?)\\b`, 'i');
const isRead = (line) => !line.reason;

/** Only the name of a dish, like "Chocolate chip cookies": nothing to read yet, but Suggest ingredients can start from it. */
export function onlyAName(normal, text) {
  const written = String(text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
  return written.length === 1 && normal.lines.length === 0 && normal.name !== '' && !/[,;]/.test(written[0]) && written[0].split(/\s+/).length <= 7 ? normal.name : '';
}

/**
 * Is there more in the text than the normal reading found? A line without any amount ("salt to taste") isn't a reason: the AI has no
 * amount for it either, so she is asked.
 */
export function needsAi(normal, text = '') {
  const read = normal.lines.filter(isRead).length;
  const open = normal.lines.filter((line) => !isRead(line));
  if (read === 0 || open.length > read) return true;
  if (open.some((line) => line.reason !== UNREAD_REASONS.yield && HAS_AMOUNT.test(line.words))) return true;
  if ((normal.prose ?? []).some((line) => HAS_MEASURE.test(line))) return true;
  // Two recipes in one text
  const written = String(text).split('\n').map((line) => line.trim());
  return written.filter((line) => /^(the )?ingredients?( list)?\s*:?$/i.test(line)).length > 1 || written.filter((line) => readYield(line)).length > 1;
}

const flat = (text) => normalizeName(String(text ?? '').replace(new RegExp(`(\\d)([${GLYPH}])`, 'g'), '$1 $2')).toLowerCase();

const UNIT_WORDS = [
  ['tsp', 'teaspoons?|tsps?'], ['tbsp', 'tablespoons?|tbsps?|tbs|tblsps?'], ['cup', 'cups?'], ['oz', 'ounces?|oz'], ['lb', 'pounds?|lbs?'], ['kg', 'kilograms?|kilos?|kgs?'], ['g', 'grams?|g'],
  ['ml', 'millilit(?:er|re)s?|mls?'], ['l', 'lit(?:er|re)s?|l'], ['pint', 'pints?'], ['quart', 'quarts?|qts?'], ['gallon', 'gallons?'], ['stick', 'sticks?'], ['dozen', 'dozens?'], ['pinch', 'pinch(?:es)?'],
  ['dash', 'dash(?:es)?'], ['can', 'cans?'], ['jar', 'jars?'], ['bag', 'bags?'], ['box', 'box(?:es)?'], ['package', 'packages?|pkgs?|packs?|packets?'], ['clove', 'cloves?'], ['slice', 'slices?'],
];
const UNIT = UNIT_WORDS.map(([unit]) => unit).join('|');
const HOW_FULL = new RegExp(`\\b(?:heaping|heaped|level|scant|generous|good|big|(?:firmly |lightly )?packed)\\s+(?=(?:${UNIT})\\b)`, 'g');

/**
 * A text with every amount written one way, so "two and a half cups", "2 ½ cups" and "2.5 cup" are the same words. Only the writing
 * changes, never the amount. This is how an amount of the AI is looked up in her text.
 */
function sameWay(text) {
  let line = flat(spokenAmounts(flat(text)));
  for (const [unit, words] of UNIT_WORDS) line = line.replace(new RegExp(`(^|[^\\p{L}])(?:${words})(?!\\p{L})\\.?`, 'gu'), `$1 ${unit} `);
  return ` ${normalizeName(line.replace(HOW_FULL, ''))} `
    .replace(new RegExp(`(?<![\\p{L}\\d])(${WHOLE_NUMBERS.join('|')})(?![\\p{L}])`, 'gu'), (word) => WHOLE_NUMBERS.indexOf(word) + 1)
    .replace(new RegExp(`(?<!\\p{L})an? (?=(?:${UNIT}) )`, 'gu'), '1 ')
    .replace(new RegExp(`(?<![\\d./])(?:${NUMBER})(?![\\d/])`, 'g'), (number) => short(parseQuantity(number)))
    .replace(/\s+/g, ' ');
}
const nameWords = (name) => flat(name).split(/[^\p{L}]+/u).filter((word) => word.length > 2);
/** The words that tell the ingredient, without "sticks of" or "cups of" in front of it. */
const ownWords = (name) => {
  const words = nameWords(sameWay(name));
  const own = words.filter((word) => !new RegExp(`^(?:${UNIT})$`).test(word));
  return own.length ? own : words;
};
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const amountIn = (amount) => new RegExp(`(?<![\\p{L}\\d./])${escaped(amount)}(?!\\.?[\\p{L}\\d/])`, 'gu');
const SENTENCE_END = /[;\n]|\.(?!\d)/;

/**
 * Does this amount stand with this ingredient? The first ingredient named within a few words after the amount owns it ("3 cups of bread
 * flour"). An amount with nothing behind it belongs to the one just before it ("flour 3 cups, sugar 1 cup"). others: the words of the
 * text's other ingredients. Returns the amount, with the unit from the text when the AI left it off ("2" for "2 cups flour"), or ''.
 */
function amountOfHers(text, amount, name, words, others) {
  const places = (piece, list) => list.flatMap((word) => [...piece.matchAll(new RegExp(`(?<!\\p{L})${escaped(word)}`, 'gu'))].map((found) => found.index)).sort((a, b) => a - b);
  let found = '';
  for (const match of text.matchAll(amountIn(amount))) {
    const rest = text.slice(match.index + match[0].length);
    const after = rest.split(SENTENCE_END)[0].split(/\s+/).slice(0, 8).join(' ');
    const last = /^\s*(?:[,;.)]|and\b|$)/.test(rest);
    const [mine = Infinity] = places(after, words);
    const [theirs = Infinity] = places(after, others);
    const [unit = ''] = /\p{L}/u.test(amount) ? [] : after.trim().match(new RegExp(`^(?:${UNIT})(?!\\p{L})`, 'u')) ?? [];
    if (unit && !sameWay(name).startsWith(` ${unit} `)) {
      // "2 cups flour" when only "2" was given. In "butter (2 sticks), eggs - 2" the sticks aren't eggs, so a bare 2 goes first.
      if (mine < theirs && !/[,)]/.test(after.slice(0, mine))) found ||= `${amount} ${unit}`;
      continue;
    }
    if (!last && mine < Infinity && mine <= theirs) return amount;
    const before = text.slice(0, match.index).split(SENTENCE_END).at(-1).split(/\s+/).slice(-6).join(' ');
    if ((last || theirs === Infinity) && (places(before, words).at(-1) ?? -1) >= 0 && places(before, words).at(-1) >= (places(before, others).at(-1) ?? -1)) return amount;
  }
  return found;
}

const STARTS_AMOUNT = new RegExp(`^(?:[(]?[\\d.${GLYPH}]|(?:${WHOLE_NUMBERS.join('|')}|an?|${SHARE}|three|two)$)`, 'i');
/** Her own words for an amount with its ingredient: "two and a half cups of flour". '' when they stand some other way. */
function herWords(source, amount, words) {
  const pieces = String(source ?? '').split(/\s+/).filter(Boolean);
  for (let start = 0; start < pieces.length; start += 1) {
    if (!STARTS_AMOUNT.test(pieces[start])) continue;
    for (let end = start + 2; end <= Math.min(start + 12, pieces.length); end += 1) {
      const piece = pieces.slice(start, end).join(' ');
      const same = sameWay(piece);
      if (same.startsWith(` ${amount} `) && words.every((word) => same.includes(word))) return piece.replace(/[,;.:)]+$/, '');
      if (SENTENCE_END.test(pieces[end - 1].slice(-1)) && !/^\p{L}{1,4}\.$/u.test(pieces[end - 1])) break;
    }
  }
  return '';
}

/**
 * One recipe of the AI's answer, { name, makes, ingredients: [{ amount, name }] }, read like a pasted recipe. It only splits the text:
 * an amount that isn't in the text with that ingredient is taken off, so she fills it in, and an ingredient that isn't there is left out.
 */
export function readAiAnswer(answer, source) {
  const text = ` ${flat(source)} `;
  const amounts = sameWay(source);
  const isThere = (part) => part !== '' && text.includes(flat(part));
  const entries = (Array.isArray(answer?.ingredients) ? answer.ingredients : []).flatMap((entry) => {
    const name = normalizeName(entry?.name).slice(0, 80);
    const words = nameWords(name);
    return words.length && words.some((word) => text.includes(word)) ? [{ name, words: ownWords(name), amount: normalizeName(entry?.amount).slice(0, 40) }] : [];
  });
  const lines = entries.map(({ name, words, amount }) => {
    const others = entries.flatMap((entry) => entry.words).filter((word) => !words.includes(word));
    const wanted = sameWay(amount).trim();
    // "an" egg, "a" lemon: only right in front of the ingredient, so "a bit of butter" isn't one butter
    const article = /^(?:1|an?)$/.test(wanted) && words.some((word) => new RegExp(`(?<!\\p{L})an? ${escaped(word)}`, 'u').test(amounts)) ? '1' : '';
    const given = /[\p{L}\d]/u.test(wanted) && !/^an?$/.test(wanted) ? amountOfHers(amounts, wanted, name, words, others) : '';
    const real = given || article;
    const line = readLine(real ? `${real} ${name}` : name);
    return { ...line, words: (given && herWords(source, given, words)) || (real ? `${amount} ${name}` : name), amount: real, given: words };
  });
  const makes = isThere(normalizeName(answer?.makes)) ? normalizeName(answer.makes) : '';
  const made = makes ? readYield(/^\D*(?:makes|serves|yields?)\b/i.test(makes) ? makes : `Makes ${makes}`) : null;
  return { name: isThere(normalizeName(answer?.name)) ? capital(normalizeName(answer.name).slice(0, 80)) : '', yieldQty: made?.qty ? String(made.qty) : '', yieldUnit: made?.unit ?? null, lines, leftOut: 0, prose: [], tooLong: false };
}

/** The whole answer: { kind: 'recipe' | 'dish_name' | 'receipt' | 'other', dish, recipes }. Without a usable ingredient it is not a recipe. */
export function readAiRecipes(answer, source) {
  const recipes = (Array.isArray(answer?.recipes) ? answer.recipes : []).map((recipe) => readAiAnswer(recipe, source)).filter((recipe) => recipe.lines.length);
  if (recipes.length) return { kind: 'recipe', dish: '', recipes };
  const dish = normalizeName(answer?.dish).slice(0, 80);
  const known = nameWords(dish);
  if (answer?.kind === 'dish_name' && known.length && known.every((word) => flat(source).includes(word.slice(0, 4)))) return { kind: 'dish_name', dish: capital(dish), recipes: [] };
  return { kind: answer?.kind === 'receipt' ? 'receipt' : 'other', dish: '', recipes: [] };
}

/** The recipe with the sentences that seem to hold another ingredient, for her to look at. */
function withOpenProse(recipe, prose) {
  if (recipe.lines.length === 0) return recipe;
  const open = prose.filter((words) => HAS_MEASURE.test(words));
  return { ...recipe, leftOut: recipe.leftOut - open.length, lines: [...recipe.lines, ...open.map((words) => ({ words, name: words.slice(0, 60), reason: 'Is there another ingredient in here? Write only that, like “2 tbsp butter”, or skip it.' }))] };
}

/**
 * The normal reading with the AI's help. When most of it was read, only the lines that weren't are taken from the AI, so a line she wrote
 * clearly never changes. When little was read, the AI's reading is used. A sentence with an amount that nobody took is shown, not dropped.
 */
export function bestReading(normal, ai) {
  if (!ai?.lines.length) return withOpenProse(normal, normal.prose ?? []);
  const read = normal.lines.filter(isRead);
  const keep = { name: normal.name || ai.name, yieldQty: normal.yieldQty || ai.yieldQty, yieldUnit: normal.yieldUnit ?? ai.yieldUnit };
  if (read.length === 0 || normal.lines.length - read.length > read.length) return { ...ai, name: ai.name || normal.name, yieldQty: ai.yieldQty || normal.yieldQty, yieldUnit: ai.yieldUnit ?? normal.yieldUnit };
  const inText = (words, line) => isRead(line) && line.amount !== '' && sameWay(words).search(amountIn(line.amount)) >= 0 && line.given.some((word) => sameWay(words).includes(word));
  const used = new Set();
  const take = (words) => ai.lines.filter((line) => !used.has(line) && inText(words, line)).map((line) => { used.add(line); return { ...line, words }; });
  const lines = normal.lines.flatMap((line) => {
    if (isRead(line)) return [line];
    const found = take(line.words);
    return found.length ? found : [line];
  });
  const names = new Set(lines.map((line) => plainName(line.name)));
  let leftOut = normal.leftOut;
  const open = [];
  const more = (normal.prose ?? []).flatMap((words) => {
    const found = take(words);
    if (found.length) leftOut -= 1;
    else open.push(words);
    return found.filter((line) => !names.has(plainName(line.name)));
  });
  return withOpenProse({ ...normal, ...keep, leftOut, lines: [...lines, ...more] }, open);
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
    const start = line.reason ? { name, buyPrice: '', ...unitsFor(name, unitSystem), wastePercent: '' } : withOpenSize(dishRow({ name, qty: line.quantity, unit: line.unit }, { unitSystem }));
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
