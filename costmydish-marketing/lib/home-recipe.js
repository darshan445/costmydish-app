/** The homepage recipe box: a pasted recipe as priceable rows, and what it costs so far. */
import { rowFromLine, rowNeeds } from './dish-rows.js';
import { dishSummary, ingredientLineCost, wholeNumberError } from './food-cost.js';
import { MAX_PASTE_LINES, readRecipe } from './recipe-paste.js';

export function recipeFromText(text, { imperial = false } = {}) {
  const recipe = readRecipe(text);
  return {
    name: recipe.name,
    makes: recipe.yieldQty,
    yieldUnit: recipe.yieldUnit ?? 'serving',
    rows: recipe.lines.slice(0, MAX_PASTE_LINES).map((line, index) => ({ ...rowFromLine(line, { unitSystem: imperial ? 'imperial' : 'metric' }), id: `line-${index}` })),
    unread: recipe.unread,
    tooLong: recipe.tooLong,
  };
}

/**
 * The cost counts only finished rows; `complete` says whether that is the whole recipe. The cost per serving and the
 * price are left out until it is, so a half-priced recipe never looks cheap.
 */
export function homeCost(rows, makes, targetPercent = '30') {
  const done = rows.filter((row) => rowNeeds(row) === 'done');
  const total = done.reduce((sum, row) => sum + ingredientLineCost(row).cost, 0);
  const complete = rows.length > 0 && done.length === rows.length;
  const madeOk = String(makes).trim() !== '' && !wholeNumberError(makes);
  const summary = complete && madeOk ? dishSummary({ totalCost: total, quantityMade: makes, targetPercent, sellingPrice: '' }) : null;
  return { total, priced: done.length, complete, madeOk, perUnit: summary?.costPerUnit ?? null, suggested: summary?.suggestedPrice ?? null };
}

const UNIT_TEXT = { each: '', fl_oz: 'fl oz', l: 'litres' };
/** The rows as plain recipe lines, for the nutrition calculator and the label maker. */
export function recipeText(rows) {
  return rows.filter((row) => row.name.trim() && String(row.useQty).trim())
    .map((row) => [row.useQty, UNIT_TEXT[row.useUnit] ?? row.useUnit, row.name.trim()].filter(Boolean).join(' ')).join('\n');
}
