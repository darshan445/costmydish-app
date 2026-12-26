'use client';

// Reads and writes for the signed-in dashboard, matching the CostMyDish app
// (stores/recipeStore.js, stores/ingredientStore.js, lib/calculations.js).

import { getCurrency, isCurrencyCode } from '@/lib/currency';
import { typedAmount } from '@/lib/dish-rows';
import { loadAllExtraCosts, loadExtraCosts } from '@/lib/extra-costs';
import { ingredientLineCost, roundPriceUp } from '@/lib/food-cost';
import { withFullCost } from '@/lib/full-cost';
import { outOfStep, resolveRecipes } from '@/lib/made-recipes';
import { UPGRADE_HINT, isWebProduct, planLimits, planOf } from '@/lib/plans';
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

/** Currency symbol and code, and the unit system, from the user's settings (falls back to USD and metric). */
export async function loadAccountCurrency(userId) {
  const { data } = await getSupabase().from('user_settings').select('currency, unit_system').eq('user_id', userId).maybeSingle();
  const code = isCurrencyCode(data?.currency) ? data.currency : 'USD';
  return { code, symbol: getCurrency(code).symbol, unitSystem: data?.unit_system === 'imperial' ? 'imperial' : 'metric' };
}

/** 'free' | 'starter' | 'hobbyist' | 'business', from the same fields the app reads (planOf). */
export async function loadTier(userId) {
  const { data } = await getSupabase().from('profiles').select('subscription_tier, subscription_product_id').eq('id', userId).maybeSingle();
  return planOf(data);
}

/** The selling tools of the website: price list, a nutrition label for every dish, past counts, low-stock list. */
export const isBusinessTier = (tier) => tier === 'business';

/** Same as the app's useSubscription isPaid: downloads and price history come with every paid plan. */
export function isPaidTier(tier) {
  return tier === 'starter' || tier === 'hobbyist' || tier === 'business';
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
  const line = { id: row.id, ingredientId: ingredient.id, name: ingredient.name, quantity: Number(row.quantity), unit: row.unit, typed: typedAmount({ ...row, name: ingredient.name }), cost, error };
  if (!ingredient.made) return line;
  // Its recipe misses a price, so the cost of a batch is too low to use
  return { ...line, recipeId: ingredient.made.recipeId, ...(ingredient.made.missing ? { cost: null, error: 'An ingredient in this recipe has no cost yet. Open the recipe to add it.' } : {}) };
}

/**
 * Full cost picture of one dish: lines, total, default format and every priced format.
 * missing: ingredients without a cost (deleted from the Library, or a unit that no longer fits), so the total is too low.
 */
export function dishCost(recipe, formats) {
  const lines = (recipe.recipe_ingredients ?? []).map(lineFor);
  const missing = lines.filter((line) => line.cost == null).length;
  const totalCost = lines.reduce((sum, line) => sum + (line.cost ?? 0), 0);
  // The single one first, then the other sizes from small to big
  const ordered = [...formats].sort((a, b) => Number(b.is_default) - Number(a.is_default) || Number(b.unit_quantity) - Number(a.unit_quantity));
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
  return { lines, missing, totalCost, main, formats: formatRows, target: normalizePercent(target ?? 30) || 30 };
}

const DISH_SELECT = `
  id, name, category, target_food_cost_percent, created_at, updated_at,
  recipe_ingredients ( id, quantity, unit, notes, ingredient:ingredients ( id, name, purchase_price, purchase_quantity, purchase_unit, waste_percent ) )
`;
const FORMAT_SELECT = 'id, recipe_id, name, unit_quantity, selling_price, is_default, created_at, selling_unit:selling_units ( name, label )';

/** Which Library items are made from which recipe. Never skipped after an error: a label without what is inside could miss an allergen. */
async function loadLinks() {
  return ensure(await getSupabase().from('web_made_ingredients').select('ingredient_id, recipe_id, makes_quantity, makes_unit, base_grams, base_makes')) ?? [];
}

/**
 * All recipes with the recipes inside them put together, newest first. Returns { recipes, formats: Map of recipe id → rows, live, links }.
 * What a recipe inside others costs is written back to its Library item, so the phone app shows the same cost.
 */
