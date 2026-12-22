/** Product pricing maths for makers. Amounts per item, percentages as whole numbers (30 = 30%). */

/** Profit, margin (profit ÷ price) and markup (profit ÷ cost) at a price. */
export function priceResult(cost, price) {
  const profit = price - cost;
  return { price, profit, margin: price > 0 ? (profit / price) * 100 : null, markup: cost > 0 ? (profit / cost) * 100 : null };
}

/** Build up from materials and time: (materials + packaging + labour) + overheads + profit = wholesale; × multiplier = retail. */
export function buildUpPrice({ materials, packaging, minutes, hourlyRate, overheadPercent, profitPercent, retailMultiplier }) {
  const labour = (minutes / 60) * hourlyRate;
  const cost = (materials + packaging + labour) * (1 + overheadPercent / 100);
  const wholesale = cost * (1 + profitPercent / 100);
  return { labour, cost, wholesale: priceResult(cost, wholesale), retail: priceResult(cost, wholesale * retailMultiplier) };
}

/**
 * Selling price from a known cost: cost ÷ (1 − margin %), or cost + profit when `method` is 'profit'.
 * Null when the margin is 100% or more, which no price can reach.
 */
export function sellingPrice({ cost, method = 'margin', marginPercent, profitAmount }) {
  if (method === 'profit') return cost + profitAmount;
  if (!(marginPercent < 100)) return null;
  return cost / (1 - marginPercent / 100);
}
