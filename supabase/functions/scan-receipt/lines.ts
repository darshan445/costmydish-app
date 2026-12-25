// The reader copies what is printed; the sums are done here. No imports, so the website's tests can run it (costmydish-marketing/tests/receipt-lines.test.mjs).

export const MAX_LINES = 80;
export const UNITS = ['g', 'kg', 'oz', 'lb', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'fl_oz', 'pint', 'quart', 'gallon', 'piece', 'dozen', 'loaf'];
export const KINDS = ['food', 'packaging', 'other'];

export type Line = {
  raw_text: string; name: string; kind: string; packs: number | null; pack_size: number | null;
  pack_unit: string | null; line_total: number | null; unsure: boolean;
};

export const cleanText = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

function positive(value: unknown, max: number): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max ? value : null;
}

const cents = (value: number) => Math.round(value * 100) / 100;
const same = (a: number, b: number) => Math.abs(a - b) < 0.015;

const AMOUNT = String.raw`[$£€₹]?\s?(\d+(?:[.,]\d{3})*[.,]\d{2})(?!\d)`;
const MINUS = new RegExp(String.raw`(?<!\d)[-−–]\s?${AMOUNT}|${AMOUNT}\s?[-−–](?!\s?\d)`, 'g');
const TIMES = new RegExp(String.raw`(\d+)\s?(?:@|x)\s?${AMOUNT}`, 'gi');
const DISCOUNT = /\b(cpn|coupons?|savings?|saved?|discounts?|disc|bogo|promo|rebate|off|deal|member|club|loyalty|reward)\b/i;

/** "1,234.50" and "1.234,50" are the same amount. */
function amount(text: string) {
  const digits = text.replace(/\D/g, '');
  return Number(digits) / 100;
}
const amounts = (text: string) => [...text.matchAll(new RegExp(AMOUNT, 'g'))].map((match) => amount(match[1]));
const minuses = (text: string) => [...text.matchAll(MINUS)].map((match) => amount(match[1] ?? match[2]));

/**
 * What was paid for the item: its printed amount less the minus amounts under it.
 * Some shops print the price after the savings and the regular price below it. Then nothing more comes off.
 */
export function paid(total: number, itemLine: string, under: string[]): { total: number; off: number; free?: boolean; unclear?: boolean } {
  const off = cents(under.flatMap(minuses).reduce((sum, value) => sum + value, 0));
  if (off === 0) return { total, off };
  const before = cents(total + off);
  const printed = [itemLine, ...under.map((line) => line.replace(MINUS, ' '))];
  const known = [...printed.flatMap(amounts), ...printed.flatMap((line) => [...line.matchAll(TIMES)].map((match) => cents(Number(match[1]) * amount(match[2]))))];
  if (known.some((value) => same(value, before))) return { total, off };
  // Safeway and its sister shops: the price printed is the card price. Without the regular price to prove it, the person looks at it
  if (under.some((line) => minuses(line).length && /\bcard savings?\b/i.test(line))) return { total, off, unclear: true };
  if (same(off, total)) return { total: 0, off, free: true };
  if (off > total) return { total, off, unclear: true };
  return { total: cents(total - off), off };
}

const SIZE_UNITS: [RegExp, string][] = [
  [/^fl/, 'fl_oz'], [/^[o0]z/, 'oz'], [/^lb/, 'lb'], [/^kg/, 'kg'], [/^gr?$/, 'g'], [/^ml/, 'ml'], [/^(l|lt|ltr|litre|liter)$/, 'l'],
  [/^gal/, 'gallon'], [/^qt/, 'quart'], [/^pt/, 'pint'], [/^d/, 'dozen'], [/^(ct|count|pk|pack|pcs?)$/, 'piece'],
];