async function loadRecipes(links) {
  const supabase = getSupabase();
  const stored = ensure(
    await supabase.from('recipes').select(DISH_SELECT).eq('is_archived', false).order('created_at', { ascending: false }),
  ) ?? [];
  const rows = stored.length ? ensure(await supabase.from('recipe_selling_formats').select(FORMAT_SELECT).in('recipe_id', stored.map((r) => r.id)).order('created_at')) ?? [] : [];
  const formats = new Map(stored.map((recipe) => [recipe.id, rows.filter((row) => row.recipe_id === recipe.id)]));
  const makes = new Map([...formats].map(([id, list]) => {
    const main = list.find((format) => format.is_default) ?? list[0];
    return [id, { quantity: Number(main?.unit_quantity) || 1, unitName: main?.selling_unit?.name ?? null }];
  }));
  const { recipes, live } = resolveRecipes(stored, links, makes);
  const items = stored.flatMap((recipe) => (recipe.recipe_ingredients ?? []).map((row) => row.ingredient));
  for (const { id, values } of live.size ? outOfStep(items, live) : []) {
    // Only for the phone app; here the live cost is used already
    supabase.from('ingredients').update(values).eq('id', id).then(() => {}, () => {});
  }
  return { recipes, formats, live, links };
}

/** The dishes that use this dish as an ingredient, and the Library item it is there: { usedIn: [{ id, name }], asIngredient: { id, name, quantity, unit } | null }. */
function whereUsed(id, { recipes, live, links }) {
  const link = links.find((item) => item.recipe_id === id);
  const now = link && live.get(link.ingredient_id);
  if (!now) return { usedIn: [], asIngredient: null };
  const rows = recipes.flatMap((recipe) => (recipe.recipe_ingredients ?? []).filter((row) => row.ingredient?.id === link.ingredient_id).map((row) => ({ recipe, row })));
  return {
    usedIn: [...new Map(rows.map(({ recipe }) => [recipe.id, { id: recipe.id, name: recipe.name }])).values()],
    asIngredient: { id: link.ingredient_id, name: rows[0]?.row.ingredient.name ?? null, quantity: now.purchase_quantity, unit: now.purchase_unit },
  };
}

/** Her own category per recipe, Map of recipe id → text. Without it (it didn't load) the category comes from the name. */
async function loadCategories() {
  const { data } = await getSupabase().from('web_recipe_method').select('recipe_id, category');
  return new Map((data ?? []).filter((row) => row.category).map((row) => [row.recipe_id, row.category]));
}

/** Dishes newest first, each with its cost picture and its extra costs (null when none, or when they didn't load), and where it is used as an ingredient. */
export async function loadDishes() {
  const [loaded, extraCosts, categories] = await Promise.all([loadLinks().then(loadRecipes), loadAllExtraCosts().catch(() => null), loadCategories().catch(() => new Map())]);
  return loaded.recipes.map((recipe) => {
    const extras = extraCosts?.get(recipe.id) ?? null;
    return { ...recipe, ownCategory: categories.get(recipe.id) ?? null, ...whereUsed(recipe.id, loaded), extras, extrasFailed: !extraCosts, cost: withFullCost(dishCost(recipe, loaded.formats.get(recipe.id)), extras) };
  });
}

/** One dish with its cost picture (ingredientCost: the same before the extra costs), plus its website-only extra costs (null when none, extrasFailed when they didn't load). */
export async function loadDish(id) {
  const supabase = getSupabase();
  const [stored, links] = await Promise.all([
    supabase.from('recipes').select(DISH_SELECT).eq('id', id).eq('is_archived', false).maybeSingle().then((result) => ensure(result)),
    loadLinks(),
  ]);
  if (!stored) throw new DashboardError('not_found', 'This recipe doesn’t exist or was deleted.');
  // The other recipes only matter when one is in here, or this one is in another
  const linked = links.some((link) => link.recipe_id === id || (stored.recipe_ingredients ?? []).some((row) => row.ingredient?.id === link.ingredient_id));
  const [formats, extra, all, ownCategory] = await Promise.all([
    supabase.from('recipe_selling_formats').select(FORMAT_SELECT).eq('recipe_id', id).order('created_at'),
    loadExtraCosts(id).then((extras) => ({ extras, extrasFailed: false }), () => ({ extras: null, extrasFailed: true })),
    linked ? loadRecipes(links) : null,
    supabase.from('web_recipe_method').select('category').eq('recipe_id', id).maybeSingle().then(({ data }) => data?.category ?? null, () => null),
  ]);
  const recipe = all?.recipes.find((item) => item.id === id) ?? stored;
  const ingredientCost = dishCost(recipe, ensure(formats) ?? []);
  return { ...recipe, ownCategory, ...(all ? whereUsed(id, all) : { usedIn: [], asIngredient: null }), ingredientCost, cost: withFullCost(ingredientCost, extra.extras), ...extra };
}

