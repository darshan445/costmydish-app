/**
 * Ingredient names and amounts: comparing names, matching them to the Library, and what a cup or spoon weighs.
 */
import { ingredientLineCost, NAME_MAX_LENGTH, UNIT_OPTIONS, unitFamily } from './food-cost.js';
import { nameKey, normalizeName } from './library-match.js';
import { SPOON_NAMES, WEIGHT_NAMES, cupWeight, decimalQuantity, kitchenFraction, parseQuantity } from './recipe-scale.js';
import { USUAL_WEIGHTS } from './usual-weights.js';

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

/** The same with USDA's cup weights for everyday foods we have no chart for: vanilla, garlic, tomatoes. */
export const anyGramsPerCup = (name) => gramsPerCup(name) ?? (USUAL_WEIGHTS[plainName(name)]?.[0] || null);

const SIZE_IN_NAME = /\b(extra large|extra small|jumbo|large|medium|small)\b/i;
/** Grams of one egg, banana or garlic clove (USDA), or null. A size in the name counts. */
export function gramsOfOne(name) {
  const [, one, sizes] = USUAL_WEIGHTS[plainName(name)] ?? [];
  return sizes?.[String(name).match(SIZE_IN_NAME)?.[1].toLowerCase()] ?? (one || null);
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
  const cup = anyGramsPerCup(name);
  if (!cup || !(quantity > 0)) return null;
  if (from === 'volume' && to === 'weight') return { useQty: numberText(quantity * CUP_SHARE[useUnit] * cup), useUnit: 'g' };
  if (from === 'weight' && to === 'volume') return { useQty: numberText((quantity * GRAMS[useUnit] * 240) / cup), useUnit: 'ml' };
  return null;
}

/** { weight, unit, estimated } of a used amount, or null when we don't know what it weighs (a can). */
export function usedWeight(name, quantity, unit) {
  const family = unitFamily(unit);
  if (!(quantity > 0)) return null;
  if (family === 'weight') return { weight: String(Number(Number(quantity).toFixed(3))), unit, estimated: false };
  if (family === 'volume') {
    const converted = convertUse(name, quantity, unit, 'g');
    return converted ? { weight: converted.useQty, unit: 'g', estimated: true } : null;
  }
  const one = family === 'count' ? gramsOfOne(name) : null;
  return one ? { weight: numberText(quantity * (unit === 'dozen' ? 12 : 1) * one), unit: 'g', estimated: true } : null;
}

// ---- A row of the dish form ----

const isWeightAndVolume = (a, b) => [a, b].sort().join() === 'volume,weight';
const familyUnits = (family) => UNIT_OPTIONS.find((group) => group.group.toLowerCase() === family);

/** Units to choose for the used amount. What is bought by weight can be used in cups and spoons, and the other way round. */
export function usedUnitOptions(buyUnit) {
  const family = unitFamily(buyUnit);
  if (family === 'weight') return [familyUnits('weight'), familyUnits('volume')];
  if (family === 'volume') return [familyUnits('volume'), familyUnits('weight')];
  return null;
}

/** Can the used unit stay when the pack is bought in this unit? Also before there is an amount: salt stays in teaspoons when its pack is in ounces. */
export const unitCanStay = (row, buyUnit) => unitFamily(row.useUnit) === unitFamily(buyUnit)
  || (isWeightAndVolume(unitFamily(row.useUnit), unitFamily(buyUnit)) && anyGramsPerCup(row.name) != null);

const isFraction = (text) => Number.isNaN(Number(text)) && !Number.isNaN(parseQuantity(text));
/** The row with "1 1/2" as "1.5", for the maths. The same row when there is no fraction in it. */
const decimalRow = (row) => (isFraction(row.buyQty) || isFraction(row.useQty) ? { ...row, buyQty: decimalQuantity(row.buyQty), useQty: decimalQuantity(row.useQty) } : row);

/**
 * The row as it is saved: the used amount in the pack's kind of unit, because the mobile app can't compare a cup with a kilo.
 * The same row when there is nothing to convert, null when we don't know what a cup of it weighs.
 */
