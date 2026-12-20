import Link from 'next/link';
import { ToolArticle } from '@/components/ToolArticle';
import { JsonLd, buildPageMetadata } from '@/lib/seo';
import { siteConfig } from '@/lib/site';

const PATH = '/bakery-ingredient-prices';
const UPDATED = '2026-12-20';
const TITLE = 'What US Bakers Pay for Ingredients (2026 Data)';
const DESCRIPTION =
  'Median prices US bakers paid for butter, flour, sugar, eggs and 6 more baking staples in 2026, from 466 CostMyDish accounts, with the cost of a cookie.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

/**
 * Aggregated from CostMyDish ingredient Libraries of accounts set to US dollars, June–December 2026
 * (466 accounts, 4,298 ingredient entries). Price per lb (per egg for eggs) from what each baker entered
 * as price paid and pack size. Only weight units are used for dry goods; entries outside a sanity range
 * (typo or unit mistakes) are dropped; each figure needs at least 20 accounts. No individual data is shown.
 */
const PRICES = [
  { item: 'Butter', unit: 'lb', bakers: 112, median: 2.99, low: 2.44, high: 4.27 },
  { item: 'All-purpose flour', unit: 'lb', bakers: 109, median: 0.7, low: 0.5, high: 2.38 },
  { item: 'Granulated sugar', unit: 'lb', bakers: 101, median: 0.8, low: 0.73, high: 1.36 },
  { item: 'Eggs', unit: 'egg', bakers: 83, median: 0.16, low: 0.14, high: 0.24 },
  { item: 'Brown sugar', unit: 'lb', bakers: 52, median: 1.22, low: 1.0, high: 1.89 },
  { item: 'Baking soda', unit: 'lb', bakers: 44, median: 1.27, low: 0.97, high: 2.04 },
  { item: 'Baking powder', unit: 'lb', bakers: 38, median: 4.32, low: 3.78, high: 5.03 },
  { item: 'Powdered sugar', unit: 'lb', bakers: 26, median: 1.04, low: 1.0, high: 1.94 },
  { item: 'Chocolate chips', unit: 'lb', bakers: 23, median: 5.15, low: 3.78, high: 6.46 },
  { item: 'Cream cheese', unit: 'lb', bakers: 23, median: 4.0, low: 3.32, high: 4.98 },
];

const GRAMS_PER_LB = 453.592;
const price = (item) => PRICES.find((p) => p.item === item).median;
const usd = (n) => `$${n.toFixed(2)}`;

// 24 chocolate chip cookies (the cookie recipe on /pricing/cookies), costed at the median prices above.
// Vanilla is left out: too few bakers entered it by weight to give a reliable median.
const COOKIE_LINES = [
  { name: 'All-purpose flour', amount: '250 g', cost: (250 / GRAMS_PER_LB) * price('All-purpose flour') },
  { name: 'Butter', amount: '150 g', cost: (150 / GRAMS_PER_LB) * price('Butter') },
  { name: 'Granulated sugar', amount: '100 g', cost: (100 / GRAMS_PER_LB) * price('Granulated sugar') },
  { name: 'Eggs', amount: '2', cost: 2 * price('Eggs') },
  { name: 'Chocolate chips', amount: '150 g', cost: (150 / GRAMS_PER_LB) * price('Chocolate chips') },
  { name: 'Baking powder', amount: '5 g', cost: (5 / GRAMS_PER_LB) * price('Baking powder') },
];
const COOKIE_TOTAL = COOKIE_LINES.reduce((sum, line) => sum + line.cost, 0);
const PER_COOKIE = COOKIE_TOTAL / 24;
const AT_30 = PER_COOKIE / 0.3;

