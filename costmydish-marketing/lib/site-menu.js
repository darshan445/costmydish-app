import { LABELS } from './related-tools.js';

/** The top menu, the footer and the homepage's tool list all come from here: [title, slugs]. */
const RECIPES = ['recipe-converter', 'cups-to-grams', 'grams-to-cups', 'kitchen-conversion-chart', 'pizza-dough-calculator', 'cake-serving-chart', 'sheet-cake-sizes'];
const COSTING = ['food-cost-calculator', 'recipe-cost-calculator', 'menu-pricing-calculator', 'bakery-pricing-calculator', 'cake-pricing-calculator', 'catering-pricing-calculator', 'pour-cost-calculator', 'unit-price-calculator'];
const MARGIN = ['profit-margin-calculator', 'product-pricing-calculator', 'markup-calculator', 'margin-vs-markup', 'menu-engineering', 'restaurant-profit-calculator'];
const LABEL_TOOLS = ['food-label-maker', 'nutrition-label-maker', 'recipe-nutrition-calculator'];
const TEMPLATES = ['recipe-costing-template', 'restaurant-inventory-template', 'bakery-order-form', 'catering-invoice-template', 'food-inventory-software'];
const PARTY = ['how-much-meat-per-person', 'how-much-brisket-per-person', 'how-much-pulled-pork-per-person', 'how-much-rice-per-person', 'how-much-pasta-per-person', 'wedding-alcohol-calculator'];

const link = (slug) => ({ href: `/${slug}`, label: LABELS[slug] });
const group = ([title, slugs]) => ({ title, links: slugs.map(link) });

export const PARTY_LINKS = PARTY.map(link);

/** The four groups on the homepage. */
export const HOME_TOOL_GROUPS = [
  ['Recipes and conversions', RECIPES],
  ['Costing and pricing', [...COSTING, ...MARGIN]],
  ['Labels and nutrition', LABEL_TOOLS],
  ['Templates and inventory', TEMPLATES],
].map(group);

export const TOOL_MENU = [
  ['Costing and pricing', COSTING],
  ['Profit and margins', MARGIN],
  ['Recipes and cakes', RECIPES],
  ['Food per person', PARTY],
  ['Labels and nutrition', LABEL_TOOLS],
].map(group);

export const TEMPLATE_LINKS = TEMPLATES.map(link);

export const GUIDE_MENU = [
  ['Cost and price your food', ['how-to-calculate-food-cost', 'recipe-costing', 'how-to-price-cakes', 'food-truck-menu-pricing', 'pricing', 'bakery-ingredient-prices']],
  ['Start a food business', ['how-to-start-a-home-bakery', 'how-to-start-a-catering-business', 'how-to-start-a-food-truck']],
  ['Compare software', ['recipe-costing-software', 'compare', 'meez-alternative', 'recipal-alternative']],
].map(group);
