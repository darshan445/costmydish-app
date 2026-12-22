import { TOOL_PAGES } from './tool-pages.js';

/** Pages that are not in TOOL_PAGES but get linked from the related rows. */
const LABELS = {
  'food-cost-calculator': 'Food cost calculator',
  'recipe-cost-calculator': 'Recipe cost calculator',
  'bakery-pricing-calculator': 'Bakery pricing calculator',
  'menu-pricing-calculator': 'Menu pricing calculator',
  'cake-pricing-calculator': 'Cake pricing calculator',
  'catering-pricing-calculator': 'Catering calculator',
  'product-pricing-calculator': 'Product pricing calculator',
  'profit-margin-calculator': 'Profit margin calculator',
  'how-to-calculate-food-cost': 'Food cost formula guide',
  'how-to-price-cakes': 'How to price cakes',
  'recipe-costing': 'Recipe costing guide',
  'recipe-costing-template': 'Recipe costing template',
  'recipe-costing-software': 'Food costing software compared',
  'food-truck-menu-pricing': 'Food truck menu pricing',
  'menu-engineering': 'Menu engineering matrix',
  'cups-to-grams': 'Cups to grams converter',
  ...Object.fromEntries(TOOL_PAGES.map((page) => [page.slug, page.label])),
};

/** What someone on each page is most likely to need next. Keep each list to 3–5, most useful first. */
export const RELATED_TOOLS = {
  'food-cost-calculator': ['menu-pricing-calculator', 'recipe-cost-calculator', 'catering-pricing-calculator', 'recipe-costing-template'],
  'recipe-cost-calculator': ['recipe-converter', 'recipe-nutrition-calculator', 'cups-to-grams', 'food-cost-calculator', 'recipe-costing-template'],
  'bakery-pricing-calculator': ['cake-pricing-calculator', 'bakery-order-form', 'food-label-maker', 'recipe-converter', 'how-to-start-a-home-bakery'],
  'menu-pricing-calculator': ['food-cost-calculator', 'menu-engineering', 'pour-cost-calculator', 'restaurant-profit-calculator'],
  'cake-pricing-calculator': ['how-to-price-cakes', 'cake-serving-chart', 'bakery-order-form', 'bakery-pricing-calculator'],
  'catering-pricing-calculator': ['catering-invoice-template', 'how-much-meat-per-person', 'wedding-alcohol-calculator', 'food-cost-calculator', 'how-to-start-a-catering-business'],
  'product-pricing-calculator': ['markup-calculator', 'profit-margin-calculator', 'food-label-maker', 'unit-price-calculator'],
  'profit-margin-calculator': ['markup-calculator', 'margin-vs-markup', 'product-pricing-calculator', 'restaurant-profit-calculator'],
  'markup-calculator': ['margin-vs-markup', 'profit-margin-calculator', 'product-pricing-calculator'],
  'margin-vs-markup': ['profit-margin-calculator', 'markup-calculator', 'product-pricing-calculator'],
  'pour-cost-calculator': ['menu-pricing-calculator', 'menu-engineering', 'restaurant-profit-calculator', 'wedding-alcohol-calculator'],
  'restaurant-profit-calculator': ['profit-margin-calculator', 'menu-engineering', 'food-cost-calculator', 'restaurant-inventory-template'],
  'unit-price-calculator': ['recipe-cost-calculator', 'food-inventory-software', 'grams-to-cups'],
  'food-inventory-software': ['restaurant-inventory-template', 'unit-price-calculator', 'food-cost-calculator', 'restaurant-profit-calculator'],
  'food-label-maker': ['nutrition-label-maker', 'recipe-nutrition-calculator', 'bakery-order-form'],
  'nutrition-label-maker': ['recipe-nutrition-calculator', 'food-label-maker', 'recipe-cost-calculator'],
  'restaurant-inventory-template': ['food-inventory-software', 'food-cost-calculator', 'restaurant-profit-calculator'],
  'bakery-order-form': ['cake-pricing-calculator', 'cake-serving-chart', 'food-label-maker', 'bakery-pricing-calculator'],
  'catering-invoice-template': ['catering-pricing-calculator', 'how-to-start-a-catering-business', 'food-cost-calculator', 'bakery-order-form'],
  'kitchen-conversion-chart': ['grams-to-cups', 'cups-to-grams', 'recipe-converter'],
  'grams-to-cups': ['recipe-converter', 'cups-to-grams', 'kitchen-conversion-chart', 'recipe-cost-calculator'],
  'cups-to-grams': ['recipe-converter', 'grams-to-cups', 'kitchen-conversion-chart', 'recipe-cost-calculator'],
  'pizza-dough-calculator': ['recipe-converter', 'food-cost-calculator', 'grams-to-cups'],
  'recipe-nutrition-calculator': ['nutrition-label-maker', 'recipe-converter', 'recipe-cost-calculator'],
  'recipe-converter': ['recipe-nutrition-calculator', 'recipe-cost-calculator', 'grams-to-cups', 'pizza-dough-calculator', 'sheet-cake-sizes'],
  'menu-engineering': ['menu-pricing-calculator', 'food-cost-calculator', 'restaurant-profit-calculator'],
  'food-truck-menu-pricing': ['how-to-start-a-food-truck', 'menu-pricing-calculator', 'food-cost-calculator', 'how-much-pulled-pork-per-person'],
  'how-to-price-cakes': ['cake-pricing-calculator', 'cake-serving-chart', 'bakery-order-form', 'bakery-pricing-calculator'],
  'cake-serving-chart': ['sheet-cake-sizes', 'cake-pricing-calculator', 'how-to-price-cakes', 'bakery-order-form', 'recipe-converter'],
  'sheet-cake-sizes': ['cake-serving-chart', 'cake-pricing-calculator', 'recipe-converter', 'bakery-order-form'],
  'how-much-meat-per-person': ['how-much-brisket-per-person', 'how-much-pulled-pork-per-person', 'how-much-rice-per-person', 'catering-pricing-calculator'],
  'how-much-brisket-per-person': ['how-much-pulled-pork-per-person', 'how-much-meat-per-person', 'food-cost-calculator', 'catering-pricing-calculator'],
  'how-much-pulled-pork-per-person': ['how-much-brisket-per-person', 'how-much-meat-per-person', 'food-truck-menu-pricing', 'catering-pricing-calculator'],
  'how-much-rice-per-person': ['how-much-pasta-per-person', 'how-much-meat-per-person', 'catering-pricing-calculator', 'recipe-converter'],
  'how-much-pasta-per-person': ['how-much-rice-per-person', 'how-much-meat-per-person', 'recipe-cost-calculator', 'catering-pricing-calculator'],
  'wedding-alcohol-calculator': ['cake-serving-chart', 'catering-pricing-calculator', 'how-much-meat-per-person', 'pour-cost-calculator'],
  'how-to-start-a-home-bakery': ['bakery-pricing-calculator', 'cake-pricing-calculator', 'bakery-order-form', 'food-label-maker', 'cake-serving-chart'],
  'how-to-start-a-catering-business': ['catering-pricing-calculator', 'catering-invoice-template', 'how-much-meat-per-person', 'how-to-start-a-food-truck'],
  'how-to-start-a-food-truck': ['food-truck-menu-pricing', 'menu-pricing-calculator', 'restaurant-profit-calculator', 'how-to-start-a-catering-business'],
  'recipe-costing': ['recipe-cost-calculator', 'recipe-costing-template', 'food-cost-calculator'],
};

/** [{ href, label }] for a page path such as "/markup-calculator". Unknown pages get none. */
export function relatedTools(path) {
  return (RELATED_TOOLS[path.replace(/^\//, '')] ?? []).map((slug) => ({ href: `/${slug}`, label: LABELS[slug] }));
}
