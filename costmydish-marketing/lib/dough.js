/** Dough by baker's percentages: every weight is a share of the total flour, and the starter's flour and water are counted. */

/** Pizza styles as starting points. yeast is a % of flour in the given yeast type. */
export const STYLES = {
  neapolitan: { label: 'Neapolitan', hydration: '60', salt: '3', oil: '0', sugar: '0', yeast: '0.18', yeastType: 'fresh', starter: '0', ball: '250', size: '12' },
  newYork: { label: 'New York', hydration: '65', salt: '3', oil: '2', sugar: '2', yeast: '0.2', yeastType: 'active', starter: '0', ball: '375', size: '16' },
  detroit: { label: 'Detroit (pan)', hydration: '75', salt: '2', oil: '0', sugar: '0', yeast: '0.7', yeastType: 'instant', starter: '0', ball: '535', size: '14' },
  sourdough: { label: 'Sourdough pizza', hydration: '62', salt: '2.5', oil: '0', sugar: '0', yeast: '0', yeastType: 'instant', starter: '33', ball: '230', size: '11' },
  sourdoughBread: { label: 'Sourdough bread', hydration: '68', salt: '2', oil: '0', sugar: '0', yeast: '0', yeastType: 'instant', starter: '20', ball: '750', size: '12' },
  bread: { label: 'Bread loaf', hydration: '68', salt: '2', oil: '0', sugar: '0', yeast: '1', yeastType: 'instant', starter: '0', ball: '800', size: '12' },
};

export const YEAST_TYPES = [['instant', 'Instant'], ['active', 'Active dry'], ['fresh', 'Fresh']];
// Weight of each type that does the work of 1 g of fresh yeast
const YEAST_FACTOR = { fresh: 1, active: 0.42, instant: 0.315 };

export function convertYeast(value, from, to) {
  return (value * YEAST_FACTOR[to]) / YEAST_FACTOR[from];
}

/** Dough for a round pizza of `inches` across, at `gramsPerSquareInch`. */
export function doughForSize(inches, gramsPerSquareInch) {
  return Math.PI * (inches / 2) ** 2 * gramsPerSquareInch;
}

/** Dough weight per square inch. A 16 inch New York pizza at 375 g is 1.87. */
export const THICKNESS = [['1.6', 'Thin'], ['1.87', 'Medium'], ['2.4', 'Thick']];

/**
 * percents: hydration, salt, oil, sugar, yeast, starter (% of total flour); starterHydration 100 = equal flour and water.
 * extra: % more dough for what sticks to the bowl. Returns weights in grams, or null when it can't be made.
 */
export function doughRecipe({ balls, ballWeight, hydration, salt = 0, oil = 0, sugar = 0, yeast = 0, starter = 0, starterHydration = 100, extra = 0 }) {
  if (!(balls > 0) || !(ballWeight > 0) || hydration == null || !(starterHydration > 0)) return null;
  const total = balls * ballWeight * (1 + extra / 100);
  const flourTotal = total / (1 + (hydration + salt + oil + sugar + yeast) / 100);
  const share = (percent) => (flourTotal * percent) / 100;
  const starterWeight = share(starter);
  const starterFlour = starterWeight / (1 + starterHydration / 100);
  const starterWater = starterWeight - starterFlour;
  const waterTotal = share(hydration);
  // The starter alone already holds more flour or water than the dough needs
  if (starterFlour > flourTotal || starterWater > waterTotal + 1e-9) return null;
  return {
    total,
    flourTotal,
    waterTotal,
    flour: flourTotal - starterFlour,
    water: waterTotal - starterWater,
    starter: starterWeight,
    starterFlour,
    starterWater,
    salt: share(salt),
    oil: share(oil),
    sugar: share(sugar),
    yeast: share(yeast),
  };
}

/** 743 g, 12.4 g, 0.8 g: what a kitchen or pocket scale can show. */
export function gramsText(value) {
  if (value >= 100) return `${Math.round(value).toLocaleString('en-US')} g`;
  if (value >= 10) return `${Number(value.toFixed(1))} g`;
  return `${Number(value.toFixed(2))} g`;
}
