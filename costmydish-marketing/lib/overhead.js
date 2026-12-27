/** Monthly bills → overhead per batch, for the helper under "Overhead per batch". Form values are strings. */
import { numberError, readNumber } from './tool-number.js';

export const MAX_BILLS = 15;
const OPTIONAL = { optional: true };
export const FIELD_RULES = {
  amount: { ...OPTIONAL, max: 1000000 },
  share: { ...OPTIONAL, max: 100 },
  batches: { allowZero: false, max: 100000 },
  months: { allowZero: false, max: 12 },
};
export const emptyOverhead = () => ({
  bills: ['Power and gas', 'Insurance and permits', 'Phone and internet', 'Website and apps'].map((name) => ({ name, amount: '', share: '' })),
  batches: '',
  months: '12',
});

const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
/** Only known fields, for what was kept in the browser. */
export function normalizeOverhead(kept) {
  if (!Array.isArray(kept?.bills)) return emptyOverhead();
  return {
    bills: kept.bills.filter((bill) => bill && typeof bill === 'object').slice(0, MAX_BILLS).map((bill) => ({ name: text(bill.name, 60), amount: text(bill.amount, 12), share: text(bill.share, 6) })),
    batches: text(kept.batches, 8),
    months: text(kept.months, 4) || '12',
  };
}

export const overheadError = (value, field) => (String(value ?? '').trim() === '' ? null : numberError(value, FIELD_RULES[field]));

/**
 * { monthly, perBatch }: what the bills come to a month, and for one batch. An empty share counts in full.
 * The bills run all year, so with 6 months of selling each batch carries twice as much. perBatch is null until the batches are known, or while a number is wrong.
 */
export function overheadPerBatch({ bills, batches, months }) {
  const wrong = bills.some((bill) => overheadError(bill.amount, 'amount') || overheadError(bill.share, 'share')) || overheadError(batches, 'batches') || overheadError(months, 'months');
  if (wrong) return { monthly: null, perBatch: null };
  const monthly = bills.reduce((sum, bill) => sum + ((readNumber(bill.amount, FIELD_RULES.amount) ?? 0) * (readNumber(bill.share, FIELD_RULES.share) ?? 100)) / 100, 0);
  const made = readNumber(batches, FIELD_RULES.batches);
  const active = readNumber(months, FIELD_RULES.months) ?? 12;
  return { monthly, perBatch: monthly > 0 && made > 0 ? (monthly * 12) / (made * active) : null };
}
