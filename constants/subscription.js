// Must match RevenueCat Dashboard → Entitlements → Identifier
export const HOBBYIST_ENTITLEMENT_ID = 'hobbyist';

// RevenueCat offering — Dashboard → Offerings → identifier
export const HOBBYIST_OFFERING_ID = 'costmydish_offering';

// ---------------------------------------------------------------------------
// Legacy unlimited SKUs (still renewing for grandfathered users).
// Do not delete in App Store / Play. Keep attached to the hobbyist entitlement.
// ---------------------------------------------------------------------------
export const LEGACY_UNLIMITED_MONTHLY_SUBSCRIPTION_ID = 'costmydish_hobbyist_monthly';
export const LEGACY_UNLIMITED_ANNUAL_SUBSCRIPTION_ID = 'costmydish_hobbyist_annual';
export const LEGACY_UNLIMITED_MONTHLY_PRODUCT_IDS = [
  LEGACY_UNLIMITED_MONTHLY_SUBSCRIPTION_ID,
  `${LEGACY_UNLIMITED_MONTHLY_SUBSCRIPTION_ID}:monthly`,
];
export const LEGACY_UNLIMITED_ANNUAL_PRODUCT_IDS = [
  LEGACY_UNLIMITED_ANNUAL_SUBSCRIPTION_ID,
  `${LEGACY_UNLIMITED_ANNUAL_SUBSCRIPTION_ID}:annual`,
];

// ---------------------------------------------------------------------------
// Business (unlimited) — NEW Option A store products at $9.99 / $79.99
// Create in App Store Connect + Play Console, then import in RevenueCat.
// ---------------------------------------------------------------------------
export const BUSINESS_MONTHLY_SUBSCRIPTION_ID = 'costmydish_business_monthly';
export const BUSINESS_ANNUAL_SUBSCRIPTION_ID = 'costmydish_business_annual';
export const BUSINESS_MONTHLY_PRODUCT_IDS = [
  BUSINESS_MONTHLY_SUBSCRIPTION_ID,
  `${BUSINESS_MONTHLY_SUBSCRIPTION_ID}:monthly`,
  // Fallback until new Business SKUs are in the offering
  ...LEGACY_UNLIMITED_MONTHLY_PRODUCT_IDS,
];
export const BUSINESS_ANNUAL_PRODUCT_IDS = [
  BUSINESS_ANNUAL_SUBSCRIPTION_ID,
  `${BUSINESS_ANNUAL_SUBSCRIPTION_ID}:annual`,
  ...LEGACY_UNLIMITED_ANNUAL_PRODUCT_IDS,
];

// ---------------------------------------------------------------------------
// Hobbyist (capped) — NEW store products at $4.99 / $39.99
// ---------------------------------------------------------------------------
export const HOBBYIST_CAPPED_MONTHLY_SUBSCRIPTION_ID = 'costmydish_hobbyist_capped_monthly';
export const HOBBYIST_CAPPED_ANNUAL_SUBSCRIPTION_ID = 'costmydish_hobbyist_capped_annual';
export const HOBBYIST_CAPPED_MONTHLY_PRODUCT_IDS = [
  HOBBYIST_CAPPED_MONTHLY_SUBSCRIPTION_ID,
  `${HOBBYIST_CAPPED_MONTHLY_SUBSCRIPTION_ID}:monthly`,
];
export const HOBBYIST_CAPPED_ANNUAL_PRODUCT_IDS = [
  HOBBYIST_CAPPED_ANNUAL_SUBSCRIPTION_ID,
  `${HOBBYIST_CAPPED_ANNUAL_SUBSCRIPTION_ID}:annual`,
];

