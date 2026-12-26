// Free / Starter / Business on the website. Hobbyist is the capped plan of the phone app: people who bought it there keep what it had.
// The free limits match the app's constants/subscription.js.

export const FREE_DISH_LIMIT = 3;
export const FREE_INGREDIENT_LIMIT = 20;
export const STARTER_DISH_LIMIT = 10;

// Receipt scans on the website, for texts only: the real allowance comes from the server (supabase receipt_scan_allowance)
export const FREE_RECEIPT_SCANS = 3;
export const STARTER_RECEIPT_SCANS = 10;
export const BUSINESS_RECEIPT_SCANS = 100;

// Website only. The database holds the same limits (supabase/migrations/20261226140000_web_starter_plan.sql)
export const FREE_QUOTES = 2;
export const STARTER_QUOTES = 5;

// Must match the prices of the products in Dodo Payments. Subscriptions from before keep the price they started with.
export const STARTER_MONTHLY_USD = 7.99;
export const STARTER_ANNUAL_USD = 71.99;
export const BUSINESS_MONTHLY_USD = 19.99;
export const BUSINESS_ANNUAL_USD = 179.99;

/**
 * The plan of a profile: 'free' | 'starter' | 'hobbyist' | 'business'. The phone app only knows free, hobbyist and business, so Starter is
 * stored as hobbyist with a Dodo product (pdt_…). The database function web_plan says the same.
 */
export function planOf(profile) {
  const tier = profile?.subscription_tier ?? 'free';
  return tier === 'hobbyist' && isWebProduct(profile.subscription_product_id) ? 'starter' : tier;
}
/** Bought on the website: Dodo product ids start with pdt_ (App Store and Google Play products are costmydish_…). */
export const isWebProduct = (productId) => Boolean(productId?.startsWith('pdt_'));

// dishes: how many recipes it holds, with or without prices · unpriced: a number of its own for the ones without prices
const LIMITS = {
  free: { name: 'Free', dishes: FREE_DISH_LIMIT, ingredients: FREE_INGREDIENT_LIMIT, quotes: FREE_QUOTES },
  starter: { name: 'Starter', dishes: STARTER_DISH_LIMIT, ingredients: Infinity, quotes: STARTER_QUOTES },
  hobbyist: { name: 'Hobbyist', dishes: 15, ingredients: 50, quotes: 10, unpriced: 15 },
  business: { name: 'Business', dishes: Infinity, ingredients: Infinity, quotes: Infinity },
};
/** What a plan may keep. An unknown plan counts as Free. */
export const planLimits = (tier) => (Object.hasOwn(LIMITS, tier ?? '') ? LIMITS[tier] : LIMITS.free);

/** How many of the plan's recipes are used. unpriced: recipes with ingredients and amounts only, made for a label or nutrition facts. */
export const recipesUsed = (tier, { dishes = 0, unpriced = 0 }) => (planLimits(tier).unpriced == null ? dishes + unpriced : dishes);
/** No room for another recipe with prices. */
export const recipesFull = (tier, counts) => recipesUsed(tier, counts) >= planLimits(tier).dishes;
/** No room for another recipe without prices. */
export const unpricedFull = (tier, counts) => (planLimits(tier).unpriced == null ? recipesFull(tier, counts) : (counts.unpriced ?? 0) >= planLimits(tier).unpriced);

/** Said before people pay: the app doesn't have the newer tools. */
const APP_COVERS = 'The mobile app covers dish costing, your ingredient library and price history. Quotes, labels, nutrition, inventory and receipt scans are on the website.';
export const APP_NOTE = {
  starter: `Everything in Starter works on the website. ${APP_COVERS} In the app this plan is called Hobbyist and holds up to 50 ingredients.`,
  business: `Business includes everything on the website. ${APP_COVERS}`,
};

const usd = (amount) => `$${amount.toFixed(2)}`;
const savingsPercent = (monthly, annual) => Math.round((1 - annual / (monthly * 12)) * 100);

export const STARTER_MONTHLY_PRICE = usd(STARTER_MONTHLY_USD);
export const STARTER_ANNUAL_PRICE = usd(STARTER_ANNUAL_USD);
export const STARTER_ANNUAL_PER_MONTH_PRICE = usd(STARTER_ANNUAL_USD / 12);
export const BUSINESS_MONTHLY_PRICE = usd(BUSINESS_MONTHLY_USD);
export const BUSINESS_ANNUAL_PRICE = usd(BUSINESS_ANNUAL_USD);
export const BUSINESS_ANNUAL_PER_MONTH_PRICE = usd(BUSINESS_ANNUAL_USD / 12);

