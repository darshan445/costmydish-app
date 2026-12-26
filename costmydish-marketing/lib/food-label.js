/**
 * Food label maker: ingredient order, allergens, net weight and the label sheets.
 * Rules used (US): ingredients by weight, heaviest first (21 CFR 101.4), "Contains" next to the list
 * (21 USC 343(w)), nine major allergens (21 USC 321(qq)), net weight in ounces and pounds (21 CFR 101.7).
 */
import { layoutOf, NUTRITION_CSS, nutritionLabelHtml } from './nutrition-label.js';
import { esc, escLines, printDocument } from './print-doc.js';

export const ALLERGENS = [
  { id: 'milk', label: 'Milk', words: ['milk', 'butter', 'cream', 'cheese', 'yogurt', 'yoghurt', 'whey', 'casein', 'caseinate', 'ghee', 'buttermilk', 'custard', 'lactose', 'mascarpone', 'ricotta', 'mozzarella', 'parmesan', 'cheddar', 'dulce de leche', 'milk chocolate', 'white chocolate', 'half and half', 'creme fraiche', 'crème fraîche', 'feta', 'brie', 'gouda', 'gruyere', 'gruyère', 'halloumi', 'kefir', 'quark', 'condensed milk', 'toffee', 'paneer', 'khoya', 'khoa', 'mawa', 'curd', 'dahi', 'malai', 'rabri', 'lassi'] },
  { id: 'egg', label: 'Egg', words: ['egg', 'eggs', 'albumen', 'albumin', 'meringue', 'mayonnaise', 'mayo', 'aioli'] },
  { id: 'fish', label: 'Fish', specific: true, words: ['fish', 'anchovy', 'anchovies', 'salmon', 'tuna', 'cod', 'bass', 'flounder', 'tilapia', 'fish sauce', 'worcestershire', 'barramundi', 'haddock', 'halibut', 'mackerel', 'pollock', 'sardine', 'sardines', 'snapper', 'trout', 'hilsa', 'rohu', 'surimi'] },
  { id: 'shellfish', label: 'Crustacean shellfish', specific: true, words: ['shrimp', 'prawn', 'prawns', 'crab', 'lobster', 'crayfish', 'crawfish', 'krill', 'langoustine', 'scampi'] },
  { id: 'tree-nuts', label: 'Tree nuts', specific: true, words: ['almond', 'almonds', 'pecan', 'pecans', 'walnut', 'walnuts', 'cashew', 'cashews', 'pistachio', 'pistachios', 'hazelnut', 'hazelnuts', 'macadamia', 'macadamias', 'brazil nut', 'brazil nuts', 'pine nut', 'pine nuts', 'praline', 'marzipan', 'nutella', 'gianduja', 'frangipane', 'tree nuts', 'badam', 'kaju', 'pista', 'akhrot'] },
  { id: 'wheat', label: 'Wheat', words: ['wheat', 'flour', 'semolina', 'spelt', 'farro', 'durum', 'farina', 'graham', 'breadcrumbs', 'bread crumbs', 'couscous', 'bulgur', 'seitan', 'biscuit', 'cookie', 'cookies', 'biscuits', 'digestives', 'pasta', 'spaghetti', 'macaroni', 'noodles', 'bread', 'cracker', 'crackers', 'filo', 'phyllo', 'panko', 'pretzel', 'pretzels', 'maida', 'atta', 'suji', 'sooji', 'rava', 'rawa', 'dalia', 'naan', 'roti', 'chapati', 'freekeh', 'kamut'] },
  { id: 'peanut', label: 'Peanut', words: ['peanut', 'peanuts', 'peanut butter', 'groundnut', 'groundnuts', 'moongphali', 'mungfali'] },
  { id: 'soy', label: 'Soy', words: ['soy', 'soya', 'soybean', 'soybeans', 'tofu', 'edamame', 'miso', 'tempeh', 'tamari', 'soy lecithin', 'bean curd', 'natto', 'shoyu'] },
  { id: 'sesame', label: 'Sesame', words: ['sesame', 'tahini', 'halva', 'halvah', 'za’atar', "za'atar", 'gingelly', 'til', 'tahina'] },
];