function PriceTable() {
  return (
    <div className="space-y-10">
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <caption className="px-5 pt-5 text-left text-base font-bold text-text">
            Median price US bakers paid, 2026 (middle 50% in brackets)
          </caption>
          <thead>
            <tr className="border-b border-border text-text-secondary">
              <th className="px-5 py-3 font-semibold">Ingredient</th>
              <th className="px-5 py-3 font-semibold">Median price</th>
              <th className="px-5 py-3 font-semibold">Middle 50% paid</th>
              <th className="px-5 py-3 font-semibold">Bakers</th>
            </tr>
          </thead>
          <tbody>
            {PRICES.map((p) => (
              <tr key={p.item} className="border-b border-border last:border-0">
                <td className="px-5 py-3 font-semibold text-text">{p.item}</td>
                <td className="px-5 py-3 text-text">{usd(p.median)} per {p.unit}</td>
                <td className="px-5 py-3 text-text-secondary">{usd(p.low)}–{usd(p.high)}</td>
                <td className="px-5 py-3 text-text-secondary">{p.bakers}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-5 pb-5 pt-3 text-xs text-text-secondary">
          Eggs: {usd(price('Eggs') * 12)} a dozen at the median. Source: CostMyDish ingredient data, June–December 2026, accounts using US dollars.
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <caption className="px-5 pt-5 text-left text-base font-bold text-text">
            What 24 chocolate chip cookies cost at these prices
          </caption>
          <thead>
            <tr className="border-b border-border text-text-secondary">
              <th className="px-5 py-3 font-semibold">Ingredient</th>
              <th className="px-5 py-3 font-semibold">Amount</th>
              <th className="px-5 py-3 font-semibold">Cost</th>
            </tr>
          </thead>
          <tbody>
            {COOKIE_LINES.map((line) => (
              <tr key={line.name} className="border-b border-border">
                <td className="px-5 py-3 text-text">{line.name}</td>
                <td className="px-5 py-3 text-text-secondary">{line.amount}</td>
                <td className="px-5 py-3 text-text">{usd(line.cost)}</td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="px-5 py-3 text-text">Batch of 24</td>
              <td className="px-5 py-3" />
              <td className="px-5 py-3 text-text">{usd(COOKIE_TOTAL)}</td>
            </tr>
          </tbody>
        </table>
        <p className="px-5 pb-5 pt-3 text-sm text-text-secondary">
          That is {usd(PER_COOKIE)} per cookie in ingredients, so at a 30% food cost a cookie should sell for at least {usd(AT_30)}, before
          your time and packaging.{' '}
          <Link href="/pricing/cookies" className="font-semibold text-primary underline">Price your own cookies →</Link>
        </p>
      </div>
    </div>
  );
}

const FAQS = [
  {
    q: 'How much does butter cost for bakers in 2026?',
    a: `The median US baker in CostMyDish paid ${usd(price('Butter'))} per pound for butter in 2026; the middle half paid between $2.44 and $4.27.`,
  },
  {
    q: 'How much does a dozen eggs cost bakers?',
    a: `At the median price of ${usd(price('Eggs'))} per egg, a dozen eggs cost US bakers about ${usd(price('Eggs') * 12)}. Many home bakers buy in bulk packs, which pulls the per-egg price down.`,
  },
  {
    q: 'Where does this data come from?',
    a: 'From the ingredient Libraries of 466 CostMyDish accounts that work in US dollars, entered between June and December 2026. Each baker enters the price they paid and the pack size. We convert to price per pound (per egg for eggs), drop entries that are clearly typos or unit mistakes, and only publish an ingredient when at least 20 bakers entered it. No individual baker’s data is shown.',
  },
  {
    q: 'Can I use these numbers?',
    a: 'Yes. You are welcome to quote or chart these figures in articles, courses and guides, with a link to this page as the source.',
  },
  {
    q: 'How do I find my own cost per cookie or cake?',
    a: 'Enter what you paid for each ingredient in the free recipe cost calculator or the bakery pricing calculator. They use the same maths as the table above.',
  },
];

export default function BakeryIngredientPricesPage() {
  return (
    <>
      <ToolArticle
        kind="guide"
        path={PATH}
        crumb="Bakery ingredient prices"
        eyebrow="Data · Bakery ingredient prices 2026"
        h1="What US bakers pay for ingredients: 2026 data"
        updated={UPDATED}
        metaDescription={DESCRIPTION}
        campaign="bakery-ingredient-prices"
        quickAnswer={{
          q: 'What do US bakers pay for baking staples?',
          a: `In 2026 the median US baker paid ${usd(price('Butter'))} per pound for butter, ${usd(price('All-purpose flour'))} per pound for flour, ${usd(price('Granulated sugar'))} per pound for sugar and ${usd(price('Eggs'))} per egg. At those prices a chocolate chip cookie costs about ${usd(PER_COOKIE)} in ingredients.`,
        }}
        tool={<PriceTable />}
        sections={[
          {
            h2: 'What the numbers show',
            list: [
              `Butter is the biggest cost in most bakes: at ${usd(price('Butter'))} a pound it costs about four times as much as flour by weight`,
              `Chocolate chips (${usd(price('Chocolate chips'))} a pound) are the most expensive staple here; in the cookie batch above they cost more than the butter`,
              'Flour prices spread the most: the top quarter of bakers pay almost five times what the bottom quarter pay per pound, likely small bags against bulk sacks',
              'Sugar, butter and eggs vary much less: the middle half of bakers pay within about 1.5–2× of each other',
            ],
          },
          {
            h2: 'How the data was collected',
            body: [
              'CostMyDish users save each ingredient once with the price they paid and the pack size, then reuse it in every recipe. This report takes those prices from 466 accounts that work in US dollars, entered between June and December 2026 (4,298 ingredient entries).',
              'We grouped entries by ingredient name, converted every price to dollars per pound (per egg for eggs), used only weight units for dry goods, dropped entries outside a sensible range (typing or unit mistakes), and kept ingredients with at least 20 bakers. We report the median and the middle 50% so a few unusual prices don’t skew the figures.',
            ],
            link: { href: '/recipe-cost-calculator', label: 'Cost your own recipe with these prices in the free recipe cost calculator →' },
          },
          {
            h2: 'Use this data',
            body: [
              'Journalists, teachers and bloggers are welcome to quote or chart these figures. Please link to this page as the source. For a different cut of the data (another country, another ingredient), email support@costmydish.com.',
            ],
            link: { href: '/bakery-pricing-calculator', label: 'See how to turn ingredient costs into a selling price →' },
          },
        ]}
        faqs={FAQS}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Dataset',
          name: TITLE,
          description: DESCRIPTION,
          url: `${siteConfig.url}${PATH}`,
          temporalCoverage: '2026-06/2026-12',
          spatialCoverage: 'United States',
          creator: { '@type': 'Organization', name: 'CostMyDish', url: siteConfig.url },
          license: 'https://creativecommons.org/licenses/by/4.0/',
          variableMeasured: PRICES.map((p) => `${p.item} median price per ${p.unit} (USD)`),
        }}
      />
    </>
  );
}
