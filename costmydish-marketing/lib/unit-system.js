/** The units an ingredient starts in: pounds and ounces for people who buy that way, else kilos and grams. */

/** A visitor's or new account's unit system: dollars with a US browser is imperial. Browser only. */
export function unitSystemFor(currencyCode) {
  if (currencyCode !== 'USD') return 'metric';
  const region = (navigator.language || '').split('-')[1];
  return !region || region.toUpperCase() === 'US' ? 'imperial' : 'metric';
}

/** [bought in, used in] */
export const startUnits = (unitSystem) => (unitSystem === 'imperial' ? ['lb', 'oz'] : ['kg', 'g']);
