/**
 * Cake servings from Wilton's serving guide: two layers, about 4 in high.
 * party: slices about 1½ × 2 in. wedding: slices about 1 × 2 in. batter: cups for ONE 2 in layer (null = not given).
 */
const rows = (shape, list) => list.map(([size, party, wedding, batter]) => ({ id: `${shape}-${size}`, shape, size, party, wedding, batter: batter ?? null }));

export const CAKES = [
  ...rows('round', [['4', 8, 8, 0.75], ['6', 12, 12, 2.25], ['8', 20, 24, 4], ['9', 24, 32, 5], ['10', 28, 38, 6], ['12', 40, 56, 8], ['14', 63, 78, 11.5], ['16', 77, 100, 16]]),
  ...rows('square', [['6', 12, 18, 3], ['8', 20, 32, 6], ['10', 30, 50, 9], ['12', 48, 72, 11.5], ['14', 63, 98, 16], ['16', 80, 128, 22]]),
  ...rows('sheet', [['7 × 11', 24, 32, 5.5], ['9 × 13', 36, 50, 10], ['11 × 15', 54, 74, 11.5], ['12 × 18', 72, 98, 16]]),
  ...rows('heart', [['6', 8, 14, 2], ['8', 18, 22, 4], ['9', 20, 28, 4.25], ['10', 24, 38, 6.5], ['12', 24, 56, 9.25], ['14', 48, 72, 13.5], ['16', 64, 94, 17]]),
  ...rows('oval', [['7¾ × 5½', 9, 13], ['10¾ × 7⅞', 20, 26], ['13½ × 9⅞', 30, 45], ['16½ × 12⅜', 44, 70]]),
];

export const SHAPES = [['round', 'Round'], ['square', 'Square'], ['sheet', 'Sheet'], ['heart', 'Heart'], ['oval', 'Oval']];
const byId = new Map(CAKES.map((cake) => [cake.id, cake]));
export const getCake = (id) => byId.get(id);
export const cakeName = (cake) => `${cake.size} in ${cake.shape}`;

// Tiers that step down evenly, small to large
const TIERS = {
  round: [['6'], ['8'], ['9'], ['10'], ['12'], ['6', '8'], ['6', '9'], ['6', '10'], ['8', '10'], ['8', '12'], ['6', '8', '10'], ['6', '9', '12'], ['8', '10', '12'], ['6', '10', '14'], ['6', '8', '10', '12'], ['8', '10', '12', '14'], ['6', '8', '10', '12', '14'], ['8', '10', '12', '14', '16'], ['6', '8', '10', '12', '14', '16']],
  square: [['6'], ['8'], ['10'], ['12'], ['6', '8'], ['6', '10'], ['8', '10'], ['8', '12'], ['6', '8', '10'], ['8', '10', '12'], ['6', '10', '14'], ['6', '8', '10', '12'], ['8', '10', '12', '14'], ['6', '8', '10', '12', '14'], ['8', '10', '12', '14', '16'], ['6', '8', '10', '12', '14', '16']],
};

/**
 * How often a cake's servings count at this many 2 in layers. Wilton counts 3 to 6 in high the same, so 3 layers give the same number of taller slices.
 * 4 layers, about 8 in, are cut as two cakes on top of each other.
 */
export const LAYERS = [2, 3, 4];
export const layerFactor = (layers) => (layers >= 4 ? 2 : 1);
// 3 layers hold half as much again: cut a third smaller, a slice is still as much cake as one from 2 layers
const SLIM = 1.5;

/**
 * tiers: [{ id, qty }]. cut: 'party' or 'wedding'. keepTop leaves the smallest cake out of the count. layers: 2, 3 or 4 in every cake.
 * most: servings from 3 layers in slimmer slices, else null.
 */
export function cakeTotals(tiers, cut, { keepTop = false, layers = 2 } = {}) {
  const real = tiers.map((tier) => ({ cake: getCake(tier.id), qty: tier.qty ?? 0 })).filter((tier) => tier.cake && tier.qty > 0);
  const servings = real.reduce((sum, tier) => sum + tier.cake[cut] * tier.qty, 0);
  const smallest = real.length > 1 ? real.reduce((low, tier) => (tier.cake[cut] < low.cake[cut] ? tier : low)) : null;
  const full = (servings - (keepTop && smallest ? smallest.cake[cut] : 0)) * layerFactor(layers);
  const batterKnown = real.length > 0 && real.every((tier) => tier.cake.batter != null);
  return {
    servings: full,
    most: layers === 3 ? Math.floor(full * SLIM) : null,
    batter: batterKnown ? real.reduce((sum, tier) => sum + tier.cake.batter * layers * tier.qty, 0) : null,
  };
}

