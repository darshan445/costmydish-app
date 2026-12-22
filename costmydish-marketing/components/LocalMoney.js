'use client';

import { getCurrency, localPrice } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { LOCAL_ANSWERS } from '@/lib/faqs';
import { pizzaExample } from '@/lib/presets';
import { useCurrencyCode } from '@/lib/use-currency';

/** FAQ answer text; answers marked `localAnswer` show their example in the visitor's currency. */
export function FaqAnswerText({ item }) {
  const code = useCurrencyCode();
  const build = item.localAnswer ? LOCAL_ANSWERS[item.localAnswer] : null;
  return build ? build(code) : item.a;
}

function usePizza() {
  const code = useCurrencyCode();
  const { symbol } = getCurrency(code);
  return { pizza: pizzaExample(code), money: (value) => formatMoney(value, symbol) };
}

export function PizzaExampleText() {
  const { pizza, money } = usePizza();
  const percent = (value) => `${Math.round(value)}%`;
  return (
    <>
      Cost flour, sauce, mozzarella, and olive oil → total recipe cost {money(pizza.totalCost)}. Sell 8 slices at {money(pizza.slicePrice)} →{' '}
      {percent(pizza.slicePercent)} food cost, {money(pizza.sliceProfit)} profit per slice. Sell a whole pizza at {money(pizza.wholePrice)} →{' '}
      {percent(pizza.wholePercent)} food cost, {money(pizza.wholeProfit)} profit. One recipe, two ways to sell, full clarity.
    </>
  );
}
