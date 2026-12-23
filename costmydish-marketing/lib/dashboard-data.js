'use client';

// Reads and writes for the signed-in dashboard, matching the CostMyDish app
// (stores/recipeStore.js, stores/ingredientStore.js, lib/calculations.js).

import { getCurrency, isCurrencyCode } from '@/lib/currency';
import { loadExtraCosts } from '@/lib/extra-costs';
import { ingredientLineCost, roundPriceUp } from '@/lib/food-cost';
import { openIngredients } from '@/lib/open-rows';
import { loadAllOpenRows, loadOpenRows } from '@/lib/open-rows-store';
import { UPGRADE_HINT } from '@/lib/plans';
import { FREE_INGREDIENT_LIMIT } from '@/lib/save-dish';
import { getSupabase } from '@/lib/supabase';

export class DashboardError extends Error {
  /** code: 'duplicate' | 'limit' | 'not_found' | 'failed' */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const LOAD_FAILED = 'Couldn’t load your data. Check your connection and try again.';

function ensure(result, message = LOAD_FAILED) {
  if (result.error) throw new DashboardError('failed', message);
  return result.data;
}

/** Currency symbol and code from the user's settings (falls back to USD). */
export async function loadAccountCurrency(userId) {
  const { data } = await getSupabase().from('user_settings').select('currency').eq('user_id', userId).maybeSingle();
  const code = isCurrencyCode(data?.currency) ? data.currency : 'USD';
  return { code, symbol: getCurrency(code).symbol };
}

/** 'free' | 'hobbyist' | 'business' — profiles.subscription_tier, the same field the app reads. */
export async function loadTier(userId) {
  const { data } = await getSupabase().from('profiles').select('subscription_tier').eq('id', userId).maybeSingle();
  return data?.subscription_tier ?? 'free';
}

/** Same as the app's useSubscription isPaid: downloads and price history come with Hobbyist and Business. */
export function isPaidTier(tier) {
  return tier === 'hobbyist' || tier === 'business';
}

// ---- Cost maths (same as the app's calculateSellingFormatMetrics / calculateDishSummary) ----

function normalizePercent(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function positive(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Metrics for one selling format: price is per selling unit, unitQuantity is how many the batch makes. */
export function formatMetrics({ totalCost, unitQuantity, sellingPrice, targetPercent }) {
  const quantity = Math.max(Number(unitQuantity) || 1, 0.0001);
  const price = positive(sellingPrice);
  const target = normalizePercent(targetPercent ?? 30) || 30;
  const costPerUnit = totalCost / quantity;
  const suggestedPrice = totalCost > 0 ? roundPriceUp(costPerUnit / (target / 100)) : null;

  let foodCostPercent = null;
  let profit = null;
  let status = null;
  if (price != null) {
    foodCostPercent = normalizePercent((costPerUnit / price) * 100);
    profit = price - costPerUnit;
    const diff = foodCostPercent - target;
    if (profit < 0) status = 'loss';
    else if (diff <= 0) status = 'good';
    else if (diff <= 5) status = 'warning';
    else status = 'danger';
  }
  return { quantity, price, target, costPerUnit, suggestedPrice, foodCostPercent, profit, batchProfit: profit != null ? profit * quantity : null, status };
}

function lineFor(row) {
  const ingredient = row.ingredient;
  if (!ingredient) return { id: row.id, name: 'Removed ingredient', quantity: row.quantity, unit: row.unit, cost: null, missing: true };
  const { cost, error } = ingredientLineCost({
    buyPrice: String(ingredient.purchase_price ?? ''),
    buyQty: String(ingredient.purchase_quantity ?? ''),
    buyUnit: ingredient.purchase_unit,
    useQty: String(row.quantity ?? ''),
    useUnit: row.unit,
    wastePercent: String(ingredient.waste_percent ?? 0),
  });
  const line = { id: row.id, ingredientId: ingredient.id, name: ingredient.name, quantity: Number(row.quantity), unit: row.unit, cost, error };
  if (!row.open) return line;
  return { ...line, open: true, estimated: row.estimated && cost != null, quantity: row.quantity, error: cost != null ? null : row.quantity == null ? 'How much does it use?' : row.estimated ? 'The amount doesn’t fit the pack' : 'No price yet' };
}

/**
 * Full cost picture of one dish: lines, total, default format and every priced format. Ingredients that only have an estimate
 * count too (estimates); missing: ingredients without a cost, so the total is too low. Show costNote() wherever the cost is shown.
 */
export function dishCost(recipe, formats) {
  const lines = [...(recipe.recipe_ingredients ?? []), ...(recipe.open_ingredients ?? [])].map(lineFor);
  const missing = lines.filter((line) => line.cost == null).length;
  const estimates = lines.filter((line) => line.estimated).length;
  const totalCost = lines.reduce((sum, line) => sum + (line.cost ?? 0), 0);
  const ordered = [...formats].sort((a, b) => Number(b.is_default) - Number(a.is_default));
  const target = recipe.target_food_cost_percent;
  const formatRows = ordered.map((format) => ({
    id: format.id,
    name: format.name,
    isDefault: format.is_default,
    unitName: format.selling_unit?.name ?? null,
    unitLabel: format.selling_unit?.label ?? null,
    ...formatMetrics({ totalCost, unitQuantity: format.unit_quantity, sellingPrice: format.selling_price, targetPercent: target }),
  }));
  const main = formatRows[0] ?? { ...formatMetrics({ totalCost, unitQuantity: 1, sellingPrice: null, targetPercent: target }), unitName: null, unitLabel: null };
  const priced = formatRows.filter((format) => format.status);
  const listStatus = priced.length === 0
    ? null
    : priced.some((format) => format.status !== 'good') ? 'over_target' : missing ? null : 'on_target';
  return { lines, missing, estimates, unchecked: Boolean(recipe.openFailed), totalCost, main, formats: formatRows, listStatus, target: normalizePercent(target ?? 30) || 30 };
}

const DISH_SELECT = `
  id, name, category, target_food_cost_percent, created_at, updated_at,
  recipe_ingredients ( id, quantity, unit, ingredient:ingredients ( id, name, purchase_price, purchase_quantity, purchase_unit, waste_percent ) )
`;
const FORMAT_SELECT = 'id, recipe_id, name, unit_quantity, selling_price, is_default, created_at, selling_unit:selling_units ( name, label )';

/** open: { rows, local, failed } from lib/open-rows-store.js. */
function withCost(recipe, formats, open) {
  const dish = { ...recipe, open_rows: open.rows, open_ingredients: openIngredients(open.rows, recipe.recipe_ingredients), openLocal: Boolean(open.local), openFailed: open.failed };
  return { ...dish, cost: dishCost(dish, formats) };
}

/** Dishes newest first, each with its cost picture. */
export async function loadDishes() {
  const supabase = getSupabase();
  const recipes = ensure(
    await supabase.from('recipes').select(DISH_SELECT).eq('is_archived', false).order('created_at', { ascending: false }),
  ) ?? [];
  if (recipes.length === 0) return [];
  const [loaded, open] = await Promise.all([
    supabase.from('recipe_selling_formats').select(FORMAT_SELECT).in('recipe_id', recipes.map((r) => r.id)).order('created_at'),
    loadAllOpenRows(),
  ]);
  const formats = ensure(loaded) ?? [];
  return recipes.map((recipe) => withCost(recipe, formats.filter((f) => f.recipe_id === recipe.id), { rows: open.rowsOf(recipe.id), failed: open.failed }));
}

/** One dish with its cost picture, plus its website-only extra costs (null when none, extrasFailed when they didn't load). */
export async function loadDish(id) {
  const supabase = getSupabase();
  const recipe = ensure(await supabase.from('recipes').select(DISH_SELECT).eq('id', id).eq('is_archived', false).maybeSingle());
  if (!recipe) throw new DashboardError('not_found', 'This dish doesn’t exist or was deleted.');
  const [formats, extra, open] = await Promise.all([
    supabase.from('recipe_selling_formats').select(FORMAT_SELECT).eq('recipe_id', id).order('created_at'),
    loadExtraCosts(id).then((extras) => ({ extras, extrasFailed: false }), () => ({ extras: null, extrasFailed: true })),
    loadOpenRows(id),
  ]);
  return { ...withCost(recipe, ensure(formats) ?? [], open), ...extra };
}

/** Changes only the price of one way a dish is sold. */
export async function updateSellingPrice(formatId, price) {
  ensure(await getSupabase().from('recipe_selling_formats').update({ selling_price: price }).eq('id', formatId), 'Couldn’t change the price. Please try again.');
}

/** How many dishes the account has, for the free-plan notice. */
export async function loadDishCount() {
  const result = await getSupabase().from('recipes').select('id', { count: 'exact', head: true }).eq('is_archived', false);
  ensure(result);
  return result.count ?? 0;
}

/** Same order as the app: formats, ingredient lines, then the dish. */
export async function deleteDish(id) {
  const supabase = getSupabase();
  const failed = 'Couldn’t delete this dish. Please try again.';
  ensure(await supabase.from('recipe_selling_formats').delete().eq('recipe_id', id), failed);
  ensure(await supabase.from('recipe_ingredients').delete().eq('recipe_id', id), failed);
  ensure(await supabase.from('recipes').delete().eq('id', id), failed);
}

// ---- Home ----

/** Dishes plus the counts the home screen shows. */
export async function loadHome(userId) {
  const [dishes, ingredients, tier, currency] = await Promise.all([
    loadDishes(),
    getSupabase().from('ingredients').select('id', { count: 'exact', head: true }).eq('is_archived', false),
    loadTier(userId),
    loadAccountCurrency(userId),
  ]);
  ensure(ingredients);
  return {
    dishes,
    ingredientCount: ingredients.count ?? 0,
    tier,
    isFree: tier === 'free',
    isHobbyist: tier === 'hobbyist',
    isBusiness: tier === 'business',
    symbol: currency.symbol,
  };
}

/** Same rule as the app's "Needs attention": a format priced over target by more than 5 points, or at a loss. */
export function worstFormat(dish) {
  const flagged = dish.cost.formats.filter((format) => format.status === 'danger' || format.status === 'loss');
  if (flagged.length === 0) return null;
  return flagged.reduce((worst, format) => (format.foodCostPercent > worst.foodCostPercent ? format : worst));
}

// ---- Settings ----

const SETTINGS_FAILED = 'Couldn’t save your settings. Please try again.';

export async function loadSettings(userId) {
  const supabase = getSupabase();
  const [profile, settings, dishes, ingredients] = await Promise.all([
    supabase.from('profiles').select('full_name, subscription_tier, subscription_expires_at, subscription_product_id').eq('id', userId).maybeSingle(),
    supabase.from('user_settings').select('currency, default_food_cost_percent, unit_system').eq('user_id', userId).maybeSingle(),
    supabase.from('recipes').select('id', { count: 'exact', head: true }).eq('is_archived', false),
    supabase.from('ingredients').select('id', { count: 'exact', head: true }).eq('is_archived', false),
  ]);
  [profile, settings, dishes, ingredients].forEach((result) => ensure(result));
  const tier = profile.data?.subscription_tier ?? 'free';
  return {
    name: profile.data?.full_name ?? '',
    tier,
    isFree: tier === 'free',
    isHobbyist: tier === 'hobbyist',
    isBusiness: tier === 'business',
    // Bought on the web: Dodo product ids start with pdt_ (App Store / Google Play SKUs are costmydish_*).
    webBilled: Boolean(profile.data?.subscription_product_id?.startsWith('pdt_')),
    expiresAt: profile.data?.subscription_expires_at ?? null,
    currency: isCurrencyCode(settings.data?.currency) ? settings.data.currency : 'USD',
    target: Number(settings.data?.default_food_cost_percent) || 30,
    unitSystem: settings.data?.unit_system === 'imperial' ? 'imperial' : 'metric',
    dishCount: dishes.count ?? 0,
    ingredientCount: ingredients.count ?? 0,
  };
}

/** updates: any of { currency, default_food_cost_percent, unit_system } — same upsert as the app's settings store. */
export async function updateSettings(userId, updates) {
  const values = { ...updates };
  if (values.currency) values.currency_symbol = getCurrency(values.currency).symbol;
  const { error } = await getSupabase().from('user_settings').upsert({ user_id: userId, ...values }, { onConflict: 'user_id' });
  if (error) throw new DashboardError('failed', SETTINGS_FAILED);
}

/** Same as the app: checks the current password by signing in, then sets the new one. */
export async function changePassword(email, currentPassword, newPassword) {
  const supabase = getSupabase();
  const { error: verifyError } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
  if (verifyError) throw new DashboardError('wrong_password', 'Current password is incorrect.');
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    const sameAsOld = /different from the old/i.test(error.message ?? '') || error.code === 'same_password';
    throw new DashboardError('failed', sameAsOld ? 'Choose a password different from your current one.' : 'Couldn’t update your password. Please try again.');
  }
}

export async function sendFeedback(userId, message) {
  const { error } = await getSupabase().from('app_feedback').insert({
    user_id: userId,
    source: 'settings',
    message: message.trim(),
    platform: 'web',
  });
  if (error) throw new DashboardError('failed', 'Couldn’t send your message. Please try again.');
}

/** Same RPC as the app: removes the account and everything in it. */
export async function deleteAccount() {
  const supabase = getSupabase();
  const { error } = await supabase.rpc('delete_user_account');
  if (error) throw new DashboardError('failed', 'Couldn’t delete your account. Please try again.');
  try {
    await supabase.auth.signOut();
  } catch {
    // The account is already gone
  }
}

// ---- Library ----

/** Library newest first, with how many dishes use each item. */
export async function loadLibrary(userId) {
  const supabase = getSupabase();
  const [items, uses, tier] = await Promise.all([
    supabase
      .from('ingredients')
      .select('id, name, purchase_price, purchase_quantity, purchase_unit, waste_percent, notes, created_at, updated_at')
      .eq('is_archived', false)
      .order('created_at', { ascending: false }),
    supabase.from('recipe_ingredients').select('ingredient_id, recipe_id'),
    loadTier(userId),
  ]);
  const library = ensure(items) ?? [];
  const usage = new Map();
  for (const row of ensure(uses) ?? []) {
    const set = usage.get(row.ingredient_id) ?? new Set();
    set.add(row.recipe_id);
    usage.set(row.ingredient_id, set);
  }
  return {
    isFree: tier === 'free',
    isPaid: isPaidTier(tier),
    items: library.map((item) => ({ ...item, dishCount: usage.get(item.id)?.size ?? 0 })),
  };
}

/** Buy price changes for one Library item, newest first. The database records one on every price change. */
export async function loadPriceHistory(ingredientId) {
  return ensure(
    await getSupabase()
      .from('ingredient_price_history')
      .select('id, old_price, new_price, changed_at')
      .eq('ingredient_id', ingredientId)
      .order('changed_at', { ascending: false }),
  ) ?? [];
}

function writeError(error, name, fallback) {
  if (error?.code === '23505') return new DashboardError('duplicate', `An ingredient named “${name}” already exists. Use a different name.`);
  if (error?.code === '23514') return new DashboardError('failed', 'Some values are out of range. Check the price, quantity and waste.');
  return new DashboardError('failed', fallback);
}

/** values: { name, purchase_price, purchase_quantity, purchase_unit, waste_percent, notes } */
export async function addIngredient(userId, values) {
  const supabase = getSupabase();
  const [tier, count] = await Promise.all([
    loadTier(userId),
    supabase.from('ingredients').select('id', { count: 'exact', head: true }).eq('is_archived', false),
  ]);
  if (count.error) throw new DashboardError('failed', 'Couldn’t save this ingredient. Please try again.');
  if (tier === 'free' && (count.count ?? 0) >= FREE_INGREDIENT_LIMIT) {
    throw new DashboardError('limit', `The free plan includes ${FREE_INGREDIENT_LIMIT} ingredients. ${UPGRADE_HINT}`);
  }
  const { error } = await supabase.from('ingredients').insert({ ...values, user_id: userId, category_id: null });
  if (error) throw writeError(error, values.name, 'Couldn’t save this ingredient. Please try again.');
}

export async function updateIngredient(id, values) {
  const { error } = await getSupabase().from('ingredients').update(values).eq('id', id);
  if (error) throw writeError(error, values.name, 'Couldn’t update this ingredient. Please try again.');
}

/** Same as the app: removes it from any dishes first, then deletes it. */
export async function deleteIngredient(id) {
  const supabase = getSupabase();
  const failed = 'Couldn’t delete this ingredient. Please try again.';
  ensure(await supabase.from('recipe_ingredients').delete().eq('ingredient_id', id), failed);
  ensure(await supabase.from('ingredients').delete().eq('id', id), failed);
}
