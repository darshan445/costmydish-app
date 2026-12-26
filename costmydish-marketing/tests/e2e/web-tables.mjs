/**
 * The rules of the website-only tables, copied from supabase/migrations/20261222*.sql, 20261223*.sql, 20261225152535*.sql and 20261226*.sql, so the stand-in database refuses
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
const fees = (value) => array(4096)(value) && value.length <= 6;
const time = nullable((value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value)));
const day = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const id = text(100, 1);
const TIMES = { created_at: time, updated_at: time };
const parent = (table, column) => ({ parent: [table, column], unique: column });

const goalFits = (row) => (row.profit_type == null) === (row.profit_value == null) && !(row.profit_type === 'percent' && row.profit_value >= 100);

/** As the database function web_plan: Starter is a hobbyist with a Dodo product. */
const planOf = ({ profiles: [profile] }) => (profile?.subscription_tier === 'hobbyist' && profile.subscription_product_id?.startsWith('pdt_') ? 'starter' : profile?.subscription_tier ?? 'free');

/** limit: the plan's limit, as the database trigger · columns: check per column · defaults: used when a column is left out · required: no default · unique: the only accepted on_conflict */
export const WEB_TABLES = {
  recipe_extra_costs: {
    ...parent('recipes', 'recipe_id'), required: ['recipe_id'],
    defaults: { packaging: [], labour_minutes: null, labour_hourly_rate: null, overhead_type: 'amount', overhead_value: null, profit_type: null, profit_value: null, sizes: [], fees: [] },
    columns: { recipe_id: id, user_id: id, packaging: array(16384), sizes: array(16384), fees, labour_minutes: atLeast0, labour_hourly_rate: atLeast0, overhead_type: oneOf('amount', 'percent'), overhead_value: atLeast0, profit_type: nullable(oneOf('percent', 'amount')), profit_value: above0, ...TIMES },
    row: goalFits,
  },
  web_recipe_method: {
    ...parent('recipes', 'recipe_id'), required: ['recipe_id'], defaults: { steps: '', photo: null, category: null },
    columns: { recipe_id: id, user_id: id, steps: text(20000), category: nullable((value) => text(40, 1)(value) && value.trim() !== ''), photo: nullable((value) => text(400000)(value) && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)), ...TIMES },
  },
  web_made_ingredients: {
    ...parent('ingredients', 'ingredient_id'), required: ['ingredient_id', 'recipe_id', 'makes_quantity', 'makes_unit'], defaults: { base_grams: null, base_makes: null },
    columns: { ingredient_id: id, recipe_id: id, user_id: id, makes_quantity: (value) => isNumber(value) && value > 0, makes_unit: text(20, 1), base_grams: above0, base_makes: above0, ...TIMES },
  },
  web_packaging: {
    unique: 'id', required: ['name', 'cost'], defaults: { pack_price: null, pack_quantity: null },
    columns: { id, user_id: id, name: (value) => text(80, 1)(value) && value.trim() !== '', cost: (value) => isNumber(value) && value >= 0, pack_price: atLeast0, pack_quantity: above0, ...TIMES },
    taken: (row, db) => db.web_packaging.some((item) => item.name.toLowerCase() === row.name?.toLowerCase()),
    // A new price or name reaches the dishes that follow it
    update(old, now, db) {
      for (const row of db.recipe_extra_costs) row.packaging = row.packaging.map((item) => (item.name.toLowerCase() === old.name.toLowerCase() && item.cost === old.cost ? { ...item, name: now.name, cost: now.cost } : item));
    },
  },
  web_dish_prices: { ...parent('recipes', 'recipe_id'), required: ['recipe_id', 'wholesale_price'], defaults: {}, columns: { recipe_id: id, user_id: id, wholesale_price: (value) => isNumber(value) && value > 0, ...TIMES } },
  web_cost_settings: { unique: 'user_id', required: [], defaults: { labour_hourly_rate: null, profit_type: null, profit_value: null, fees: [] }, columns: { user_id: id, fees, labour_hourly_rate: atLeast0, profit_type: nullable(oneOf('percent', 'amount')), profit_value: above0, ...TIMES }, row: goalFits },
  recipe_labels: {
    ...parent('recipes', 'recipe_id'), required: ['recipe_id'], defaults: { label: {}, recipe_fingerprint: null, checked_at: null },
    columns: { recipe_id: id, user_id: id, label: object(16384), recipe_fingerprint: nullable(text(200)), checked_at: time, ...TIMES },
  },
  ingredient_label_info: { ...parent('ingredients', 'ingredient_id'), required: ['ingredient_id'], defaults: { made_of: '' }, columns: { ingredient_id: id, user_id: id, made_of: text(2000), ...TIMES } },
  web_label_settings: {
    unique: 'user_id', required: [], defaults: { business: '', home_kitchen: false, statement: null, state: null },
    columns: { user_id: id, business: text(500), home_kitchen: (value) => typeof value === 'boolean', statement: nullable(text(1000)), state: nullable((value) => /^[A-Z]{2,3}$/.test(value)), ...TIMES },
  },
  web_business: {
    unique: 'user_id', required: [], defaults: { profile: {}, logo: null }, readOnly: ['created_at', 'updated_at'],
    columns: { user_id: id, profile: object(16384), logo: nullable((value) => text(200000)(value) && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(value)), ...TIMES },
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
  web_light_recipes: {
    unique: 'id', required: ['name'], defaults: { rows: [], label: null, nutrition: null, dish_id: null },
    columns: { id, user_id: id, name: (value) => text(120, 1)(value) && value.trim() !== '', rows: array(32768), label: nullable(object(32768)), nutrition: nullable(object(65536)), dish_id: nullable(id), ...TIMES },
    ownDish: 'dish_id',
    limit: (db) => ({ free: 3, starter: 10, hobbyist: 15 }[planOf(db)] <= db.web_light_recipes.filter((row) => row.dish_id == null).length + (planOf(db) === 'hobbyist' ? 0 : db.recipes.length) ? 'plan_limit_light_recipes' : null),
  },
  web_quote_settings: {
    unique: 'user_id', required: [], defaults: { business: {}, last_number: 0 }, readOnly: ['last_number', 'created_at', 'updated_at'],
    columns: { user_id: id, business: object(8192), last_number: (value) => Number.isInteger(value), ...TIMES },
  },
  web_quotes: {
    unique: 'id', required: [], defaults: { kind: 'quote', status: 'draft', customer_name: '', needed_on: null, total: 0, doc: {} },
    columns: { id, user_id: id, number: (value) => Number.isInteger(value), kind: oneOf('quote', 'invoice'), status: oneOf('draft', 'sent', 'accepted', 'declined', 'paid'), customer_name: text(200), needed_on: nullable(day), total: (value) => isNumber(value) && value >= 0 && value < 1e12, doc: object(65536), ...TIMES },
    limit: (db) => ({ free: 2, starter: 5, hobbyist: 10 }[planOf(db)] <= db.web_quotes.length ? 'plan_limit_quotes' : null),
    // The number comes from the database, never from the browser, and is never used twice
    insert(row, db, userId) {
      let settings = db.web_quote_settings.find((item) => item.user_id === userId);
      if (!settings) db.web_quote_settings.push(settings = { user_id: userId, business: {}, last_number: 0 });
      settings.last_number = (settings.last_number ?? 0) + 1;
      row.number = settings.last_number;
    },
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
      if (table.readOnly?.includes(column)) return refuse(403, '42501', `permission denied for table ${name}`);
      if (!table.columns[column]) return refuse(400, 'PGRST204', `Could not find the '${column}' column of '${name}'`);
      if (!table.columns[column](value)) return refuse(400, '23514', `value of "${column}" is not allowed in "${name}": ${JSON.stringify(value).slice(0, 80)}`);
    }
    if (table.ownDish && given[table.ownDish] != null && !db.recipes.some((row) => row.id === given[table.ownDish])) return refuse(403, '42501', `new row violates row-level security policy for table "${name}"`);
    if (method !== 'POST') continue;
    const full = table.limit?.(db);
    if (full) return refuse(400, 'P0001', full);
    if (given.user_id !== undefined && given.user_id !== userId) return refuse(403, '42501', `new row violates row-level security policy for table "${name}"`);
    if (table.parent && !db[table.parent[0]].some((row) => row.id === given[table.parent[1]] && (row.user_id === undefined || row.user_id === userId))) return refuse(403, '42501', `new row violates row-level security policy for table "${name}"`);
    if (table.taken?.(given, db)) return refuse(409, '23505', 'duplicate key value violates unique constraint');
    if (table.row && !table.row({ ...table.defaults, ...given })) return refuse(400, '23514', `new row for relation "${name}" violates check constraint`);
    const key = table.unique.split(',').map((column) => given[column] ?? (column === 'user_id' ? userId : table.defaults[column])).join('|');
    if (seen.has(key)) return refuse(400, '21000', 'ON CONFLICT DO UPDATE command cannot affect row a second time');
    seen.add(key);
    const there = db[name].some((row) => table.unique.split(',').every((column) => String(row[column] ?? (column === 'user_id' ? userId : '')) === String(given[column] ?? userId)));
    if (there && !prefer.includes('merge-duplicates')) return refuse(409, '23505', 'duplicate key value violates unique constraint');
  }
  return null;
}
