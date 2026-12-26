/** What has to be ready soon: quotes and invoices with a date. quote: from lib/quote-store.js. */
import { quotePlan, quoteMoney, usedLines } from './quote.js';
import { localDate } from './stock.js';

export const DAYS_AHEAD = 7;
const shift = (day, days) => { const [y, m, d] = day.split('-').map(Number); return localDate(new Date(y, m - 1, d + days)); };

/** "Today", "Tomorrow", or "Wed, Dec 30" the way the browser's country writes it. */
export function dueText(day, today = localDate()) {
  if (day === today) return 'Today';
  if (day === shift(today, 1)) return 'Tomorrow';
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

/** "3 × Cookies, box of 6 and 2 more" */
export function orderItems(doc, shown = 2) {
  const lines = usedLines(doc).map((line) => `${line.qty.trim() || '1'} × ${line.name.trim() || 'Item'}`);
  const rest = lines.length - shown;
  return rest > 0 ? `${lines.slice(0, shown).join(', ')} and ${rest} more` : lines.join(', ');
}

/** { due, next }: the orders of the next days, the first one on top, and the first one after that. A declined quote is no order. */
export function ordersDue(quotes, today = localDate(), days = DAYS_AHEAD) {
  const last = shift(today, days);
  const open = quotes.filter((quote) => quote.neededOn >= today && quote.status !== 'declined').sort((a, b) => a.neededOn.localeCompare(b.neededOn));
  return { due: open.filter((quote) => quote.neededOn <= last), next: open.find((quote) => quote.neededOn > last) ?? null };
}

export const orderTotal = (quote) => quoteMoney(quote.doc.currency)(quote.total);

/** One plan for the batch page out of several orders: every recipe once, with all it needs. known: ids of the recipes that still exist. */
export function ordersPlan(quotes, known) {
  const plan = new Map();
  for (const { id, makes, packs = [] } of quotes.flatMap((quote) => quotePlan(quote.doc))) {
    if (!known.has(id)) continue;
    const entry = plan.get(id) ?? { id, makes: 0, packs: [] };
    entry.makes += Number(makes);
    for (const pack of packs) {
      const same = entry.packs.find((other) => other.unit === pack.unit && Math.abs(other.holds - pack.holds) < 1e-6);
      if (same) same.count += pack.count;
      else entry.packs.push({ ...pack });
    }
    plan.set(id, entry);
  }
  return [...plan.values()].map(({ id, makes, packs }) => ({ id, makes: String(Number(makes.toFixed(3))), ...(packs.length ? { packs } : {}) }));
}
