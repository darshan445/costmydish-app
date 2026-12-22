import { parseDecimal } from './food-cost.js';

/** Message for a number field, or null. Blank is an error unless `optional`. Same comma rule as the calculators. */
export function numberError(text, { optional = false, allowZero = true, min, max, below } = {}) {
  const value = String(text ?? '').trim();
  if (value === '') return optional ? null : 'Enter a number';
  if (value.includes(',')) return 'Remove the comma, e.g. 1500 or 2.50';
  const number = parseDecimal(value);
  if (Number.isNaN(number)) return 'Enter a valid number';
  if (!allowZero && number === 0) return 'Must be above 0';
  if (min != null && number < min) return `Must be ${min} or more`;
  if (max != null && number > max) return `Must be ${max} or less`;
  if (below != null && number >= below) return `Must be below ${below}`;
  return null;
}

/** The number in a field, or null when it is blank or not valid under the same options. */
export function readNumber(text, options) {
  if (String(text ?? '').trim() === '' || numberError(text, options)) return null;
  return parseDecimal(text);
}
