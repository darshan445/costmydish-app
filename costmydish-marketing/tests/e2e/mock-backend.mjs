/**
 * A small in-memory stand-in for Supabase (auth, REST, save_recipe, suggest-ingredients), so the end-to-end
 * tests never touch the real database. Each signed-in user has their own data, so tests can run side by side.
 * Start: node tests/e2e/mock-backend.mjs (port 54999, or MOCK_PORT).
 */
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { WEB_TABLES, refusal } from './web-tables.mjs';

const PORT = Number(process.env.MOCK_PORT || 54999);
const users = new Map();

const SELLING_UNITS = ['piece', 'slice', 'pack', 'box', 'jar', 'plate', 'serving', 'whole', 'dozen', 'cup']
  .map((name) => ({ id: `unit-${name}`, name, label: name[0].toUpperCase() + name.slice(1) }));
const EMPTY = () => ({
  profiles: [], user_settings: [], ingredients: [], recipes: [], recipe_ingredients: [], recipe_selling_formats: [],
  recipe_extra_costs: [], web_dish_prices: [], web_cost_settings: [], recipe_labels: [], ingredient_label_info: [], web_label_settings: [], ingredient_nutrition: [], recipe_nutrition: [], ingredient_stock: [], stock_counts: [], web_light_recipes: [], web_quote_settings: [], web_quotes: [], web_made_ingredients: [], web_packaging: [], web_recipe_method: [], web_business: [], app_feedback: [], ingredient_price_history: [], selling_units: SELLING_UNITS,
  fails: [], refused: [], calls: [], saves: [], scans: [], scan: null, allowance: null,
});
const KEYS = { user_settings: 'user_id', recipe_extra_costs: 'recipe_id', web_recipe_method: 'recipe_id', web_made_ingredients: 'ingredient_id', web_dish_prices: 'recipe_id', web_cost_settings: 'user_id', recipe_labels: 'recipe_id', ingredient_label_info: 'ingredient_id', web_label_settings: 'user_id', ingredient_nutrition: 'ingredient_id', recipe_nutrition: 'recipe_id', ingredient_stock: 'ingredient_id', stock_counts: 'user_id,counted_on', web_quote_settings: 'user_id', web_business: 'user_id' };

