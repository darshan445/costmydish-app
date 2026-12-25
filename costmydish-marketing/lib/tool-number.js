import { parseDecimal } from './food-cost.js';

const FRACTIONS = { '¼': 1 / 4, '½': 1 / 2, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
/** 1.5 from "1.5", "1 1/2" or "1½"; NaN when it is no number. */
function parseNumber(text) {
  const value = String(text ?? '').trim();
  const decimal = parseDecimal(value);
  if (!Number.isNaN(decimal)) return decimal;
  const [, whole = 0, over, under] = value.match(/^(?:(\d+)\s+)?(\d+)\s*[/⁄]\s*(\d+)$/) ?? [];
  if (Number(under) > 0) return Number(whole) + over / under;
  const [, before = 0, glyph] = value.match(/^(\d+)?\s*([¼½¾⅓⅔⅛⅜⅝⅞])$/) ?? [];
  return glyph ? Number(before) + FRACTIONS[glyph] : NaN;
}

/** Message for a number field, or null. Blank is an error unless `optional`. Same comma rule as the calculators. Kitchen fractions are numbers too. */
export function numberError(text, { optional = false, allowZero = true, min, max, below } = {}) {
  const value = String(text ?? '').trim();
  if (value === '') return optional ? null : 'Enter a number';
  if (value.includes(',')) return 'Remove the comma, e.g. 1500 or 2.50';
  const number = parseNumber(value);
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
  return parseNumber(text);
}
