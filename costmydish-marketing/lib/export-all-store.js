'use client';

import { loadLibrary } from '@/lib/dashboard-data';
import { downloadFile, downloadPdf, downloadTextFile } from '@/lib/download';
import { accountSheets, exportFilename, joinPages, recipesCsv } from '@/lib/export-all';
import { generateDishSheetHtml } from '@/lib/export-dish';
import { kitchenSheetHtml } from '@/lib/kitchen-sheet';
import { loadPackaging } from '@/lib/packaging-store';
import { loadQuotes } from '@/lib/quote-store';
import { loadAllMethods } from '@/lib/recipe-method';
import { stepsList } from '@/lib/steps';
import { loadStock } from '@/lib/stock-store';
import { loadAllWholesale } from '@/lib/wholesale';
import { writeXlsx } from '@/lib/xlsx-write';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

/**
 * Makes and saves one file. kind: 'xlsx' (everything), 'csv' (a row per recipe), 'costs' (a PDF with a cost sheet per recipe) or 'book' (a PDF with the kitchen sheets, no prices).
 * yields(dish): how much a recipe makes, as text. Nothing is left out quietly: when a part can't be loaded, it throws.
 */
export async function downloadAll(kind, { userId, dishes, symbol, code, yields }) {
  if (kind === 'csv') {
    downloadTextFile(recipesCsv({ dishes, wholesale: await loadAllWholesale({ strict: true }) }, code), exportFilename('recipes', 'csv'));
  } else if (kind === 'xlsx') {
    const [wholesale, library, packaging, stock, quotes, methods] = await Promise.all([loadAllWholesale({ strict: true }), loadLibrary(userId), loadPackaging(), loadStock(), loadQuotes(), loadAllMethods()]);
    const file = await writeXlsx(accountSheets({ dishes, wholesale, library: library.items, packaging, stock, quotes, methods }, code));
    downloadFile(new Blob([file], { type: XLSX }), exportFilename('everything', 'xlsx'));
  } else if (kind === 'costs') {
    await downloadPdf(generateDishSheetHtml({ dishes: [...dishes].sort(byName), symbol }), exportFilename('cost-sheets', 'pdf').replace(/\.pdf$/, ''));
  } else {
    const methods = await loadAllMethods({ photos: true });
    const pages = [...dishes].filter((dish) => dish.cost.lines.length).sort(byName).map((dish) => {
      const method = methods.get(dish.id);
      return kitchenSheetHtml({ dish, makes: Number(dish.cost.main.quantity), yields: yields(dish), steps: stepsList(method?.steps), photo: method?.photo });
    });
    await downloadPdf(joinPages(pages, 'Recipe book'), exportFilename('recipe-book', 'pdf').replace(/\.pdf$/, ''));
  }
}
