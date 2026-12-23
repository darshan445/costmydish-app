/**
 * Food label maker: ingredient order, allergens, net weight and the label sheets.
 * Rules used (US): ingredients by weight, heaviest first (21 CFR 101.4), "Contains" next to the list
 * (21 USC 343(w)), nine major allergens (21 USC 321(qq)), net weight in ounces and pounds (21 CFR 101.7).
 */
import { layoutOf, NUTRITION_CSS, nutritionLabelHtml } from './nutrition-label.js';
import { esc, escLines, printDocument } from './print-doc.js';

export const ALLERGENS = [
  { id: 'milk', label: 'Milk', words: ['milk', 'butter', 'cream', 'cheese', 'yogurt', 'yoghurt', 'whey', 'casein', 'caseinate', 'ghee', 'buttermilk', 'custard', 'lactose', 'mascarpone', 'ricotta', 'mozzarella', 'parmesan', 'cheddar', 'dulce de leche', 'milk chocolate', 'white chocolate', 'half and half'] },
  { id: 'egg', label: 'Egg', words: ['egg', 'eggs', 'albumen', 'albumin', 'meringue', 'mayonnaise', 'mayo'] },
  { id: 'fish', label: 'Fish', specific: true, words: ['fish', 'anchovy', 'anchovies', 'salmon', 'tuna', 'cod', 'bass', 'flounder', 'tilapia', 'fish sauce', 'worcestershire'] },
  { id: 'shellfish', label: 'Crustacean shellfish', specific: true, words: ['shrimp', 'prawn', 'prawns', 'crab', 'lobster', 'crayfish', 'crawfish'] },
  { id: 'tree-nuts', label: 'Tree nuts', specific: true, words: ['almond', 'almonds', 'pecan', 'pecans', 'walnut', 'walnuts', 'cashew', 'cashews', 'pistachio', 'pistachios', 'hazelnut', 'hazelnuts', 'macadamia', 'macadamias', 'brazil nut', 'brazil nuts', 'pine nut', 'pine nuts', 'praline', 'marzipan', 'nutella', 'tree nuts'] },
  { id: 'wheat', label: 'Wheat', words: ['wheat', 'flour', 'semolina', 'spelt', 'farro', 'durum', 'farina', 'graham', 'breadcrumbs', 'bread crumbs', 'couscous', 'bulgur', 'seitan', 'biscuit', 'cookie', 'cookies', 'pasta'] },
  { id: 'peanut', label: 'Peanut', words: ['peanut', 'peanuts', 'peanut butter', 'groundnut', 'groundnuts'] },
  { id: 'soy', label: 'Soy', words: ['soy', 'soya', 'soybean', 'soybeans', 'tofu', 'edamame', 'miso', 'tempeh', 'tamari', 'soy lecithin'] },
  { id: 'sesame', label: 'Sesame', words: ['sesame', 'tahini', 'halva', 'halvah', 'za’atar', "za'atar"] },
];

// Names that hold an allergen word without the allergen
const NOT_ALLERGEN = [
  /\b(?:peanut|almond|cashew|nut|cocoa|shea|apple|cookie|sunflower seed) butter\b/g,
  /\b(?:coconut|almond|oat|soy|soya|rice|cashew|hemp) (?:milk|cream|yogurt|yoghurt)\b/g,
  /\bcream of tartar\b/g,
  /\bcream soda\b/g,
  /\b(?:rice|corn|almond|coconut|oat|tapioca|potato|cassava|chickpea|buckwheat|sorghum|millet|soy|gluten[- ]free|teff) flour\b/g,
  /\bbuckwheat\b/g,
  /\beggplants?\b/g,
  /\bbutternut\b/g,
  /\brice (?:pasta|noodles)\b/g,
];

const wordPattern = (word) => new RegExp(`(^|[^a-z])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`);

/** Allergen ids that the ingredient text suggests. A prompt for the maker to check, never a guarantee. */
export function suggestAllergens(ingredients) {
  return Object.keys(allergenSources(ingredients));
}

/** Which ingredients suggest each allergen: { milk: ['Butter'], wheat: ['All-purpose flour'] }, in the order of ALLERGENS. */
export function allergenSources(ingredients) {
  const has = ({ id, words }, row) => {
    const full = `${row.name ?? ''} ${row.sub ?? ''}`.toLowerCase();
    // Milk, wheat and egg words are checked after removing look-alikes such as "coconut milk" and "rice flour"
    const text = ['milk', 'wheat', 'egg'].includes(id) ? NOT_ALLERGEN.reduce((value, pattern) => value.replace(pattern, ' '), full) : full;
    return words.some((word) => wordPattern(word).test(text));
  };
  return Object.fromEntries(ALLERGENS.map((item) => [item.id, ingredients.filter((row) => has(item, row)).map((row) => String(row.name ?? '').trim())]).filter(([, names]) => names.length));
}

