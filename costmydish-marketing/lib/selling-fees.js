/**
 * What it costs to sell: a card company, Etsy, a table at the market. They come off every sale, so a price has to pay for them too.
 * A fee row, as typed: { name, percent: share of the price, amount: money on top, per: 'sale' | 'day', count: how many are in one order, or sold that day }.
 */
import { numberError, readNumber } from './tool-number.js';

export const MAX_FEES = 6;
export const EMPTY_FEE = { name: '', percent: '', amount: '', per: 'sale', count: '1' };
const PERCENT = { optional: true, max: 90 };
const AMOUNT = { optional: true, max: 1000000 };
const COUNT = { optional: true, max: 1000000 };

/** Usual US rates (squareup.com and etsy.com, read in December 2026). Etsy: 6.5% of the sale, 3% + $0.25 for the payment and $0.20 for the listing. */
const US_FEES = [
  { name: 'Card in person', percent: '2.6', amount: '0.15', per: 'sale', count: '1' },
  { name: 'Card online', percent: '2.9', amount: '0.30', per: 'sale', count: '1' },
  { name: 'Etsy', percent: '9.5', amount: '0.45', per: 'sale', count: '1' },
];
const BOOTH = { name: 'Market booth', percent: '', amount: '', per: 'day', count: '' };
/** Buttons to start from. Rates differ outside the US, so there the numbers are hers to fill in. */
export const feePresets = (us) => [...(us ? US_FEES : [{ ...EMPTY_FEE, name: 'Card payments' }, { ...EMPTY_FEE, name: 'Etsy' }]), us ? BOOTH : { ...BOOTH, name: 'Market stall' }];

const text = (value, max = 20) => (typeof value === 'number' && Number.isFinite(value) ? String(value) : typeof value === 'string' ? value : '').slice(0, max);

/** Only known fields, as text. */
export const normalizeFees = (fees) => (Array.isArray(fees) ? fees : []).filter((row) => row && typeof row === 'object').slice(0, MAX_FEES)
  .map((row) => ({ name: text(row.name, 60), percent: text(row.percent), amount: text(row.amount), per: row.per === 'day' ? 'day' : 'sale', count: text(row.count) }));

/** Under each field, or null. A booth only becomes a cost of one cookie when she says how many she sells there. */
export function feeErrors(row) {
  const count = numberError(row.count, COUNT);
  const divides = row.amount.trim() && !(readNumber(row.count, COUNT) > 0);
  return { percent: numberError(row.percent, PERCENT), amount: numberError(row.amount, AMOUNT), count: count ?? (divides && (row.per === 'day' || row.count.trim()) ? 'How many?' : null) };
}
const isUsed = (row) => Boolean(row.name.trim() || row.percent.trim() || row.amount.trim());
const total = (rows) => rows.reduce((sum, row) => sum + row.percent, 0);

/** The fees with something in them, as numbers. */
export function feesOf(extras) {
  return normalizeFees(extras?.fees).filter(isUsed).map((row) => ({
    name: row.name.trim() || 'Selling fee', percent: readNumber(row.percent, PERCENT) ?? 0, amount: readNumber(row.amount, AMOUNT) ?? 0, per: row.per, count: readNumber(row.count, COUNT) || (row.per === 'day' ? null : 1),
  }));
}
export const hasFees = (extras) => feesOf(extras).some((row) => row.percent > 0 || row.amount > 0);
export const feesAreValid = (extras) => normalizeFees(extras?.fees).filter(isUsed).every((row) => Object.values(feeErrors(row)).every((error) => !error)) && total(feesOf(extras)) <= 90;
export const withoutFees = (extras) => (extras?.fees ? { ...extras, fees: [] } : extras);

/**
 * What the fees take from one that sells for `price`. holds: how many single ones are in it, 6 for a box of 6.
 * A fee on a sale is shared by what is in the order, and a box is never more than one order. A day at the market is shared by everything sold there.
 * → { percent, fixed, each, rows: [{ name, each, percent, amount }] }. Without a price, each is only the fixed part.
 */
export function saleFees(extras, { price = null, holds = 1 } = {}) {
  const at = Number(price) > 0 ? Number(price) : 0;
  const rows = feesOf(extras).map((row) => {
    const fixed = !row.count ? 0 : row.per === 'day' ? (row.amount * holds) / row.count : row.amount * Math.min(1, holds / row.count);
    return { ...row, fixed, each: fixed + (at * row.percent) / 100 };
  });
  const fixed = rows.reduce((sum, row) => sum + row.fixed, 0);
  const percent = Math.min(95, total(rows));
  return { percent, fixed, each: fixed + (at * percent) / 100, rows };
}

/** "9.5% + $0.45", "$40.00 a day" */
export function feeText({ percent, amount, per }, money) {
  const parts = [percent > 0 ? `${Number(percent.toFixed(2))}%` : '', amount > 0 ? `${money(amount)}${per === 'day' ? ' a day' : ''}` : ''].filter(Boolean);
  return parts.join(' + ');
}

/** The shape in the database (recipe_extra_costs.fees and web_cost_settings.fees). */
export const feeRecords = (fees) => feesOf({ fees }).filter((row) => row.percent > 0 || row.amount > 0).map(({ name, percent, amount, per, count }) => ({ name, percent, amount, per, count }));
/** The same as a form shows it. */
export const feesFromRecord = (records) => normalizeFees(Array.isArray(records) ? records.map((row) => ({ ...row, percent: Number(row?.percent) || '', amount: Number(row?.amount) ? String(Number(row.amount)) : '' })) : []);
