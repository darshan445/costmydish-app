/**
 * Nutrition Facts label: rounding, % Daily Value and the printed layouts, following 21 CFR 101.9
 * (https://www.ecfr.gov/current/title-21/section-101.9). Paragraphs are named where a rule is used.
 */
import { NUTRIENTS } from './nutrition.js';
import { esc, printDocument } from './print-doc.js';

export const RULE_URL = 'https://www.ecfr.gov/current/title-21/section-101.9';
export const EXEMPTION_URL = 'https://www.fda.gov/food/labeling-nutrition-guidance-documents-regulatory-information/small-business-nutrition-labeling-exemption';

/** Daily Values for adults and children from 4 years, (c)(8)(iv) and (c)(9). Trans fat and total sugars have none. */
export const DAILY_VALUES = {
  fat: 78, saturated: 20, cholesterol: 300, sodium: 2300, carbs: 275, fiber: 28, addedSugars: 50, protein: 50, vitaminD: 20, calcium: 1300, iron: 18, potassium: 4700,
};

/** Every nutrient a label has to show. Protein's %DV may be left out, (c)(7)(i), so we leave it out. */
export const LABEL_KEYS = ['calories', 'fat', 'saturated', 'trans', 'cholesterol', 'sodium', 'carbs', 'fiber', 'sugars', 'addedSugars', 'protein', 'vitaminD', 'calcium', 'iron', 'potassium'];
const VITAMINS = new Set(['vitaminD', 'calcium', 'iron', 'potassium']);

/** To the nearest step, halves up. The tiny addition keeps 0.15 × 10 = 1.4999… from rounding down. */
const nearest = (value, step) => Number((Math.round(value / step + 1e-9) * step).toFixed(4));
const under = (value, limit) => value < limit - 1e-9;

/** The amount as declared: { number, text }. `number` is null for "less than" wording. */
export function roundAmount(key, value) {
  const say = (number, unit) => ({ number, text: `${number.toLocaleString('en-US')}${unit}` });
  switch (key) {
    case 'calories': // (c)(1)
      return say(under(value, 5) ? 0 : value <= 50 + 1e-9 ? nearest(value, 5) : nearest(value, 10), '');
    case 'fat': case 'saturated': case 'trans': // (c)(2)
      return say(under(value, 0.5) ? 0 : under(value, 5) ? nearest(value, 0.5) : nearest(value, 1), 'g');
    case 'cholesterol': // (c)(3)
      if (under(value, 2)) return say(0, 'mg');
      return under(value, 5) ? { number: null, text: 'less than 5mg' } : say(nearest(value, 5), 'mg');
    case 'sodium': // (c)(4)
      return say(under(value, 5) ? 0 : value <= 140 + 1e-9 ? nearest(value, 5) : nearest(value, 10), 'mg');
    case 'carbs': case 'fiber': case 'sugars': case 'addedSugars': case 'protein': // (c)(6), (c)(7)
      if (under(value, 0.5)) return say(0, 'g');
      return under(value, 1) ? { number: null, text: 'less than 1g' } : say(nearest(value, 1), 'g');
    // (c)(8)(iii): amounts in the units and steps of FDA's rounding guidance
    case 'vitaminD': return say(nearest(value, 0.1), 'mcg');
    case 'iron': return say(nearest(value, 0.1), 'mg');
    case 'calcium': case 'potassium': return say(nearest(value, 10), 'mg');
    default: throw new Error(`No rounding rule for ${key}`);
  }
}

/** % Daily Value as declared, or null where the label shows none. */
export function dailyPercent(key, value) {
  const daily = DAILY_VALUES[key];
  if (!daily || key === 'protein') return null;
  if (VITAMINS.has(key)) { // (c)(8)(iii)
    const percent = (value / daily) * 100;
    if (under(percent, 2)) return 0;
    return percent <= 10 + 1e-9 ? nearest(percent, 2) : percent <= 50 + 1e-9 ? nearest(percent, 5) : nearest(percent, 10);
  }
  // (d)(7)(ii): from the declared amount, or the actual one where the label says "less than"
  return nearest(((roundAmount(key, value).number ?? value) / daily) * 100, 1);
}