export function savedRow(typed) {
  const row = decimalRow(typed);
  if (!isWeightAndVolume(unitFamily(row.useUnit), unitFamily(row.buyUnit))) return row;
  if (!(parseQuantity(row.useQty) > 0)) return row;
  const use = convertUse(row.name, row.useQty, row.useUnit, row.buyUnit);
  return use && { ...row, ...use };
}

/** ingredientLineCost for a named row, cups and spoons included. converted: { quantity, unit } when the amount was turned into grams or ml. */
export function rowCost(typed) {
  const row = decimalRow(typed);
  const saved = savedRow(row);
  if (saved === row) {
    // Not typed yet: no reason to complain about the units
    return isWeightAndVolume(unitFamily(row.useUnit), unitFamily(row.buyUnit)) ? { cost: null, error: null } : ingredientLineCost(row);
  }
  if (!saved) {
    const name = normalizeName(row.name);
    const choose = unitFamily(row.buyUnit) === 'weight' ? 'Weigh it and choose g or oz.' : 'Measure it and choose cups or ml.';
    if (row.recipeId) return { cost: null, error: unitFamily(row.buyUnit) === 'weight' ? 'To use cups, enter how many cups one batch makes. Or weigh it and choose g or oz.' : 'To use a weight, enter what one batch weighs. Or measure it in cups.' };
    return { cost: null, error: name ? `We don’t know what a cup of ${name} weighs. ${choose}` : 'Type the ingredient’s name, so we know what a cup of it weighs.' };
  }
  const { cost, error } = ingredientLineCost(saved);
  return { cost, error, converted: { quantity: saved.useQty, unit: saved.useUnit } };
}

// ---- What was typed, next to the converted amount ----

/** "1 1/2 cup" when the amount is saved in another unit than it was typed in, else null. Kept in the notes of the dish's ingredient row. */
export function typedNote(row) {
  const saved = savedRow(row);
  return saved && saved.useUnit !== row.useUnit ? `${String(row.useQty).trim()} ${row.useUnit}` : null;
}

const TYPED_NOTE = /^(\S.*?) (cup|tbsp|tsp|fl_oz|pint|quart|gallon|ml|l|g|kg|oz|lb)$/;
/**
 * The typed amount of a saved row { name, quantity, unit, notes }: { text, quantity, unit }, or null when there is none.
 * Only while it still is the saved amount: the phone app, or another name in the Library, can change what it means.
 */
export function typedAmount({ name, quantity, unit, notes }) {
  const [, text, typedUnit] = String(notes ?? '').match(TYPED_NOTE) ?? [];
  if (!text || !(parseQuantity(text) > 0)) return null;
  const use = convertUse(name, decimalQuantity(text), typedUnit, unit);
  if (!use || use.useUnit !== unit || Math.abs(Number(use.useQty) - Number(quantity)) > Number(quantity) * 0.005) return null;
  return { text, quantity: Number(decimalQuantity(text)), unit: typedUnit };
}

const FRACTION_UNITS = ['cup', 'tbsp', 'tsp', 'fl_oz', 'pint', 'quart', 'gallon', 'oz', 'lb'];
const PLURAL_UNITS = { cup: 'cups', pint: 'pints', quart: 'quarts', gallon: 'gallons', piece: 'pieces', loaf: 'loaves' };
const UNIT_NAMES = { fl_oz: 'fl oz', l: 'L' };

/** The number of a used amount as it is measured: "1½", "¼", "226.8". A fraction only when it is that amount. */
export function usedQuantity(quantity, unit) {
  const number = Number(quantity);
  const fraction = FRACTION_UNITS.includes(unit) ? kitchenFraction(number) : null;
  return fraction && Math.abs(fraction.value - number) < 0.001 ? fraction.text : String(Number(number.toFixed(3)));
}

/** "3 cups", "1½ cups", "¼ tsp", "360 g", "2 pieces" */
export const usedText = (quantity, unit) => `${usedQuantity(quantity, unit)} ${(Number(quantity) > 1 && PLURAL_UNITS[unit]) || UNIT_NAMES[unit] || unit}`;

