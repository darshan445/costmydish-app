/** Everything in the account as one file: sheets for lib/xlsx-write.js, a CSV with a row per recipe, and pages for one PDF. Pure functions: lib/export-all-store.js loads the data. */
import { costOfOne, fullCost } from './full-cost.js';
import { csvEscape, formatQuantity, plainMoney } from './export-dish.js';
import { dishStatus } from './dish-status.js';
import { UNIT_OPTIONS } from './food-cost.js';
import { quoteTotals, usedLines } from './quote.js';
import { statusText } from './quote-status.js';
import { categoryOf } from './recipe-category.js';
import { formatTitle } from './sizes.js';
import { stepsList } from './steps.js';
import { localDate, stockRow } from './stock.js';

const UNIT_NAMES = Object.fromEntries(UNIT_OPTIONS.flatMap((group) => group.units));
const unitName = (unit) => (unit ? UNIT_NAMES[unit] ?? unit : '');
const amount = (value) => (value == null || value === '' || !Number.isFinite(Number(value)) ? '' : Number(Number(value).toFixed(4)));
const share = (part, whole) => (whole > 0 && part != null ? Number(((part / whole) * 100).toFixed(1)) : '');
const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

/** One row per recipe. A cost that misses an ingredient stays empty: half a cost would look like a cheap recipe. */
function recipeRow(dish, wholesale) {
  const { cost } = dish;
  const { main } = cost;
  const known = !cost.missing && cost.totalCost > 0;
  const price = main.price ?? main.suggestedPrice;
  const full = fullCost(dish.extras, { ingredientCost: cost.totalCost, makes: main.quantity, price });
  const one = known ? costOfOne(main) : null;
  const profit = known && main.price != null ? main.price - one : null;
  return [
    dish.name, categoryOf(dish), amount(main.quantity), main.unitLabel ?? main.unitName ?? '', cost.lines.length,
    known ? cost.totalCost : '', known ? full.packaging : '', known ? full.labour : '', known ? full.overhead : '', known ? full.fees.each * main.quantity : '', known ? one * main.quantity : '',
    one ?? '', main.price ?? '', known ? main.suggestedPrice ?? '' : '', known && main.price != null ? amount(main.foodCostPercent) : '', amount(cost.target), profit ?? '', share(profit, main.price), wholesale ?? '',
    dishStatus(dish).label, dish.created_at ?? '',
  ];
}
const recipeColumns = (code) => [
  ['Recipe', 'text', 32], ['Category', 'text', 16], ['Makes', 'number', 9], ['Unit', 'text', 10], ['Ingredients', 'number', 11],
  [`Ingredient cost (${code})`, 'money'], [`Packaging (${code})`, 'money'], [`Labor (${code})`, 'money'], [`Overhead (${code})`, 'money'], [`Selling fees (${code})`, 'money'], [`Full cost of a batch (${code})`, 'money'],
  [`Cost of one (${code})`, 'money'], [`Your price (${code})`, 'money'], [`Suggested price (${code})`, 'money'], ['Food cost %', 'number', 10], ['Target food cost %', 'number', 10], [`Profit on one (${code})`, 'money'], ['Profit %', 'number', 10], [`Wholesale price (${code})`, 'money'],
  ['Status', 'text', 24], ['Added on', 'date', 12],
];

