/** Weight to cups for the ingredients of /cups-to-grams, as amounts you can measure. Same weights, other direction. */
export const GRAMS_PER_OZ = 28.349523125;
const TSP_PER_CUP = 48;
const PARTS = [[0, ''], [12, '¼'], [16, '⅓'], [24, '½'], [32, '⅔'], [36, '¾']];
const SPOON = { 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' };

export function gramsToCups(grams, item) {
  return grams / (item.exactGrams ?? item.gramsPerCup);
}

/** Cups as measures: 0.8333 → "¾ cup + 1 tbsp + 1 tsp". step: smallest teaspoon to round to. */
export function cupMeasure(cups, step) {
  if (!(cups > 0)) return '';
  const raw = cups * TSP_PER_CUP;
  const unit = step ?? (raw < 3 ? 0.25 : 0.5);
  const total = Math.round(raw / unit) * unit;
  if (total === 0) return 'less than ⅛ tsp';
  const whole = Math.floor(total / TSP_PER_CUP + 1e-9);
  const rest = total - whole * TSP_PER_CUP;
  // Fewest scoops; on a tie the bigger cup measure
  let best = null;
  for (const [size, glyph] of PARTS) {
    const spoons = rest - size;
    if (spoons < 0) continue;
    const tbsp = Math.floor(spoons / 3 + 1e-9);
    const tsp = spoons - tbsp * 3;
    const scoops = (size ? 1 : 0) + tbsp + (tsp ? 1 : 0);
    if (!best || scoops <= best.scoops) best = { scoops, size, glyph, tbsp, tsp };
  }
  const cupPart = whole || best.size ? `${whole || ''}${best.glyph} ${whole + best.size / TSP_PER_CUP > 1 ? 'cups' : 'cup'}` : '';
  const tspWhole = Math.floor(best.tsp);
  const tspPart = best.tsp ? `${tspWhole || ''}${SPOON[best.tsp - tspWhole]} tsp` : '';
  return [cupPart, best.tbsp ? `${best.tbsp} tbsp` : '', tspPart].filter(Boolean).join(' + ');
}

/** Everything the converter shows for an amount in g or oz, or null. */
export function convertToCups(amount, unit, item) {
  if (!(amount > 0)) return null;
  const grams = unit === 'oz' ? amount * GRAMS_PER_OZ : amount;
  const cups = gramsToCups(grams, item);
  return { grams, cups, tablespoons: cups * 16, measure: cupMeasure(cups) };
}
