/**
 * Ingredient rows of the dish editor (all fields are strings, as typed): building one from a recipe line,
 * matching it to the Library, and keeping the used amount right when the pack is bought in another kind of unit.
 */
import {
  UNIT_OPTIONS, compatibleUnitOptions, defaultUsedUnit, ingredientLineCost, NAME_MAX_LENGTH, positiveNumberError, priceError, typedError, unitFamily, wastePercentError,
} from './food-cost.js';
import { libraryRowFields, nameKey, normalizeName } from './library-match.js';
import { SPOON_NAMES, WEIGHT_NAMES, cupWeight } from './recipe-scale.js';

const KNOWN_UNITS = new Set(UNIT_OPTIONS.flatMap((group) => group.units.map(([value]) => value)));

// ---- Names ----

const SIZE_WORDS = 'extra|large|medium|small|big|jumbo';
const PREP_WORDS = 'fresh|freshly|ripe|organic|softened|melted|chopped|finely|roughly|coarsely|thinly|sliced|diced|minced|grated|shredded|crushed|peeled|sifted|beaten|cold|warm|cooled|cubed|divided|packed|level|heaping';
// "boneless, skinless chicken breasts": the name comes after the comma
const CUT_WORDS = 'boneless|skinless|bone-in|skin-on|unsalted|salted|unsweetened|lean|raw|cooked|dried|frozen|canned';
const COUNT_PREFIX = /^(?:pcs?|pieces?|ea|each|units?|nos?)\.?\s+(?:of\s+)?(?=\S)/i;
// "3 cloves garlic" reads better, and matches the Library better, as "garlic cloves"
const PART_PREFIX = /^(cloves?|sprigs?|stalks?|leaves|slices?|sticks?|heads?|bunch(?:es)?|cans?|tins?|jars?|packs?|packets?|bags?|bottles?)\s+(?:of\s+)?(.+)$/i;

/** The ingredient's name without how it is prepared: "butter, softened" → "Butter". */
export function tidyIngredientName(text) {
  let name = normalizeName(text).replace(/[;.]+$/, '');
  // "(14 oz) can tomatoes": keep the pack size, after the name
  const size = name.match(/^\(([^)]*)\)\s*(.+)$/) ?? name.match(/^x\s*(\d[\d./]*\s*[a-z]+)\s+(.+)$/i);
  if (size) name = size[2];
  name = name.replace(COUNT_PREFIX, '').replace(/\s*\([^)]*\)\s*$/, '');
  const [head, ...rest] = name.split(',');
  const onlyWords = new RegExp(`^(?:(?:${SIZE_WORDS}|${PREP_WORDS}|${CUT_WORDS})\\s*)+$`, 'i');
  name = onlyWords.test(head.trim()) ? [head, ...rest].join(' ') : head;
  name = normalizeName(name);
  const part = name.match(PART_PREFIX);
  if (part) name = `${part[2]} ${part[1].toLowerCase()}`;
  if (size) name = `${name} (${size[1].trim()})`;
  name = normalizeName(name).slice(0, NAME_MAX_LENGTH);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

const DROP_WORDS = new RegExp(`\\b(?:${SIZE_WORDS}|${PREP_WORDS})\\b`, 'g');
function singular(word) {
  if (/leaves$/.test(word)) return word.replace(/leaves$/, 'leaf');
  if (/ies$/.test(word) && word.length > 4) return word.replace(/ies$/, 'y');
  if (/(oes|sses|shes|ches|xes)$/.test(word)) return word.slice(0, -2);
  return /[^s]s$/.test(word) ? word.slice(0, -1) : word;
}
const words = (text) => text.replace(/[^\p{L}\d%]+/gu, ' ').trim().split(' ').map(singular).join(' ');
/** The name in one form for comparing: no plurals, brackets or punctuation. "Chopped Tomatoes (14 oz)" → "chopped tomato" */
export const wholeName = (name) => words(nameKey(name).replace(/\([^)]*\)/g, ' '));
/** The same without size and preparation words: "tomato" */
export const plainName = (name) => words(nameKey(name).replace(/\([^)]*\)/g, ' ').replace(DROP_WORDS, ' '));
const ALIASES = new Map([...Object.entries(WEIGHT_NAMES), ...Object.entries(SPOON_NAMES).map(([id, names]) => [id.replace('-', ' '), names])]
  .flatMap(([main, names]) => [main, ...names].map((name) => [plainName(name), plainName(main)])));