/** The pack size printed on an item line: "EGGS LARGE 18CT", "BUTTER 1 LB". null when there is none, or more than one ("6X16OZ" too). */
export function printedSize(line: string): { size: number; unit: string } | null {
  const text = line.toLowerCase().replace(new RegExp(String.raw`\d+\s?(?:@|x)\s?${AMOUNT}`, 'g'), ' ');
  const sizes = [...text.matchAll(/(?<![\d.,/x*-])(?<![\dx/*]\s)(\d+(?:\.\d+)?)\s?(fl\.?\s?[o0]z|[o0]z|lbs?|kg|gr?|ml|ltr|liter|litre|lt|l|gal|gallon|qt|pt|dz|doz|dozen|ct|count|pk|pack|pcs?)(?![a-z])/g)];
  if (sizes.length !== 1) return null;
  const size = Number(sizes[0][1]);
  const unit = SIZE_UNITS.find(([pattern]) => pattern.test(sizes[0][2]))?.[1];
  return size > 0 && unit ? { size, unit } : null;
}

const plain = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');
const SUMS = /^\W*(sub\s?-?total|total|net total|tax|sales tax|vat|gst|balance|amount due|order total)\b/i;

/** A printed line that starts another item: words, and no sign that it is the quantity, weight, regular price or coupon of the one above. */
const startsItem = (line: string) => /[a-z]{3}/i.test(line) && !minuses(line).length && !DISCOUNT.test(line) && !/@|\b(qty|reg|regular|was|orig|original|price|sale|card)\b/i.test(line);

/** Where each item is on the printed receipt, in order. null when it isn't found. */
function places(owns: string[], printed: string[]): (number | null)[] {
  const lines = printed.map(plain);
  const words = printed.map((line) => plain(line.replace(new RegExp(String.raw`\s*${AMOUNT}\s*[A-Z]?\s*$`), '')));
  let from = 0;
  return owns.map((own) => {
    const wanted = plain(own);
    if (wanted.length < 3) return null;
    // The item line may be read with or without its amount, or with the quantity line behind it
    const at = lines.findIndex((line, index) => index >= from && (line.includes(wanted) || (words[index].length >= 3 && wanted.startsWith(words[index]))));
    if (at < 0) return null;
    from = at + 1;
    return at;
  });
}

/**
 * Keeps only well-formed values. A line that lost something is marked unsure, never dropped silently.
 * printed: every line of the receipt. The coupons printed right under an item come off it.
 */
export function cleanItems(items: unknown, printedLines: unknown = []): Line[] {
  if (!Array.isArray(items)) return [];
  const printed = (Array.isArray(printedLines) ? printedLines : []).slice(0, 400).map((line) => cleanText(line, 160)).filter(Boolean);
  // A coupon read as an item is a discount; it is among the printed lines
  const isDiscount = (own: string) => minuses(own).length > 0 && (DISCOUNT.test(own) || !/[a-z]{3}/i.test(own));
  const rows = items.slice(0, MAX_LINES)
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((row) => ({ row, own: cleanText(row.raw_text, 160) }))
    .filter(({ row, own }) => (cleanText(row.name, 80) || own) && !isDiscount(own));
  const found = places(rows.map(({ own }) => own), printed);
  const sums = printed.findIndex((line, index) => index > (found.find((at) => at != null) ?? 0) && SUMS.test(line));
  const end = sums < 0 ? printed.length : sums;

  const loose = new Set<number>();
  const lines: Line[] = [];
  rows.forEach(({ row, own }, index) => {
    const readUnit = typeof row.pack_unit === 'string' && UNITS.includes(row.pack_unit) ? row.pack_unit : null;
    const readSize = positive(row.pack_size, 1_000_000);
    const pack = readUnit !== null && readSize !== null ? { size: readSize, unit: readUnit } : printedSize(own);
    const printedTotal = positive(row.line_total, 100_000_000);
    const packs = positive(row.packs, 100_000);

    const at = found[index];
    const next = found.slice(index + 1).find((place) => place != null) ?? end;
    const below = at == null ? [] : printed.slice(at + 1, next);
    const stop = below.findIndex(startsItem);
    const under = stop < 0 ? below : below.slice(0, stop);
    const discounts = under.filter((line) => minuses(line).length > 0);
    // A coupon further down is of an item that wasn't found, or of this one when its name goes on. The person looks at it
    if (stop >= 0 && below.slice(stop).some((line) => minuses(line).length > 0)) {
      if (found[index + 1] === null) loose.add(index + 1);
      else if (!amounts(below[stop]).length) loose.add(index);
    }
    const net = printedTotal === null ? null : paid(printedTotal, at == null ? own : printed[at], under);
    const line: Line = {
      raw_text: [own, ...discounts].filter(Boolean).join(' · ').slice(0, 200),
      name: cleanText(row.name, 80) || own.slice(0, 80),
      kind: KINDS.includes(row.kind as string) ? (row.kind as string) : 'other',
      packs,
      pack_size: pack?.size ?? null,
      pack_unit: pack?.unit ?? null,
      line_total: net && !net.free ? net.total : null,
      unsure: row.unsure === true || !net || net.free === true || net.unclear === true || packs === null || loose.has(index),
    };
    // Buy one, get one: the free one makes the first one cheaper
    const above = lines[lines.length - 1];
    if (net?.free && above && packs && above.packs && above.name.toLowerCase() === line.name.toLowerCase() && above.pack_size === line.pack_size && above.pack_unit === line.pack_unit) {
      above.packs += packs;
      above.raw_text = `${above.raw_text} · ${line.raw_text}`.slice(0, 200);
      return;
    }
    lines.push(line);
  });
  return lines;
}
