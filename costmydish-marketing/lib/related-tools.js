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
  'bakery-pricing-calculator': ['cake-pricing-calculator', 'bakery-order-form', 'food-label-maker', 'recipe-converter'],
  'menu-pricing-calculator': ['food-cost-calculator', 'menu-engineering', 'pour-cost-calculator', 'restaurant-profit-calculator'],
  'cake-pricing-calculator': ['how-to-price-cakes', 'bakery-order-form', 'bakery-pricing-calculator'],
  'catering-pricing-calculator': ['catering-invoice-template', 'food-cost-calculator', 'recipe-converter'],
  'product-pricing-calculator': ['markup-calculator', 'profit-margin-calculator', 'food-label-maker', 'unit-price-calculator'],
  'profit-margin-calculator': ['markup-calculator', 'margin-vs-markup', 'product-pricing-calculator', 'restaurant-profit-calculator'],
  'markup-calculator': ['margin-vs-markup', 'profit-margin-calculator', 'product-pricing-calculator'],
  'margin-vs-markup': ['profit-margin-calculator', 'markup-calculator', 'product-pricing-calculator'],
  'pour-cost-calculator': ['menu-pricing-calculator', 'menu-engineering', 'restaurant-profit-calculator', 'restaurant-inventory-template'],
  'restaurant-profit-calculator': ['profit-margin-calculator', 'menu-engineering', 'food-cost-calculator', 'restaurant-inventory-template'],
  'unit-price-calculator': ['recipe-cost-calculator', 'food-inventory-software', 'grams-to-cups'],
  'food-inventory-software': ['restaurant-inventory-template', 'unit-price-calculator', 'food-cost-calculator', 'restaurant-profit-calculator'],
  'food-label-maker': ['nutrition-label-maker', 'recipe-nutrition-calculator', 'bakery-order-form'],
  'nutrition-label-maker': ['recipe-nutrition-calculator', 'food-label-maker', 'recipe-cost-calculator'],
  'restaurant-inventory-template': ['food-inventory-software', 'food-cost-calculator', 'restaurant-profit-calculator'],
  'bakery-order-form': ['cake-pricing-calculator', 'food-label-maker', 'bakery-pricing-calculator'],
  'catering-invoice-template': ['catering-pricing-calculator', 'food-cost-calculator', 'bakery-order-form'],
  'kitchen-conversion-chart': ['grams-to-cups', 'cups-to-grams', 'recipe-converter'],
  'grams-to-cups': ['recipe-converter', 'cups-to-grams', 'kitchen-conversion-chart', 'recipe-cost-calculator'],
  'cups-to-grams': ['recipe-converter', 'grams-to-cups', 'kitchen-conversion-chart', 'recipe-cost-calculator'],
  'pizza-dough-calculator': ['recipe-converter', 'food-cost-calculator', 'grams-to-cups'],
  'recipe-nutrition-calculator': ['nutrition-label-maker', 'recipe-converter', 'recipe-cost-calculator'],
  'recipe-converter': ['recipe-nutrition-calculator', 'recipe-cost-calculator', 'grams-to-cups', 'pizza-dough-calculator'],
  'menu-engineering': ['menu-pricing-calculator', 'food-cost-calculator', 'restaurant-profit-calculator'],
  'food-truck-menu-pricing': ['menu-pricing-calculator', 'food-cost-calculator', 'restaurant-profit-calculator'],
  'how-to-price-cakes': ['cake-pricing-calculator', 'bakery-order-form', 'bakery-pricing-calculator'],
  'recipe-costing': ['recipe-cost-calculator', 'recipe-costing-template', 'food-cost-calculator'],
};

/** [{ href, label }] for a page path such as "/markup-calculator". Unknown pages get none. */
export function relatedTools(path) {
  return (RELATED_TOOLS[path.replace(/^\//, '')] ?? []).map((slug) => ({ href: `/${slug}`, label: LABELS[slug] }));
}