const canonicalName = (name) => ALIASES.get(plainName(name)) ?? plainName(name);

/**
 * The Library item that is certainly this ingredient: the same name, or one that only differs in plural, size,
 * preparation or an everyday other name (flour / all-purpose flour). "Brown sugar" never matches "Sugar".
 */
export function sureLibraryMatch(name, library) {
  const key = nameKey(name);
  if (!key) return null;
  const exact = (library ?? []).find((item) => nameKey(item.name) === key);
  if (exact) return exact;
  const canonical = canonicalName(name);
  return canonical ? (library ?? []).find((item) => canonicalName(item.name) === canonical) ?? null : null;
}

// ---- Weight of a spoon or cup ----

// Grams in a level teaspoon of dry spices and herbs (USDA FoodData Central household measures)
const SPICE_TSP_GRAMS = {
  cinnamon: 2.6, paprika: 2.3, 'smoked paprika': 2.3, 'black pepper': 2.3, cumin: 2.1, 'chili powder': 2.7, 'garlic powder': 3.1, 'onion powder': 2.4,
  'dried oregano': 1, 'dried thyme': 1, 'dried basil': 0.7, 'dried parsley': 0.5, 'ground ginger': 1.8, turmeric: 3, nutmeg: 2.2, cayenne: 1.8,
  'cayenne pepper': 1.8, 'curry powder': 2, 'ground clove': 2.1, allspice: 1.9,
};

/** Grams in a 240 ml cup of the ingredient, or null when we have no weight for it. */
export function gramsPerCup(name) {
  const known = cupWeight(name) ?? cupWeight(canonicalName(name));
  if (known) return known;
  const plain = plainName(name);
  const tsp = SPICE_TSP_GRAMS[plain] ?? SPICE_TSP_GRAMS[plain.replace(/^ground /, '')];
  return tsp ? tsp * 48 : null;
}

export const CUP_SHARE = { cup: 1, tbsp: 1 / 16, tsp: 1 / 48, fl_oz: 1 / 8, pint: 2, quart: 4, gallon: 16, ml: 1 / 240, l: 1000 / 240 };
const GRAMS = { g: 1, kg: 1000, oz: 28.3495, lb: 453.592 };
const numberText = (value) => String(Number(value.toFixed(value < 10 ? 2 : 1)));

/** The used amount in the pack's kind of unit, or null when that needs a weight we don't have. */
function convertUse(name, useQty, useUnit, buyUnit) {
  const from = unitFamily(useUnit);
  const to = unitFamily(buyUnit);
  if (from === to) return { useQty, useUnit };
  const quantity = Number(useQty);
  const cup = gramsPerCup(name);
  if (!cup || !(quantity > 0)) return null;
  if (from === 'volume' && to === 'weight') return { useQty: numberText(quantity * CUP_SHARE[useUnit] * cup), useUnit: 'g' };
  if (from === 'weight' && to === 'volume') return { useQty: numberText((quantity * GRAMS[useUnit] * 240) / cup), useUnit: 'ml' };
  return null;
}

/** { weight, unit, estimated } of a used amount, or null when we don't know what it weighs (an egg, a can). */
export function usedWeight(name, quantity, unit) {
  const family = unitFamily(unit);
  if (!(quantity > 0)) return null;
  if (family === 'weight') return { weight: String(Number(Number(quantity).toFixed(3))), unit, estimated: false };
  if (family === 'volume') {
    const converted = convertUse(name, quantity, unit, 'g');
    return converted ? { weight: converted.useQty, unit: 'g', estimated: true } : null;
  }
  return null;
}

const EGG = /^(?:(?:large|fresh|free range|whole)\s+)*eggs?$/i;