/** Prices and features per paid plan on the website: the pricing cards, the plan picker and the plan card in Settings. */
export const PAID_PLANS = {
  starter: {
    name: 'Starter',
    badge: 'Know what your food costs',
    monthly: STARTER_MONTHLY_PRICE,
    annual: STARTER_ANNUAL_PRICE,
    annualPerMonth: STARTER_ANNUAL_PER_MONTH_PRICE,
    savingsPercent: savingsPercent(STARTER_MONTHLY_USD, STARTER_ANNUAL_USD),
    features: [
      `${STARTER_DISH_LIMIT} recipes, with or without prices`,
      'Unlimited ingredients',
      'Ingredient price history',
      'Download recipes, cost sheets and ingredients',
      `${STARTER_RECEIPT_SCANS} receipt scans a month`,
      'One shopping list for several recipes',
      `${STARTER_QUOTES} quotes and invoices`,
      'A food label for every recipe',
      'A Nutrition Facts label for 1 recipe',
    ],
  },
  business: {
    name: 'Business',
    badge: 'Everything you need to sell food',
    monthly: BUSINESS_MONTHLY_PRICE,
    annual: BUSINESS_ANNUAL_PRICE,
    annualPerMonth: BUSINESS_ANNUAL_PER_MONTH_PRICE,
    savingsPercent: savingsPercent(BUSINESS_MONTHLY_USD, BUSINESS_ANNUAL_USD),
    features: [
      'Unlimited recipes and ingredients',
      'Unlimited quotes and invoices',
      'A Nutrition Facts label for every recipe',
      'A wholesale price list for shops',
      'Low-stock list and past inventory counts',
      `${BUSINESS_RECEIPT_SCANS} receipt scans a month`,
      'A food label for every recipe',
      'One shopping list for several recipes',
      'Ingredient price history',
      'Download recipes, cost sheets and ingredients',
    ],
  },
};
/** Bought in the phone app and kept as it was. Not sold on the website. */
export const HOBBYIST_FEATURES = [
  'Up to 15 recipes and 50 ingredients',
  '15 recipes without prices, for labels and nutrition',
  'Ingredient price history',
  'Download recipes, cost sheets and ingredients',
  '20 receipt scans a month',
  'One shopping list for several recipes',
  '10 quotes and invoices',
  'A Nutrition Facts label for 1 recipe',
];

// Web checkout runs through Dodo Payments; set NEXT_PUBLIC_WEB_BILLING=off to send upgrades to the app instead.
export const WEB_BILLING_ENABLED = process.env.NEXT_PUBLIC_WEB_BILLING !== 'off';
/** Where "Choose a plan" links go when a dish or library limit is reached. */
export const UPGRADE_PATH = '/dashboard/settings?upgrade=limit';
export const UPGRADE_HINT = WEB_BILLING_ENABLED
  ? 'Upgrade for more recipes and ingredients.'
  : 'Upgrade in the app for more recipes and ingredients.';
/** "3 dishes and 20 ingredients" */
export const FREE_PLAN_LIMITS = `${FREE_DISH_LIMIT} dishes and ${FREE_INGREDIENT_LIMIT} ingredients`;

/**
 * Would this save break the plan's ingredient limit? newCount: ingredients it adds to the Library.
 * A dish that is already saved can always be edited with ingredients the Library has, however many those are.
 */
export function overIngredientLimit({ tier, libraryCount, newCount, editing = false }) {
  if (editing && newCount === 0) return false;
  return libraryCount + newCount > planLimits(tier).ingredients;
}
/** What still works when an edit is stopped by that limit. */
export const editWithoutNewHint = (newCount) => (newCount === 1
  ? 'Remove the new ingredient, or swap it for one you saved, and your other changes will save.'
  : 'Remove the new ingredients, or swap them for ones you saved, and your other changes will save.');

/** Paid-only features, with the same wording as the app's paywall (constants/copy.js → paywall). quotes, priceList, unpriced, shoppingList, nutritionLabel, stockHistory, lowStock and receiptScan are website only. */
export const PAID_FEATURE_COPY = {
  export: 'Downloading your recipes, cost sheets, ingredients and inventory is available on Starter and Business.',
  quotes: `Business has unlimited quotes and invoices. Starter keeps ${STARTER_QUOTES} and Free keeps ${FREE_QUOTES}.`,
  priceList: 'Printing a one-page wholesale price list for shops is available on Business.',
  unpriced: `Free holds ${FREE_DISH_LIMIT} recipes, with or without prices. Starter holds ${STARTER_DISH_LIMIT} and Business any number.`,
  shoppingList: 'One shopping list for several recipes is available on Starter and Business.',
  nutritionLabel: 'Nutrition labels for every saved recipe are available on Business. Free and Starter get one recipe.',
  stockHistory: 'Past inventory counts, and how the value changed between them, are available on Business.',
  lowStock: 'A shopping list of everything that is low is available on Business.',
  receiptScan: `Starter includes ${STARTER_RECEIPT_SCANS} receipt scans a month and Business ${BUSINESS_RECEIPT_SCANS}, on the website.`,
  priceHistory: 'Price history is available on Starter and Business.',
};
/** Upgrade reasons that Starter solves too: the plan picker opens on Business and mentions Starter. */
export const STARTER_SOLVES = ['limit', 'export', 'priceHistory', 'shoppingList', 'receiptScan', 'unpriced'];
/** Opens the plan picker on Settings with the reason shown. It starts on Business. */
export function upgradePathFor(reason) {
  return `/dashboard/settings?upgrade=${encodeURIComponent(reason)}`;
}
