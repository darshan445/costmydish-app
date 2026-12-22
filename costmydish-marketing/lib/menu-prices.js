/** Several dishes priced together for /menu-pricing-calculator. Costs and prices are numbers or null. */
import { csvEscape } from './export-dish.js';
import { roundPriceUp } from './food-cost.js';

/** Price for a target food cost %, rounded up to the step: 0.01, 0.25, 0.5 or 1, or 'x.95' for the next price ending in .95. */
export function menuPrice(cost, targetPercent, step = '0.01') {
  if (!(cost > 0) || !(targetPercent > 0) || targetPercent >= 100) return null;
  const exact = cost / (targetPercent / 100);
  if (step === 'x.95') return Number((Math.ceil(exact - 0.95 - 1e-9) + 0.95).toFixed(2));
  const size = Number(step);
  if (!(size > 0.01)) return roundPriceUp(exact);
  return Number((Math.ceil(exact / size - 1e-9) * size).toFixed(2));
}

/** items: [{ id, name, cost, price }], price being what the menu charges now (or null). */
export function priceMenu(items, targetPercent, step) {
  const rows = items.map((item) => {
    const suggested = menuPrice(item.cost, targetPercent, step);
    const now = item.price > 0 ? item.price : null;
    return {
      ...item,
      suggested,
      nowPercent: now && item.cost > 0 ? (item.cost / now) * 100 : null,
      newPercent: suggested ? (item.cost / suggested) * 100 : null,
      profit: suggested ? suggested - item.cost : null,
      change: suggested && now ? suggested - now : null,
    };
  });
  const priced = rows.filter((row) => row.suggested);
  const sum = (key) => priced.reduce((total, row) => total + row[key], 0);
  // The average of a menu where each dish sells the same number
  return { rows, count: priced.length, averagePercent: priced.length ? (sum('cost') / sum('suggested')) * 100 : null };
}

const two = (value) => (value == null ? '' : value.toFixed(2));

export function menuPricesCsv(rows) {
  const head = ['Dish', 'Plate cost', 'Price now', 'Food cost % now', 'New price', 'New food cost %', 'Profit per plate'];
  const lines = rows.map((row) => [csvEscape(row.name), two(row.cost), two(row.price), row.nowPercent?.toFixed(1) ?? '', two(row.suggested), row.newPercent?.toFixed(1) ?? '', two(row.profit)].join(','));
  return `\ufeff${[head.join(','), ...lines].join('\r\n')}\r\n`;
}
