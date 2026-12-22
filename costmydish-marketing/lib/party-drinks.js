/**
 * Wedding and party drinks. One drink per drinking guest per hour (Zola, America's Test Kitchen), plus one extra per
 * guest if the host wants a margin (America's Test Kitchen's formula). Glasses per bottle use NIAAA standard drinks.
 */
export const POURS = { wine: 5, beer: 1, spirits: 16, toast: 8 };
export const CASES = { wine: 12, beer: 24 };
export const BARS = {
  full: { label: 'Beer, wine and spirits', wine: 50, beer: 20, spirits: 30 },
  'beer-wine': { label: 'Beer and wine', wine: 75, beer: 25, spirits: 0 },
};

const bottles = (drinks, perBottle) => (drinks > 0 ? Math.ceil(drinks / perBottle - 1e-9) : 0);
const inCases = (count, size) => ({ cases: Math.floor(count / size), loose: count % size });

/**
 * guests: everyone. drinkers: how many of them drink alcohol. split: { wine, beer, spirits } in % (must add up to 100).
 * Returns null when the numbers don't make sense.
 */
export function drinkPlan({ guests, drinkers, hours, spare = false, split, toast = false, prices = {} }) {
  const shares = split.wine + split.beer + split.spirits;
  if (!(guests > 0) || !(drinkers >= 0) || drinkers > guests || !(hours > 0) || Math.abs(shares - 100) > 0.01) return null;
  const drinks = drinkers * (hours + (spare ? 1 : 0));
  const wine = bottles((drinks * split.wine) / 100, POURS.wine);
  const beer = bottles((drinks * split.beer) / 100, POURS.beer);
  const spirits = bottles((drinks * split.spirits) / 100, POURS.spirits);
  // Everyone gets a glass for the toast; those who don't drink get an alcohol-free one
  const bubbly = toast ? bottles(drinkers, POURS.toast) : 0;
  const zeroBubbly = toast ? bottles(guests - drinkers, POURS.toast) : 0;
  // Non-drinkers have one soft drink an hour, and everyone has one glass of water an hour
  const soft = Math.ceil((guests - drinkers) * hours);
  const waterLitres = Math.ceil((guests * hours * 0.24) - 1e-9);
  const cost = wine * (prices.wine ?? 0) + Math.ceil(beer / CASES.beer) * (prices.beerCase ?? 0) + spirits * (prices.spirits ?? 0) + (bubbly + zeroBubbly) * (prices.toast ?? 0) + soft * (prices.soft ?? 0);
  return { drinks, wine, beer, spirits, bubbly, zeroBubbly, soft, waterLitres, wineCases: inCases(wine, CASES.wine), beerCases: Math.ceil(beer / CASES.beer), cost };
}

export function wineText({ cases, loose }, total) {
  if (!cases) return `${total} ${total === 1 ? 'bottle' : 'bottles'}`;
  return `${total} bottles (${cases} ${cases === 1 ? 'case' : 'cases'}${loose ? ` + ${loose}` : ''})`;
}
