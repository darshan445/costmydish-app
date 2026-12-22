import { GramsToCupsConverter } from '@/components/GramsToCupsConverter';
import { ToolArticle } from '@/components/ToolArticle';
import { capitalize, CHART_SOURCE, getIngredient, INGREDIENTS } from '@/lib/baking-conversions';
import { convertToCups } from '@/lib/grams-to-cups';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/grams-to-cups';
const TITLE = 'Grams to Cups Converter: Flour, Sugar, Butter and More';
const DESCRIPTION =
  'No scale? Pick an ingredient, type the weight in grams or ounces, and get cups and spoons you can really measure. With a chart from 50 g to 500 g.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const GRAMS = [50, 100, 150, 200, 250, 500];
const OUNCES = [1, 2, 4, 8, 12, 16];
const cell = (amount, unit, item) => convertToCups(amount, unit, item).measure;
const flour = getIngredient('all-purpose-flour');
const OUNCE_ITEMS = ['all-purpose-flour', 'granulated-sugar', 'brown-sugar', 'powdered-sugar', 'butter', 'chocolate-chips', 'rice'].map(getIngredient);

const FAQS = [
  {
    q: 'How many cups is 100 grams of flour?',
    a: 'About ¾ cup plus 1 tablespoon and 1 teaspoon of all-purpose flour, which is 0.83 cup. Spoon it into the cup and level it: scooped flour is packed tighter and weighs more.',
  },
  {
    q: 'How many cups is 200 grams of sugar?',
    a: 'Exactly 1 cup of granulated sugar. For brown sugar it is a little less than 1 packed cup, and for powdered sugar about 1¾ cups.',
  },
  {
    q: 'How many cups is 250 grams of butter?',
    a: 'About 1 cup plus 1 tablespoon and 2 teaspoons. In US sticks that is 2 sticks and a bit less than 2 tablespoons more, because one stick weighs 113 g.',
  },
  {
    q: 'Is 8 ounces always 1 cup?',
    a: 'Only for fluid ounces, which measure volume. 8 oz by weight is 1 cup of butter, but about 1⅞ cups of flour and about ⅔ cup of honey.',
  },
  {
    q: 'Are these US cups or metric cups?',
    a: 'US cups of 240 ml. A metric cup of 250 ml holds about 4% more, so the difference is small in most recipes.',
  },
];

export default function GramsToCupsPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Grams to cups"
      eyebrow="Free · no scale needed"
      h1="Grams to cups converter for baking ingredients"
      updated="2026-12-22"
      metaDescription={DESCRIPTION}
      campaign="grams-to-cups"
      quickAnswer={{
        q: 'How do you convert grams to cups?',
        a: 'Divide the grams by the weight of one cup of that ingredient. 100 g of flour is 100 ÷ 120 = 0.83 cup, but 100 g of sugar is 100 ÷ 200 = ½ cup. This grams to cups converter does it for 21 ingredients and rounds to cups and spoons you own.',
      }}
      tool={<GramsToCupsConverter />}
      sections={[
        {
          h2: 'Gram amounts in cups, by ingredient',
          table: {
            caption: 'From 50 g to 500 g, rounded to the nearest ½ teaspoon',
            head: ['Ingredient', ...GRAMS.map((grams) => `${grams} g`)],
            rows: INGREDIENTS.map((item) => [capitalize(item.name), ...GRAMS.map((grams) => cell(grams, 'g', item))]),
          },
          body: ['The cup weights are the same ones as in our cups chart. Other charts differ by a few grams: King Arthur Baking lists 198 g for a cup of sugar and 227 g for a cup of milk, where we use 200 g and 245 g.'],
          sources: [CHART_SOURCE],
        },
        {
          h2: 'Grams to cups: flour is the tricky one',
          body: [
            'For grams to cups, flour causes the most trouble, because the same cup can hold very different amounts. Spooned and levelled, a cup is about 120 g. Pushed into the bag, it can be 140 g or more, and your dough turns out dry.',
            'Stir the flour, spoon it into the cup until it heaps, then level it with a knife. Don’t tap or shake the cup.',
          ],
          table: {
            caption: 'All-purpose flour',
            head: ['Weight', 'Cups and spoons', 'Exact cups'],
            rows: [60, 90, 120, 180, 240, 300, 360].map((grams) => [`${grams} g`, cell(grams, 'g', flour), (grams / 120).toFixed(2)]),
          },
        },
        {
          h2: 'Ounces to cups: weight or volume?',
          body: [
            'There are two kinds of ounce. A fluid ounce measures volume, so 8 fl oz is 1 cup of any liquid. An ounce on a scale measures weight, so ounces to cups depends on the ingredient.',
            'A quick way to tell: if the recipe says “fl oz” or lists a liquid, use volume. If it lists flour, cheese or chocolate in ounces, use weight.',
          ],
          table: {
            caption: 'Ounces by weight to cups',
            head: ['Ingredient', ...OUNCES.map((oz) => `${oz} oz`)],
            rows: OUNCE_ITEMS.map((item) => [capitalize(item.name), ...OUNCES.map((oz) => cell(oz, 'oz', item))]),
          },
        },
        {
          h2: 'When cups are good enough, and when they aren’t',
          list: [
            'Fine in cups: oats, chocolate chips, sugar, milk and most cooking',
            'Better by weight: bread, macarons, sponge cakes and anything you sell',
            'Never in cups: salt or yeast in large batches, where a small error is easy to taste',
          ],
          body: ['A European recipe in grams was tested in grams. If you make it often, a basic kitchen scale saves you this step.'],
          links: [
            { href: '/cups-to-grams', label: 'Going the other way? Start from cups' },
            { href: '/recipe-converter', label: 'Scale the whole recipe' },
            { href: '/recipe-cost-calculator', label: 'See what the recipe costs' },
            { href: '/pizza-dough-calculator', label: 'Pizza and bread dough by weight' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