/** Changes only the price of one way a dish is sold. */
export async function updateSellingPrice(formatId, price) {
  ensure(await getSupabase().from('recipe_selling_formats').update({ selling_price: price }).eq('id', formatId), 'Couldn’t change the price. Please try again.');
}

/** Same order as the app: formats, ingredient lines, then the dish. */
export async function deleteDish(id) {
  const supabase = getSupabase();
  const failed = 'Couldn’t delete this recipe. Please try again.';
  // Website only: a recipe that became this dish would otherwise come back as one without prices
  await supabase.from('web_light_recipes').delete().eq('dish_id', id);
  ensure(await supabase.from('recipe_selling_formats').delete().eq('recipe_id', id), failed);
  ensure(await supabase.from('recipe_ingredients').delete().eq('recipe_id', id), failed);
  ensure(await supabase.from('recipes').delete().eq('id', id), failed);
}

// ---- Home ----

/** Recipes with prices. */
export async function countDishes() {
  const result = await getSupabase().from('recipes').select('id', { count: 'exact', head: true }).eq('is_archived', false);
  ensure(result);
  return result.count ?? 0;
}

/** Recipes without prices that count for the plan. Website only; 0 when they can't be loaded, because the database has the last word. */
export async function countUnpriced() {
  const { count } = await getSupabase().from('web_light_recipes').select('id', { count: 'exact', head: true }).is('dish_id', null);
  return count ?? 0;
}

/** Dishes plus the counts the home screen shows. */
export async function loadHome(userId) {
  const [dishes, ingredients, tier, currency, unpriced] = await Promise.all([
    loadDishes(),
    getSupabase().from('ingredients').select('id', { count: 'exact', head: true }).eq('is_archived', false),
    loadTier(userId),
    loadAccountCurrency(userId),
    countUnpriced(),
  ]);
  ensure(ingredients);
  return {
    dishes,
    ingredientCount: ingredients.count ?? 0,
    tier,
    unpricedCount: unpriced,
    isFree: tier === 'free',
    isBusiness: tier === 'business',
    symbol: currency.symbol,
  };
}

// ---- Settings ----

const SETTINGS_FAILED = 'Couldn’t save your settings. Please try again.';