/** data: { dishes, wholesale: Map, library, packaging, stock: Map, quotes, methods: Map of recipe id → { steps } } · code: 'USD'. A part that is empty gets no sheet. */
export function accountSheets({ dishes, wholesale = new Map(), library = [], packaging = [], stock = new Map(), quotes = [], methods = new Map() }, code) {
  const recipes = [...dishes].sort(byName);
  const sizes = recipes.filter(({ cost }) => cost.formats.length > 1).flatMap((dish) => dish.cost.formats.map((format) => {
    const known = !dish.cost.missing && dish.cost.totalCost > 0;
    const profit = known && format.price != null ? format.price - costOfOne(format) : null;
    return [dish.name, format.isDefault ? `One ${format.unitLabel ?? format.unitName ?? 'piece'}`.toLowerCase().replace(/^o/, 'O') : formatTitle(format, dish.cost.main), amount(format.quantity), known ? costOfOne(format) : '', format.price ?? '', known ? format.suggestedPrice ?? '' : '', known ? amount(format.foodCostPercent) : '', profit ?? '', share(profit, format.price)];
  }));
  const lines = recipes.flatMap((dish) => dish.cost.lines.map((line) => [
    dish.name, line.name, amount(line.typed?.quantity ?? line.quantity), unitName(line.typed?.unit ?? line.unit), line.typed ? amount(line.quantity) : '', line.typed ? unitName(line.unit) : '',
    line.cost ?? '', line.cost == null ? '' : share(line.cost, dish.cost.totalCost), line.recipeId ? 'Your recipe' : line.error ?? '',
  ]));
  const counted = library.map((item) => stockRow(item, stock.get(item.id))).filter((row) => row.quantity != null).sort(byName);
  const sheets = [
    { name: 'Recipes', columns: recipeColumns(code), rows: recipes.map((dish) => recipeRow(dish, wholesale.get(dish.id))) },
    { name: 'Sizes', columns: [['Recipe', 'text', 32], ['Size', 'text', 18], ['From one batch', 'number', 11], [`Cost of one (${code})`, 'money'], [`Your price (${code})`, 'money'], [`Suggested price (${code})`, 'money'], ['Food cost %', 'number', 10], [`Profit on one (${code})`, 'money'], ['Profit %', 'number', 10]], rows: sizes },
    { name: 'Recipe ingredients', columns: [['Recipe', 'text', 32], ['Ingredient', 'text', 30], ['Amount', 'number', 10], ['Unit', 'text', 9], ['Weighs', 'number', 10], ['In', 'text', 7], [`Cost (${code})`, 'money'], ['% of the recipe', 'number', 10], ['Note', 'text', 34]], rows: lines },
    { name: 'Steps', columns: [['Recipe', 'text', 32], ['Step', 'number', 7], ['What to do', 'text', 90]], rows: recipes.flatMap((dish) => stepsList(methods.get(dish.id)?.steps).map((step, index) => [dish.name, index + 1, step])) },
    // The titles the import page knows, so this sheet can be changed and brought back
    { name: 'Ingredients', columns: [['Ingredient', 'text', 30], [`Price paid (${code})`, 'money'], ['Pack size', 'number', 10], ['Unit', 'text', 9], ['Waste %', 'number', 9], ['Notes', 'text', 34], ['Used in recipes', 'number', 10], ['Updated', 'date', 12]],
      rows: [...library].sort(byName).map((item) => [item.name, item.purchase_price, amount(item.purchase_quantity), unitName(item.purchase_unit), amount(item.waste_percent), item.notes ?? '', item.dishCount ?? 0, item.updated_at ?? '']) },
    { name: 'Packaging', columns: [['Packaging', 'text', 30], [`Cost of one (${code})`, 'money']], rows: [...packaging].sort(byName).map((item) => [item.name, item.cost]) },
    { name: 'Inventory', columns: [['Ingredient', 'text', 30], ['In stock', 'number', 10], ['Unit', 'text', 9], [`Worth (${code})`, 'money'], ['Buy more below', 'number', 11], ['Counted on', 'date', 12]], rows: counted.map((row) => [row.name, amount(row.quantity), unitName(row.unit), row.value ?? '', amount(row.lowLevel), row.countedAt ? localDate(new Date(row.countedAt)) : '']) },
    { name: 'Quotes and invoices', columns: [['Number', 'number', 9], ['Kind', 'text', 10], ['Status', 'text', 12], ['Customer', 'text', 26], ['Contact', 'text', 26], ['Date needed', 'date', 12], ['Items', 'text', 60], ['Total', 'money'], ['Paid', 'money'], ['Currency', 'text', 9], ['Last changed', 'date', 12]],
      rows: quotes.map((quote) => [quote.number, quote.kind === 'invoice' ? 'Invoice' : 'Quote', statusText(quote.kind, quote.status), quote.customer, quote.doc.contact, quote.neededOn, usedLines(quote.doc).map((line) => `${line.qty || 1} × ${line.name}`).join('\n'), quote.total, quote.kind === 'invoice' ? quoteTotals(quote.doc).paid : '', quote.doc.currency, quote.updatedAt ?? '']) },
  ];
  return sheets.filter(({ name, rows }) => name === 'Recipes' || rows.length);
}

/** One row per recipe, with plain numbers. */
export function recipesCsv({ dishes, wholesale = new Map() }, code) {
  const columns = recipeColumns(code);
  const text = (value, kind) => (value === '' || value == null ? '' : kind === 'money' ? plainMoney(value) : kind === 'number' ? formatQuantity(value) : kind === 'date' ? String(value).slice(0, 10) : value);
  return `\ufeff${[columns.map(([title]) => title), ...[...dishes].sort(byName).map((dish) => recipeRow(dish, wholesale.get(dish.id)).map((value, i) => text(value, columns[i][1])))].map((row) => row.map(csvEscape).join(',')).join('\n')}\n`;
}

/** Several pages from the same maker as one document, each on a new page. */
export function joinPages(pages, title) {
  const body = (html) => html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>'));
  const [first] = pages;
  return `${first.slice(0, first.indexOf('<body>')).replace(/<title>[^<]*<\/title>/, `<title>${plainTitle(title)}</title>`).replace('</style>', '.page+.page{break-before:page}</style>')}<body>${pages.map((html) => `<div class="page">${body(html)}</div>`).join('')}</body></html>`;
}
const plainTitle = (text) => String(text).replace(/[&<>]/g, ' ');

export const exportFilename = (name, extension, date = new Date()) => `costmydish-${name}-${localDate(date)}.${extension}`;
