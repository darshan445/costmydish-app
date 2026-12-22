import { csvEscape } from './export-dish.js';

/**
 * Classic menu engineering (Kasavana & Smith): contribution margin = price − cost; an item is high-profit when its
 * margin is above the sales-weighted average, and popular when its share of sales is at least 70% of an equal share.
 */
export function classifyMenu(items) {
  const valid = items.filter((item) => item.cost != null && item.price != null && item.sold != null);
  const totalSold = valid.reduce((sum, item) => sum + item.sold, 0);
  const totalMargin = valid.reduce((sum, item) => sum + (item.price - item.cost) * item.sold, 0);
  const avgMargin = totalSold > 0 ? totalMargin / totalSold : 0;
  const popularityLine = valid.length > 0 ? (1 / valid.length) * 0.7 : 0;
  const rows = valid.map((item) => {
    const margin = item.price - item.cost;
    const mix = totalSold > 0 ? item.sold / totalSold : 0;
    const highProfit = margin >= avgMargin;
    const popular = mix >= popularityLine;
    const kind = highProfit ? (popular ? 'star' : 'puzzle') : popular ? 'plowhorse' : 'dog';
    return { ...item, margin, mix, foodCostPct: item.price > 0 ? (item.cost / item.price) * 100 : null, kind };
  });
  return { rows, avgMargin, popularityLine, totalSold, totalMargin };
}

/** The item that earned the most in total (margin × sold), or null for an empty menu. */
export function topEarner(rows) {
  return rows.reduce((best, row) => (!best || row.margin * row.sold > best.margin * best.sold ? row : best), null);
}

const round = (value, digits = 2) => (value == null ? '' : value.toFixed(digits));

/** The worksheet as CSV, one line per item, for Excel or Google Sheets. `labels` names each class. */
export function menuCsv(rows, labels) {
  const head = ['Item', 'Plate cost', 'Menu price', 'Sold', 'Contribution margin', 'Food cost %', 'Menu mix %', 'Total margin', 'Class'];
  const lines = rows.map((row) =>
    [csvEscape(row.name), round(row.cost), round(row.price), row.sold, round(row.margin), round(row.foodCostPct, 1), round(row.mix * 100, 1), round(row.margin * row.sold), csvEscape(labels[row.kind])].join(','),
  );
  return `\ufeff${[head.join(','), ...lines].join('\r\n')}\r\n`;
}