/** Food label row for a line from readRecipe: { name, weight, unit, sub, used, estimated }. A weight we don't know stays empty. */
export function labelRowFromLine(line) {
  const { name, unit, quantity } = usedOfLine(line);
  const stated = (line.also ?? []).find((entry) => unitFamily(entry.unit) === 'weight');
  // A large egg out of its shell weighs 50 g (King Arthur ingredient weight chart)
  const known = stated ? { weight: String(stated.qtyMax ?? stated.qty), unit: stated.unit, estimated: false }
    : EGG.test(name) && ['each', 'dozen'].includes(unit) ? { weight: numberText(quantity * (unit === 'dozen' ? 600 : 50)), unit: 'g', estimated: true }
      : usedWeight(name, quantity, unit);
  return { name, weight: known?.weight ?? '', unit: known?.unit ?? 'g', sub: '', used: line.raw.trim().slice(0, 80), estimated: Boolean(known?.estimated) };
}

/** Row with a new pack unit. The used amount follows when it can; otherwise it stays as typed and the row asks for it. */
export function withBuyUnit(row, buyUnit) {
  if (unitFamily(buyUnit) === unitFamily(row.useUnit)) return { ...row, buyUnit };
  if (!String(row.useQty).trim()) return { ...row, buyUnit, useUnit: defaultUsedUnit(buyUnit) };
  return { ...row, buyUnit, ...convertUse(row.name, row.useQty, row.useUnit, buyUnit) };
}

/** Row with the Library item's name, price and pack: the user's own price, so no longer an estimate. */
export function withLibraryItem(row, item) {
  const fields = libraryRowFields(item);
  const { priceFrom, ...own } = row;
  return { ...withBuyUnit({ ...own, name: item.name }, fields.buyUnit), ...fields };
}

// ---- A row from a recipe line ----

const LIQUID = /\b(milk|buttermilk|cream|oil|water|syrup|stock|broth|juice|wine|beer|vinegar|sauce|extract|essence|liqueur|rum|brandy|coffee|tea)\b/i;
const NOT_LIQUID = /\b(cream cheese|sour cream|coconut oil|cream of|milk powder|milk chocolate|ice cream)\b/i;

/** Pack to start from for a new ingredient. The size stays empty when there is no usual one (a jar of spice). */
function usualPack(name, useQty, useUnit, unitSystem) {
  const imperial = unitSystem === 'imperial';
  const family = unitFamily(useUnit);
  if (useUnit === 'loaf') return ['1', 'loaf'];
  if (family === 'count') return /\beggs?$/i.test(name) || useUnit === 'dozen' ? ['1', 'dozen'] : ['1', 'each'];
  if (family === 'weight') return ['1', imperial ? 'lb' : 'kg'];
  if (LIQUID.test(name) && !NOT_LIQUID.test(name)) {
    if (/\bmilk$/i.test(name)) return ['1', imperial ? 'gallon' : 'l'];
    return imperial ? ['', 'fl_oz'] : ['1', 'l'];
  }
  // Dry goods measured in cups or spoons are bought by weight, small amounts in small packs
  const grams = Number(convertUse(name, useQty, useUnit, 'g')?.useQty ?? 0);
  if (grams ? grams < 30 : ['tsp', 'tbsp'].includes(useUnit)) return ['', imperial ? 'oz' : 'g'];
  return ['1', imperial ? 'lb' : 'kg'];
}

/** Name, amount and unit a line from readRecipe uses: the higher end of a range, "each" for things you count. */
export function usedOfLine(line) {
  let { name, unit } = line;
  if (!unit) {
    const counted = name.match(/^(dozen|loaf|loaves)\s+(?:of\s+)?(.+)$/i);
    unit = counted ? (/^dozen/i.test(counted[1]) ? 'dozen' : 'loaf') : 'each';
    if (counted) name = counted[2];
  }
  return { name: tidyIngredientName(name), unit, quantity: line.qtyMax ?? line.qty };
}

/**
 * Editor row for a line from readRecipe. `said` keeps the recipe's own words when the row shows something different
 * (cups turned into grams, the higher end of a range, a shorter name), so the user can check it.
 */
