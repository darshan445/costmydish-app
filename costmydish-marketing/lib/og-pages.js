import { siteConfig } from '@/lib/site';

/** Pages with their own share image at /og/<key>. */
export const OG_PAGES = {
  'recipe-costing-software': { title: 'Recipe costing software compared', tagline: 'meez, ReciPal, MarketMan, Apicbase, Galley' },
  'meez-alternative': { title: 'meez alternative', tagline: 'CostMyDish vs meez: prices and features' },
  'recipal-alternative': { title: 'ReciPal alternative', tagline: 'CostMyDish vs ReciPal: prices and features' },
  'profit-margin-calculator': { title: 'Profit margin calculator', tagline: 'Profit margin, gross margin and price. Free.' },
  'recipe-nutrition-calculator': { title: 'Recipe nutrition calculator', tagline: 'Calories and macros per serving. Free.' },
  'nutrition-label-maker': { title: 'Nutrition label maker', tagline: 'Nutrition Facts from your recipe, ready to print' },
  'food-inventory-software': { title: 'Food inventory software', tagline: 'Count your stock online. Free.' },
  'menu-engineering': { title: 'Menu engineering matrix', tagline: 'Stars, plowhorses, puzzles and dogs' },
};

export function ogImageUrl(key) {
  return `${siteConfig.url}/og/${key}`;
}