/** Puts a fraction button's glyph behind the whole number that is there: "1" → "1½", "1¼" → "1½", "" → "½". */
export function withFraction(text, glyph) {
  const number = parseQuantity(text);
  const whole = number >= 1 ? Math.floor(number + 1e-9) : '';
  return `${whole}${glyph}`;
}

// ---- Liquids ----

// Sold by the fluid ounce. Tomato sauce, honey and chocolate syrup are sold by weight, so "sauce" and "syrup" alone are not enough
const LIQUID_AT_END = /\b(milk|buttermilk|half (and|&) half|(heavy|whipping|light|coffee|double|single) cream|creamer|oil|water|vinegar|juice|wine|beer|rum|brandy|whiske?y|bourbon|vodka|liqueur|extract|vanilla|essence|broth|stock|(soy|fish|hot|worcestershire) sauce|(maple|corn|simple|pancake) syrup)( (pure|organic|unsweetened|whole|skim|concentrate))*$/i;
const DRY_OR_CANNED = /\b(powder(ed)?|dry|dried|condensed|in)\b/i;
/** Is a pack of this sold by the fluid ounce? The last word says what it is: "buttermilk pancake mix" is not a liquid. */
export function isLiquid(name) {
  const plain = nameKey(name).replace(/[,(].*$/, '').trim();
  return LIQUID_AT_END.test(plain) && !DRY_OR_CANNED.test(plain);
}

// ---- A recipe line as a dish row ----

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

/** Name, amount and unit a line from the recipe converter uses: the higher end of a range, "each" for things you count. */
export function usedOfLine(line) {
  let { name, unit } = line;
  if (!unit) {
    const counted = name.match(/^(dozen|loaf|loaves)\s+(?:of\s+)?(.+)$/i);
    unit = counted ? (/^dozen/i.test(counted[1]) ? 'dozen' : 'loaf') : 'each';
    if (counted) name = counted[2];
  }
  return { name: tidyIngredientName(name), unit, quantity: line.qtyMax ?? line.qty };
}

/** A used ingredient as a row of the dish form: the pack to buy is suggested, the price is left for the user. */
export function dishRow({ name, qty, unit }, { unitSystem = 'metric' } = {}) {
  const [buyQty, buyUnit] = usualPack(name, qty, unit, unitSystem);
  const used = { useQty: String(Number(qty.toFixed(4))), useUnit: unit };
  // The recipe's own cups stay: the form costs them, and saves the weight beside them.
  // A cup of something we have no weight for: the pack starts in the unit the recipe uses
  return { name, buyPrice: '', ...(convertUse(name, used.useQty, unit, buyUnit) ? { buyQty, buyUnit } : { buyQty: '', buyUnit: unit }), ...used, wastePercent: '' };
}

// Counted in a recipe and bought by the piece; other fruit and vegetables are weighed in the shop
const COUNTED = /^(eggs?|egg (white|yolk)s?|lemons?|limes?|oranges?|avocados?|bananas?)$/i;
const BY_THE_SPOON = /\b(salt|baking (soda|powder)|cream of tartar|yeast|corn ?starch|gelatine?|xanthan gum|espresso powder|zest)\b/i;
const SMALL_LIQUID = /\b(extract|vanilla|essence|food colou?r(ing)?)$/i;
const SPOONED_LIQUID = /\b(vinegar|sauce|rum|brandy|bourbon|whiske?y|vodka|liqueur|(lemon|lime) juice)$/i;

// Sold by the ounce in the US, though a recipe uses cups of them
const OUNCE_PACK = /\b((cream|goat) cheese|sour cream|yogh?urt|chips?|cocoa( powder)?|honey|molasses|nutella|peanut butter|jam|coconut|nuts?|walnuts?|pecans?|almonds?|cashews?|pistachios?|hazelnuts?|raisins?|sprinkles)$/i;
const NUTS = /\b(nuts?|walnuts?|pecans?|almonds?|cashews?|pistachios?|hazelnuts?|raisins?|chips?)$/i;

/** The unit a recipe usually gives this in: salt by the teaspoon, eggs by the piece, milk by the cup. */
function usualUse(name, imperial) {
  const plain = plainName(name);
  if (COUNTED.test(plain)) return 'each';
  if (BY_THE_SPOON.test(plain) || SMALL_LIQUID.test(plain) || SPICE_TSP_GRAMS[plain] || SPICE_TSP_GRAMS[plain.replace(/^ground /, '')]) return 'tsp';
  if (isLiquid(name)) return SPOONED_LIQUID.test(plain) ? 'tbsp' : imperial ? 'cup' : 'ml';
  if (imperial && /\bcheese$/i.test(plain)) return 'oz';
  return imperial ? (gramsPerCup(name) || (NUTS.test(plain) && anyGramsPerCup(name)) ? 'cup' : 'oz') : 'g';
}

/** A size nobody can guess is asked for: flour comes in 2, 5 and 25 lb. A pound of butter or a gallon of milk is filled in. */
const openSize = (name, buyQty, buyUnit) => {
  const plain = plainName(name);
  return (buyUnit === 'lb' && !/^((un)?salted )?butter$/.test(plain)) || buyUnit === 'kg' || (buyUnit === 'l' && !/\bmilk$/.test(plain)) ? '' : buyQty;
};

/** The units a new ingredient starts in, once it has a name: { buyQty, buyUnit, useUnit }. */
export function unitsFor(name, unitSystem) {
  const imperial = unitSystem === 'imperial';
  if (!normalizeName(name)) return { buyQty: '', buyUnit: imperial ? 'lb' : 'kg', useUnit: imperial ? 'oz' : 'g' };
  const useUnit = usualUse(name, imperial);
  const plain = plainName(name);
  if (SMALL_LIQUID.test(plain)) return { buyQty: '', buyUnit: imperial ? 'fl_oz' : 'ml', useUnit };
  if (imperial && OUNCE_PACK.test(plain)) return { buyQty: '', buyUnit: 'oz', useUnit };
  const [buyQty, buyUnit] = usualPack(name, '', useUnit, unitSystem);
  return { buyQty: openSize(name, buyQty, buyUnit), buyUnit, useUnit };
}

/** The unit to start with for something the Library has: the usual one when the Library's pack can be costed in it. */
export function usualUnitIn(name, buyUnit, unitSystem) {
  const usual = usualUse(name, unitSystem === 'imperial');
  const known = unitFamily(usual) === unitFamily(buyUnit) || (isWeightAndVolume(unitFamily(usual), unitFamily(buyUnit)) && anyGramsPerCup(name) != null);
  return known ? usual : null;
}

/** A row from a recipe, with its pack size left open when it is only a guess. */
export const withOpenSize = (row) => ({ ...row, buyQty: openSize(row.name, row.buyQty, row.buyUnit) });

const UNIT_WORDS = { litre: 'l', liter: 'l', gram: 'g', kilogram: 'kg', ounce: 'oz', pound: 'lb', pc: 'piece', pcs: 'piece', ea: 'each', unit: 'each', 'fl oz': 'fl_oz' };
function readUnitWord(text) {
  const word = String(text ?? '').trim().toLowerCase().replace(/\.$/, '');
  return unitFamily(word) ? word : UNIT_WORDS[word] ?? UNIT_WORDS[word.replace(/s$/, '')] ?? word.replace(/s$/, '');
}

/**
 * A row of a costing sheet as a dish row, with the pack and price from the sheet when it has them.
 * null when the amount can't be compared with the pack (cups used, kilos bought, and no weight known).
 */
export function dishRowFromSheet(line, options) {
  const { name, unit, quantity } = usedOfLine(line);
  const buyUnit = readUnitWord(line.buy?.buyUnit);
  if (!unitFamily(buyUnit)) return dishRow({ name, qty: quantity, unit }, options);
  const used = { useQty: String(Number(quantity.toFixed(4))), useUnit: unit };
  return convertUse(name, used.useQty, unit, buyUnit) && { name, buyPrice: line.buy.buyPrice, buyQty: line.buy.buyQty, buyUnit, ...used, wastePercent: line.buy.wastePercent };
}
