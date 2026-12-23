// Free / Hobbyist / Business — keep in sync with the app's constants/subscription.js.

export const FREE_DISH_LIMIT = 3;
export const FREE_INGREDIENT_LIMIT = 20;
export const HOBBYIST_DISH_LIMIT = 15;
export const HOBBYIST_INGREDIENT_LIMIT = 50;

// Receipt scans on the website, for texts only: the real allowance comes from the server (supabase receipt_scan_allowance)
export const FREE_RECEIPT_SCANS = 3;
export const HOBBYIST_RECEIPT_SCANS = 20;
export const BUSINESS_RECEIPT_SCANS = 100;

export const HOBBYIST_MONTHLY_USD = 4.99;
export const HOBBYIST_ANNUAL_USD = 39.99;
export const BUSINESS_MONTHLY_USD = 9.99;
export const BUSINESS_ANNUAL_USD = 79.99;

const usd = (amount) => `$${amount.toFixed(2)}`;
const savingsPercent = (monthly, annual) => Math.floor((1 - annual / (monthly * 12)) * 100);

export const HOBBYIST_MONTHLY_PRICE = usd(HOBBYIST_MONTHLY_USD);
export const HOBBYIST_ANNUAL_PRICE = usd(HOBBYIST_ANNUAL_USD);
export const HOBBYIST_ANNUAL_PER_MONTH_PRICE = usd(HOBBYIST_ANNUAL_USD / 12);
export const BUSINESS_MONTHLY_PRICE = usd(BUSINESS_MONTHLY_USD);
export const BUSINESS_ANNUAL_PRICE = usd(BUSINESS_ANNUAL_USD);
export const BUSINESS_ANNUAL_PER_MONTH_PRICE = usd(BUSINESS_ANNUAL_USD / 12);

/** Paid features the app doesn't have. scans: receipt scans a month. */
export const webFeatures = (scans) => [
  `${scans} receipt scans a month, on the website`,
  'Nutrition labels for every dish, on the website',
  'One shopping list for several dishes, on the website',
  'Past inventory counts & low-stock list, on the website',
];

/** Prices and features per paid plan, as the app's paywall shows them, plus what only the website has. */
export const PAID_PLANS = {
  hobbyist: {
    name: 'Hobbyist',
    badge: 'Best for getting started',
    monthly: HOBBYIST_MONTHLY_PRICE,
    annual: HOBBYIST_ANNUAL_PRICE,
    annualPerMonth: HOBBYIST_ANNUAL_PER_MONTH_PRICE,
    savingsPercent: savingsPercent(HOBBYIST_MONTHLY_USD, HOBBYIST_ANNUAL_USD),
    features: [
      `Up to ${HOBBYIST_DISH_LIMIT} dishes`,
      `Up to ${HOBBYIST_INGREDIENT_LIMIT} library items`,
      'Ingredient price history',
      'Download cost sheets & library',
      'Cloud sync across devices',
      ...webFeatures(HOBBYIST_RECEIPT_SCANS),
    ],
  },
  business: {
    name: 'Business',
    badge: 'Unlimited',
    monthly: BUSINESS_MONTHLY_PRICE,
    annual: BUSINESS_ANNUAL_PRICE,
    annualPerMonth: BUSINESS_ANNUAL_PER_MONTH_PRICE,
    savingsPercent: savingsPercent(BUSINESS_MONTHLY_USD, BUSINESS_ANNUAL_USD),
    features: [
      'Unlimited dishes',
      'Unlimited library items',
      'Ingredient price history',
      'Download cost sheets & library',
      'Cloud sync across devices',
      ...webFeatures(BUSINESS_RECEIPT_SCANS),
    ],
  },
};

// Web checkout runs through Dodo Payments; set NEXT_PUBLIC_WEB_BILLING=off to send upgrades to the app instead.
export const WEB_BILLING_ENABLED = process.env.NEXT_PUBLIC_WEB_BILLING !== 'off';
/** Where "Choose a plan" links go when a dish or library limit is reached. */
export const UPGRADE_PATH = '/dashboard/settings?upgrade=limit';
export const UPGRADE_HINT = WEB_BILLING_ENABLED
  ? 'Upgrade for more dishes and ingredients — here or in the app.'
  : 'Upgrade in the app for more dishes and ingredients.';
/** "3 dishes and 20 ingredients" */
export const FREE_PLAN_LIMITS = `${FREE_DISH_LIMIT} dishes and ${FREE_INGREDIENT_LIMIT} ingredients`;

/**
 * Would this save break the free plan's ingredient limit? newCount: ingredients it adds to the Library.
 * A dish that is already saved can always be edited with ingredients the Library has, however many those are.
 */
export function overIngredientLimit({ isFree, libraryCount, newCount, editing = false }) {
  if (!isFree || (editing && newCount === 0)) return false;
  return libraryCount + newCount > FREE_INGREDIENT_LIMIT;
}
/** What still works when an edit is stopped by that limit. */
export const editWithoutNewHint = (newCount) => (newCount === 1
  ? 'Remove the new ingredient, or swap it for one from your Library, and your other changes will save.'
  : 'Remove the new ingredients, or swap them for ones from your Library, and your other changes will save.');

/** Paid-only features, with the same wording as the app's paywall (constants/copy.js → paywall). shoppingList, nutritionLabel, stockHistory, lowStock and receiptScan are website only. */
export const PAID_FEATURE_COPY = {
  export: 'Downloading cost sheets and your library is available on Hobbyist and Business.',
  shoppingList: 'One shopping list for several dishes is available on Hobbyist and Business.',
  nutritionLabel: 'Nutrition labels for every saved dish are available on Hobbyist and Business. Free accounts get one dish.',
  stockHistory: 'Past inventory counts, and how the value changed between them, are available on Hobbyist and Business.',
  lowStock: 'A shopping list of everything that is low is available on Hobbyist and Business.',
  receiptScan: `Hobbyist includes ${HOBBYIST_RECEIPT_SCANS} receipt scans a month and Business ${BUSINESS_RECEIPT_SCANS}, on the website.`,
  priceHistory: 'Price history is available on Hobbyist and Business.',
};
/** Opens the plan picker on Settings with the reason shown; free accounts start on Hobbyist, as in the app. */
export function upgradePathFor(reason) {
  return `/dashboard/settings?upgrade=${encodeURIComponent(reason)}`;
}
