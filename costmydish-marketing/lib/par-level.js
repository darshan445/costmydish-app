/**
 * Par level = (weekly use + safety stock) ÷ deliveries per week, as in the Excel template.
 * safetyPercent is a share of weekly use. Returns { par, exact, order } or null when use or deliveries is missing.
 */
export function parLevel({ weeklyUse, safetyPercent = 0, deliveries, onHand = 0 }) {
  if (!(weeklyUse > 0) || !(deliveries > 0)) return null;
  const exact = (weeklyUse * (1 + safetyPercent / 100)) / deliveries;
  // The small nudge keeps 80 ÷ 2 at 40 instead of 41 after floating point maths
  const par = Math.ceil(exact - 1e-9);
  return { par, exact, order: Math.max(0, Math.ceil(par - (onHand ?? 0) - 1e-9)) };
}
