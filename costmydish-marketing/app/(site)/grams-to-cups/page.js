import { GramsToCupsConverter } from '@/components/GramsToCupsConverter';
import { ToolArticle } from '@/components/ToolArticle';
import { WholeRecipeLink } from '@/components/WholeRecipeLink';
import { capitalize, CHART_SOURCE, getIngredient, INGREDIENTS } from '@/lib/baking-conversions';
import { convertToCups } from '@/lib/grams-to-cups';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/grams-to-cups';
const TITLE = 'Grams to Cups Converter: Flour, Sugar, Butter and More';
const DESCRIPTION =
  'No scale? Pick an ingredient, type the weight in grams or ounces, and get cups and spoons you can really measure. With a chart from 50 g to 500 g.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const GRAMS = [50, 100, 150, 200, 250, 500];
const OUNCES = [1, 2, 4, 6, 8, 12, 16];
const cell = (amount, unit, item) => convertToCups(amount, unit, item).measure;
const flour = getIngredient('all-purpose-flour');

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
    q: 'How many cups is 4 ounces?',
    a: 'By weight, 4 oz is ½ cup of butter, a bit under 1 cup of flour, and a little more than ½ cup of sugar. For liquids measured in fluid ounces, 4 fl oz is always ½ cup.',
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
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="grams-to-cups"
      quickAnswer={{
        q: 'How do you convert grams to cups?',
        a: 'Divide the grams by the weight of one cup of that ingredient. 100 g of flour is 100 ÷ 120 = 0.83 cup, but 100 g of sugar is 100 ÷ 200 = ½ cup. For ounces to cups, multiply the ounces by 28.35 first: 8 oz of butter is 227 g, which is 1 cup.',
      }}
      tool={(
        <>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <GramsToCupsConverter unit="g" start="100" title="Grams to cups" />
            <GramsToCupsConverter unit="oz" start="8" title="Ounces to cups" />
          </div>
          <WholeRecipeLink to="cups and spoons" />
        </>
      )}
      sections={[
        {
          h2: 'Grams to cups chart',
          table: {
            caption: 'From 50 g to 500 g, rounded to the nearest ½ teaspoon',
            wide: true,
            head: ['Ingredient', ...GRAMS.map((grams) => `${grams} g`)],
            rows: INGREDIENTS.map((item) => [capitalize(item.name), ...GRAMS.map((grams) => cell(grams, 'g', item))]),
          },
          body: ['The cup weights are the same ones as in our cups chart. Other charts differ by a few grams: King Arthur Baking lists 198 g for a cup of sugar and 227 g for a cup of milk, where we use 200 g and 245 g.'],
          sources: [CHART_SOURCE],
        },
        {
          h2: 'Ounces to cups chart',
          body: [
            'There are two kinds of ounce. A fluid ounce measures volume, so 8 fl oz is 1 cup of any liquid. An ounce on a scale measures weight, so ounces to cups depends on the ingredient.',
            'A quick way to tell: if the recipe says “fl oz” or lists a liquid, use volume. If it lists flour, cheese or chocolate in ounces, use weight.',
          ],
          table: {
            caption: 'Ounces to cups by weight, from 1 oz to 16 oz (1 lb)',
            wide: true,
            head: ['Ingredient', ...OUNCES.map((oz) => `${oz} oz`)],
            rows: INGREDIENTS.map((item) => [capitalize(item.name), ...OUNCES.map((oz) => cell(oz, 'oz', item))]),
          },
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
          h2: 'When cups are good enough, and when they aren’t',
          list: [
            'Fine in cups: oats, chocolate chips, sugar, milk and most cooking',
            'Better by weight: bread, macarons, sponge cakes and anything you sell',
            'Never in cups: salt or yeast in large batches, where a small error is easy to taste',
          ],
          body: ['A European recipe in grams was tested in grams. If you make it often, a basic kitchen scale saves you this step.'],
          links: [
            { href: '/cups-to-grams', label: 'Going the other way? Start from cups' },
            { href: '/recipe-converter', label: 'Convert or scale the whole recipe' },
            { href: '/recipe-cost-calculator', label: 'See what the recipe costs' },
            { href: '/pizza-dough-calculator', label: 'Pizza and bread dough by weight' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
