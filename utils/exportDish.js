import * as Print from 'expo-print';
import { File, Paths } from 'expo-file-system';
import { generateRecipePDFHTML } from './pdf';
import { downloadLocalFile, downloadTextFile } from './downloadFile';
import { formatCurrency, formatFoodCostPercent, formatQuantity } from './format';
import { formatSellingFormatName, labelPerSellingUnit } from './sellingFormat';
import { formatUnitLabel, formatUnitLabelFor } from '../constants/units';
import { roundPriceUp } from '../lib/calculations';

function slugifyFilename(name) {
  const base = String(name ?? 'dish')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'dish';
}

function csvEscape(value) {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function csvRow(cells) {
  return cells.map(csvEscape).join(',');
}

/**
 * Spreadsheet-friendly cost sheet: summary, selling formats, ingredient lines.
 */
export function generateDishCsv({
  recipe,
  ingredientCosts = [],
  recipeIngredients = [],
  formatMetrics = [],
  dish = null,
  currencySymbol = '$',
  generatedAt = new Date(),
}) {
  const symbol = currencySymbol || '$';
  const lines = [];
  const money = (n) => (n == null || Number.isNaN(n) ? '' : formatCurrency(n, symbol));

  lines.push(csvRow(['CostMyDish cost sheet']));
  lines.push(csvRow(['Dish', recipe?.name ?? '']));
  lines.push(csvRow(['Category', recipe?.category ? String(recipe.category).replace(/_/g, ' ') : '']));
  lines.push(csvRow(['Target food cost %', recipe?.target_food_cost_percent ?? '']));
  if (dish?.yieldQuantity != null) {
    lines.push(csvRow(['Yield quantity', formatQuantity(dish.yieldQuantity)]));
  }
  lines.push(csvRow(['Total dish cost', dish?.hasAnyCost ? money(dish.totalCost) : '']));
  lines.push(csvRow(['Downloaded', generatedAt.toISOString().slice(0, 10)]));
  lines.push('');

  lines.push(csvRow([
    'Selling format',
    'Selling price',
    'Cost per unit',
    'Food cost %',
    'Profit per unit',
    'Dish profit',
    'Suggested min price',
    'Margin status',
  ]));

  if (formatMetrics?.length) {
    for (const fm of formatMetrics) {
      const unitLabel = fm.selling_unit_label ?? formatUnitLabel(fm.selling_unit_name ?? 'piece');
      lines.push(csvRow([
        formatSellingFormatName(unitLabel, fm.unit_quantity, recipe?.name),
        money(fm.price),
        money(fm.costPerUnit),
        formatFoodCostPercent(fm.fcp),
        money(fm.profitPerFormat),
        money(fm.batchProfit),
        fm.recommendedPrice != null ? money(roundPriceUp(fm.recommendedPrice)) : '',
        fm.marginStatus ?? '',
      ]));
    }
  } else if (dish) {
    lines.push(csvRow([
      labelPerSellingUnit('Price per', dish.defaultUnitWord ?? 'unit'),
      '',
      dish.hasAnyCost ? money(dish.costPerUnit) : '',
      '',
      '',
      '',
      dish.hasAnyCost ? money(dish.suggestedPrice) : '',
      '',
    ]));
  }

  lines.push('');
  lines.push(csvRow([
    'Ingredient',
    'Used qty',
    'Used unit',
    'Cost in dish',
    '% of dish cost',
    'Buy price',
    'Buy qty',
    'Buy unit',
    'Waste %',
  ]));

  const totalCost = Number(dish?.totalCost ?? 0);
  const hasAnyCost = Boolean(dish?.hasAnyCost ?? totalCost > 0);

  for (const ri of recipeIngredients ?? []) {
    const ing = ri.ingredient ?? {};
    const costItem = ingredientCosts.find((c) => c.ingredientId === ri.ingredient_id);
    const cost = costItem?.cost ?? 0;
    const error = costItem?.error;
    const pct = hasAnyCost && !error && totalCost > 0 ? `${((cost / totalCost) * 100).toFixed(0)}%` : '';
    lines.push(csvRow([
      ing.name ?? ri.name ?? 'Unknown',
      formatQuantity(ri.quantity),
      formatUnitLabelFor(ri.unit, ri.quantity),
      error ? '' : money(cost),
      pct,
      ing.purchase_price != null ? money(Number(ing.purchase_price)) : '',
      ing.purchase_quantity != null ? formatQuantity(ing.purchase_quantity) : '',
      ing.purchase_unit ? formatUnitLabel(ing.purchase_unit) : '',
      ing.waste_percent != null ? String(ing.waste_percent) : '',
    ]));
  }

  lines.push(csvRow([
    'TOTAL',
    '',
    '',
    hasAnyCost ? money(totalCost) : '',
    hasAnyCost ? '100%' : '',
    '',
    '',
    '',
    '',
  ]));

  return `\uFEFF${lines.join('\n')}`;
}

/** Full library backup / price list for Excel. */
export function generateLibraryCsv({
  ingredients = [],
  currencySymbol = '$',
  generatedAt = new Date(),
}) {
  const symbol = currencySymbol || '$';
  const money = (n) => (n == null || Number.isNaN(Number(n)) ? '' : formatCurrency(Number(n), symbol));
  const lines = [];

  lines.push(csvRow(['CostMyDish ingredient library']));
  lines.push(csvRow(['Downloaded', generatedAt.toISOString().slice(0, 10)]));
  lines.push(csvRow(['Items', ingredients.length]));
  lines.push('');
  lines.push(csvRow([
    'Name',
    'Buy price',
    'Buy quantity',
    'Buy unit',
    'Waste %',
    'Notes',
    'Updated',
  ]));

  const sorted = [...ingredients].sort((a, b) =>
    String(a.name ?? '').localeCompare(String(b.name ?? ''), undefined, { sensitivity: 'base' }),
  );

  for (const ing of sorted) {
    lines.push(csvRow([
      ing.name ?? '',
      money(ing.purchase_price),
      ing.purchase_quantity != null ? formatQuantity(ing.purchase_quantity) : '',
      ing.purchase_unit ? formatUnitLabel(ing.purchase_unit) : '',
      ing.waste_percent != null ? String(ing.waste_percent) : '',
      ing.notes ?? '',
      ing.updated_at ? String(ing.updated_at).slice(0, 10) : '',
    ]));
  }

  return `\uFEFF${lines.join('\n')}`;
}

/** Download a printable PDF cost sheet for one dish. */
export async function downloadDishPdf(payload) {
  const html = generateRecipePDFHTML(payload);
  const { uri } = await Print.printToFileAsync({ html });
  const filename = `${slugifyFilename(payload?.recipe?.name)}-cost-sheet.pdf`;
  const named = new File(Paths.cache, filename);
  const printed = new File(uri);
  let localUri = uri;
  try {
    await printed.copy(named, { overwrite: true });
    localUri = named.uri;
  } catch {
    localUri = uri;
  }
  return downloadLocalFile({
    uri: localUri,
    filename,
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: 'Download cost sheet',
  });
}

/** Download a spreadsheet cost sheet for one dish. */
export async function downloadDishCsv(payload) {
  const csv = generateDishCsv(payload);
  const filename = `${slugifyFilename(payload?.recipe?.name)}-cost-sheet.csv`;
  return downloadTextFile({
    contents: csv,
    filename,
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    dialogTitle: 'Download cost sheet',
  });
}

/** Download the full ingredient library as a spreadsheet. */
export async function downloadLibraryCsv({ ingredients, currencySymbol }) {
  const csv = generateLibraryCsv({ ingredients, currencySymbol });
  const stamp = new Date().toISOString().slice(0, 10);
  return downloadTextFile({
    contents: csv,
    filename: `costmydish-library-${stamp}.csv`,
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    dialogTitle: 'Download library',
  });
}

/** @deprecated use downloadDishPdf */
export async function shareDishPdf(payload) {
  return downloadDishPdf(payload);
}

/** @deprecated use downloadDishCsv */
export async function shareDishCsv(payload) {
  return downloadDishCsv(payload);
}
