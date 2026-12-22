/**
 * Builds lib/server/usda-foods.json from USDA FoodData Central (public domain, CC0 1.0).
 *
 *   1. Download from https://fdc.nal.usda.gov/download-datasets into a folder outside this repo:
 *      SR Legacy (CSV, April 2018), unzipped to <folder>/sr, and Foundation Foods (JSON, October 2026), unzipped to <folder>/foundation_json
 *   2. node scripts/usda/build.mjs <folder>
 *
 * SR Legacy comes first because its foods have nearly all label nutrients; Foundation Foods adds foods SR Legacy lacks.
 * A value USDA doesn't give stays null. It is never written as 0.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMMON_FOODS, TRANS_FAT_FROM } from './common-foods.mjs';

const folder = process.argv[2];
if (!folder) throw new Error('Usage: node scripts/usda/build.mjs <folder with the downloads>');

// In the order of the values in the file. The first id a food has is used
const NUTRIENTS = [
  ['calories', [1008, 2048, 2047]], ['fat', [1004]], ['saturated', [1258]], ['trans', [1257]], ['cholesterol', [1253]], ['sodium', [1093]],
  ['carbs', [1005]], ['fiber', [1079, 2033]], ['sugars', [2000, 1063]], ['addedSugars', [1235]], ['protein', [1003]],
  ['vitaminD', [1114]], ['calcium', [1087]], ['iron', [1089]], ['potassium', [1092]],
];
// Left out: baby foods, fast foods, ready meals, restaurant foods, American Indian/Alaska Native foods
const DROP_CATEGORIES = new Set(['3', '21', '22', '24', '25', '26', '27']);
const BRAND = /\b(?!USDA\b|NFS\b|NLEA\b|BBQ\b|UHT\b|DHA\b|ARA\b)[A-Z][A-Z'’&-]{2,}\b/;
const BRAND_NAMES = /\b(Kraft|Keebler|Nabisco|Pillsbury|Archway|Kellogg|Continental Mills|Martha White|Heinz|Campbell|Hormel|Oscar Mayer|Morningstar|Gardenburger|Worthington|Loma Linda|Mission Foods|Interstate Brands|Andrea|George Weston|Artificial Blueberry|Ready Crust|Silk|Vitasoy|Tofutti|House Foods|Pepperidge|Hershey|Mars|Nestle|Tootsie)\b/i;

function csv(path) {
  const text = readFileSync(path, 'utf8');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (char === '"') quoted = false; else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { row.push(cell); cell = ''; } else if (char === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; } else cell += char;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header, ...body] = rows;
  return body.map((values) => Object.fromEntries(header.map((name, index) => [name, values[index]])));
}

const clean = (text) => text.replace(/\s*\(Includes foods for USDA's Food Distribution Program\)/i, '').replace(/\s+/g, ' ').trim();
const tidy = (value) => (value == null || !Number.isFinite(value) || value < 0 ? null : Number(value.toPrecision(4)));

// ---- Read ----

const foods = new Map();
for (const food of csv(join(folder, 'sr/food.csv'))) {
  if (DROP_CATEGORIES.has(food.food_category_id)) continue;
  foods.set(food.fdc_id, { id: Number(food.fdc_id), text: clean(food.description), category: Number(food.food_category_id), amounts: new Map(), portions: [] });
}
for (const { fdc_id: id, nutrient_id: nutrient, amount } of csv(join(folder, 'sr/food_nutrient.csv'))) if (amount !== '') foods.get(id)?.amounts.set(Number(nutrient), Number(amount));
for (const { fdc_id: id, amount, modifier, portion_description: words, gram_weight: grams } of csv(join(folder, 'sr/food_portion.csv'))) {
  foods.get(id)?.portions.push({ count: Number(amount) || 1, label: (modifier || words).trim(), grams: Number(grams) });
}
const categoryIds = new Map(csv(join(folder, 'sr/food_category.csv')).map((row) => [row.description, row.id]));
const jsonFile = readdirSync(join(folder, 'foundation_json')).find((name) => name.endsWith('.json'));
const foundation = new Map();
const known = new Set([...foods.values()].map((food) => food.text.toLowerCase()));
for (const food of JSON.parse(readFileSync(join(folder, 'foundation_json', jsonFile), 'utf8')).FoundationFoods) {
  const text = clean(food.description);
  const category = categoryIds.get(food.foodCategory?.description) ?? '0';
  foundation.set(food.fdcId, new Map(food.foodNutrients.filter((entry) => entry.amount != null).map((entry) => [entry.nutrient.id, entry.amount])));
  if (known.has(text.toLowerCase()) || DROP_CATEGORIES.has(category)) continue;
  foods.set(String(food.fdcId), {
    id: food.fdcId,
    text,
    category: Number(category),
    amounts: foundation.get(food.fdcId),
    portions: (food.foodPortions ?? []).filter((entry) => entry.measureUnit?.name !== 'RACC').map((entry) => ({ count: entry.amount || 1, label: [entry.measureUnit?.name, entry.modifier].filter((word) => word && word !== 'undetermined').join(', '), grams: entry.gramWeight })),
  });
}

const byText = (text) => [...foods.values()].find((entry) => entry.text.toLowerCase() === text.toLowerCase());
const TRANS = 1257;
for (const [text, from] of TRANS_FAT_FROM) {
  const food = byText(text);
  const value = (typeof from === 'number' ? foundation.get(from) : byText(from)?.amounts)?.get(TRANS);
  if (!food || value == null) throw new Error(`No trans fat to take over: ${text}`);
  if (!food.amounts.has(TRANS)) food.amounts.set(TRANS, value);
}

// ---- Household weights ----

const each = ({ count, grams }) => Number((grams / count).toFixed(2));
const PER_CUP = [[/^cups?\b/i, 1], [/^(tbsp|tablespoons?)\b/i, 16], [/^(tsp|teaspoons?)\b/i, 48], [/^fl oz\b/i, 8]];
/** [grams in a cup, how the cup is filled ("chopped") or ''] */
function cupGrams(all, category) {
  // A cup of whipped cream isn't a cup of cream; cheese is measured shredded, most other food chopped
  const usual = category === 1 ? [/shredded|grated/i, /fluid/i] : [/chopped|diced/i];
  const portions = all.filter((item) => !/\bwhipped$|with pits|\bleaf\b/i.test(item.label));
  for (const [pattern, times] of PER_CUP) {
    const found = portions.filter((item) => pattern.test(item.label));
    const plain = found.find((item) => new RegExp(`${pattern.source}$`, 'i').test(item.label)) ?? usual.map((words) => found.find((item) => words.test(item.label))).find(Boolean) ?? found[0];
    if (plain) return [Number((each(plain) * times).toFixed(1)), plain.label.replace(pattern, '').replace(/^[\s,]+/, '').slice(0, 40)];
  }
  return null;
}
const SIZE = /^(?:(?!extra)\w+ )?(extra large|extra small|jumbo|large|medium|small)\b/i;
const NOT_ONE = /^(cups?|tbsp|tsp|tablespoons?|teaspoons?|fl oz|oz|lb|cubic|pint|quart|gallon|ml|liter|g|serving|nlea|racc|package|container|can|jar|bottle|bag|box|yield)\b|nlea|yield|slice|ring|wedge|strip/i;
function sizeGrams(portions) {
  const sizes = {};
  for (const item of portions) {
    const size = NOT_ONE.test(item.label) ? null : item.label.match(SIZE)?.[1].toLowerCase();
    if (size && !(size in sizes)) sizes[size] = each(item);
  }
  return sizes;
}

