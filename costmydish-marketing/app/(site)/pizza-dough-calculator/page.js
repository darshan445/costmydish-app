import { PizzaDoughCalculator } from '@/components/PizzaDoughCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/pizza-dough-calculator';
const TITLE = 'Pizza Dough Calculator with Cost per Dough Ball';
const DESCRIPTION =
  'Get flour, water, salt and yeast in grams for any number of pizzas. New York, Neapolitan and Detroit styles, sourdough with starter, and the cost per ball.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'How much dough do I need for a 12-inch pizza?',
    a: 'About 280–300 g for a New York style pizza of 12–14 inches, according to Baking Steel. The Neapolitan pizza association uses 200–280 g for pizzas of 22–35 cm (about 9–14 inches).',
  },
  {
    q: 'What hydration is best for pizza dough?',
    a: 'It depends on the style. Ooni puts Neapolitan at about 60–65% and Detroit at 70–80%. If you are new to dough, start near 60%: wetter dough is stickier and harder to shape.',
  },
  {
    q: 'How do I swap instant, active dry and fresh yeast?',
    a: 'By weight, use about 75% as much instant as active dry, and about a third as much instant as fresh. Change “Yeast type” and the calculator converts the amount for you.',
  },
  {
    q: 'Does the calculator count the flour and water in my starter?',
    a: 'Yes. A 100% hydration starter is half flour and half water, so both are taken off the flour and water you add. Hydration stays at the number you set.',
  },
  {
    q: 'How much sourdough starter do I need for one loaf?',
    a: 'For a 750 g loaf at 68% water and 20% starter, about 88 g of active starter, 397 g of flour, 256 g of water and 8.8 g of salt. Choose “Sourdough bread” and change the number of loaves.',
  },
  {
    q: 'What does a pizza dough ball cost to make?',
    a: 'Choose “Add prices” and enter what you paid for flour, oil, yeast and salt. The result is ingredients only: add your time, gas and packaging before you set a price.',
  },
];

export default function PizzaDoughCalculatorPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Pizza dough calculator"
      eyebrow="Free · no sign-up"
      h1="Pizza dough calculator by weight, style and cost"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="pizza-dough-calculator"
      quickAnswer={{
        q: 'How do you calculate pizza dough?',
        a: 'Multiply the pizzas by the weight of one dough ball, then divide by the sum of the baker’s percentages to get the flour. This pizza dough calculator does it for you. Four 375 g New York balls need 871 g of flour and 566 g of water.',
      }}
      tool={<PizzaDoughCalculator />}
      sections={[
        {
          h2: 'Baker’s percentage: how the dough calculator works',
          formula: ['Flour = total dough ÷ (1 + hydration + salt + oil + sugar + yeast)', 'Any ingredient = flour × its percentage'],
          table: {
            caption: '4 New York dough balls of 375 g = 1,500 g of dough',
            head: ['Ingredient', '% of flour', 'Weight'],
            rows: [
              ['Flour', '100%', '871 g'],
              ['Water', '65%', '566 g'],
              ['Salt', '3%', '26.2 g'],
              ['Oil', '2%', '17.4 g'],
              ['Sugar', '2%', '17.4 g'],
              ['Active dry yeast', '0.2%', '1.7 g'],
            ],
          },
          body: [
            'Flour is always 100%, and everything else is measured against it. That is why the bakers percentage of a recipe stays the same for one pizza or a hundred, and why this works as a baker’s percentage calculator for any dough.',
          ],
          sources: [{ href: 'https://www.kingarthurbaking.com/pro/reference/bakers-percentage', label: 'King Arthur Baking: baker’s percentage' }],
        },
        {
          h2: 'Pizza styles: hydration and dough weight',
          table: {
            caption: 'Where the starting numbers come from',
            head: ['Style', 'Water', 'Dough per pizza', 'Based on'],
            rows: [
              ['Neapolitan', '60%', '250 g', 'AVPN: 1 L water, 1.6–1.8 kg flour, 40–60 g salt; 200–280 g balls'],
              ['New York', '65%', '375 g for 16 in', 'Baking Steel: 65% water, 3% salt, 2% oil, 2% sugar; 350–400 g'],
              ['Detroit', '75%', '535 g per 10 × 14 in pan', 'Ooni: 70–80% water. Alexandra’s Kitchen: 288 g flour, 240 g water, 6 g salt and 2 g instant yeast per pan'],
              ['Sourdough', '62%', '230 g', 'King Arthur Baking: 225–235 g pieces for 10–12 in'],
            ],
          },
          body: ['Styles are a starting point, not a rule. Flour brands drink different amounts of water, so change one number at a time and write it down.'],
          sources: [
            { href: 'https://www.pizzanapoletana.org/en/ricetta_pizza_napoletana', label: 'AVPN: Neapolitan pizza recipe' },
            { href: 'https://bakingsteel.com/blogs/recipes/new-york-style-pizza-dough-24-hours', label: 'Baking Steel: New York style dough' },
            { href: 'https://ooni.com/blogs/ooni-insights/pizza-dough-hydration-explained', label: 'Ooni: dough hydration' },
            { href: 'https://alexandracooks.com/2021/08/13/detroit-style-pizza-two-ways-yeast-and-sourdough/', label: 'Alexandra’s Kitchen: Detroit-style pizza' },
            { href: 'https://www.kingarthurbaking.com/recipes/sourdough-pizza-crust-recipe', label: 'King Arthur Baking: sourdough pizza crust' },
          ],
        },
        {
          h2: 'Sourdough calculator: counting the starter',
          body: [
            'Pick “Sourdough bread” for loaves or “Sourdough pizza” for bases, then enter how many you want and what each should weigh. The sourdough calculator tells you how much starter, flour, water and salt to weigh. With 1,000 g of total flour and 20% starter at 100% hydration, the 200 g of starter brings 100 g of flour and 100 g of water. For a 68% dough you add 900 g of flour and 580 g of water.',
            'The bread setting starts at 68% water, 2% salt and 20% starter. For comparison, King Arthur Baking’s naturally leavened loaf comes to 68% water once its starter is counted, with far more starter (half the weight of the flour), and its pain au levain to 67% water and 2.1% salt. Less starter means a slower rise, so change the number to suit your day.',
            'If you forget to count it, the dough ends up wetter than you planned. A stiff starter has less water: change “Starter hydration” to match yours.',
          ],
          table: {
            caption: 'Two sourdough loaves of 750 g, 68% water, 20% starter',
            head: ['Ingredient', 'You weigh', 'In the whole dough'],
            rows: [
              ['Flour', '794 g', '882 g with the starter’s flour'],
              ['Water', '512 g', '600 g with the starter’s water'],
              ['Starter (100% hydration)', '176 g', '88 g flour and 88 g water'],
              ['Salt', '17.6 g', '2% of the flour'],
            ],
          },
          sources: [
            { href: 'https://www.kingarthurbaking.com/recipes/naturally-leavened-sourdough-bread-recipe', label: 'King Arthur Baking: naturally leavened sourdough bread' },
            { href: 'https://www.kingarthurbaking.com/recipes/pain-au-levain-recipe', label: 'King Arthur Baking: pain au levain' },
          ],
        },
        {
          h2: 'Bread dough calculator: loaves instead of balls',
          body: [
            'Choose “Bread loaf”, enter how many loaves you want and the dough weight for each. Bread loses water in the oven, so scale the dough above the weight you want to sell. Weigh one loaf before and after baking to find your own loss.',
          ],
        },
        {
          h2: 'Yeast types compared',
          body: ['These ratios keep the rising time about the same. Time and temperature matter more than the type.'],
          table: {
            caption: 'The same rise, by weight',
            head: ['Fresh', 'Active dry', 'Instant'],
            rows: [['10 g', '4.2 g', '3.2 g'], ['5 g', '2.1 g', '1.6 g'], ['3 g', '1.3 g', '0.9 g']],
          },
          sources: [{ href: 'https://en.wikibooks.org/wiki/Cookbook:Yeast', label: 'Wikibooks Cookbook: yeast' }],
        },
        {
          h2: 'From dough cost to pizza price',
          body: ['Dough is often the cheapest part of a pizza. Cheese, toppings, the box and your time decide the price, so cost the whole pizza before you print a menu.'],
          links: [
            { href: '/pricing/pizza', label: 'What a pizza costs to make, and what to charge' },
            { href: '/recipe-cost-calculator', label: 'Cost the full pizza with cheese and toppings' },
            { href: '/recipe-converter', label: 'Scale a dough recipe you already have' },
            { href: '/unit-price-calculator', label: 'Compare flour bags by the pound' },
            { href: '/kitchen-conversion-chart', label: 'Spoons to grams for salt and yeast' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
