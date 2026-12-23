/**
 * The rules of the website-only tables, copied from supabase/migrations/20261222*.sql, so the stand-in database refuses
 * what the real one would. Change this together with a migration.
 */
import { jsonbSize } from '../../lib/jsonb-size.js';

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const nullable = (check) => (value) => value === null || check(value);
const atLeast0 = nullable((value) => isNumber(value) && value >= 0);
const above0 = nullable((value) => isNumber(value) && value > 0);
const text = (max, min = 0) => (value) => typeof value === 'string' && !value.includes('\0') && [...value].length >= min && [...value].length <= max;
const oneOf = (...values) => (value) => values.includes(value);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const object = (max) => (value) => isObject(value) && jsonbSize(value) < max;
const array = (max) => (value) => Array.isArray(value) && jsonbSize(value) < max;
const time = nullable((value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value)));
const day = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const id = text(100, 1);
const TIMES = { created_at: time, updated_at: time };
const parent = (table, column) => ({ parent: [table, column], unique: column });

/** columns: check per column · defaults: used when a column is left out · required: no default · unique: the only accepted on_conflict */
export const WEB_TABLES = {
  recipe_extra_costs: {
    ...parent('recipes', 'recipe_id'), required: ['recipe_id'],
    defaults: { packaging: [], labour_minutes: null, labour_hourly_rate: null, overhead_type: 'amount', overhead_value: null },
    columns: { recipe_id: id, user_id: id, packaging: array(16384), labour_minutes: atLeast0, labour_hourly_rate: atLeast0, overhead_type: oneOf('amount', 'percent'), overhead_value: atLeast0, ...TIMES },
  },
  recipe_open_rows: { ...parent('recipes', 'recipe_id'), required: ['recipe_id'], defaults: { rows: [] }, columns: { recipe_id: id, user_id: id, rows: array(32768), ...TIMES } },
  web_cost_settings: { unique: 'user_id', required: [], defaults: { labour_hourly_rate: null }, columns: { user_id: id, labour_hourly_rate: atLeast0, ...TIMES } },
  recipe_labels: {
    ...parent('recipes', 'recipe_id'), required: ['recipe_id'], defaults: { label: {}, recipe_fingerprint: null, checked_at: null },
    columns: { recipe_id: id, user_id: id, label: object(16384), recipe_fingerprint: nullable(text(200)), checked_at: time, ...TIMES },
  },
  ingredient_label_info: { ...parent('ingredients', 'ingredient_id'), required: ['ingredient_id'], defaults: { made_of: '' }, columns: { ingredient_id: id, user_id: id, made_of: text(2000), ...TIMES } },
  web_label_settings: {
    unique: 'user_id', required: [], defaults: { business: '', home_kitchen: false, statement: null },
    columns: { user_id: id, business: text(500), home_kitchen: (value) => typeof value === 'boolean', statement: nullable(text(1000)), ...TIMES },
  },
  ingredient_nutrition: {
    ...parent('ingredients', 'ingredient_id'), required: ['ingredient_id', 'source'], defaults: { fdc_id: null, per_100g: null, unit_grams: {} },
    columns: { ingredient_id: id, user_id: id, source: oneOf('usda', 'packet'), fdc_id: nullable((value) => Number.isInteger(value) && value > 0 && value < 2 ** 31), per_100g: nullable(object(8192)), unit_grams: object(4096), ...TIMES },
    row: (row) => (row.source === 'usda' ? row.fdc_id != null : row.per_100g != null),
  },
  recipe_nutrition: {
    ...parent('recipes', 'recipe_id'), required: ['recipe_id'], defaults: { servings: null, finished_grams: null, label: {}, recipe_fingerprint: null, checked_at: null, label_made_at: null },
    columns: { recipe_id: id, user_id: id, servings: above0, finished_grams: above0, label: object(16384), recipe_fingerprint: nullable(text(200)), checked_at: time, label_made_at: time, ...TIMES },
  },
  ingredient_stock: {
    ...parent('ingredients', 'ingredient_id'), required: ['ingredient_id', 'unit'], defaults: { quantity: null, low_level: null, counted_at: null },
    columns: { ingredient_id: id, user_id: id, quantity: atLeast0, unit: text(20, 1), low_level: atLeast0, counted_at: time, ...TIMES },
  },
  stock_counts: {
    unique: 'user_id,counted_on', required: [], defaults: { counted_on: new Date().toISOString().slice(0, 10), total_value: 0, items: [] },
    columns: { id, user_id: id, counted_on: day, total_value: (value) => isNumber(value) && value >= 0, items: array(262144), ...TIMES },
  },
};

const refuse = (status, code, message) => ({ status, body: { code, message } });

/** Error for a request the real table would refuse, or null. rows: what is written. */
export function refusal(name, { method, params, prefer, rows, userId, db }) {
  const table = WEB_TABLES[name];
  if (!table) return null;
  if (!userId) return refuse(401, '42501', `permission denied for table ${name}`);
  for (const [key, value] of params) {
    if (['limit', 'offset'].includes(key)) continue;
    const used = key === 'select' || key === 'on_conflict' || key === 'columns' ? value.split(',').map((column) => column.trim().replace(/"/g, '')) : key === 'order' ? [value.split('.')[0]] : [key];
    const unknown = used.find((column) => column !== '*' && column && !table.columns[column]);
    if (unknown) return refuse(400, '42703', `column ${name}.${unknown} does not exist`);
    if (key === 'on_conflict' && value !== table.unique) return refuse(400, '42P10', 'there is no unique or exclusion constraint matching the ON CONFLICT specification');
  }
  const seen = new Set();
  for (const given of rows ?? []) {
    const missing = method === 'POST' && table.required.find((column) => given[column] == null);
    if (missing) return refuse(400, '23502', `null value in column "${missing}" of relation "${name}"`);
    for (const [column, value] of Object.entries(given)) {
      if (!table.columns[column]) return refuse(400, 'PGRST204', `Could not find the '${column}' column of '${name}'`);
      if (!table.columns[column](value)) return refuse(400, '23514', `value of "${column}" is not allowed in "${name}": ${JSON.stringify(value).slice(0, 80)}`);
    }
    if (method !== 'POST') continue;
    if (given.user_id !== undefined && given.user_id !== userId) return refuse(403, '42501', `new row violates row-level security policy for table "${name}"`);
    if (table.parent && !db[table.parent[0]].some((row) => row.id === given[table.parent[1]] && (row.user_id === undefined || row.user_id === userId))) return refuse(403, '42501', `new row violates row-level security policy for table "${name}"`);
    if (table.row && !table.row({ ...table.defaults, ...given })) return refuse(400, '23514', `new row for relation "${name}" violates check constraint`);
    const key = table.unique.split(',').map((column) => given[column] ?? (column === 'user_id' ? userId : table.defaults[column])).join('|');
    if (seen.has(key)) return refuse(400, '21000', 'ON CONFLICT DO UPDATE command cannot affect row a second time');
    seen.add(key);
    const there = db[name].some((row) => table.unique.split(',').every((column) => String(row[column] ?? (column === 'user_id' ? userId : '')) === String(given[column] ?? userId)));
    if (there && !prefer.includes('merge-duplicates')) return refuse(409, '23505', 'duplicate key value violates unique constraint');
  }
  return null;
}
