import { dishRowFromSheet } from './dish-rows.js';
import { toSellingUnit } from './food-cost.js';
import { MAX_LINES, readRecipe, UNREAD_REASONS } from './recipe-text.js';

const isHeader = (cells) => cells.some((cell) => /^ingredients?$/i.test(cell)) && cells.some((cell) => /^(amount|qty|quantity)( used)?$/i.test(cell));

/** Excel keeps 5% as 0.05: the waste column becomes plain percentages again. */
function withPlainWaste(rows) {
  const at = rows.findIndex(isHeader);
  const column = at < 0 ? -1 : rows[at].findIndex((cell) => /^waste\b/i.test(cell));
  if (column < 0) return rows;
  return rows.map((cells, index) => {
    const value = Number(cells[column]);
    return index > at && value > 0 && value < 1 ? cells.map((cell, i) => (i === column ? String(Number((value * 100).toFixed(4))) : cell)) : cells;
  });
}

/** The value next to a label above the ingredients, such as "Target food cost % | 0.3". */
function labelled(rows, pattern) {
  for (const cells of rows.slice(0, rows.findIndex(isHeader))) {
    const at = cells.findIndex((cell) => pattern.test(cell));
    if (at >= 0) return cells.slice(at + 1).find(Boolean) ?? '';
  }
  return '';
}

const positive = (text) => (Number(text) > 0 ? Number(text) : null);

/**
 * The recipes in a file from readSheetFile: [{ sheet, name, yieldQty, yieldUnit, targetPercent, sellingPrice, rows, unread: [{ text, why }], tooLong }].
 * A sheet counts as a recipe when it has an ingredient header with rows under it, so menu and unit lists are left out.
 */
export function recipesFromSheets(sheets, { unitSystem = 'metric' } = {}) {
  return sheets.flatMap((sheet) => {
    const rows = withPlainWaste(sheet.rows);
    if (!rows.some(isHeader)) return [];
    const recipe = readRecipe(rows.map((cells) => cells.map((cell) => cell.replace(/\t/g, ' ')).join('\t')).join('\n'));
    if (recipe.lines.length === 0 && recipe.unread.length === 0) return [];
    const made = recipe.lines.slice(0, MAX_LINES).map((line) => [line, dishRowFromSheet(line, { unitSystem })]);
    const target = positive(labelled(rows, /^target food cost/i));
    const word = labelled(rows, /^portion word/i).toLowerCase().trim();
    return [{
      sheet: sheet.name,
      name: recipe.name,
      yieldQty: recipe.yieldQty,
      yieldUnit: word ? toSellingUnit(word) : recipe.yieldUnit,
      targetPercent: target ? String(Number((target < 1 ? target * 100 : target).toFixed(2))) : '',
      sellingPrice: positive(labelled(rows, /^(your )?selling price/i))?.toString() ?? '',
      rows: made.flatMap(([, row]) => (row ? [row] : [])),
      unread: [...recipe.unread.map((line) => ({ text: line.text.slice(0, 160), why: (UNREAD_REASONS[line.reason] ?? 'We couldn’t read this row.').replace(/,? or skip it\.$/, '.') })),
        ...made.flatMap(([line, row]) => (row ? [] : [{ text: line.raw.slice(0, 160), why: 'The amount used doesn’t fit the pack unit. Use a weight for both, or a volume for both.' }]))],
      tooLong: recipe.tooLong,
    }];
  });
}