/** Not major allergens in the US, but other countries want them on the label. Only for people who sell outside the US. */
export const OTHER_ALLERGENS = [
  { id: 'celery', label: 'Celery', words: ['celery', 'celeriac'] },
  { id: 'mustard', label: 'Mustard', words: ['mustard', 'piccalilli', 'sarson', 'rai'] },
  { id: 'sulphites', label: 'Sulphites', words: ['sulphite', 'sulphites', 'sulfite', 'sulfites', 'metabisulphite', 'metabisulfite', 'sulphur dioxide', 'sulfur dioxide', 'e220', 'wine', 'dried apricot', 'dried apricots'] },
  { id: 'gluten-cereals', label: 'Barley, rye or oats', words: ['barley', 'rye', 'oat', 'oats', 'oatmeal', 'malt', 'malted'] },
  { id: 'lupin', label: 'Lupin', words: ['lupin', 'lupine'] },
  { id: 'molluscs', label: 'Molluscs', words: ['mollusc', 'molluscs', 'mussel', 'mussels', 'oyster', 'oysters', 'clam', 'clams', 'squid', 'calamari', 'octopus', 'scallop', 'scallops', 'snail', 'snails', 'oyster sauce'] },
];
/** The allergens that are looked for: the US nine, and the others for people who sell elsewhere. */
export const allergensFor = (outside) => (outside ? [...ALLERGENS, ...OTHER_ALLERGENS] : ALLERGENS);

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
  /\b(?:rice|glass|gluten[- ]free) (?:pasta|noodles|bread|crackers|spaghetti)\b/g,
  /\b(?:bean|tofu) curd\b/g,
];

const wordPattern = (word) => new RegExp(`(^|[^a-z])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`);

/** Allergen ids that the ingredient text suggests. A prompt for the maker to check, never a guarantee. */
export function suggestAllergens(ingredients) {
  return Object.keys(allergenSources(ingredients));
}

/** Which ingredients suggest each allergen: { milk: ['Butter'], wheat: ['All-purpose flour'] }, in the order of ALLERGENS. */
export function allergenSources(ingredients, allergens = ALLERGENS) {
  const has = ({ id, words }, row) => {
    const full = `${row.name ?? ''} ${row.sub ?? ''}`.toLowerCase();
    // Milk, wheat and egg words are checked after removing look-alikes such as "coconut milk" and "rice flour"
    const text = ['milk', 'wheat', 'egg'].includes(id) ? NOT_ALLERGEN.reduce((value, pattern) => value.replace(pattern, ' '), full) : full;
    return words.some((word) => wordPattern(word).test(text));
  };
  return Object.fromEntries(allergens.map((item) => [item.id, ingredients.filter((row) => has(item, row)).map((row) => String(row.name ?? '').trim())]).filter(([, names]) => names.length));
}

