// The stock count on /food-inventory-software. It stays in the visitor's browser; "Save this free" marks it, and the
// Stock page of the account then offers to save it into the Library and the stock.

import { NAME_MAX_LENGTH, UNIT_OPTIONS, convertQuantity } from './food-cost.js';
import { nameKey, normalizeName } from './library-match.js';
import { tidy } from './stock.js';
import { readNumber } from './tool-number.js';

const KEY = 'cmd-stock-count:v1';
const MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000;
export const MAX_ROWS = 100;
const FIELDS = ['name', 'price', 'packQty', 'packUnit', 'quantity', 'unit', 'low'];
const UNITS = new Set(UNIT_OPTIONS.flatMap((group) => group.units.map(([value]) => value)));

const POSITIVE = { allowZero: false, max: 1000000 };
const AMOUNT = { optional: true, max: 1000000 };
const PRICE = { allowZero: false, max: 100000000 };

/** One typed row as numbers. A blank amount is not counted, which is not 0. */
export function readRow(row) {
  return {
    item: { id: row.id, name: normalizeName(row.name), purchase_price: readNumber(row.price, PRICE), purchase_quantity: readNumber(row.packQty, POSITIVE), purchase_unit: row.packUnit },
    entry: { quantity: readNumber(row.quantity, AMOUNT), unit: row.unit, low_level: readNumber(row.low, AMOUNT), counted_at: null },
  };
}

export function parseCount(raw, now = Date.now()) {
  try {
    const saved = JSON.parse(raw);
    if (saved?.v !== 1 || !Array.isArray(saved.rows) || !(now - Number(saved.savedAt) <= MAX_AGE_MS)) return null;
    const rows = saved.rows.slice(0, MAX_ROWS).map((row) => Object.fromEntries(FIELDS.map((field) => [field, typeof row?.[field] === 'string' ? row[field].slice(0, NAME_MAX_LENGTH) : ''])))
      .filter((row) => UNITS.has(row.packUnit) && UNITS.has(row.unit));
    return rows.length ? { rows, currency: typeof saved.currency === 'string' ? saved.currency : '', wanted: saved.wanted === true } : null;
  } catch {
    return null;
  }
}

export function keepCount(count) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...count, v: 1, savedAt: Date.now() }));
  } catch {
    // Private mode or full storage: the count lasts until the tab closes
  }
}

export function readCount() {
  try {
    return parseCount(window.localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function dropCount() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to remove
  }
}

/**
 * The rows as they would be saved into this Library. status: 'new', 'match' (the Library price stays), or why it can't be saved:
 * 'incomplete', 'twice', 'unit' (counted in a unit that doesn't fit the Library pack).
 */
export function importRows(rows, library, now = new Date()) {
  const known = new Map(library.map((item) => [nameKey(item.name), item]));
  const seen = new Set();
  return rows.filter((row) => row.name.trim()).map((row, index) => {
    const { item, entry } = readRow(row);
    const match = known.get(nameKey(item.name));
    const packUnit = match?.purchase_unit ?? item.purchase_unit;
    const key = nameKey(item.name);
    let status = match ? 'match' : 'new';
    if (seen.has(key)) status = 'twice';
    else if (!match && (item.purchase_price == null || item.purchase_quantity == null)) status = 'incomplete';
    else if (convertQuantity(1, entry.unit, packUnit) == null) status = 'unit';
    seen.add(key);
    return {
      id: String(index),
      name: match?.name ?? item.name,
      price: item.purchase_price,
      packQty: item.purchase_quantity,
      packUnit,
      libraryId: match?.id ?? null,
      status,
      entry: { ...entry, quantity: entry.quantity == null ? null : tidy(entry.quantity), counted_at: entry.quantity == null ? null : now.toISOString() },
    };
  });
}