/** "Contains: Wheat, Milk, Tree nuts (almonds)". details: { 'tree-nuts': 'almonds' }. */
export function containsLine(ids, details = {}) {
  const names = ALLERGENS.filter((item) => ids.includes(item.id)).map((item) => {
    const detail = item.specific ? String(details[item.id] ?? '').trim() : '';
    return detail ? `${item.label} (${detail})` : item.label;
  });
  return names.length ? `Contains: ${names.join(', ')}` : '';
}

export const GRAMS = { g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237 };

/** Rows with a name, heaviest first. Rows without a weight keep their order and go last (`unweighed`). */
export function sortByWeight(rows) {
  return rows
    .filter((row) => String(row.name ?? '').trim())
    .map((row, index) => ({ ...row, index, grams: row.weight > 0 ? row.weight * GRAMS[row.unit] : null }))
    .sort((a, b) => (b.grams ?? -1) - (a.grams ?? -1) || a.index - b.index);
}

/** "Flour (wheat flour, niacin), Sugar, Butter (cream, salt)" */
export function ingredientList(sorted) {
  return sorted.map((row) => {
    const sub = String(row.sub ?? '').trim();
    return sub ? `${row.name.trim()} (${sub})` : row.name.trim();
  }).join(', ');
}

const trim = (value, digits) => String(Number(value.toFixed(digits)));

/** "Net Wt 12 oz (340 g)", or "Net Wt 24 oz (1 lb 8 oz) 680 g" from one pound up. Empty when there's no weight. */
export function netWeightText(weight, unit) {
  if (!(weight > 0)) return '';
  const grams = weight * GRAMS[unit];
  const ounces = grams / GRAMS.oz;
  // Rounded down, so the label never promises more than is in the pack
  const oz = Math.floor(ounces * 10 + 1e-6) / 10;
  const metric = grams >= 1000 ? `${trim(Math.floor(grams + 1e-6) / 1000, 3)} kg` : grams >= 10 ? `${Math.floor(grams + 1e-6)} g` : `${trim(Math.floor(grams * 10 + 1e-6) / 10, 1)} g`;
  if (oz < 16) return `Net Wt ${trim(oz, 1)} oz (${metric})`;
  const pounds = Math.floor(oz / 16 + 1e-6);
  const rest = trim(oz - pounds * 16, 1);
  return `Net Wt ${trim(oz, 1)} oz (${pounds} lb${rest === '0' ? '' : ` ${rest} oz`}) ${metric}`;
}

/** Example home-kitchen wording. Many states set their own exact words, so the box stays editable. */
export const HOME_KITCHEN_EXAMPLE = 'Made in a home kitchen that has not been inspected by the health department.';

/** US Letter label sheets by size: inches. gap = space between labels. */
export const LABEL_SHEETS = [
  { id: '4x3.33', label: '4 × 3⅓ in, 6 per sheet', width: 4, height: 10 / 3, cols: 2, rows: 3, top: 0.5, left: 0.15625, gapX: 0.1875, gapY: 0 },
  { id: '4x2', label: '4 × 2 in, 10 per sheet', width: 4, height: 2, cols: 2, rows: 5, top: 0.5, left: 0.15625, gapX: 0.1875, gapY: 0 },
  { id: '2.63x1', label: '2⅝ × 1 in, 30 per sheet', width: 2.625, height: 1, cols: 3, rows: 10, top: 0.5, left: 0.1875, gapX: 0.125, gapY: 0 },
  { id: '4x6', label: '4 × 6 in, single label printer', width: 4, height: 6, cols: 1, rows: 1, top: 0, left: 0, gapX: 0, gapY: 0, single: true },
];

export function getSheet(id) {
  return LABEL_SHEETS.find((sheet) => sheet.id === id) ?? LABEL_SHEETS[0];
}

/** A Nutrition Facts panel can't be scaled down, so only the 4 × 6 in label has room for it, and not for the wide layout. */
export const panelFits = (nutrition, sheet) => Boolean(nutrition && sheet.height >= 6 && layoutOf(nutrition.layout).width <= sheet.width - 0.2);

/** nutrition: { servings, size, grams, facts, layout }. The tall layout stands on the right with the text around it, the linear one goes on top. */
export const panelHtml = (nutrition) => `<div class="nfbox" style="${nutrition.layout === 'vertical' ? 'float:right;margin:0 0 .5em .7em' : 'margin-bottom:.5em'}">${nutritionLabelHtml(nutrition, nutrition.layout)}</div>`;