/** "Contains: Wheat, Milk, Tree nuts (almonds)". details: { 'tree-nuts': 'almonds' }. */
export function containsLine(ids, details = {}, allergens = ALLERGENS) {
  const names = allergens.filter((item) => ids.includes(item.id)).map((item) => {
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
/** Rounded down, like the ounces. */
const metricText = (grams) => (grams >= 1000 ? `${trim(Math.floor(grams + 1e-6) / 1000, 3)} kg` : grams >= 10 ? `${Math.floor(grams + 1e-6)} g` : `${trim(Math.floor(grams * 10 + 1e-6) / 10, 1)} g`);

/** "Net Wt 12 oz (340 g)", or "Net Wt 24 oz (1 lb 8 oz) 680 g" from one pound up. Empty when there's no weight. metric: grams only, for people who sell outside the US. */
export function netWeightText(weight, unit, metric = false) {
  if (!(weight > 0)) return '';
  const grams = weight * GRAMS[unit];
  if (metric) return `Net weight ${metricText(grams)}`;
  const ounces = grams / GRAMS.oz;
  // Rounded down, so the label never promises more than is in the pack
  const oz = Math.floor(ounces * 10 + 1e-6) / 10;
  if (oz < 16) return `Net Wt ${trim(oz, 1)} oz (${metricText(grams)})`;
  const pounds = Math.floor(oz / 16 + 1e-6);
  const rest = trim(oz - pounds * 16, 1);
  return `Net Wt ${trim(oz, 1)} oz (${pounds} lb${rest === '0' ? '' : ` ${rest} oz`}) ${metricText(grams)}`;
}

/** Example home-kitchen wording. Many states set their own exact words, so the box stays editable. */
export const HOME_KITCHEN_EXAMPLE = 'Made in a home kitchen that has not been inspected by the health department.';

const MM = 1 / 25.4;
/**
 * Label sheets by size, in inches; paper: 'letter' (US), 'a4', or none for a label printer. gap = space between labels. round: width is the diameter.
 * avery: numbers with this layout. Measures from avery.com and the gLabels template database, December 2026.
 */
export const LABEL_SHEETS = [
  { id: '4x3.33', label: '4 × 3⅓ in, 6 per sheet', avery: '5164, 8164', paper: 'letter', width: 4, height: 10 / 3, cols: 2, rows: 3, top: 0.5, left: 0.15625, gapX: 0.1875, gapY: 0 },
  { id: '4x2', label: '4 × 2 in, 10 per sheet', avery: '5163, 8163', paper: 'letter', width: 4, height: 2, cols: 2, rows: 5, top: 0.5, left: 0.15625, gapX: 0.1875, gapY: 0 },
  { id: '2.63x1', label: '2⅝ × 1 in, 30 per sheet', avery: '5160, 8160', paper: 'letter', width: 2.625, height: 1, cols: 3, rows: 10, top: 0.5, left: 0.1875, gapX: 0.125, gapY: 0 },
  { id: 'round-2.5', label: '2½ in round, 12 per sheet', avery: '5294', paper: 'letter', round: true, width: 2.5, height: 2.5, cols: 3, rows: 4, top: 0.425, left: 0.21, gapX: 0.25, gapY: 0.015 },
  { id: 'round-2.5-9', label: '2½ in round, 9 per sheet', avery: '94502', paper: 'letter', round: true, width: 2.5, height: 2.5, cols: 3, rows: 3, top: 1, left: 0.375, gapX: 0.125, gapY: 0.75 },
  { id: 'round-2', label: '2 in round, 12 per sheet', avery: '22807, 22817', paper: 'letter', round: true, width: 2, height: 2, cols: 3, rows: 4, top: 0.625, left: 0.625, gapX: 0.625, gapY: 7 / 12 },
  { id: '4x6', label: '4 × 6 in, single label printer', width: 4, height: 6, cols: 1, rows: 1, top: 0, left: 0, gapX: 0, gapY: 0, single: true },
  { id: 'a4-99x68', label: '99 × 68 mm, 8 per sheet', avery: 'L7165', paper: 'a4', width: 99.1 * MM, height: 67.7 * MM, cols: 2, rows: 4, top: 13.1 * MM, left: 4.65 * MM, gapX: 2.5 * MM, gapY: 0 },
  { id: 'a4-99x38', label: '99 × 38 mm, 14 per sheet', avery: 'L7163', paper: 'a4', width: 99.1 * MM, height: 38.1 * MM, cols: 2, rows: 7, top: 15.15 * MM, left: 4.65 * MM, gapX: 2.5 * MM, gapY: 0 },
  { id: 'a4-64x38', label: '64 × 38 mm, 21 per sheet', avery: 'L7160', paper: 'a4', width: 63.5 * MM, height: 38.1 * MM, cols: 3, rows: 7, top: 15.15 * MM, left: 7.25 * MM, gapX: 2.5 * MM, gapY: 0 },
];
/** "4 × 2 in, 10 per sheet (Avery 5163, 8163)" */
export const sheetName = ({ label, avery }) => (avery ? `${label} (Avery ${avery})` : label);
export const perSheet = ({ cols, rows }) => cols * rows;

/** Sheets for the paper someone prints on, the usual one first. */
export const labelSheets = (paper) => LABEL_SHEETS.filter((sheet) => sheet.paper === paper || !sheet.paper).sort((a, b) => Boolean(a.single) - Boolean(b.single));

export function getSheet(id) {
  return LABEL_SHEETS.find((sheet) => sheet.id === id) ?? LABEL_SHEETS[0];
}

/** A Nutrition Facts panel can't be scaled down, so only the 4 × 6 in label has room for it, and not for the wide layout. */
export const panelFits = (nutrition, sheet) => Boolean(nutrition && sheet.height >= 6 && layoutOf(nutrition.layout).width <= sheet.width - 0.2);

/** nutrition: { servings, size, grams, facts, layout }. The tall layout stands on the right with the text around it, the linear one goes on top. */
export const panelHtml = (nutrition) => `<div class="nfbox" style="${nutrition.layout === 'vertical' ? 'float:right;margin:0 0 .5em .7em' : 'margin-bottom:.5em'}">${nutritionLabelHtml(nutrition, nutrition.layout)}</div>`;

// ---- Round labels ----

/**
 * The corners of a round label, as two floats the lines of text run between: each line is as wide as the circle is there.
 * As CSS for shape-outside, in percent of a float that is half the label wide and as high as the label. EDGE: white space inside the circle.
 */
const EDGE = 0.06;
const cornerShape = (side) => {
  const points = Array.from({ length: 25 }, (_, step) => {
    const y = step / 24;
    const half = Math.sqrt(Math.max(0, (0.5 - EDGE) ** 2 - (y - 0.5) ** 2));
    const x = (1 - half / 0.5) * 100;
    return `${(side === 'left' ? x : 100 - x).toFixed(1)}% ${(y * 100).toFixed(1)}%`;
  });
  return side === 'left' ? `polygon(0% 0%, ${points.join(', ')}, 0% 100%)` : `polygon(100% 0%, ${points.join(', ')}, 100% 100%)`;
};
export const ROUND_CORNERS = { left: cornerShape('left'), right: cornerShape('right') };

/** Has this label room for her logo? */
export const logoFits = (sheet) => sheet.height >= 1.45;

/** What a front sticker keeps: the name on the lid. The ingredients and the rest then go on a second label. */
export const frontLabel = ({ name, bestBy, lot, price, business }) => ({ name, ingredients: '', contains: '', netWeight: '', bestBy, lot, price, business, statement: '' });

/** Text parts of the label in print order. label: { name, ingredients, contains, netWeight, business, bestBy, lot, price, statement, statementPoints, logo }. logo: a data URL. */
function labelHtml(label, panel) {
  const part = (className, value, prefix = '') => (value ? `<div class="${className}">${prefix}${value}</div>` : '');
  return `<div class="fit">${label.logo ? `<div class="logo"><img alt="" src="${esc(label.logo)}"></div>` : ''}${part('name', esc(label.name))}${panel}${part('ing', esc(label.ingredients), '<b>Ingredients:</b> ')}${part('contains', esc(label.contains))}${label.statement ? `<div class="state"${label.statementPoints ? ` style="font-size:max(1em,${label.statementPoints}pt)"` : ''}>${escLines(label.statement)}</div>` : ''}<div class="foot">${part('net', esc(label.netWeight))}${part('best', esc(label.bestBy))}${part('lot', esc(label.lot))}${part('price', esc(label.price))}</div>${part('biz', escLines(label.business))}</div>`;
}

// Arial letter widths, in thousandths of the text size
const WIDTHS = { ...Object.fromEntries([...'ijl'].map((c) => [c, 222])), ...Object.fromEntries([..." ftI!,./:;'’|[]()"].map((c) => [c, 300])), r: 333, ...Object.fromEntries([...'cksvxyz'].map((c) => [c, 500])), m: 833, w: 722, M: 833, W: 944, ...Object.fromEntries([...'ABEKPSVXY&'].map((c) => [c, 667])), ...Object.fromEntries([...'CDHNRU'].map((c) => [c, 722])), ...Object.fromEntries([...'GOQ'].map((c) => [c, 778])), '%': 889 };
/** Width of a text in em. Bold letters are a little wider. */
const textWidth = (text, bold = false) => [...text].reduce((sum, char) => sum + (WIDTHS[char] ?? 560), 0) / (bold ? 930 : 1000);

/** Lines a text takes when a line holds `room` em. */
function lineCount(text, room, bold) {
  return String(text).split('\n').reduce((lines, line) => {
    let used = 0;
    let count = 1;
    for (const word of line.split(/\s+/).filter(Boolean)) {
      const width = textWidth(word, bold);
      if (used && used + 0.28 + width > room) { count += 1; used = width; } else used += (used ? 0.28 : 0) + width;
    }
    return lines + count;
  }, 0);
}

/** Height in pt of the label's text at a size, laid out as labelHtml does. width: pt. */
function textHeight(label, size, width) {
  const part = (text, at, bold, gap) => (text ? (lineCount(text, width / at, bold) * 1.2 + gap) * at : 0);
  const foot = [label.netWeight, label.bestBy, label.lot, label.price].filter(Boolean).reduce((state, text, index) => {
    const wide = textWidth(text, index === 0);
    return state.used && state.used + 1 + wide > width / size ? { used: wide, lines: state.lines + 1 } : { used: state.used + (state.used ? 1 : 0) + wide, lines: Math.max(1, state.lines) };
  }, { used: 0, lines: 0 }).lines;
  return part(label.name, size * 1.35, true, 0.2) + part(label.ingredients && `Ingredients: ${label.ingredients}`, size, false, 0.25) + part(label.contains, size, true, 0.25)
    + part(label.statement, Math.max(size, label.statementPoints ?? 0), false, 0.25) + foot * 1.2 * size + part(label.business, size, false, 0);
}

/** The logo of a round label at its biggest, in pt: width, height, and the space under it. */
const ROUND_LOGO = [65, 32.4, 2.9];

/** Lays the label's lines in a circle as the browser does, each as wide as the circle is there. top: pt above the first one. Gives the pt where the last one ends, Infinity when they don't fit. */
function roundEnd(label, size, sheet, top) {
  const middle = sheet.height * 36;
  const radius = middle * (1 - 2 * EDGE);
  const roomAt = (y, height) => 2 * Math.sqrt(Math.max(0, radius ** 2 - Math.max(Math.abs(y - middle), Math.abs(y + height - middle)) ** 2));
  let y = top;
  // pieces: widths in pt of what can't be broken
  const line = (pieces, height, space) => {
    let left = pieces;
    while (left.length && y < middle + radius) {
      const room = roomAt(y, height);
      let used = 0;
      let count = 0;
      while (count < left.length && used + (count ? space : 0) + left[count] <= room) { used += (count ? space : 0) + left[count]; count += 1; }
      if (count) { y += height; left = left.slice(count); } else if (y < middle) y += 1; else y = Infinity;
    }
    if (left.length) y = Infinity;
  };
  const text = (value, at, bold, gap) => {
    if (!value) return;
    String(value).split('\n').forEach((row) => line(row.split(/\s+/).filter(Boolean).map((word) => textWidth(word, bold) * at * 1.02), at * 1.2, at * 0.28));
    y += gap * at;
  };
  if (label.logo) { line([ROUND_LOGO[0]], ROUND_LOGO[1], 0); y += ROUND_LOGO[2]; }
  text(label.name, size * 1.35, true, 0.2);
  text(label.ingredients && `Ingredients: ${label.ingredients}`, size, false, 0.25);
  text(label.contains, size, true, 0.25);
  text(label.statement, Math.max(size, label.statementPoints ?? 0), false, 0.25);
  line([label.netWeight, label.bestBy, label.lot, label.price].filter(Boolean).map((part) => (textWidth(part, part === label.netWeight) * 1.02 + 0.7) * size), size * 1.2, 0);
  text(label.business, size, false, 0);
  return y <= middle + radius ? y : Infinity;
}

/** Size and place of a round label's text: as big as fits, in the middle. Only a name on a lid may be big. */
function roundFit(label, sheet) {
  const height = sheet.height * 72;
  for (let size = label.ingredients ? 12 : 20; size >= 6; size -= 0.5) {
    let best = null;
    for (let top = height * EDGE; top < height / 2; top += 2) {
      const end = roundEnd(label, size, sheet, top);
      const off = Math.abs(height - end - top);
      if (end < Infinity && (!best || off < best.off)) best = { off, top };
    }
    if (best) return { size, top: best.top / 72, tight: false };
  }
  return { size: 6, top: sheet.height * 0.1, tight: true };
}

/** Biggest text size (pt) likely to fit, from how much text there is and the label's area. 6 pt is about 1/16 inch tall. top: inches above the text of a round label, so it stands in the middle. */
export function labelFontSize(label, sheet, nutrition = null) {
  if (sheet.round) return roundFit(label, sheet);
  const characters = [label.name, label.name, label.ingredients, label.contains, label.statement, label.netWeight, label.bestBy, label.lot, label.price, label.business].join(' ').length + 60;
  // Next to the tall panel the lines are short, so count a bit more than the panel itself
  const { width: panelWidth, height: panelHeight } = layoutOf(nutrition?.layout);
  const panel = !nutrition ? 0 : nutrition.layout === 'vertical' ? 14 : panelWidth * panelHeight;
  const [width, height] = [sheet.width - 0.2, sheet.height - 0.16];
  const room = height - (label.logo ? 0.25 : 0);
  const area = (width * room - panel) * 72 * 72;
  // One character takes about 0.5 em × 1.2 em; allow for part-filled lines
  const perCharacter = 0.5 * 1.2 * 1.35;
  let size = Math.sqrt(area / (characters * perCharacter));
  // A state's sentence has a smallest size of its own, so the rest gets what is left
  const own = label.statement ? label.statementPoints ?? 0 : 0;
  if (own > size) size = Math.sqrt(Math.max(0, area - label.statement.length * perCharacter * own * own) / ((characters - label.statement.length) * perCharacter));
  const guess = size;
  size = Math.max(6, Math.min(12, Math.floor(size * 2) / 2));
  // The area is a guess: capitals and long words take more room, so go down until every line fits
  const fits = () => textHeight(label, size, width * 72) <= room * 72;
  while (!nutrition && size > 6 && !fits()) size -= 0.5;
  return { size, top: 0, tight: guess < 6 || (!nutrition && !fits()) };
}

const BLANK = ['Product', 'Ingredients', '', '', 'Contains', 'Net Wt', 'Best by', 'Made by'];

/** The same sheet with ruled lines to fill in by hand. */
function blankHtml(sheet) {
  const fields = sheet.height < 1.5 ? ['Product', 'Contains', 'Best by'] : sheet.height < 3 ? BLANK.filter((_, index) => index !== 3) : BLANK;
  return `<div class="blank">${fields.map((field) => `<div>${esc(field)}<i></i></div>`).join('')}</div>`;
}

/** label: null prints blank labels · nutrition: panel to add where it fits · start: the first label of the sheet that is still there, 1 for a full sheet. */
export function labelSheetHtml(label, sheetId, copies, nutrition = null, { start = 1 } = {}) {
  const sheet = getSheet(sheetId);
  const perPage = perSheet(sheet);
  const used = Math.max(0, Math.min(perPage - 1, Math.round(start) - 1 || 0));
  const count = Math.max(1, Math.min(300, Math.round(copies) || perPage - used));
  const panel = label && panelFits(nutrition, sheet) ? nutrition : null;
  const { size, top } = label ? labelFontSize(label, sheet, panel) : { size: 9, top: 0 };
  const corners = sheet.round ? '<i class="c l"></i><i class="c r"></i>' : '';
  const cell = `<div class="label">${label ? corners + labelHtml(label, panel ? panelHtml(panel) : '') : blankHtml(sheet)}</div>`;
  const a4 = sheet.paper === 'a4';
  const n = (value) => Number(value.toFixed(4));
  const cells = [...Array.from({ length: used }, () => '<div></div>'), ...Array.from({ length: count }, () => cell)];
  const pages = [];
  for (let done = 0; done < cells.length; done += perPage) pages.push(`<div class="sheet">${cells.slice(done, done + perPage).join('')}</div>`);
  const roundCss = `.label{border-radius:50%;padding:0;text-align:center}.c{width:50%;height:100%}.l{float:left;shape-outside:${ROUND_CORNERS.left}}.r{float:right;shape-outside:${ROUND_CORNERS.right}}
.fit{padding-top:${n(top)}in}.foot{display:block}.foot>div{display:inline-block;margin:0 .35em}.logo{float:none;margin:0 0 .04in;font-size:0;line-height:0}.logo img{display:inline;max-height:.45in;max-width:.9in}.blank{padding:18% 14%}`;
  return printDocument({
    title: `${label?.name || 'Food'} label`,
    page: sheet.single ? `size:${sheet.width}in ${sheet.height}in;margin:0` : `size:${a4 ? 'A4' : 'letter'};margin:0`,
    body: pages.join(''),
    css: `${panel ? `${NUTRITION_CSS}.fit{display:flow-root}` : ''}
.sheet{width:${sheet.single ? sheet.width : a4 ? 8.2677 : 8.5}in;height:${sheet.single ? sheet.height : a4 ? 11.67 : 10.98}in;padding:${n(sheet.top)}in 0 0 ${n(sheet.left)}in;display:grid;grid-template-columns:repeat(${sheet.cols},${n(sheet.width)}in);grid-auto-rows:${n(sheet.height)}in;column-gap:${n(sheet.gapX)}in;row-gap:${n(sheet.gapY)}in;break-after:page;overflow:hidden}
.sheet:last-child{break-after:auto}
.label{overflow:hidden;padding:.08in .1in;font-size:${size}pt;line-height:1.2}
.name{font-weight:700;font-size:1.35em;margin-bottom:.2em}.contains,.net{font-weight:700}.ing,.contains,.state{margin-bottom:.25em}
.foot{display:flex;flex-wrap:wrap;gap:0 1em}
.logo{float:right;margin:0 0 .04in .08in}.logo img{display:block;max-height:.5in;max-width:1.1in}
.blank{height:100%;display:flex;flex-direction:column;justify-content:space-around}.blank div{display:flex;gap:.06in;font-weight:700}.blank i{flex:1;border-bottom:1px solid #777}
${sheet.round ? roundCss : ''}`,
  });
}

/** '2026-12-31' → 'Dec 31, 2026', or '31 Dec 2026' with dates 'dmy' ('' when it isn't a date). */
export function labelDate(value, dates = 'mdy') {
  const match = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(match[2]) - 1];
  if (!month) return '';
  return dates === 'dmy' ? `${Number(match[3])} ${month} ${match[1]}` : `${month} ${Number(match[3])}, ${match[1]}`;
}