export function rowFromLine(line, { library = [], unitSystem = 'metric' } = {}) {
  const { name, unit, quantity } = usedOfLine(line);
  let use = { useQty: String(Number(quantity.toFixed(4))), useUnit: unit };
  const base = { name, buyPrice: '', buyQty: '1', buyUnit: 'kg', wastePercent: '' };

  const item = sureLibraryMatch(name, library);
  const buy = line.buy && KNOWN_UNITS.has(readUnitWord(line.buy.buyUnit)) ? { ...line.buy, buyUnit: readUnitWord(line.buy.buyUnit) } : null;
  let row;
  const fit = (buyUnit) => {
    // "2 cups (240 g) flour" gives the weight itself, which beats our own cup weight
    const second = (line.also ?? []).find((entry) => unitFamily(entry.unit) === unitFamily(buyUnit));
    if (second && unitFamily(use.useUnit) !== unitFamily(buyUnit)) use = { useQty: String(second.qtyMax ?? second.qty), useUnit: second.unit };
  };
  if (item) {
    fit(item.purchase_unit);
    row = withLibraryItem({ ...base, ...use }, item);
  } else if (buy) {
    fit(buy.buyUnit);
    row = withBuyUnit({ ...base, ...use, buyPrice: buy.buyPrice, buyQty: buy.buyQty, wastePercent: buy.wastePercent }, buy.buyUnit);
  } else {
    const weight = (line.also ?? []).find((entry) => unitFamily(entry.unit) === 'weight');
    if (weight && unitFamily(use.useUnit) === 'volume') use = { useQty: String(weight.qtyMax ?? weight.qty), useUnit: weight.unit };
    const [buyQty, buyUnit] = usualPack(name, use.useQty, use.useUnit, unitSystem);
    row = withBuyUnit({ ...base, ...use, buyQty }, buyUnit);
  }
  const changed = row.useUnit !== (line.unit ?? 'each') || line.qtyMax != null || nameKey(line.name) !== nameKey(row.name);
  return { ...row, said: changed ? normalizeName(line.raw).slice(0, 160) : '' };
}

const UNIT_WORDS = { litre: 'l', liter: 'l', gram: 'g', kilogram: 'kg', ounce: 'oz', pound: 'lb', pc: 'piece', pcs: 'piece', ea: 'each', unit: 'each', 'fl oz': 'fl_oz' };
function readUnitWord(text) {
  const word = String(text ?? '').trim().toLowerCase().replace(/\.$/, '');
  return KNOWN_UNITS.has(word) ? word : UNIT_WORDS[word] ?? UNIT_WORDS[word.replace(/s$/, '')] ?? word.replace(/s$/, '');
}

// ---- What a row still needs ----

/** 'done' | 'name' | 'amount' | 'weight' (used by cup, bought by weight, or the other way round) | 'price' | 'fix' (a wrong value) */
export function rowNeeds(row) {
  if (rowErrors(row).some(Boolean)) return 'fix';
  if (!row.name.trim()) return 'name';
  if (!String(row.useQty).trim()) return 'amount';
  if (row.buyUnit && row.useUnit && unitFamily(row.buyUnit) !== unitFamily(row.useUnit)) return 'weight';
  if (!String(row.buyPrice).trim() || !String(row.buyQty).trim() || !row.buyUnit || !row.useUnit) return 'price';
  return ingredientLineCost(row).cost == null ? 'fix' : 'done';
}

function rowErrors(row) {
  const quantity = (value) => positiveNumberError(value, 'quantity');
  return [typedError(priceError, row.buyPrice), typedError(quantity, row.buyQty), typedError(quantity, row.useQty), typedError(wastePercentError, row.wastePercent)];
}

/** Units to offer for the used amount: the pack's kind, plus the current one while it doesn't fit yet. */
function unitsForUse(row) {
  const options = compatibleUnitOptions(row.buyUnit);
  if (!row.useUnit || options.some((group) => group.units.some(([value]) => value === row.useUnit))) return options;
  return [...compatibleUnitOptions(row.useUnit), ...options];
}

export { unitsForUse as useUnitOptions };

// ---- Rows of the dish editor ----

