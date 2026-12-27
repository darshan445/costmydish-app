/**
 * Prices that are easy to charge, just above a suggested one: $5.36 → $5.50 and $6.00. Never below it, so they always cover what it covers.
 * The steps grow with the price, so $148.20 gives $149 and $150 and not $148.25. At most three, the nearest first.
 */
const STEPS = [[20, [0.25, 0.5, 1]], [200, [1, 5]], [2000, [5, 10, 50]], [Infinity, [50, 100, 500]]];

export function easyPrices(suggested) {
  const price = Number(suggested);
  if (!Number.isFinite(price) || price <= 0) return [];
  const steps = STEPS.find(([below]) => price < below)[1];
  return [...new Set(steps.map((step) => Number((Math.ceil(price / step - 1e-9) * step).toFixed(2))))].filter((easy) => easy > price + 0.004);
}
