/**
 * About how many bytes Postgres needs for this value as jsonb, never less than it really takes (pg_column_size).
 * The website-only tables refuse a label above 16 KB, and JSON text is often shorter than its stored form.
 */
const encoder = new TextEncoder();
const NUMBER = 8; // header and padding of a stored number, plus 2 bytes for every 4 digits

function size(value) {
  if (typeof value === 'string') return encoder.encode(value).length;
  if (typeof value === 'number') return NUMBER + 3 + 2 * Math.ceil(String(value).length / 4 + 1);
  if (value == null || typeof value === 'boolean') return 0;
  const entries = Array.isArray(value) ? value.map((item) => [null, item]) : Object.entries(value).filter(([, item]) => item !== undefined);
  // 4 bytes of header and up to 3 of padding, then 4 per key and per value
  return entries.reduce((sum, [key, item]) => sum + (key == null ? 4 : 8 + size(key)) + size(item === undefined ? null : item), 7);
}

export const jsonbSize = (value) => 4 + size(value);
/** Under the 16384 bytes of the label columns, with some room left. */
export const LABEL_MAX_BYTES = 16000;
