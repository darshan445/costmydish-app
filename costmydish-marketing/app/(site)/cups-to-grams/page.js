import Link from 'next/link';
import { CupsToGramsConverter } from '@/components/CupsToGramsConverter';
import { ToolArticle } from '@/components/ToolArticle';
import { INGREDIENTS, capitalize, cupsToGrams } from '@/lib/baking-conversions';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/cups-to-grams';
const TITLE = 'Cups to Grams Converter for Baking (Flour, Sugar, Butter)';
const DESCRIPTION =
  'Convert cups to grams for flour, sugar, butter, milk and 17 more baking ingredients. Free converter and chart: 1 cup of flour is 120 g, sugar 200 g, butter 227 g.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const GROUPS = [...new Set(INGREDIENTS.map((i) => i.group))];

function Chart() {
  return (
    <div className="space-y-8">
      <CupsToGramsConverter />
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <caption className="px-5 pt-5 text-left text-base font-bold text-text">Cups to grams chart for baking ingredients</caption>
          <thead>
            <tr className="border-b border-border text-text-secondary">
              <th className="px-5 py-3 font-semibold">Ingredient</th>
              <th className="px-5 py-3 font-semibold">¼ cup</th>
              <th className="px-5 py-3 font-semibold">½ cup</th>
              <th className="px-5 py-3 font-semibold">1 cup</th>
            </tr>
          </thead>
          {GROUPS.map((group) => (
            <tbody key={group}>
              <tr className="bg-surface-alt"><th colSpan={4} className="px-5 py-2 text-xs font-bold uppercase tracking-wider text-primary">{group}</th></tr>
              {INGREDIENTS.filter((i) => i.group === group).map((i) => (
                <tr key={i.slug} className="border-b border-border last:border-0">
                  <td className="px-5 py-3">
                    <Link href={`/cups-to-grams/${i.slug}`} className="font-semibold text-primary underline">{capitalize(i.name)}</Link>
                  </td>
                  <td className="px-5 py-3 text-text">{cupsToGrams(0.25, i)} g</td>
                  <td className="px-5 py-3 text-text">{cupsToGrams(0.5, i)} g</td>
                  <td className="px-5 py-3 font-semibold text-text">{cupsToGrams(1, i)} g</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}

const FAQS = [
  { q: 'How many grams is 1 cup?', a: 'It depends on the ingredient, because a cup measures volume. 1 cup of water is 240 g, all-purpose flour about 120 g, granulated sugar 200 g and butter 227 g.' },
  { q: 'How many grams is 1 cup of flour?', a: 'About 120 g of all-purpose flour, spooned into the cup and levelled. Scooped straight from the bag, a cup can weigh 140 g or more, which is why weighing is more reliable.' },
  { q: 'How many grams is 1 cup of sugar?', a: '1 cup of granulated sugar is about 200 g, packed brown sugar 213 g and powdered sugar 113 g.' },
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
      h1="Cups to grams converter for baking"
      metaDescription={DESCRIPTION}
      campaign="cups-to-grams"
      quickAnswer={{
        q: 'How do you convert cups to grams?',
        a: 'Multiply the cups by the ingredient’s grams per cup: 1 cup of all-purpose flour is about 120 g, granulated sugar 200 g, butter 227 g, milk 245 g and water 240 g. Pick your ingredient in the converter below for any amount.',
      }}
      tool={<Chart />}
      sections={[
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
          link: { href: '/recipe-cost-calculator', label: 'Cost your recipe with the free recipe cost calculator →' },
        },
      ]}
      faqs={FAQS}
    />
  );
}
