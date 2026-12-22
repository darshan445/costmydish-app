import { notFound } from 'next/navigation';
import { CupsToGramsConverter } from '@/components/CupsToGramsConverter';
import { ToolArticle } from '@/components/ToolArticle';
import { WholeRecipeLink } from '@/components/WholeRecipeLink';
import { CUP_AMOUNTS, INGREDIENTS, TBSP_PER_CUP, capitalize, cupsToGrams, getIngredient } from '@/lib/baking-conversions';
import { buildPageMetadata } from '@/lib/seo';

export const dynamicParams = false;

export function generateStaticParams() {
  return INGREDIENTS.map((item) => ({ ingredient: item.slug }));
}

export async function generateMetadata({ params }) {
  const { ingredient } = await params;
  const item = getIngredient(ingredient);
  if (!item) return {};
  const Title = item.name.replace(/(^|[\s-])(\w)/g, (m, sep, ch) => sep + ch.toUpperCase());
  return buildPageMetadata({
    title: `1 Cup of ${Title} in Grams: ${item.gramsPerCup} g + Converter`,
    description: `1 cup of ${item.name} is ${item.gramsPerCup} g. Convert any amount of ${item.name} from cups to grams, with a chart from ⅛ cup to 4 cups and tablespoons.`,
    pathname: `/cups-to-grams/${item.slug}`,
  });
}

function Table({ item }) {
  const tbsp = Math.round((item.gramsPerCup / TBSP_PER_CUP) * 10) / 10;
  return (
    <div className="space-y-8">
      <div>
        <CupsToGramsConverter initial={item.slug} />
        <WholeRecipeLink />
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <caption className="px-5 pt-5 text-left text-base font-bold text-text">{capitalize(item.name)}: cups to grams</caption>
          <thead>
            <tr className="border-b border-border text-text-secondary">
              <th className="px-5 py-3 font-semibold">Cups</th>
              <th className="px-5 py-3 font-semibold">Grams</th>
            </tr>
          </thead>
          <tbody>
            {CUP_AMOUNTS.map(([label, cups]) => (
              <tr key={label} className="border-b border-border last:border-0">
                <td className="px-5 py-3 text-text">{label}</td>
                <td className="px-5 py-3 font-semibold text-text">{cupsToGrams(cups, item)} g</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-5 pb-5 pt-3 text-xs text-text-secondary">1 tablespoon of {item.name} ≈ {tbsp} g. US cup = 240 ml.</p>
      </div>
    </div>
  );
}

export default async function IngredientCupsToGramsPage({ params }) {
  const { ingredient } = await params;
  const item = getIngredient(ingredient);
  if (!item) notFound();
  const Name = capitalize(item.name);
  const others = INGREDIENTS.filter((i) => i.group === item.group && i.slug !== item.slug).slice(0, 5);
  const path = `/cups-to-grams/${item.slug}`;

  return (
    <ToolArticle
      kind="tool"
      path={path}
      crumb={`${Name} cups to grams`}
      eyebrow="Baking conversions"
      h1={`How many grams in a cup of ${item.name}?`}
      metaDescription={`1 cup of ${item.name} is ${item.gramsPerCup} g.`}
      campaign="cups-to-grams"
      quickAnswer={{
        q: `How many grams is 1 cup of ${item.name}?`,
        a: `1 cup of ${item.name} is about ${item.gramsPerCup} g${item.note ? ` (${item.note})` : ''}. ½ cup is ${cupsToGrams(0.5, item)} g and ¼ cup is ${cupsToGrams(0.25, item)} g.`,
      }}
      answerFirst
      tool={<Table item={item} />}
      sections={[
        {
          h2: `Measuring ${item.name} accurately`,
          body: [
            item.group === 'Flour' || item.group === 'Other'
              ? `Spoon ${item.name} into the cup and level it with a knife instead of scooping, or better, weigh it: a scooped cup can weigh 15–20% more and change how the bake turns out.`
              : `For consistent results, weigh ${item.name} on a kitchen scale. Cup measurements vary with how the cup is filled.`,
          ],
          link: { href: '/cups-to-grams', label: 'Cups to grams chart for all baking ingredients →' },
        },
        {
          h2: 'Turn grams into cost',
          body: [
            `Selling what you bake? Once a recipe is in grams, its cost is simple: grams used × price per gram. The free recipe cost calculator does this for every ingredient and gives the cost per item and a selling price.`,
          ],
          link: { href: '/recipe-cost-calculator', label: 'Cost a recipe with the recipe cost calculator →' },
        },
        ...(others.length
          ? [{ h2: `More ${item.group.toLowerCase()} conversions`, list: others.map((o) => `1 cup of ${o.name} = ${o.gramsPerCup} g`) }]
          : []),
      ]}
      faqs={[
        { q: `How many grams is ½ cup of ${item.name}?`, a: `½ cup of ${item.name} is about ${cupsToGrams(0.5, item)} g.` },
        { q: `How many cups is 100 g of ${item.name}?`, a: `100 g of ${item.name} is about ${(100 / item.gramsPerCup).toFixed(2)} cups.` },
        { q: `How many grams in a tablespoon of ${item.name}?`, a: `About ${Math.round((item.gramsPerCup / TBSP_PER_CUP) * 10) / 10} g (1 cup = 16 tablespoons).` },
      ]}
    />
  );
}
