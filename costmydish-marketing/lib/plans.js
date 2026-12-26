// Free / Hobbyist / Business. Dish and ingredient limits match the app's constants/subscription.js; the Business price is the website's own.

export const FREE_DISH_LIMIT = 3;
export const FREE_INGREDIENT_LIMIT = 20;
export const HOBBYIST_DISH_LIMIT = 15;
export const HOBBYIST_INGREDIENT_LIMIT = 50;

// Receipt scans on the website, for texts only: the real allowance comes from the server (supabase receipt_scan_allowance)
export const FREE_RECEIPT_SCANS = 3;
export const HOBBYIST_RECEIPT_SCANS = 20;
export const BUSINESS_RECEIPT_SCANS = 100;

// Website only. The database holds the same limits (supabase/migrations/20261223122939_web_quotes_and_light_recipes.sql)
export const FREE_QUOTES = 2;
export const HOBBYIST_QUOTES = 10;
/** Recipes with ingredients and amounts but no prices, made for a label or nutrition facts. null: no limit. */
export const UNPRICED_LIMITS = { free: 3, hobbyist: 15, business: null };

export const HOBBYIST_MONTHLY_USD = 4.99;
export const HOBBYIST_ANNUAL_USD = 39.99;
// Must match the prices of the Business products in Dodo Payments. Subscriptions from before keep the price they started with.
export const BUSINESS_MONTHLY_USD = 19.99;
export const BUSINESS_ANNUAL_USD = 179.99;

const LIMITS = {
  free: { name: 'Free', dishes: FREE_DISH_LIMIT, ingredients: FREE_INGREDIENT_LIMIT, quotes: FREE_QUOTES },
  hobbyist: { name: 'Hobbyist', dishes: HOBBYIST_DISH_LIMIT, ingredients: HOBBYIST_INGREDIENT_LIMIT, quotes: HOBBYIST_QUOTES },
  business: { name: 'Business', dishes: Infinity, ingredients: Infinity, quotes: Infinity },
};
/** What a plan may keep. An unknown plan counts as Free. */
export const planLimits = (tier) => (Object.hasOwn(LIMITS, tier ?? '') ? LIMITS[tier] : LIMITS.free);

/** Said before people pay: the app doesn't have the newer tools. */
const APP_COVERS = 'The mobile app covers dish costing, your ingredient library and price history. Quotes, labels, nutrition, inventory and receipt scans are on the website.';
export const APP_NOTE = {
  hobbyist: `Everything in Hobbyist works on the website. ${APP_COVERS}`,
  business: `Business includes everything on the website. ${APP_COVERS}`,
};

const usd = (amount) => `$${amount.toFixed(2)}`;
const savingsPercent = (monthly, annual) => Math.floor((1 - annual / (monthly * 12)) * 100);

export const HOBBYIST_MONTHLY_PRICE = usd(HOBBYIST_MONTHLY_USD);
export const HOBBYIST_ANNUAL_PRICE = usd(HOBBYIST_ANNUAL_USD);
export const HOBBYIST_ANNUAL_PER_MONTH_PRICE = usd(HOBBYIST_ANNUAL_USD / 12);
export const BUSINESS_MONTHLY_PRICE = usd(BUSINESS_MONTHLY_USD);
export const BUSINESS_ANNUAL_PRICE = usd(BUSINESS_ANNUAL_USD);
export const BUSINESS_ANNUAL_PER_MONTH_PRICE = usd(BUSINESS_ANNUAL_USD / 12);

/** Prices and features per paid plan on the website: the pricing cards, the plan picker and the plan card in Settings. */
export const PAID_PLANS = {
  hobbyist: {
    name: 'Hobbyist',
    badge: 'Know what your food costs',
    monthly: HOBBYIST_MONTHLY_PRICE,
    annual: HOBBYIST_ANNUAL_PRICE,
    annualPerMonth: HOBBYIST_ANNUAL_PER_MONTH_PRICE,
    savingsPercent: savingsPercent(HOBBYIST_MONTHLY_USD, HOBBYIST_ANNUAL_USD),
    features: [
      `Up to ${HOBBYIST_DISH_LIMIT} dishes`,
      `Up to ${HOBBYIST_INGREDIENT_LIMIT} ingredients`,
      'Ingredient price history',
      'Download cost sheets & library',
      `${HOBBYIST_RECEIPT_SCANS} receipt scans a month`,
      'One shopping list for several dishes',
      `${HOBBYIST_QUOTES} quotes and invoices`,
      `${UNPRICED_LIMITS.hobbyist} recipes without prices, for labels and nutrition`,
      'A nutrition label for 1 dish',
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
      'Unlimited dishes and ingredients',
      'Unlimited quotes and invoices',
      'A wholesale price list for shops',
      'Nutrition labels for every dish',
      'Past inventory counts & low-stock list',
      `${BUSINESS_RECEIPT_SCANS} receipt scans a month`,
      'Unlimited recipes without prices, for labels and nutrition',
      'One shopping list for several dishes',
      'Ingredient price history',
      'Download cost sheets & library',
    ],
  },
};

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
  export: 'Downloading your recipes, cost sheets, ingredients and inventory is available on Hobbyist and Business.',
  quotes: `Business has unlimited quotes and invoices. Hobbyist keeps ${HOBBYIST_QUOTES} and Free keeps ${FREE_QUOTES}.`,
  priceList: 'Printing a one-page wholesale price list for shops is available on Business.',
  unpriced: `Hobbyist keeps ${UNPRICED_LIMITS.hobbyist} recipes without prices and Business any number. Free accounts keep ${UNPRICED_LIMITS.free}.`,
  shoppingList: 'One shopping list for several recipes is available on Hobbyist and Business.',
  nutritionLabel: 'Nutrition labels for every saved recipe are available on Business. Free and Hobbyist get one recipe.',
  stockHistory: 'Past inventory counts, and how the value changed between them, are available on Business.',
  lowStock: 'A shopping list of everything that is low is available on Business.',
  receiptScan: `Hobbyist includes ${HOBBYIST_RECEIPT_SCANS} receipt scans a month and Business ${BUSINESS_RECEIPT_SCANS}, on the website.`,
  priceHistory: 'Price history is available on Hobbyist and Business.',
};
/** Upgrade reasons that Hobbyist solves too: the plan picker opens on Business and mentions Hobbyist. */
export const HOBBYIST_SOLVES = ['limit', 'export', 'priceHistory', 'shoppingList', 'receiptScan', 'unpriced'];
/** Opens the plan picker on Settings with the reason shown. It starts on Business. */
export function upgradePathFor(reason) {
  return `/dashboard/settings?upgrade=${encodeURIComponent(reason)}`;
}