// ---- Added sugars ----

const ALL_ADDED = /^(sugars,|syrups,|honey$|molasses$|sweetener, syrup|sweeteners?, .*(sugar|fructose)|candies, (hard|gumdrops|jellybeans|marshmallows))/i;
const SWEETENED = /\bsweetened\b|syrup pack|heavy syrup|light syrup|with sugar|sugar added|candied|chocolate|catsup|jell(y|ies)|jams|preserves|marmalade|cookies|cake/i;
/** 'all': every gram of its sugars is added sugar · 'some': sweetened, so it can be anything up to that · 'none' */
function addedSugars({ text, category }, values) {
  if (ALL_ADDED.test(text)) return 'all';
  if (/unsweetened|without (added )?sugar|not sweetened/i.test(text) && !/, sweetened/i.test(text)) return 'none';
  if (values[8] === 0 || /^(wheat flour|cereals, oats|alcoholic beverage, (wine|dist|beer)|tortillas, .*corn|soup, .*broth)/i.test(text)) return 'none';
  if (SWEETENED.test(text) || [6, 8, 18, 19, 23].includes(category) || (category === 14 && !/coffee|tea|milk|water/i.test(text))) return 'some';
  return 'none';
}

// ---- Write ----

const common = new Map();
for (const [text, name, others = '', one = null] of COMMON_FOODS) {
  const food = byText(text);
  if (!food) throw new Error(`Not in the USDA files: ${text}`);
  if (common.has(food.id)) throw new Error(`Listed twice: ${text}`);
  common.set(food.id, { name, others: others.split(';').map((entry) => entry.trim()).filter(Boolean), one });
}
// "Spices, cinnamon, ground" is easier to read without the shelf it stands on
const plainText = (text) => text.replace(/^(Spices|Nuts|Seeds|Beverages|Candies|Leavening agents|Fish|Crustaceans|Mollusks|Alcoholic beverage|Snacks), /, '').replace(/^./, (letter) => letter.toUpperCase());

const rows = [];
for (const food of foods.values()) {
  const usual = common.get(food.id);
  if (!usual && (BRAND.test(food.text) || BRAND_NAMES.test(food.text))) continue;
  const values = NUTRIENTS.map(([, ids]) => tidy(ids.map((id) => food.amounts.get(id)).find((value) => value != null)));
  const [calories, fat] = values;
  if ([calories, fat, values[6], values[10]].some((value) => value == null)) {
    if (usual) throw new Error(`No calories, fat, carbs or protein: ${food.text}`);
    continue;
  }
  const sizes = sizeGrams(food.portions);
  const row = { i: food.id, n: usual?.name ?? plainText(food.text), t: food.text, c: food.category, v: values };
  const cup = cupGrams(food.portions, food.category);
  if (cup) row.cup = cup;
  const one = usual ? usual.one : sizes.medium ?? null;
  if (one) row.one = one;
  if (Object.keys(sizes).length) row.s = sizes;
  const added = addedSugars(food, values);
  if (added !== 'none') row.a = added;
  if (usual) row.k = usual.others;
  rows.push(row);
}
rows.sort((a, b) => Number(Boolean(b.k)) - Number(Boolean(a.k)) || a.i - b.i);
const out = fileURLToPath(new URL('../../lib/server/usda-foods.json', import.meta.url));
writeFileSync(out, `{"source":"U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. fdc.nal.usda.gov","licence":"CC0 1.0 (public domain)","releases":["SR Legacy, April 2018","Foundation Foods, October 2026"],"nutrients":${JSON.stringify(NUTRIENTS.map(([name]) => name))},"foods":[\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]}\n`);
console.log(`${rows.length} foods, ${common.size} of them everyday ingredients`);