/** The cake with the fewest leftovers that still feeds everyone. shape: 'round', 'square' or 'sheet'. */
export function suggestTiers(count, cut, shape = 'round', { keepTop = false, layers = 2 } = {}) {
  if (!(count > 0)) return null;
  const guests = Math.ceil(count / layerFactor(layers));
  const total = (tiers) => cakeTotals(tiers, cut, { keepTop }).servings;
  if (shape === 'sheet') {
    const sheets = CAKES.filter((cake) => cake.shape === 'sheet');
    const single = sheets.find((cake) => cake[cut] >= guests);
    if (single) return [{ id: single.id, qty: 1 }];
    const largest = sheets[sheets.length - 1];
    return [{ id: largest.id, qty: Math.ceil(guests / largest[cut]) }];
  }
  const options = TIERS[shape]
    .filter((sizes) => !keepTop || sizes.length > 1)
    .map((sizes) => sizes.map((size) => ({ id: `${shape}-${size}`, qty: 1 })));
  const fits = options.filter((tiers) => total(tiers) >= guests).sort((a, b) => total(a) - total(b) || a.length - b.length);
  if (fits.length) return fits[0];
  // More guests than the tallest cake: that cake plus sheet cakes from the kitchen
  const tallest = options[options.length - 1];
  const sheet = getCake('sheet-12 × 18');
  return [...tallest, { id: sheet.id, qty: Math.ceil((guests - total(tallest)) / sheet[cut]) }];
}

/** The smaller cakes that are enough when 3 layers are cut in slimmer slices, or null when that saves nothing. */
export function slimTiers(guests, cut, shape, { keepTop = false } = {}) {
  if (!(guests > 0)) return null;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const slim = suggestTiers(Math.ceil(guests / SLIM), cut, shape, { keepTop });
  return same(slim, suggestTiers(guests, cut, shape, { keepTop })) ? null : slim;
}

/** Inside sizes for the pan table. Volume = area × 2 in deep; 1 US cup = 14.4375 cubic inches. */
export const PAN_SIZES = [
  { name: '6 in round', area: Math.PI * 9 },
  { name: '8 in round', area: Math.PI * 16 },
  { name: '9 in round', area: Math.PI * 20.25 },
  { name: '10 in round', area: Math.PI * 25 },
  { name: '12 in round', area: Math.PI * 36 },
  { name: '8 in square', area: 64 },
  { name: '9 in square', area: 81 },
  { name: '10 in square', area: 100 },
  { name: '9 × 13 in', area: 117 },
  { name: '12 × 18 in', area: 216 },
];
export const panCups = (area, depth = 2) => (area * depth) / 14.4375;

/** Sheet cakes by name. Bakeries differ, so the inches are what counts. */
export const SHEET_SIZES = [
  { id: 'quarter', label: 'Quarter sheet, 9 × 13 in', length: 13, width: 9 },
  { id: 'half', label: 'Half sheet, 12 × 18 in', length: 18, width: 12 },
  { id: 'half-pan', label: 'Half sheet pan, 13 × 18 in', length: 18, width: 13 },
  { id: 'store', label: '12 × 16 in', length: 16, width: 12 },
  { id: 'full', label: 'Full sheet, 18 × 24 in', length: 24, width: 18 },
  { id: 'full-pan', label: 'Full sheet pan, 18 × 26 in', length: 26, width: 18 },
];
export const PIECES = [
  { id: '2x2', label: '2 × 2 in', a: 2, b: 2 },
  { id: '2x3', label: '2 × 3 in', a: 2, b: 3 },
  { id: '3x3', label: '3 × 3 in', a: 3, b: 3 },
];

/** Whole pieces from straight cuts, turning the piece whichever way gives more. */
export function sheetCuts(length, width, a, b) {
  if (!(length > 0) || !(width > 0) || !(a > 0) || !(b > 0)) return null;
  const grid = (x, y) => ({ across: Math.floor(length / x + 1e-9), down: Math.floor(width / y + 1e-9) });
  const [one, two] = [grid(a, b), grid(b, a)];
  const best = two.across * two.down > one.across * one.down ? two : one;
  return { ...best, pieces: best.across * best.down };
}
