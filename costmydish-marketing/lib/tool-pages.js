/**
 * Free tools and templates that have their own page file under app/(site)/. One list feeds the footer, related
 * links, sitemap and llms.txt. group: 'calculator', 'template' or 'kitchen'.
 */
export const TOOL_PAGES = [
  { slug: 'markup-calculator', label: 'Markup calculator', group: 'calculator', updated: '2026-12-22', summary: 'cost, price, profit and markup % from any two of them' },
  { slug: 'margin-vs-markup', label: 'Margin vs markup', group: 'calculator', updated: '2026-12-22', summary: 'two-way converter, formulas and chart' },
  { slug: 'pour-cost-calculator', label: 'Pour cost calculator', group: 'calculator', updated: '2026-12-22', summary: 'cost per pour, pour cost % and price for spirits, wine, draft beer and cocktails' },
  { slug: 'restaurant-profit-calculator', label: 'Restaurant profit calculator', group: 'calculator', updated: '2026-12-22', summary: 'profit and loss with COGS, prime cost, labour %, profit margin and break-even sales' },
  { slug: 'unit-price-calculator', label: 'Unit price calculator', group: 'calculator', updated: '2026-12-22', summary: 'price per ounce, pound, gram, litre or piece, and the cheapest pack' },
  { slug: 'food-inventory-software', label: 'Food inventory software', group: 'calculator', updated: '2026-12-22', summary: 'free online stock count with values, low levels and packs to buy, and what bigger inventory systems cost' },
  { slug: 'food-label-maker', label: 'Food label maker', group: 'template', updated: '2026-12-22', summary: 'ingredient labels with allergens, net weight and best-by date, printed on common label sheets' },
  { slug: 'nutrition-label-maker', label: 'Nutrition label maker', group: 'template', updated: '2026-12-22', summary: 'Nutrition Facts labels from a recipe or your own numbers, with rounding, % Daily Value and a blank template' },
  { slug: 'restaurant-inventory-template', label: 'Restaurant inventory template', group: 'template', updated: '2026-12-22', summary: 'free Excel count sheet with par levels, order sheet, waste log and prep list, plus a bakery version' },
  { slug: 'bakery-order-form', label: 'Bakery order form and invoice', group: 'template', updated: '2026-12-22', summary: 'cake order form and invoice with deposit and balance, to fill in, print or edit in Excel' },
  { slug: 'catering-invoice-template', label: 'Catering invoice and quote template', group: 'template', updated: '2026-12-22', summary: 'invoice and quote priced per person, with service charge, tax, deposit and balance' },
  { slug: 'kitchen-conversion-chart', label: 'Kitchen conversion chart', group: 'kitchen', updated: '2026-12-22', summary: 'printable page of spoons, cups, grams, oven temperatures and pan sizes, with a converter' },
  { slug: 'grams-to-cups', label: 'Grams to cups converter', group: 'kitchen', updated: '2026-12-22', summary: 'grams and ounces to cups and spoons for 21 baking ingredients' },
  { slug: 'pizza-dough-calculator', label: 'Pizza dough calculator', group: 'kitchen', updated: '2026-12-22', summary: 'pizza, sourdough and bread dough by baker’s percentage, with cost per dough ball' },
  { slug: 'recipe-nutrition-calculator', label: 'Recipe nutrition calculator', group: 'kitchen', updated: '2026-12-22', summary: 'calories, macros, fiber, sugar and sodium of a pasted recipe, per serving and per 100 g, from USDA food data' },
  { slug: 'recipe-converter', label: 'Recipe converter', group: 'kitchen', updated: '2026-12-22', summary: 'scale a pasted recipe by servings or a multiplier, with the new batch cost' },
];

export const TOOL_GROUPS = [
  ['calculator', 'Business calculators'],
  ['template', 'Templates to print'],
  ['kitchen', 'Kitchen tools'],
];

export function toolPages(group) {
  return TOOL_PAGES.filter((page) => page.group === group);
}