/** Text parts of the label in print order. label: { name, ingredients, contains, netWeight, business, bestBy, price, statement, statementPoints }. */
function labelHtml(label, panel) {
  const part = (className, value, prefix = '') => (value ? `<div class="${className}">${prefix}${value}</div>` : '');
  return `<div class="fit">${part('name', esc(label.name))}${panel}${part('ing', esc(label.ingredients), '<b>Ingredients:</b> ')}${part('contains', esc(label.contains))}${label.statement ? `<div class="state"${label.statementPoints ? ` style="font-size:max(1em,${label.statementPoints}pt)"` : ''}>${escLines(label.statement)}</div>` : ''}<div class="foot">${part('net', esc(label.netWeight))}${part('best', esc(label.bestBy))}${part('price', esc(label.price))}</div>${part('biz', escLines(label.business))}</div>`;
}

/** Biggest text size (pt) likely to fit, from how much text there is and the label's area. 6 pt is about 1/16 inch tall. */
export function labelFontSize(label, sheet, nutrition = null) {
  const characters = [label.name, label.name, label.ingredients, label.contains, label.statement, label.netWeight, label.bestBy, label.price, label.business].join(' ').length + 60;
  // Next to the tall panel the lines are short, so count a bit more than the panel itself
  const panel = !nutrition ? 0 : nutrition.layout === 'vertical' ? 14 : 3.8 * 1.7;
  const area = ((sheet.width - 0.2) * (sheet.height - 0.16) - panel) * 72 * 72;
  // One character takes about 0.5 em × 1.2 em; allow for part-filled lines
  const perCharacter = 0.5 * 1.2 * 1.35;
  let size = Math.sqrt(area / (characters * perCharacter));
  // A state's sentence has a smallest size of its own, so the rest gets what is left
  const own = label.statement ? label.statementPoints ?? 0 : 0;
  if (own > size) size = Math.sqrt(Math.max(0, area - label.statement.length * perCharacter * own * own) / ((characters - label.statement.length) * perCharacter));
  return { size: Math.max(6, Math.min(12, Math.floor(size * 2) / 2)), tight: size < 6 };
}

const BLANK = ['Product', 'Ingredients', '', '', 'Contains', 'Net Wt', 'Best by', 'Made by'];

/** The same sheet with ruled lines to fill in by hand. */
function blankHtml(sheet) {
  const fields = sheet.height < 1.5 ? ['Product', 'Contains', 'Best by'] : sheet.height < 3 ? BLANK.filter((_, index) => index !== 3) : BLANK;
  return `<div class="blank">${fields.map((field) => `<div>${esc(field)}<i></i></div>`).join('')}</div>`;
}

/** label: null prints blank labels · nutrition: panel to add where it fits. */
export function labelSheetHtml(label, sheetId, copies, nutrition = null) {
  const sheet = getSheet(sheetId);
  const perPage = sheet.cols * sheet.rows;
  const count = Math.max(1, Math.min(300, Math.round(copies) || perPage));
  const panel = label && panelFits(nutrition, sheet) ? nutrition : null;
  const size = label ? labelFontSize(label, sheet, panel).size : 9;
  const cell = `<div class="label">${label ? labelHtml(label, panel ? panelHtml(panel) : '') : blankHtml(sheet)}</div>`;
  const pages = [];
  for (let done = 0; done < count; done += perPage) pages.push(`<div class="sheet">${cell.repeat(Math.min(perPage, count - done))}</div>`);
  return printDocument({
    title: `${label?.name || 'Food'} label`,
    page: sheet.single ? `size:${sheet.width}in ${sheet.height}in;margin:0` : 'size:letter;margin:0',
    body: pages.join(''),
    css: `${panel ? `${NUTRITION_CSS}.fit{display:flow-root}` : ''}
.sheet{width:${sheet.single ? sheet.width : 8.5}in;height:${sheet.single ? sheet.height : 10.98}in;padding:${sheet.top}in 0 0 ${sheet.left}in;display:grid;grid-template-columns:repeat(${sheet.cols},${sheet.width}in);grid-auto-rows:${Number(sheet.height.toFixed(4))}in;column-gap:${sheet.gapX}in;row-gap:${sheet.gapY}in;break-after:page;overflow:hidden}
.sheet:last-child{break-after:auto}
.label{overflow:hidden;padding:.08in .1in;font-size:${size}pt;line-height:1.2}
.name{font-weight:700;font-size:1.35em;margin-bottom:.2em}.contains,.net{font-weight:700}.ing,.contains,.state{margin-bottom:.25em}
.foot{display:flex;flex-wrap:wrap;gap:0 1em}
.blank{height:100%;display:flex;flex-direction:column;justify-content:space-around}.blank div{display:flex;gap:.06in;font-weight:700}.blank i{flex:1;border-bottom:1px solid #777}`,
  });
}

/** '2026-12-31' → 'Dec 31, 2026' ('' when it isn't a date). */
export function labelDate(value) {
  const match = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(match[2]) - 1];
  return month ? `${month} ${Number(match[3])}, ${match[1]}` : '';
}
