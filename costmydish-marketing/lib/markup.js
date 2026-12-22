/** Markup is profit ÷ cost. Margin is profit ÷ price. Percents in and out; money unrounded. */
export function marginFromMarkup(markup) {
  return markup > -100 ? (markup / (100 + markup)) * 100 : null;
}

export function markupFromMargin(margin) {
  return margin < 100 ? (margin / (100 - margin)) * 100 : null;
}

export const MARKUP_FIELDS = { cost: 'Cost', price: 'Selling price', markup: 'Markup', profit: 'Profit' };
/** Which two values the visitor knows. */
export const MARKUP_PAIRS = [
  ['cost-markup', 'Cost and markup'], ['cost-price', 'Cost and price'], ['cost-profit', 'Cost and profit'],
  ['price-markup', 'Price and markup'], ['price-profit', 'Price and profit'], ['profit-markup', 'Profit and markup'],
];

/** { cost, price, markup, profit, margin } from any two of them, or null when they don't give a real answer. */
export function solveMarkup(pair, first, second) {
  if (first == null || second == null) return null;
  let cost;
  let price;
  if (pair === 'cost-markup') [cost, price] = [first, first * (1 + second / 100)];
  else if (pair === 'cost-price') [cost, price] = [first, second];
  else if (pair === 'cost-profit') [cost, price] = [first, first + second];
  else if (pair === 'price-markup') [cost, price] = [first / (1 + second / 100), first];
  else if (pair === 'price-profit') [cost, price] = [first - second, first];
  else if (pair === 'profit-markup' && second > 0) [cost, price] = [first / (second / 100), first / (second / 100) + first];
  if (!(cost > 0) || !(price > 0)) return null;
  const profit = price - cost;
  return { cost, price, profit, markup: (profit / cost) * 100, margin: (profit / price) * 100 };
}

/** 33.33 → "33.3%", 50 → "50%". */
export function percentText(value) {
  return value == null ? '—' : `${Number(value.toFixed(1)).toLocaleString('en-US')}%`;
}
