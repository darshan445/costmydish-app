import { BASE_CURRENCY, getCurrency } from '@/lib/currency';
import { formatMoney, formatPercent } from '@/lib/food-cost';
import {
  BUSINESS_ANNUAL_PRICE,
  BUSINESS_MONTHLY_PRICE,
  FREE_DISH_LIMIT,
  FREE_PLAN_LIMITS,
  HOBBYIST_ANNUAL_PRICE,
  HOBBYIST_DISH_LIMIT,
  HOBBYIST_INGREDIENT_LIMIT,
  HOBBYIST_MONTHLY_PRICE,
} from '@/lib/plans';
import { pizzaExample } from '@/lib/presets';

export function pizzaFoodCostAnswer(code = BASE_CURRENCY) {
  const pizza = pizzaExample(code);
  const money = (value) => formatMoney(value, getCurrency(code).symbol);
  return `Divide your total ingredient cost by your selling price and multiply by 100. For example, if a pizza costs ${money(pizza.totalCost)} to make and you sell it for ${money(pizza.wholePrice)}, your food cost percentage is ${formatPercent(pizza.wholePercent)}. CostMyDish calculates this automatically for every dish and every way you sell it. You can also try the free food cost calculator on this site.`;
}

/** Answers whose example money follows the visitor's currency (key → builder). */
export const LOCAL_ANSWERS = { pizzaFoodCost: pizzaFoodCostAnswer };

export const MARKETING_FAQ = [
  {
    q: 'How do I calculate food cost percentage?',
    a: pizzaFoodCostAnswer(),
    localAnswer: 'pizzaFoodCost',
  },
  {
    q: 'What is a good food cost percentage for a restaurant?',
    a: 'Most restaurants target 28–35% food cost. Cafés and bakeries often aim for 25–35%. CostMyDish lets you set your own target and shows green, yellow, or red status so you always know when a dish is off target.',
  },
  {
    q: 'What is the best free food costing app?',
    a: `The best food cost calculator app is the one you keep using, so test it with a recipe you know. Check that it converts units, updates every dish when a price changes and shows its limits. CostMyDish does the first two, and its free plan holds ${FREE_PLAN_LIMITS}. Other tools suit bigger teams: our comparison lists them with prices.`,
  },
  {
    q: 'Can I use CostMyDish as a bakery pricing calculator?',
    a: 'Yes. Add your ingredients (flour, butter, eggs, sugar) with the price you paid and pack size. Build your recipe, set how you sell (whole cake or by the slice), and CostMyDish shows your food cost % and profit for each format instantly.',
  },
  {
    q: 'Does CostMyDish work for food trucks and caterers?',
    a: 'Yes. CostMyDish is built for any food business — restaurants, food trucks, caterers, home bakers, and cafés. You can add more than one way to sell each dish, so a food truck selling a combo and single items can price both from one recipe.',
  },
  {
    q: 'How is CostMyDish different from meez or xtraCHEF?',
    a: 'meez and xtraCHEF add team, multi-site, till and invoice features for larger kitchens; meez’s pricing page lists plans from $24 a month up to Enterprise. CostMyDish is for one owner or kitchen: free to start, in your browser, and focused on what a dish costs and what to charge, with labels, scaling and a stock count on the website.',
  },
  {
    q: 'Is there a food cost calculator app, or do I use the website?',
    a: 'Both, with one account. The website works in any browser and has everything: pasting recipes, labels, nutrition, receipt scans and the stock count. The menu costing app for iPhone and Android covers your ingredients, dishes and prices. If you want a food cost calculator app free of sign-up, use the calculators on this website.',
  },
  {
    q: 'Can I paste a recipe from a website or a spreadsheet?',
    a: 'Yes. Put one ingredient on each line, or copy the rows from Excel or Google Sheets. We read the amounts and units and list any line we could not read. Then you type what you paid for each pack. We never fill in a price for you.',
  },
  {
    q: 'Does CostMyDish work in the UK, Canada, Australia, and India?',
    a: 'Yes. Use any currency (USD, GBP, CAD, AUD, INR, and more) and metric or imperial units. You pick the currency once and every price uses it.',
  },
  {
    q: 'Is the food cost app free?',
    a: `Yes. You can use the food costing app free for as long as you like, on the web and on your phone. The free plan gives you ${FREE_PLAN_LIMITS} with full cost calculations, profit for each way you sell, and margin status badges. Hobbyist (${HOBBYIST_MONTHLY_PRICE}/mo or ${HOBBYIST_ANNUAL_PRICE}/year) includes up to ${HOBBYIST_DISH_LIMIT} dishes and ${HOBBYIST_INGREDIENT_LIMIT} ingredients plus downloads and price history. Business (${BUSINESS_MONTHLY_PRICE}/mo or ${BUSINESS_ANNUAL_PRICE}/year) is unlimited. Subscribe on the website or in the app; App Store and Google Play prices can differ by country.`,
  },
];

export const SUPPORT_FAQ = [
  {
    q: 'How do I reset my password?',
    a: 'On the login screen, use the password reset option. A reset link will be sent to your registered email.',
  },
  {
    q: 'How do I cancel my CostMyDish subscription?',
    a: 'Bought on costmydish.com? Go to Settings → Manage billing on the website and cancel there. Bought in the app? Open your App Store (iOS) or Google Play (Android) account → Subscriptions → CostMyDish → Cancel.',
  },
  {
    q: 'Will changing currency convert my recipe prices?',
    a: 'No. Changing currency in Settings updates display symbols only. You will need to update ingredient and selling prices manually.',
  },
  {
    q: 'How do I delete my account?',
    a: 'Go to Settings → Delete Account in the app. This permanently removes your recipes, ingredients, and profile data.',
  },
];