/** Without a price yet, a pack we can't convert to starts in the unit the recipe uses, so the row asks for one thing: the price. */
function easyPack(row) {
  return rowNeeds(row) === 'weight' && !row.buyPrice.trim() ? { ...row, buyQty: '', buyUnit: row.useUnit } : row;
}

/** Row with a new used unit. While there is no price, the pack follows it. */
export function withUseUnit(row, useUnit, unitSystem = 'metric') {
  const next = { ...row, useUnit };
  if (unitFamily(useUnit) === unitFamily(row.buyUnit) || row.buyPrice.trim()) return next;
  const [buyQty, buyUnit] = usualPack(row.name, row.useQty, useUnit, unitSystem);
  return easyPack(unitFamily(buyUnit) === unitFamily(useUnit) ? { ...next, buyQty, buyUnit } : withBuyUnit({ ...next, buyQty }, buyUnit));
}

/** Units to offer for the used amount: every unit while there is no price, then the pack's kind. */
export const usedUnits = (row) => (row.buyPrice.trim() ? unitsForUse(row) : UNIT_OPTIONS);

const VAGUE_WORDS = /\b(?:to taste|as needed|if needed|optional|for (?:dusting|greasing|serving|garnish|frying|sprinkling)(?: the \w+)?)\b|^(?:an? )?(?:(?:small|large|big|good|generous) )?(?:pinch|dash|handful|splash|drizzle|sprinkle)(?:es|s)? of\b|^some\b/gi;

/** Row for a line without a clear amount: the name is there and the amount waits for the user. */
export function rowFromWords(text, { library = [], unitSystem = 'metric' } = {}) {
  const imperial = unitSystem === 'imperial';
  const words = normalizeName(text.replace(/^\s*[-*•·▢☐]\s*/, '').replace(VAGUE_WORDS, ' ').replace(/[(),;]\s*[(),;]*\s*$/, ''));
  const row = { name: tidyIngredientName(words || text), buyPrice: '', buyQty: '1', buyUnit: imperial ? 'lb' : 'kg', useQty: '', useUnit: imperial ? 'oz' : 'g', wastePercent: '', said: '' };
  const item = sureLibraryMatch(row.name, library);
  if (item) return withLibraryItem(row, item);
  if (!LIQUID.test(row.name) || NOT_LIQUID.test(row.name)) return row;
  return { ...row, buyUnit: imperial ? 'fl_oz' : 'l', buyQty: imperial ? '' : '1', useUnit: imperial ? 'fl_oz' : 'ml' };
}

/** Row for any line of a pasted recipe. entry: a parseIngredientLine result; unsure when it held more than one number. */
export function editorRow(line, options) {
  if (line.qty == null) return { ...rowFromWords(line.raw, options), said: normalizeName(line.raw).slice(0, 160) };
  const row = easyPack(rowFromLine({ also: [], buy: null, ...line }, options));
  return line.status === 'check' ? { ...row, said: normalizeName(line.raw).slice(0, 160), ...(row.name ? { unsure: true } : {}) } : row;
}

/** Row with an estimated pack price. Only for an ingredient without a price; it stays marked until the user confirms it. */
export function withEstimate(row, estimate) {
  if (!estimate || row.buyPrice.trim() || !KNOWN_UNITS.has(estimate.pack_unit)) return row;
  const next = { ...withBuyUnit(row, estimate.pack_unit), buyPrice: String(estimate.price), buyQty: String(estimate.pack_size), priceFrom: 'estimate' };
  // An estimate for a pack we can't compare with the recipe helps nobody
  return ['done', 'amount'].includes(rowNeeds(next)) ? next : row;
}

/** Grams of the used amount from a USDA food ({ cup, one } in grams), or null. */
export function weightFromFood(row, food, one = null) {
  const quantity = Number(row.useQty);
  if (!(quantity > 0)) return null;
  if (unitFamily(row.useUnit) === 'volume' && food?.cup) return numberText(quantity * CUP_SHARE[row.useUnit] * food.cup);
  const each = one ?? food?.one;
  return unitFamily(row.useUnit) === 'count' && each ? numberText(quantity * each * (row.useUnit === 'dozen' ? 12 : 1)) : null;
}