function dbFor(id) {
  if (!users.has(id)) users.set(id, { ...EMPTY(), profiles: [{ id, full_name: 'Test Cook', subscription_tier: 'free' }] });
  return users.get(id);
}

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
export function sessionFor(id, email = `${id}@example.test`) {
  const expires = Math.floor(Date.now() / 1000) + 36000;
  const user = { id, email, aud: 'authenticated', role: 'authenticated', created_at: '2026-01-01T00:00:00Z', app_metadata: {}, user_metadata: { full_name: 'Test Cook', signup_platform: 'web' } };
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp: expires, role: 'authenticated', email })}.c2ln`, token_type: 'bearer', expires_in: 36000, expires_at: expires, refresh_token: `refresh-${id}`, user };
}

function userOf(req) {
  try {
    return JSON.parse(Buffer.from(req.headers.authorization.split(' ')[1].split('.')[1], 'base64url')).sub ?? null;
  } catch {
    return null;
  }
}

function matches(row, params) {
  for (const [key, value] of params) {
    if (['select', 'order', 'limit', 'on_conflict', 'columns'].includes(key)) continue;
    const text = String(row[key]);
    if (value === 'is.null' && row[key] != null) return false;
    if (value.startsWith('gte.') && (row[key] == null || text < value.slice(4))) return false;
    if (value.startsWith('eq.') && text !== value.slice(3)) return false;
    if (value.startsWith('neq.') && text === value.slice(4)) return false;
    if (value.startsWith('in.') && !value.slice(4, -1).split(',').map((v) => v.replace(/^"|"$/g, '')).includes(text)) return false;
  }
  return true;
}

function embed(db, table, row, select) {
  if (table === 'recipes' && /recipe_ingredients/.test(select)) {
    return {
      ...row,
      recipe_ingredients: db.recipe_ingredients.filter((r) => r.recipe_id === row.id)
        .map((r) => ({ ...r, ingredient: db.ingredients.find((i) => i.id === r.ingredient_id) ?? null })),
    };
  }
  if (table === 'recipe_selling_formats' && /selling_unit:/.test(select)) {
    return { ...row, selling_unit: SELLING_UNITS.find((u) => u.id === row.selling_unit_id) };
  }
  return row;
}

function saveRecipe(db, userId, { p_recipe_id: id, p_recipe: recipe, p_ingredients: lines, p_formats: formats }) {
  const now = new Date().toISOString();
  let recipeId = id;
  if (id) Object.assign(db.recipes.find((r) => r.id === id), recipe, { updated_at: now });
  else {
    recipeId = randomUUID();
    db.recipes.push({ id: recipeId, user_id: userId, is_archived: false, created_at: now, updated_at: now, ...recipe });
  }
  db.recipe_ingredients = db.recipe_ingredients.filter((r) => r.recipe_id !== recipeId);
  lines.forEach((line) => db.recipe_ingredients.push({ id: randomUUID(), recipe_id: recipeId, ...line }));
  db.recipe_selling_formats = db.recipe_selling_formats.filter((r) => r.recipe_id !== recipeId);
  formats.forEach((format) => db.recipe_selling_formats.push({ id: randomUUID(), recipe_id: recipeId, created_at: now, ...format }));
  return recipeId;
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };

const server = http.createServer(async (req, res) => {
  const send = (status, body, headers = {}) => {
    res.writeHead(status, { ...CORS, 'content-type': 'application/json', ...headers });
    res.end(body === undefined || req.method === 'HEAD' ? '' : JSON.stringify(body));
  };
  if (req.method === 'OPTIONS') return send(204);
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : undefined;
  const url = new URL(req.url, 'http://mock');

  // Test controls: /__db/<user> reads, replaces parts of, or clears one user's data
  if (url.pathname.startsWith('/__db/')) {
    const id = url.pathname.slice(6);
    if (req.method === 'POST') Object.assign(dbFor(id), body);
    return send(200, dbFor(id));
  }

  if (url.pathname.startsWith('/auth/v1/')) {
    if (url.pathname.endsWith('/logout')) return send(204);
    if (url.pathname.endsWith('/user')) {
      const own = userOf(req) ?? 'anon';
      if (req.method === 'PUT' && body?.data) dbFor(own).user_metadata = { ...dbFor(own).user_metadata, ...body.data };
      const { user } = sessionFor(own);
      return send(200, { ...user, user_metadata: { ...user.user_metadata, ...dbFor(own).user_metadata } });
    }
    const email = body?.email ?? 'anon@example.test';
    const id = String(body?.refresh_token ?? '').replace('refresh-', '') || email.split('@')[0];
    dbFor(id);
    return send(200, sessionFor(id, email));
  }

  const userId = userOf(req);
  const db = dbFor(userId ?? 'anon');
  const name = url.pathname.split('/').pop();
  db.calls.push(`${req.method} ${name}`);
  const fail = db.fails.find((f) => f.name === name && f.method === req.method && f.times > 0);
  if (fail) {
    fail.times -= 1;
    return send(500, { message: 'mock failure', code: 'XX000' });
  }

  // db.scan: { status, body, delay }. db.scans keeps what was sent
  if (name === 'scan-receipt') {
    db.scans.push(body);
    const { status = 200, body: answer = {}, delay = 0 } = db.scan ?? {};
    await new Promise((resolve) => setTimeout(resolve, delay));
    return send(status, answer);
  }
  if (name === 'my_receipt_scan_allowance') return send(200, db.allowance ?? { limit: 3, used: 0, remaining: 3, period: 'total' });
  // db.recipe: { status, body, delay }. Without it, off as in the real project. db.recipeTexts keeps what was sent
  if (name === 'read-recipe') {
    // The website's public key is no session: only the public calculators may ask without one
    if (!userId && body.guest !== true) return send(401, { error: 'Sign in required.' });
    (db.recipeTexts ??= []).push(body);
    const { status = 410, body: answer = { error: 'gone' }, delay = 0 } = db.recipe ?? {};
    await new Promise((resolve) => setTimeout(resolve, delay));
    return send(status, answer);
  }
  if (url.pathname.startsWith('/functions/v1/')) {
    return send(200, { names: ['All-purpose flour', 'Butter', 'Sugar', 'Eggs', 'Vanilla extract', 'Baking powder', 'Salt', 'Milk'] });
  }
  if (name === 'delete_user_account') {
    users.set(userId, { ...EMPTY(), deleted: true });
    return send(200, null);
  }
  // The unsubscribe link: a token that ends in 1 belongs to someone
  if (url.pathname === '/rest/v1/rpc/email_unsubscribe') return send(200, body.p_token.endsWith('1'));
  if (name === 'note_website_use') return send(200, null);
  if (url.pathname === '/rest/v1/rpc/save_recipe') db.saves.push(body);
  if (url.pathname === '/rest/v1/rpc/save_recipe') return send(200, saveRecipe(db, userId, body));

  // The Library item of a recipe and its link, as in 20261225152535_web_recipes_inside_and_packaging.sql
  if (name === 'web_save_made_ingredient') {
    if (!db.recipes.some((row) => row.id === body.p_recipe_id)) return send(403, { code: '42501', message: 'new row violates row-level security policy for table "web_made_ingredients"' });
    if (!(body.p_price > 0) || !(body.p_quantity > 0)) return send(400, { code: '23514', message: 'violates check constraint' });
    const now = new Date().toISOString();
    const fields = { name: body.p_name, purchase_price: body.p_price, purchase_quantity: body.p_quantity, purchase_unit: body.p_unit, updated_at: now };
    const sizes = { makes_quantity: body.p_quantity, makes_unit: body.p_unit, base_grams: body.p_base_grams, base_makes: body.p_base_makes, updated_at: now };
    const link = db.web_made_ingredients.find((row) => row.recipe_id === body.p_recipe_id);
    if (link) {
      Object.assign(db.ingredients.find((row) => row.id === link.ingredient_id), fields);
      Object.assign(link, sizes);
      return send(200, link.ingredient_id);
    }
    const id = randomUUID();
    db.ingredients.push({ id, user_id: userId, category_id: null, waste_percent: 0, notes: null, is_archived: false, created_at: now, ...fields });
    db.web_made_ingredients.push({ ingredient_id: id, recipe_id: body.p_recipe_id, user_id: userId, created_at: now, ...sizes });
    return send(200, id);
  }

  const table = db[name];
  if (!table) return send(404, { message: `no table ${name}` });
  const params = [...url.searchParams];
  const select = url.searchParams.get('select') ?? '';
  const prefer = req.headers.prefer ?? '';
  const refused = refusal(name, { method: req.method, params, prefer, rows: body === undefined ? null : [body].flat(), userId, db });
  if (refused) {
    db.refused.push(`${req.method} ${name}: ${refused.body.message}`);
    return send(refused.status, refused.body);
  }

  if (req.method === 'GET' || req.method === 'HEAD') {
    let rows = table.filter((row) => matches(row, params));
    const [column, direction] = (url.searchParams.get('order') ?? '').split('.');
    if (column) rows = [...rows].sort((a, b) => String(a[column]).localeCompare(String(b[column])) * (direction === 'desc' ? -1 : 1));
    rows = rows.map((row) => embed(db, name, row, select));
    const headers = { 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` };
    if ((req.headers.accept ?? '').includes('pgrst.object')) return rows.length ? send(200, rows[0], headers) : send(406, { code: 'PGRST116', message: 'no rows', details: 'The result contains 0 rows' });
    return send(200, rows, headers);
  }
  if (req.method === 'POST') {
    const now = new Date().toISOString();
    const out = [body].flat().map((item) => {
      const key = KEYS[name];
      const row = { ...(key && !key.includes(',') ? {} : { id: randomUUID(), is_archived: false, created_at: now }), user_id: userId, updated_at: now, ...WEB_TABLES[name]?.defaults, ...item };
      const existing = key && prefer.includes('merge-duplicates') ? table.find((r) => key.split(',').every((column) => r[column] === row[column])) : null;
      if (existing) return Object.assign(existing, item);
      WEB_TABLES[name]?.insert?.(row, db, userId);
      table.push(row);
      return row;
    });
    return send(201, !prefer.includes('return=representation') ? undefined : (req.headers.accept ?? '').includes('pgrst.object') ? out[0] : out);
  }
  if (req.method === 'PATCH') {
    table.filter((row) => matches(row, params)).forEach((row) => {
      const old = { ...row };
      Object.assign(row, body, { updated_at: new Date().toISOString() });
      WEB_TABLES[name]?.update?.(old, row, db);
    });
    return send(204);
  }
  if (req.method === 'DELETE') {
    const gone = table.filter((row) => matches(row, params));
    db[name] = table.filter((row) => !gone.includes(row));
    // Same as ON DELETE CASCADE in the real database
    if (name === 'recipes') db.web_light_recipes.forEach((row) => { if (gone.some((r) => r.id === row.dish_id)) row.dish_id = null; });
    if (name === 'recipes') for (const child of ['recipe_extra_costs', 'web_recipe_method', 'web_dish_prices', 'recipe_labels', 'recipe_nutrition', 'web_made_ingredients']) db[child] = db[child].filter((row) => !gone.some((r) => r.id === row.recipe_id));
    if (name === 'ingredients') for (const child of ['ingredient_label_info', 'ingredient_nutrition', 'ingredient_stock', 'web_made_ingredients']) db[child] = db[child].filter((row) => !gone.some((r) => r.id === row.ingredient_id));
    return send(204);
  }
  return send(405, {});
});

if (process.argv[1] === import.meta.filename) server.listen(PORT, '127.0.0.1', () => console.log(`mock backend on ${PORT}`));