export async function loadSettings(userId) {
  const supabase = getSupabase();
  const [profile, settings, dishes, ingredients, unpricedCount] = await Promise.all([
    supabase.from('profiles').select('full_name, subscription_tier, subscription_expires_at, subscription_product_id').eq('id', userId).maybeSingle(),
    supabase.from('user_settings').select('currency, default_food_cost_percent, unit_system').eq('user_id', userId).maybeSingle(),
    supabase.from('recipes').select('id', { count: 'exact', head: true }).eq('is_archived', false),
    supabase.from('ingredients').select('id', { count: 'exact', head: true }).eq('is_archived', false),
    countUnpriced(),
  ]);
  [profile, settings, dishes, ingredients].forEach((result) => ensure(result));
  const tier = planOf(profile.data);
  return {
    name: profile.data?.full_name ?? '',
    tier,
    isFree: tier === 'free',
    isBusiness: tier === 'business',
    webBilled: isWebProduct(profile.data?.subscription_product_id),
    expiresAt: profile.data?.subscription_expires_at ?? null,
    currency: isCurrencyCode(settings.data?.currency) ? settings.data.currency : 'USD',
    target: Number(settings.data?.default_food_cost_percent) || 30,
    unitSystem: settings.data?.unit_system === 'imperial' ? 'imperial' : 'metric',
    dishCount: dishes.count ?? 0,
    unpricedCount,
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

/** Library newest first, with how many dishes use each item. An item made from a recipe has the price and size that recipe gives now. */
export async function loadLibrary(userId) {
  const supabase = getSupabase();
  const [items, uses, tier, links] = await Promise.all([
    supabase
      .from('ingredients')
      .select('id, name, purchase_price, purchase_quantity, purchase_unit, waste_percent, notes, created_at, updated_at')
      .eq('is_archived', false)
      .order('created_at', { ascending: false }),
    supabase.from('recipe_ingredients').select('ingredient_id, recipe_id'),
    loadTier(userId),
    loadLinks(),
  ]);
  const { live } = links.length ? await loadRecipes(links) : { live: new Map() };
  const library = (ensure(items) ?? []).map((item) => ({ ...item, ...live.get(item.id) }));
  const usage = new Map();
  for (const row of ensure(uses) ?? []) {
    const set = usage.get(row.ingredient_id) ?? new Set();
    set.add(row.recipe_id);
    usage.set(row.ingredient_id, set);
  }
  return {
    tier,
    isPaid: isPaidTier(tier),
    items: library.map((item) => ({ ...item, dishCount: usage.get(item.id)?.size ?? 0 })),
  };
}

/** Buy price changes for one Library item, newest first. The database records one on every price change, since December 2026 with the pack sizes. */
export async function loadPriceHistory(ingredientId) {
  return ensure(
    await getSupabase()
      .from('ingredient_price_history')
      // Every column, so this also works on a database without the pack size columns yet
      .select('*')
      .eq('ingredient_id', ingredientId)
      .order('changed_at', { ascending: false }),
  ) ?? [];
}

/** Every price change of the last year, for the "last change" of each ingredient: rows of ingredient_price_history. */
export async function loadPriceChanges() {
  const since = new Date(Date.now() - 366 * 24 * 60 * 60 * 1000).toISOString();
  return ensure(await getSupabase().from('ingredient_price_history').select('*').gte('changed_at', since).order('changed_at', { ascending: false })) ?? [];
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
  const plan = planLimits(tier);
  if ((count.count ?? 0) >= plan.ingredients) {
    throw new DashboardError('limit', `The ${plan.name} plan includes ${plan.ingredients} ingredients. ${UPGRADE_HINT}`);
  }
  const { error } = await supabase.from('ingredients').insert({ ...values, user_id: userId, category_id: null });
  if (error) throw writeError(error, values.name, 'Couldn’t save this ingredient. Please try again.');
}

export async function updateIngredient(id, values) {
  const { error } = await getSupabase().from('ingredients').update(values).eq('id', id);
  if (error) throw writeError(error, values.name, 'Couldn’t update this ingredient. Please try again.');
}

/**
 * Keeps the Library item of a recipe: made when it isn't there yet, else changed. name must be free. Returns its id.
 * grams and makes: what the recipe weighs and makes today, so a bigger recipe later gives more.
 */
export async function saveMadeIngredient({ recipeId, name, cost, quantity, unit, grams, makes }) {
  const { data, error } = await getSupabase().rpc('web_save_made_ingredient', {
    p_recipe_id: recipeId, p_name: name, p_price: Number(Math.max(cost, 0.0001).toFixed(4)), p_quantity: quantity, p_unit: unit,
    p_base_grams: grams > 0 ? Number(grams.toFixed(3)) : null, p_base_makes: makes > 0 ? makes : null,
  });
  if (error) throw writeError(error, name, 'Couldn’t save this recipe as an ingredient. Please try again.');
  return data;
}

/** Same as the app: removes it from any dishes first, then deletes it. */
export async function deleteIngredient(id) {
  const supabase = getSupabase();
  const failed = 'Couldn’t delete this ingredient. Please try again.';
  ensure(await supabase.from('recipe_ingredients').delete().eq('ingredient_id', id), failed);
  ensure(await supabase.from('ingredients').delete().eq('id', id), failed);
}
