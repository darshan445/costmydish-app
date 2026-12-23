/**
 * Trying other amounts beside the live nutrition numbers, without touching the recipe.
 * typed: { line id: text }. An amount the person hasn't changed, or that isn't a number yet, stays as in the recipe.
 */
import { recipeTotals } from './nutrition.js';
import { readNumber } from './tool-number.js';

export const amountRule = { allowZero: true, max: 1000000 };
const amountOf = (line, typed) => (typed[line.id] == null ? null : readNumber(typed[line.id], amountRule)) ?? line.qty;

/** Totals of the counted lines with the typed amounts. */
export const triedTotals = (counted, typed) => recipeTotals(counted.map((line) => ({ ...line, grams: (line.grams * amountOf(line, typed)) / line.qty })).filter((line) => line.grams > 0));

/** [{ id: ingredient id, unit, from, to }]: what is different from the recipe. The same ingredient on two lines counts as one. */
export const changedAmounts = (lines, typed) => [...lines.reduce((all, line) => {
  const key = `${line.key} ${line.unit}`;
  const entry = all.get(key) ?? { id: line.key, unit: line.unit, from: 0, to: 0 };
  return all.set(key, { ...entry, from: entry.from + line.qty, to: entry.to + amountOf(line, typed) });
}, new Map()).values()].filter(({ from, to }) => Math.abs(from - to) > 1e-9);

/** Puts changed amounts into rows of a recipe. read(row) → { id, unit, qty } · write(row, qty). An ingredient on two rows keeps its split; 0 takes it out. */
export function applyAmounts(rows, changes, read, write) {
  return rows.flatMap((row) => {
    const { id, unit, qty } = read(row);
    const change = changes.find((item) => item.id === id && item.unit === unit);
    if (!change) return [row];
    return change.to > 0 ? [write(row, String(Number(((qty * change.to) / change.from).toFixed(3))))] : [];
  });
}

/** For the address of the edit page: "id~g~120~150,…" and back. */
export const amountsParam = (changes) => changes.map(({ id, unit, from, to }) => [id, unit, from, to].join('~')).join(',');
export const readAmountsParam = (text) => String(text ?? '').split(',').map((part) => part.split('~')).filter((part) => part.length === 4).map(([id, unit, from, to]) => ({ id, unit, from: Number(from), to: Number(to) })).filter(({ from, to }) => from > 0 && to >= 0);
