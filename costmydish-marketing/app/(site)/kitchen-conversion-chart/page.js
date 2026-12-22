import { KitchenConverter } from '@/components/KitchenConverter';
import { ToolArticle } from '@/components/ToolArticle';
import { CHART_SOURCE } from '@/lib/baking-conversions';
import { gramsRow, OVEN_HEAD, OVEN_ROWS, panFactor, PANS, SPOON_HEAD, SPOON_ITEMS, spoonRow, VOLUME_HEAD, VOLUME_ROWS } from '@/lib/kitchen-chart';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/kitchen-conversion-chart';
const TITLE = 'Kitchen Conversion Chart: Free Printable (US and Metric)';
const DESCRIPTION =
  'Stick it on the fridge: spoons, cups, ml, grams, oven temperatures and cake pan sizes on one page. Plus a quick converter for anything not on the sheet.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const GRAMS = [5, 10, 20, 50, 100];

const FAQS = [
  {
    q: 'How many tablespoons is 100 grams of butter?',
    a: 'About 7 tablespoons. One tablespoon of butter weighs 14 g, so 100 ÷ 14.2 = 7.05. That is a little less than one US stick, which is 8 tablespoons.',
  },
  {
    q: 'How many grams are in a tablespoon?',
    a: 'It depends on what is in the spoon. A level tablespoon of water is 15 g, sugar 12.5 g, flour 7.5 g, butter 14 g, honey 21 g and table salt 18 g.',
  },
  {
    q: 'How many teaspoons are in a tablespoon, and tablespoons in a cup?',
    a: '3 teaspoons make 1 tablespoon, and 16 tablespoons make 1 US cup. Half a cup is 8 tablespoons and a quarter cup is 4.',
  },
  {
    q: 'What is 350°F in Celsius and gas mark?',
    a: '350°F is 180°C, or 160°C in a fan oven, and gas mark 4. The exact figure is 177°C, but ovens and recipes round it.',
  },
  {
    q: 'Can I bake an 8-inch cake recipe in a 9-inch pan?',
    a: 'Yes, but the cake will be thinner and bake faster. For the same height, multiply the recipe by 1.27. Check it early either way.',
  },
];

export default function KitchenConversionChartPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Kitchen conversion chart"
      eyebrow="Free printable · no sign-up"
      h1="Kitchen conversion chart to print, with a converter"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="kitchen-conversion-chart"
      quickAnswer={{
        q: 'What are the basic kitchen conversions?',
        a: '3 teaspoons = 1 tablespoon, 16 tablespoons = 1 cup, 1 cup = 8 fl oz = 240 ml, and 1 oz = 28 g. This kitchen conversion chart puts those on one page with spoons to grams, oven temperatures and pan sizes. Print it, or use the converter for grams to tablespoons and anything else.',
      }}
      tool={<KitchenConverter />}
      sections={[
        {
          h2: 'Grams to tablespoons chart',
          table: { caption: 'Tablespoons for common weights', head: ['Ingredient', ...GRAMS.map((grams) => `${grams} g`)], rows: SPOON_ITEMS.map((item) => gramsRow(item, GRAMS)) },
          body: ['To go from grams to tablespoons yourself, divide by the weight of one tablespoon. 50 g of sugar is 50 ÷ 12.5 = 4 tablespoons. For more than about 8 tablespoons, a cup measure is quicker.'],
          link: { href: '/grams-to-cups', label: 'Bigger amounts? Turn the weight into cups' },
        },
        {
          h2: 'Tablespoons to grams and teaspoons to grams',
          table: { caption: 'Level spoons, by ingredient', head: SPOON_HEAD, rows: SPOON_ITEMS.map(spoonRow) },
          body: ['Going from tablespoons to grams, the ingredient matters more than the spoon: honey weighs almost three times as much as flour. For teaspoons to grams, divide the tablespoon weight by 3. Kosher salt is lighter than table salt, so check which one your recipe means.'],
          sources: [CHART_SOURCE],
        },
        {
          h2: 'Teaspoons, tablespoons, cups and ml',
          table: { caption: 'US measures, with 1 cup = 240 ml', head: VOLUME_HEAD, rows: VOLUME_ROWS },
          body: ['US food labels use 240 ml for a cup. A measured US cup is 237 ml and a metric cup is 250 ml. For home cooking you can treat all three as the same.'],
        },
        {
          h2: 'Oven temperatures: Fahrenheit, Celsius, fan and gas mark',
          table: { caption: 'Rounded the way recipes write them', head: OVEN_HEAD, rows: OVEN_ROWS },
          body: ['The exact sum is (°F − 32) × 5 ÷ 9. For a fan (convection) oven, this chart takes 20°C off. Ovens can run hot or cold, so an oven thermometer is worth having if your bakes brown too fast.'],
          sources: [{ href: 'https://www.which.co.uk/reviews/built-in-ovens/article/oven-temperature-conversion-table-aA5Ol9b157On', label: 'Which?: oven temperature conversion table' }],
        },
        {
          h2: 'Cake pan conversion chart',
          table: {
            caption: 'Pan area, and what to multiply an 8-inch round recipe by',
            head: ['Pan', 'Area', 'From 8 in round'],
            rows: PANS.map((pan) => [pan.label, `${Math.round(pan.area)} sq in`, `× ${Number(panFactor('r8', pan.id).toFixed(2))}`]),
          },
          body: ['Area decides how deep the batter sits. The numbers assume straight sides and the same depth. A loaf pan is deeper than a cake pan, so fill it by eye, to about two-thirds.'],
        },
        {
          h2: 'Using the converter',
          body: [
            'As a cooking conversion calculator, it handles spoons, cups, fluid ounces, pints, quarts, millilitres, litres, grams, ounces and pounds. When you go between weight and volume it asks for the ingredient, because a cup has no fixed weight.',
            'It works as a baking conversion calculator for salt, baking powder and yeast too, which are too light for many kitchen scales. As a cooking measurement converter for soups and sauces, close is good enough. For bread and cakes, weigh what you can.',
          ],
          links: [
            { href: '/cups-to-grams', label: 'Cup weights for 29 ingredients' },
            { href: '/recipe-converter', label: 'Scale a whole recipe to a new pan or guest count' },
            { href: '/recipe-cost-calculator', label: 'Work out what the recipe costs' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
