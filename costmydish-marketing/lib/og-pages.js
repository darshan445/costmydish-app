import { siteConfig } from '@/lib/site';

/** Pages with their own share image at /og/<key>. */
export const OG_PAGES = {
  'recipe-costing-software': { title: 'Best food costing software', tagline: 'CostMyDish, meez, ReciPal, Fillet, MarketMan' },
  'meez-alternative': { title: 'meez alternative', tagline: 'CostMyDish vs meez: prices and features' },
  'recipal-alternative': { title: 'ReciPal alternative', tagline: 'CostMyDish vs ReciPal: prices and features' },
  'profit-margin-calculator': { title: 'Profit margin calculator', tagline: 'Profit margin, gross margin and price. Free.' },
  'recipe-nutrition-calculator': { title: 'Recipe nutrition calculator', tagline: 'Calories and macros per serving. Free.' },
  'nutrition-label-maker': { title: 'Nutrition label maker', tagline: 'Nutrition Facts from your recipe, ready to print' },
  'food-inventory-software': { title: 'Food inventory software', tagline: 'Count your stock online. Free.' },
  'cake-serving-chart': { title: 'Cake serving chart', tagline: 'Servings by size, shape and tier. Free.' },
  'sheet-cake-sizes': { title: 'Sheet cake sizes', tagline: 'Full, half and quarter, in inches' },
  'how-much-meat-per-person': { title: 'How much meat per person', tagline: 'Raw weight to buy for 10 to 100 guests' },
  'how-much-brisket-per-person': { title: 'How much brisket per person', tagline: 'Raw weight and number of briskets' },
  'how-much-pulled-pork-per-person': { title: 'How much pulled pork per person', tagline: 'Raw pork, shoulders and buns' },
  'how-much-rice-per-person': { title: 'How much rice per person', tagline: 'Dry cups, pounds and cooked cups' },
  'how-much-pasta-per-person': { title: 'How much pasta per person', tagline: 'Ounces, pounds and boxes' },
  'wedding-alcohol-calculator': { title: 'Wedding alcohol calculator', tagline: 'Bottles, cases and cost per guest' },
  'how-to-start-a-home-bakery': { title: 'How to start a home bakery', tagline: 'Rules, start-up costs and first prices' },
  'how-to-start-a-catering-business': { title: 'How to start a catering business', tagline: 'Start-up costs and your first quote' },
  'how-to-start-a-food-truck': { title: 'How to start a food truck', tagline: 'Start-up costs, permits and break-even' },
  'menu-engineering': { title: 'Menu engineering matrix', tagline: 'Stars, plowhorses, puzzles and dogs' },
};

export function ogImageUrl(key) {
  return `${siteConfig.url}/og/${key}`;
}