// Back-compat aliases (older call sites / docs)
export const HOBBYIST_MONTHLY_SUBSCRIPTION_ID = HOBBYIST_CAPPED_MONTHLY_SUBSCRIPTION_ID;
export const HOBBYIST_ANNUAL_SUBSCRIPTION_ID = HOBBYIST_CAPPED_ANNUAL_SUBSCRIPTION_ID;
export const HOBBYIST_MONTHLY_APP_STORE_PRODUCT_ID = HOBBYIST_CAPPED_MONTHLY_SUBSCRIPTION_ID;
export const HOBBYIST_ANNUAL_APP_STORE_PRODUCT_ID = HOBBYIST_CAPPED_ANNUAL_SUBSCRIPTION_ID;
export const HOBBYIST_MONTHLY_PLAY_PRODUCT_ID = `${HOBBYIST_CAPPED_MONTHLY_SUBSCRIPTION_ID}:monthly`;
export const HOBBYIST_ANNUAL_PLAY_PRODUCT_ID = `${HOBBYIST_CAPPED_ANNUAL_SUBSCRIPTION_ID}:annual`;
export const HOBBYIST_MONTHLY_PRODUCT_IDS = HOBBYIST_CAPPED_MONTHLY_PRODUCT_IDS;
export const HOBBYIST_ANNUAL_PRODUCT_IDS = HOBBYIST_CAPPED_ANNUAL_PRODUCT_IDS;

// RevenueCat package identifiers on costmydish_offering
export const BUSINESS_MONTHLY_PACKAGE_ID = '$rc_monthly';
export const BUSINESS_ANNUAL_PACKAGE_ID = '$rc_annual';
export const HOBBYIST_MONTHLY_PACKAGE_ID = 'hobbyist_monthly';
export const HOBBYIST_ANNUAL_PACKAGE_ID = 'hobbyist_annual';
export const HOBBYIST_LEGACY_MONTHLY_PACKAGE_ID = BUSINESS_MONTHLY_PACKAGE_ID;
export const HOBBYIST_LEGACY_ANNUAL_PACKAGE_ID = BUSINESS_ANNUAL_PACKAGE_ID;

// Plan prices shown in USD (App Store / Play may charge local currency).
export const HOBBYIST_MONTHLY_USD = 4.99;
export const HOBBYIST_ANNUAL_USD = 39.99;
export const HOBBYIST_ANNUAL_PER_MONTH_USD = HOBBYIST_ANNUAL_USD / 12;
export const HOBBYIST_ANNUAL_SAVINGS_USD = HOBBYIST_MONTHLY_USD * 12 - HOBBYIST_ANNUAL_USD;
export const HOBBYIST_ANNUAL_SAVINGS_PERCENT = Math.floor(
  (HOBBYIST_ANNUAL_SAVINGS_USD / (HOBBYIST_MONTHLY_USD * 12)) * 100,
);

export const BUSINESS_MONTHLY_USD = 9.99;
export const BUSINESS_ANNUAL_USD = 79.99;
export const BUSINESS_ANNUAL_PER_MONTH_USD = BUSINESS_ANNUAL_USD / 12;
export const BUSINESS_ANNUAL_SAVINGS_USD = BUSINESS_MONTHLY_USD * 12 - BUSINESS_ANNUAL_USD;
export const BUSINESS_ANNUAL_SAVINGS_PERCENT = Math.floor(
  (BUSINESS_ANNUAL_SAVINGS_USD / (BUSINESS_MONTHLY_USD * 12)) * 100,
);

/** Per-tier dish / library caps. Infinity = unlimited. */
export const PLAN_LIMITS = {
  free: { recipes: 3, ingredients: 20 },
  hobbyist: { recipes: 15, ingredients: 50 },
  business: { recipes: Infinity, ingredients: Infinity },
};

export const FREE_RECIPE_LIMIT = PLAN_LIMITS.free.recipes;
export const FREE_INGREDIENT_LIMIT = PLAN_LIMITS.free.ingredients;
export const HOBBYIST_RECIPE_LIMIT = PLAN_LIMITS.hobbyist.recipes;
export const HOBBYIST_INGREDIENT_LIMIT = PLAN_LIMITS.hobbyist.ingredients;

/** All product ids that grant Business (new + grandfather legacy). */
export const BUSINESS_PRODUCT_IDS = [
  ...BUSINESS_MONTHLY_PRODUCT_IDS,
  ...BUSINESS_ANNUAL_PRODUCT_IDS,
];