/** Labels, in order, with amount and percent. facts: { key: number for one serving }. Throws on a missing value: nothing is printed as 0 for want of a figure. */
export function declaredFacts(facts) {
  return Object.fromEntries(LABEL_KEYS.map((key) => {
    const value = facts[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error(`No value for ${key}`);
    return [key, { amount: roundAmount(key, value).text, percent: dailyPercent(key, value) }];
  }));
}

/** Nutrients whose printed number could change with the figures that are missing: perServing from lib/nutrition.js portions(). */
export function unsettled(perServing) {
  return LABEL_KEYS.filter((key) => {
    const { value, extra, missing } = perServing[key];
    if (!missing.length) return false;
    if (extra == null) return true;
    return roundAmount(key, value).text !== roundAmount(key, value + extra).text || dailyPercent(key, value) !== dailyPercent(key, value + extra);
  });
}

/** Contradictions a typed correction can cause, in words. */
export function factProblems(facts) {
  const over = (part, whole) => facts[part] > facts[whole] + 0.5;
  const name = (key) => NUTRIENTS[key].label.toLowerCase();
  return [['saturated', 'fat'], ['trans', 'fat'], ['fiber', 'carbs'], ['sugars', 'carbs'], ['addedSugars', 'sugars']]
    .filter(([part, whole]) => over(part, whole)).map(([part, whole]) => `There is more ${name(part)} than ${name(whole)}. Check both.`);
}

/** Metric serving weight, (b)(7)(iv): whole grams from 5 g, half grams from 2 g, tenths below. */
export function servingGramsText(grams) {
  const value = under(grams, 2) ? nearest(grams, 0.1) : under(grams, 5) ? nearest(grams, 0.5) : nearest(grams, 1);
  return `${value.toLocaleString('en-US')}g`;
}

/** "about 2.5 servings per container", (b)(8): halves between 2 and 5, else whole numbers, "about" when rounded. */
export function servingsText(count) {
  const value = count >= 2 && count <= 5 ? nearest(count, 0.5) : Math.max(1, nearest(count, 1));
  const about = Math.abs(value - count) > 1e-6 ? 'about ' : '';
  return `${about}${value.toLocaleString('en-US')} serving${value === 1 ? '' : 's'} per container`;
}

/**
 * Does the net weight fit the panel? null when it does, else { grams, servings }: what the panel says is in the pack.
 * label: printed data { servings: 'about 8 servings per container' or '' for one, grams of a serving }. "about" may be rounded by a half
 * serving (a quarter from 2 to 5), and 10% on top is left for weighing.
 */
export function packMismatch(label, netGrams) {
  const servings = label?.servings ? Number(String(label.servings).replace(/,/g, '').match(/[\d.]+/)?.[0]) : 1;
  const grams = servings * Number(label?.grams);
  if (!(grams > 0) || !(netGrams > 0)) return null;
  const rounded = /^about/.test(label.servings) ? (servings >= 2 && servings <= 5 ? 0.25 : 0.5) * label.grams : 0;
  return netGrams >= (grams - rounded) * 0.9 && netGrams <= (grams + rounded) * 1.1 ? null : { grams, servings };
}

// ---- Layouts ----

/** width and height in inches; heights leave room for a serving size on two lines. */
export const LAYOUTS = [
  { id: 'vertical', name: 'Standard (vertical)', width: 2.4, height: 4.75 },
  { id: 'tabular', name: 'Tabular (side by side)', width: 5.6, height: 2.2 },
  { id: 'linear', name: 'Linear (one block of text)', width: 3.8, height: 1.75 },
  { id: 'dual', name: 'Two columns (one serving and the whole pack)', width: 3.3, height: 4.75 },
];
/** A pack of two to three servings has to show the whole pack too, (b)(12)(i) and (e). servings: in one pack. */
export const needsTwoColumns = (servings) => servings >= 2 && servings <= 3;
export const layoutOf = (id) => LAYOUTS.find((item) => item.id === id) ?? LAYOUTS[0];

/** Which layouts the rule allows for the package, (d)(11)(iii) and (j)(13)(ii). */
export const PACKAGES = [
  { id: 'standard', label: 'Most packages', hint: 'More than 40 square inches to print on, with 3 inches or more of height.', layouts: ['vertical', 'dual'] },
  { id: 'short', label: 'A wide, low package', hint: 'More than 40 square inches, but less than about 3 inches of unbroken height.', layouts: ['tabular', 'vertical'] },
  { id: 'small', label: 'A small package', hint: '40 square inches or less to print on. Use the side-by-side layout if the standard one doesn’t fit, and the text block only if neither fits.', layouts: ['vertical', 'tabular', 'linear'] },
];
export const packageOf = (id) => PACKAGES.find((item) => item.id === id) ?? PACKAGES[0];

const FOOTNOTE = '*The % Daily Value tells you how much a nutrient in a serving of food contributes to a daily diet. 2,000 calories a day is used for general nutrition advice.';
const TITLE = 'Nutrition Facts';

/** The longest line fills the width exactly on every computer, whatever font it has; "Facts" on its own line keeps its shape. */
const wideTitle = (lines, width, size) => `<svg class="nf-title" viewBox="0 0 ${width} ${lines.length * size * 0.98}" role="img" aria-label="${TITLE}">${lines.map((line, index) => `<text x="0" y="${(index + 0.8) * size * 0.98}" font-size="${size}" textLength="${line === 'Facts' ? Math.round(width * 0.63) : width}" lengthAdjust="spacingAndGlyphs">${line}</text>`).join('')}</svg>`;

/** 1pt on paper. A preview can set --pt smaller, so the whole label shrinks in proportion. */
const scalable = (text) => text.replace(/(\d*\.?\d+)pt/g, 'calc(var(--pt,1pt)*$1)');

export const NUTRITION_CSS = scalable(`
.nf{box-sizing:border-box;background:#fff;color:#000;border:.5pt solid #000;padding:3pt 4pt;font-family:Helvetica,Arial,sans-serif;font-size:8pt;line-height:9.5pt;text-align:left}
.nf *{box-sizing:border-box}
.nf b{font-weight:800}
.nf-title{display:block;width:100%;height:auto;font-family:Helvetica,Arial,sans-serif;font-weight:900;fill:#000}
.nf-row{display:flex;justify-content:space-between;gap:4pt;border-top:.25pt solid #000;padding:1.3pt 0}
.nf-row>:last-child{white-space:nowrap}
.nf-in{padding-left:9pt}.nf-in2{margin-left:18pt}
.nf-bar{border-top:7pt solid #000}.nf-mid{border-top:3.5pt solid #000}.nf-hair{border-top:.25pt solid #000}
.nf-servings{font-size:10pt;line-height:12pt}
.nf-size{display:flex;justify-content:space-between;gap:6pt;font-weight:800;font-size:10pt;line-height:11.5pt;padding-bottom:2pt}
.nf-size span:last-child{text-align:right;overflow-wrap:anywhere}
.nf-small{font-size:6.5pt;line-height:8pt}
.nf-cal{display:flex;justify-content:space-between;align-items:flex-end;font-weight:800;font-size:16pt;line-height:18pt}
.nf-cal span:last-child{font-size:24pt;line-height:24pt}
.nf-dv{text-align:right;font-weight:800;font-size:7pt;line-height:9pt;padding:1pt 0}
.nf-foot{font-size:6.5pt;line-height:7.6pt;padding-top:2.5pt}
.nf-tab{display:grid;grid-template-columns:104pt 1fr 1fr;column-gap:7pt}
.nf-tab .nf-servings{font-size:9pt;line-height:10.5pt;padding-top:3pt}
.nf-tab .nf-size{display:block;font-size:9pt;line-height:10.5pt}.nf-tab .nf-size span:last-child{display:block;text-align:left}
.nf-tab .nf-cal{font-size:12pt;line-height:14pt}.nf-tab .nf-cal span:last-child{font-size:20pt;line-height:20pt}
.nf-tabhead{display:flex;justify-content:space-between;font-weight:800;font-size:7pt;line-height:9pt}
.nf-vit{display:flex;flex-wrap:wrap;gap:0 5pt;padding:2pt 0}
.nf-dual .nf-row{display:grid;grid-template-columns:1fr 70pt 70pt;column-gap:0;justify-content:normal;padding:0}
.nf-dual .nf-row>*{padding-top:1.3pt;padding-bottom:1.3pt}
.nf-dual .nf-row>:nth-child(n+2){border-left:.25pt solid #000;padding-left:5pt;padding-right:3pt}
.nf-dual .nf-row>:last-child{padding-right:0}
.nf-2c{display:flex;justify-content:space-between}
.nf-dual .nf-2h{border-top:0;text-align:center;font-size:7pt;line-height:8.5pt}.nf-dual .nf-2d{text-align:right}
.nf-dual .nf-2k{border-top:0;align-items:end;font-size:15pt;line-height:17pt}.nf-dual .nf-2k b:nth-child(n+2){text-align:center;font-size:19pt;line-height:20pt}
.nf-dual .nf-row.nf-in{padding-left:9pt}.nf-dual .nf-row.nf-in3{padding-left:18pt}
.nf-dual .nf-2c{white-space:nowrap}.nf-dual .nf-2c .nf-blank{min-width:13pt}
.nf-dual .nf-2v b{font-weight:400}.nf-dual .nf-2f{border-top:0}
.nf-lin{line-height:10pt}
.nf-lin .nf-lt{font-weight:900;font-size:11pt}.nf-lin .nf-lc{font-weight:800;font-size:11pt}.nf-lin .nf-lcn{font-weight:800;font-size:14pt}
.nf-blank{display:inline-block;min-width:22pt;border-bottom:.5pt solid #777}
.nf-cal .nf-blank{min-width:50pt;margin-bottom:4pt;line-height:16pt}`);

const BLANK = '<span class="nf-blank">&nbsp;</span>';

/** Text of every part. label: { servings (text or ''), size, grams, facts } · null gives lines to fill in. times: how many servings the amounts are for. */
function parts(label, times = 1) {
  if (!label) return { servings: `${BLANK} servings per container`, size: `${BLANK} (${BLANK}g)`, amount: (key) => `${BLANK}${key === 'calories' ? '' : NUTRIENTS[key].unit}`, percent: (key) => (DAILY_VALUES[key] && key !== 'protein' ? `${BLANK}%` : '') };
  // From the exact numbers, not the rounded ones of a serving
  const facts = declaredFacts(times === 1 ? label.facts : Object.fromEntries(LABEL_KEYS.map((key) => [key, label.facts[key] * times])));
  const grams = servingGramsText(label.grams);
  return {
    servings: esc(label.servings),
    size: label.size ? `${esc(label.size)} (${grams})` : grams,
    amount: (key) => facts[key].amount,
    percent: (key) => (facts[key].percent == null ? '' : `${facts[key].percent}%`),
  };
}

const added = (amount) => `Includes ${amount} Added Sugars`;
const VITAMIN_NAMES = [['vitaminD', 'Vitamin D'], ['calcium', 'Calcium'], ['iron', 'Iron'], ['potassium', 'Potassium']];

function vertical(p) {
  const row = (key, name, className = '') => `<div class="nf-row ${className}"><span>${name} ${p.amount(key)}</span><b>${p.percent(key)}</b></div>`;
  return `<div class="nf" style="width:172.8pt">${wideTitle([TITLE], 164, 24)}<div class="nf-hair"></div>
${p.servings ? `<div class="nf-servings">${p.servings}</div>` : ''}<div class="nf-size"><span>Serving size</span><span>${p.size}</span></div><div class="nf-bar"></div>
<div class="nf-small"><b>Amount per serving</b></div><div class="nf-cal"><span>Calories</span><span>${p.amount('calories')}</span></div><div class="nf-mid"></div>
<div class="nf-dv">% Daily Value*</div>
${row('fat', '<b>Total Fat</b>')}${row('saturated', 'Saturated Fat', 'nf-in')}${row('trans', '<i>Trans</i> Fat', 'nf-in')}${row('cholesterol', '<b>Cholesterol</b>')}${row('sodium', '<b>Sodium</b>')}${row('carbs', '<b>Total Carbohydrate</b>')}${row('fiber', 'Dietary Fiber', 'nf-in')}${row('sugars', 'Total Sugars', 'nf-in')}
<div class="nf-row nf-in2"><span>${added(p.amount('addedSugars'))}</span><b>${p.percent('addedSugars')}</b></div>${row('protein', '<b>Protein</b>')}<div class="nf-bar"></div>
${VITAMIN_NAMES.map(([key, name], index) => `<div class="nf-row"${index ? '' : ' style="border-top:0"'}><span>${name} ${p.amount(key)}</span><span>${p.percent(key)}</span></div>`).join('')}<div class="nf-mid"></div>
<div class="nf-foot">${FOOTNOTE}</div></div>`;
}

/** The second column of 21 CFR 101.9(e): the same nutrients for the whole pack. */
function dual(p, all) {
  const cell = (part, key) => `<span class="nf-2c"><span>${part.amount(key)}</span><b>${part.percent(key)}</b></span>`;
  const row = (key, name, className = '') => `<div class="nf-row ${className}"><span>${name}</span>${cell(p, key)}${cell(all, key)}</div>`;
  return `<div class="nf nf-dual" style="width:237.6pt">${wideTitle([TITLE], 229, 32)}<div class="nf-hair"></div>
${p.servings ? `<div class="nf-servings">${p.servings}</div>` : ''}<div class="nf-size"><span>Serving size</span><span>${p.size}</span></div><div class="nf-bar"></div>
<div class="nf-row nf-2h"><span></span><b>Per serving</b><b>Per container</b></div>
<div class="nf-row nf-2k"><b>Calories</b><b>${p.amount('calories')}</b><b>${all.amount('calories')}</b></div><div class="nf-mid"></div>
<div class="nf-row nf-2h nf-2d"><span></span><b>% DV*</b><b>% DV*</b></div>
${row('fat', '<b>Total Fat</b>')}${row('saturated', 'Saturated Fat', 'nf-in')}${row('trans', '<i>Trans</i> Fat', 'nf-in')}${row('cholesterol', '<b>Cholesterol</b>')}${row('sodium', '<b>Sodium</b>')}${row('carbs', '<b>Total Carb.</b>')}${row('fiber', 'Dietary Fiber', 'nf-in')}${row('sugars', 'Total Sugars', 'nf-in')}${row('addedSugars', 'Incl. Added Sugars', 'nf-in nf-in3')}${row('protein', '<b>Protein</b>')}<div class="nf-bar"></div>
${VITAMIN_NAMES.map(([key, name]) => row(key, name, key === 'vitaminD' ? 'nf-2v nf-2f' : 'nf-2v')).join('')}<div class="nf-mid"></div>
<div class="nf-foot">${FOOTNOTE}</div></div>`;
}

function tabular(p) {
  const row = (key, name, className = '') => `<div class="nf-row ${className}"><span>${name} ${p.amount(key)}</span><b>${p.percent(key)}</b></div>`;
  const head = '<div class="nf-tabhead"><span>Amount/serving</span><span>% Daily Value*</span></div><div class="nf-mid"></div>';
  return `<div class="nf" style="width:403.2pt"><div class="nf-tab"><div>${wideTitle(['Nutrition', 'Facts'], 104, 26)}${p.servings ? `<div class="nf-servings">${p.servings}</div>` : ''}<div class="nf-size"><span>Serving size</span><span>${p.size}</span></div><div class="nf-cal"><span>Calories<br><span class="nf-small" style="display:block;font-size:6.5pt;line-height:8pt;text-align:left">per serving</span></span><span>${p.amount('calories')}</span></div></div>
<div>${head}${row('fat', '<b>Total Fat</b>')}${row('saturated', 'Saturated Fat', 'nf-in')}${row('trans', '<i>Trans</i> Fat', 'nf-in')}${row('cholesterol', '<b>Cholesterol</b>')}${row('sodium', '<b>Sodium</b>')}</div>
<div>${head}${row('carbs', '<b>Total Carbohydrate</b>')}${row('fiber', 'Dietary Fiber', 'nf-in')}${row('sugars', 'Total Sugars', 'nf-in')}<div class="nf-row nf-in2"><span>${added(p.amount('addedSugars'))}</span><b>${p.percent('addedSugars')}</b></div>${row('protein', '<b>Protein</b>')}</div></div>
<div class="nf-bar" style="margin-top:2pt"></div><div class="nf-vit">${VITAMIN_NAMES.map(([key, name]) => `<span>${name} ${p.amount(key)} ${p.percent(key)}</span>`).join('<span>•</span>')}</div><div class="nf-hair"></div><div class="nf-foot">${FOOTNOTE}</div></div>`;
}

function linear(p) {
  const dv = (key) => (p.percent(key) ? ` (${p.percent(key)} DV)` : '');
  const bold = (key, name) => `<b>${name}</b> ${p.amount(key)}${dv(key)}`;
  const plain = (key, name) => `${name} ${p.amount(key)}${dv(key)}`;
  return `<div class="nf nf-lin" style="width:273.6pt"><span class="nf-lt">${TITLE}</span> ${p.servings ? `${p.servings}, ` : ''}<b>Serving size: ${p.size},</b> Amount per serving: <span class="nf-lc">Calories</span> <span class="nf-lcn">${p.amount('calories')}</span>, ${bold('fat', 'Total Fat')}, ${plain('saturated', 'Sat. Fat')}, ${plain('trans', '<i>Trans</i> Fat')}, ${bold('cholesterol', 'Cholesterol')}, ${bold('sodium', 'Sodium')}, ${bold('carbs', 'Total Carbohydrate')}, ${plain('fiber', 'Fiber')}, ${plain('sugars', 'Total Sugars')} (${added(p.amount('addedSugars'))}${p.percent('addedSugars') ? `, ${p.percent('addedSugars')} DV` : ''}), ${bold('protein', 'Protein')}, ${VITAMIN_NAMES.map(([key, name]) => `${name} ${p.amount(key)} (${p.percent(key)} DV)`).join(', ')}. <span class="nf-small">% DV = % Daily Value</span></div>`;
}

/** The label as HTML, for the preview and for paper. Everything typed is escaped. label: null for a blank one; label.count: servings in the pack, for the two columns. */
export function nutritionLabelHtml(label, layout = 'vertical') {
  const p = parts(label);
  const html = layout === 'dual' ? dual(p, parts(label, label?.count ?? 1)) : layout === 'tabular' ? tabular(p) : layout === 'linear' ? linear(p) : vertical(p);
  // Only our own styles: a typed "1pt" stays as typed, and typed quotes are escaped so they can't look like a style
  return html.replace(/style="[^"]*"/g, scalable);
}

// ---- Paper ----

/** Where a layout can be printed on its own. */
export const NUTRITION_SHEETS = [
  { id: 'letter', label: 'Plain letter paper, to cut out', layouts: ['vertical', 'tabular', 'linear', 'dual'], perPage: { vertical: 6, tabular: 4, linear: 10, dual: 4 } },
  { id: '4x6', label: '4 × 6 in, label printer', layouts: ['vertical', 'linear', 'dual'], perPage: { vertical: 1, linear: 1, dual: 1 }, page: 'size:4in 6in;margin:0', width: 4, height: 6 },
  { id: '6x4', label: '6 × 4 in, label printer (sideways)', layouts: ['tabular'], perPage: { tabular: 1 }, page: 'size:6in 4in;margin:0', width: 6, height: 4 },
  { id: '4x3.33', label: '4 × 3⅓ in sheet, 6 labels', layouts: ['linear'], perPage: { linear: 6 }, cellHeight: 10 / 3 },
  { id: '4x2', label: '4 × 2 in sheet, 10 labels', layouts: ['linear'], perPage: { linear: 10 }, cellHeight: 2 },
];
/** paper 'a4': the letter label sheets drop out, and plain paper is A4. */
export const sheetsFor = (layout, paper = 'letter') => NUTRITION_SHEETS.filter((sheet) => sheet.layouts.includes(layout) && !(paper === 'a4' && sheet.cellHeight))
  .map((sheet) => (paper === 'a4' && sheet.id === 'letter' ? { ...sheet, label: 'Plain A4 paper, to cut out', page: 'size:A4;margin:0' } : sheet));

export function nutritionSheetHtml(label, { layout = 'vertical', sheetId = 'letter', copies, name = '', paper } = {}) {
  const sheet = sheetsFor(layout, paper).find((item) => item.id === sheetId) ?? NUTRITION_SHEETS[0];
  const perPage = sheet.perPage[layout];
  const count = Math.max(1, Math.min(300, Math.round(copies) || perPage));
  const html = nutritionLabelHtml(label, layout);
  const cell = `<div class="cell">${html}</div>`;
  const pages = [];
  for (let done = 0; done < count; done += perPage) pages.push(`<div class="page">${cell.repeat(Math.min(perPage, count - done))}</div>`);
  const { width, height } = layoutOf(layout);
  const css = sheet.width
    ? `.page{width:${sheet.width}in;height:${sheet.height}in;display:flex;align-items:center;justify-content:center;overflow:hidden;break-after:page}`
    : sheet.cellHeight
      ? `.page{width:8.5in;height:10.98in;padding:.5in 0 0 .15625in;display:grid;grid-template-columns:4in 4in;column-gap:.1875in;grid-auto-rows:${Number(sheet.cellHeight.toFixed(4))}in;overflow:hidden;break-after:page}.cell{display:flex;align-items:center;justify-content:center;overflow:hidden}`
      : `.page{padding:.4in;display:grid;grid-template-columns:repeat(${{ vertical: 3, tabular: 1, linear: 2, dual: 2 }[layout]},${width + (layout === 'linear' ? 0.05 : 0.15)}in);grid-auto-rows:${height + 0.2}in;align-content:start;break-after:page}`;
  return printDocument({ title: `${name || (label ? 'Nutrition Facts' : 'Blank Nutrition Facts')} label`, page: sheet.page ?? 'size:letter;margin:0', body: pages.join(''), css: `${NUTRITION_CSS}${css}.page:last-child{break-after:auto}` });
}
