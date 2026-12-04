import { BASE_CURRENCY, moneyFor } from '@/lib/currency';
import { dishSummary, roundPriceUp } from '@/lib/food-cost';
import { costRows } from '@/lib/presets';

/**
 * Pricing-guide maths, kept apart from the item list (pricing-items.js) so the page's client
 * components ship only this, not the recipes for every guide.
 */

export const PRICING_CATEGORIES = {
  bakery: {
    label: 'Baked goods',
    target: 30,
    range: '25–35%',
    timeNote:
      'Ingredients are only part of the price. For baked goods, your time (mixing, proving, baking, decorating, packing) is often the biggest cost — add an hourly rate on top, plus 10–20% for energy, equipment and fees.',
  },
  cafe: {
    label: 'Café drinks',
    target: 20,
    range: '15–25%',
    timeNote:
      'Drinks carry a low food cost % because the price also pays for the barista’s time, the machine, rent and waste. Count cups, lids and sleeves as ingredients — on a cheap drink they can cost more than the coffee.',
  },
  dishes: {
    label: 'Dishes & meals',
    target: 30,
    range: '28–35%',
    timeNote:
      'Food cost % only covers ingredients. Your menu price also has to pay for kitchen labour, rent, energy, card and delivery-app fees — which is why most restaurants keep food cost around 28–35%.',
  },
};

/** Worked-example numbers for an item in the visitor's currency, computed with the same maths as the calculator. */
export function computePricingExample(item, code = BASE_CURRENCY) {
  const category = PRICING_CATEGORIES[item.category];
  const { lines, totalCost } = costRows(item.recipe.rows, code, item.currency ?? BASE_CURRENCY);
  const target = item.target ?? category.target;
  const range = item.range ?? category.range;
  const summary = dishSummary({ totalCost, quantityMade: item.recipe.makes, targetPercent: target });
  const [low, high] = range.split('–').map((n) => parseFloat(n));
  return {
    lines: [...lines].sort((a, b) => b.cost - a.cost),
    totalCost,
    costPerUnit: summary.costPerUnit,
    suggestedPrice: summary.suggestedPrice,
    priceAtLowFoodCost: roundPriceUp(summary.costPerUnit / (low / 100)),
    priceAtHighFoodCost: roundPriceUp(summary.costPerUnit / (high / 100)),
    target,
    range,
    targetLabel: item.targetLabel ?? category.label.toLowerCase(),
    lowPercent: low,
    highPercent: high,
  };
}

export function pluralUnit(unit) {
  return /(ch|sh|s|x)$/.test(unit) ? `${unit}es` : `${unit}s`;
}

/** All FAQ answers for an item page, with example money in the visitor's currency. */
export function pricingItemFaqs(item, code = BASE_CURRENCY) {
  const example = computePricingExample(item, code);
  const money = moneyFor(code, item.currency ?? BASE_CURRENCY);
  const { recipe } = item;
  const unit = recipe.unitWord;
  const fill = (text) =>
    text
      .replaceAll('{{total}}', money.m(example.totalCost))
      .replaceAll('{{perUnit}}', money.m(example.costPerUnit))
      .replace(/\{\{money:([\d.]+)\}\}/g, (_, amount) => money.$w(amount));
  return [
    {
      q: `How much does it cost to make one ${unit}?`,
      a: `In our example (${recipe.dishName}, makes ${recipe.makes} ${recipe.makes === 1 ? unit : pluralUnit(unit)}), the ingredients cost ${money.m(example.totalCost)} in total, or ${money.m(example.costPerUnit)} per ${unit}. Enter your own prices in the calculator for your exact cost.`,
    },
    {
      q: `What food cost % should I use for ${item.name}?`,
      a: `For ${example.targetLabel} most businesses aim for ${example.range}. At ${example.target}%, the example works out to at least ${money.m(example.suggestedPrice)} per ${unit} before labour and overheads.`,
    },
    ...item.faqs.map((faq) => ({ q: faq.q, a: fill(faq.a) })),
  ];
}
