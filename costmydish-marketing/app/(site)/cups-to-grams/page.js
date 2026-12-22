import Link from 'next/link';
import { CupsToGramsConverter } from '@/components/CupsToGramsConverter';
import { ToolArticle } from '@/components/ToolArticle';
import { WholeRecipeLink } from '@/components/WholeRecipeLink';
import { CHART_AMOUNTS, CHART_ONLY, CHART_SOURCE, INGREDIENTS, capitalize, cupsToGrams, getIngredient } from '@/lib/baking-conversions';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/cups-to-grams';
const TITLE = 'Cups to Grams Converter and Baking Conversion Chart';
const DESCRIPTION =
  'See what ¼, ⅓, ½, ¾ and 1 cup of flour, sugar, butter, milk and 25 more baking ingredients weigh, or type any amount into the free converter. US cups.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const GROUPS = [...new Set(INGREDIENTS.map((i) => i.group))];

function Chart() {
  return (
    <div className="space-y-8">
      <div>
        <CupsToGramsConverter />
        <WholeRecipeLink />
      </div>
      <section id="chart" className="scroll-mt-20">
        <h2 className="text-2xl font-extrabold text-text">Baking conversion chart: cups to grams</h2>
        <div className="mt-5 overflow-x-auto rounded-2xl border border-border bg-surface" role="region" aria-label="Baking conversion chart" tabIndex={0}>
          <table className="w-full text-left text-sm">
            <caption className="px-3 pt-5 text-left text-sm text-text-secondary sm:px-5">Ingredient weight chart in grams, for US cups (240 ml)</caption>
            <thead>
              <tr className="border-b border-border text-text-secondary">
                <th scope="col" className="px-3 py-3 font-semibold sm:px-5">Ingredient</th>
                {CHART_AMOUNTS.map(([label]) => <th key={label} scope="col" className="whitespace-nowrap px-3 py-3 font-semibold sm:px-5">{label}</th>)}
              </tr>
            </thead>
            {GROUPS.map((group) => (
              <tbody key={group}>
                <tr className="bg-surface-alt"><th colSpan={CHART_AMOUNTS.length + 1} scope="rowgroup" className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-primary sm:px-5">{group}</th></tr>
                {[...INGREDIENTS, ...CHART_ONLY].filter((i) => i.group === group).map((i) => (
                  <tr key={i.slug} className="border-b border-border last:border-0">
                    <th scope="row" className="px-3 py-3 font-semibold text-text sm:px-5">
                      {getIngredient(i.slug)
                        ? <Link href={`/cups-to-grams/${i.slug}`} className="text-primary underline">{capitalize(i.name)}</Link>
                        : capitalize(i.name)}
                    </th>
                    {CHART_AMOUNTS.map(([label, cups]) => (
                      <td key={label} className={`whitespace-nowrap px-3 py-3 text-text sm:px-5 ${cups === 1 ? 'font-semibold' : ''}`}>{cupsToGrams(cups, i)} g</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-text-secondary">
          Charts differ by a few grams. The rows without a link use the weights in{' '}
          <a href={CHART_SOURCE.href} target="_blank" rel="noopener" className="text-primary underline">{CHART_SOURCE.label}</a>, which
          also lists a cup of granulated sugar at 198 g and a cup of milk or water at 227 g.
        </p>
      </section>
    </div>
  );
}

/** The amounts people look up most, computed from the chart: [label, ingredient slug, cups]. */
const QUICK = [
  ['1 cup flour in grams', 'all-purpose-flour', 1],
  ['3/4 cup flour in grams', 'all-purpose-flour', 0.75],
  ['1 cup sugar in grams', 'granulated-sugar', 1],
  ['1/2 cup sugar in grams', 'granulated-sugar', 0.5],
  ['1 cup brown sugar in grams', 'brown-sugar', 1],
  ['1 cup powdered sugar in grams', 'powdered-sugar', 1],
  ['1 cup butter in grams', 'butter', 1],
  ['1/2 cup butter in grams', 'butter', 0.5],
  ['1 cup milk in grams', 'milk', 1],
  ['1 cup water in grams', 'water', 1],
  ['1 cup sour cream in grams', 'sour-cream', 1],
  ['1 cup almond flour in grams', 'almond-flour', 1],
  ['1 cup cocoa powder in grams', 'cocoa-powder', 1],
  ['1 cup chocolate chips in grams', 'chocolate-chips', 1],
  ['1 cup peanut butter in grams', 'peanut-butter', 1],
  ['1 cup rice in grams', 'rice', 1],
].map(([label, slug, cups]) => `${label}: ${cupsToGrams(cups, getIngredient(slug))} g`);

const FAQS = [
  { q: 'How many grams in a cup?', a: 'It depends on the ingredient, because a cup measures volume. 1 cup of water is 240 g, all-purpose flour about 120 g, granulated sugar 200 g and butter 227 g.' },
  { q: 'How many grams in a cup of flour?', a: 'About 120 g of all-purpose flour, spooned into the cup and levelled. Scooped straight from the bag, a cup can weigh 140 g or more. That is why the flour weight per cup differs between recipes, and why weighing is more reliable.' },
  { q: 'How many grams in a cup of sugar?', a: '1 cup of granulated sugar is about 200 g, packed brown sugar 213 g and powdered sugar 113 g.' },
  { q: 'What does a stick of butter weigh in grams?', a: 'A US stick of butter in grams is about 113 g, which is ½ cup or 8 tablespoons. Two sticks make 1 cup, 227 g.' },
  { q: 'Why are my cup measurements different from other charts?', a: 'Charts differ by a few grams because people fill cups differently and US, metric (250 ml) and UK cups are different sizes. This chart uses the US cup of 240 ml.' },
  { q: 'How do I cost a recipe that uses cups?', a: 'Convert each ingredient to grams here, then enter what you paid per pack in the free recipe cost calculator to get the cost per serving.' },
];

export default function CupsToGramsPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Cups to grams"
      eyebrow="Free · baking conversions"
      h1="Cups to grams converter and baking conversion chart"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="cups-to-grams"
      quickAnswer={{
        q: 'How do you convert cups to grams?',
        a: 'Multiply the cups by the ingredient’s grams per cup: 1 cup of all-purpose flour is about 120 g, granulated sugar 200 g, butter 227 g, milk 245 g and water 240 g. Pick your ingredient in the cups to grams converter, or read the chart under it.',
      }}
      tool={<Chart />}
      sections={[
        {
          h2: 'Common cup amounts in grams',
          list: QUICK,
          body: ['The conversions bakers look up most, taken from the chart above. Flour, cocoa and powdered sugar are spooned into the cup and levelled; brown sugar is packed.'],
        },
        {
          h2: 'How to convert cups to grams yourself',
          formula: 'Grams = cups × grams per cup of that ingredient',
          body: [
            'For 1½ cups of all-purpose flour: 1.5 × 120 g = 180 g. For ⅔ cup of granulated sugar: 0.667 × 200 g = 133 g. For tablespoons, divide the cup weight by 16: a tablespoon of butter is 227 ÷ 16 = about 14 g.',
          ],
        },
        {
          h2: 'Why cups and grams don’t convert one-to-one',
          body: [
            'A cup measures volume and a gram measures weight. A cup of flour is mostly air, so it weighs far less than a cup of honey. That’s why each ingredient needs its own conversion, and why bakers who sell their bakes weigh instead.',
          ],
        },
        {
          h2: 'Selling what you bake?',
          body: [
            'Recipes in grams are also easier to cost: grams of flour used × price per gram is the cost of that line. The recipe cost calculator does that for every ingredient and gives you the cost per cookie, slice or loaf.',
          ],
          links: [
            { href: '/recipe-converter', label: 'Convert a whole recipe and change the batch size →' },
            { href: '/recipe-cost-calculator', label: 'Cost your recipe with the free recipe cost calculator →' },
            { href: '/bakery-pricing-calculator', label: 'Price what you bake with the bakery pricing calculator →' },
            { href: '/bakery-ingredient-prices', label: 'See current bakery ingredient prices →' },
            { href: '/grams-to-cups', label: 'Recipe in grams? Convert it back to cups →' },
            { href: '/kitchen-conversion-chart', label: 'Print a one-page chart for the kitchen →' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
