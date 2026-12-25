import { CakeServingCalculator } from '@/components/CakeServingCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { CAKES, PAN_SIZES, panCups } from '@/lib/cake-servings';
import { WILTON } from '@/lib/food-sources';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/cake-serving-chart';
const TITLE = 'Cake Serving Chart: Sizes, Tiers and Servings';
const DESCRIPTION =
  'How many people each cake feeds, from a 6-inch round to a half sheet, in party and wedding slices. Pick tiers for your guest count and print the chart.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('cake-serving-chart') });

const rows = (shape) => CAKES.filter((cake) => cake.shape === shape).map((cake) => [`${cake.size} in`, String(cake.party), String(cake.wedding), cake.batter == null ? '—' : `${cake.batter} cups`]);
const HEAD = ['Size', 'Party servings', 'Wedding servings', 'Batter for one 2 in layer'];

const FAQS = [
  {
    q: 'How many people does a 6-inch cake serve?',
    a: '12, whether you cut it for a party or a wedding. That is for a round cake of two layers, about 4 inches high.',
  },
  {
    q: 'How many people does an 8-inch cake serve?',
    a: '20 party slices or 24 wedding slices from a two-layer round cake. An 8-inch square gives 20 or 32.',
  },
  {
    q: 'How many people does a 9-inch cake serve?',
    a: '24 at a party or 32 at a wedding. Those are thin slices. If people cut their own, a cautious plan is half that.',
  },
  {
    q: 'How many people does a 10-inch cake serve?',
    a: '28 party slices or 38 wedding slices. A 10-inch square is larger: 30 or 50.',
  },
  {
    q: 'How many servings are in a half sheet cake?',
    a: 'A 12 × 18 inch half sheet that is two layers high gives 72 party or 98 wedding servings. Most shop half sheets are a single layer: count about half.',
  },
  {
    q: 'What size cake do I need for 50 guests?',
    a: 'For party slices, an 8-inch tier on a 12-inch tier gives 60. For wedding slices, a 6-inch on a 10-inch gives exactly 50. Go one size up if the cake is the only dessert.',
  },
];

export default function CakeServingChartPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Cake serving chart"
      eyebrow="Free · no sign-up · printable"
      h1="Cake serving chart by size and shape"
      updated="2026-12-23"
      answerFirst
      metaDescription={DESCRIPTION}
      campaign="cake-serving-chart"
      quickAnswer={{
        q: 'How many people does each cake size serve?',
        a: 'Two-layer round cakes, party slices: 6 inch serves 12, 8 inch 20, 9 inch 24, 10 inch 28, 12 inch 40. Wedding slices are smaller: 12, 24, 32, 38 and 56. A 9 × 13 sheet serves 36 or 50.',
      }}
      tool={<CakeServingCalculator />}
      sections={[
        {
          h2: 'Cake size chart for round cakes',
          body: ['Every number is for a cake of two layers, about 4 inches high. Wilton counts any cake from 3 to 6 inches high the same way, because a taller slice is cut thinner. A single layer under 3 inches gives half.'],
          table: { caption: 'Round cakes', head: HEAD, rows: rows('round') },
          sources: [WILTON],
        },
        {
          h2: 'Square cake servings',
          body: ['A square cake feeds more than a round one of the same width, because the corners are cake too. At 10 inches that is 50 wedding slices instead of 38.'],
          table: { caption: 'Square cakes', head: HEAD, rows: rows('square') },
        },
        {
          h2: 'Heart and oval cakes',
          table: { caption: 'Heart and oval cakes', head: ['Cake', 'Party servings', 'Wedding servings'], rows: CAKES.filter((cake) => cake.shape === 'heart' || cake.shape === 'oval').map((cake) => [`${cake.size} in ${cake.shape}`, String(cake.party), String(cake.wedding)]) },
          sources: [WILTON],
        },
        {
          h2: 'Half sheet cake servings and quarter sheet cake servings',
          table: {
            caption: 'Sheet cakes: two layers or one',
            head: ['Cake', 'Party, two layers', 'Wedding, two layers', 'Party, one layer'],
            rows: [
              ['Quarter sheet, 9 × 13 in', '36', '50', '18'],
              ['11 × 15 in', '54', '74', '27'],
              ['Half sheet, 12 × 18 in', '72', '98', '36'],
            ],
          },
          body: ['Ask a bakery how many layers its sheet cakes have before you compare. The same half sheet feeds 72 or 36 people.'],
          link: { href: '/sheet-cake-sizes', label: 'Full, half and quarter sheets in inches, with a cutting plan' },
          sources: [WILTON],
        },
        {
          h2: 'Wedding cake serving chart for tiers',
          body: ['To count wedding cake servings, add up the tiers. If the couple keeps the top tier, leave it out of the count: that is what the checkbox in the calculator does.'],
          table: {
            caption: 'Tiered cake serving chart, round tiers',
            head: ['Tiers', 'Party servings', 'Wedding servings', 'Wedding servings without the top'],
            rows: [
              ['6 + 8 in', '32', '36', '24'],
              ['6 + 9 in', '36', '44', '32'],
              ['6 + 10 in', '40', '50', '38'],
              ['6 + 8 + 10 in', '60', '74', '62'],
              ['6 + 9 + 12 in', '76', '100', '88'],
              ['6 + 8 + 10 + 12 in', '100', '130', '118'],
              ['8 + 10 + 12 + 14 in', '151', '196', '172'],
            ],
          },
          list: [
            'For a big guest list, a smaller display cake with sheet cakes cut in the kitchen costs less than another tier.',
            'With a big dessert table beside it, some guests skip the cake. Ask the couple how many servings they want to pay for.',
          ],
          links: [
            { href: '/how-to-price-cakes', label: 'What a wedding cake costs, and how to price one' },
          ],
        },
        {
          h2: 'Party slices and wedding slices',
          body: [
            'Every cake serving size chart depends on the slice behind it. A party slice is about 1½ × 2 inches and a wedding slice about 1 × 2 inches, both the full height of the cake. They look small on paper and normal on a plate, because the slice is 4 inches tall.',
            'Round cakes are cut in rings, not wedges: move in 2 inches from the edge, cut a circle, slice the ring, and repeat. If your guests will cut wedges themselves, our cautious guess is half the number in the chart.',
          ],
          sources: [WILTON],
        },
        {
          h2: 'Cost per serving',
          formula: 'Cost per serving = cost of the whole cake ÷ servings',
          body: ['A cake that costs you $60 to make is $3.00 for each of 20 party slices, and $2.50 if the same cake is cut into 24 wedding slices. Say in your quote which slice you counted, so nobody is surprised when the cake is cut.'],
          links: [
            { href: '/cake-pricing-calculator', label: 'Work out what the whole cake costs and what to charge' },
            { href: '/bakery-order-form', label: 'Write the size and servings on an order form' },
          ],
        },
        {
          h2: 'Cake pan volume chart and pan size conversion',
          formula: 'Batter for the new pan = batter for the old pan × new area ÷ old area',
          table: {
            caption: 'Pans 2 inches deep, filled to the brim',
            head: ['Pan', 'Area', 'Holds', 'Compared with a 9 in round'],
            rows: PAN_SIZES.map((pan) => [pan.name, `${Math.round(pan.area)} sq in`, `${panCups(pan.area).toFixed(1)} cups`, `× ${(pan.area / PAN_SIZES[2].area).toFixed(2)}`]),
          },
          body: ['A cake pan size conversion is a comparison of areas. A recipe for a 9-inch round goes into an 8-inch square almost unchanged (× 1.01) and needs doubling for a 9 × 13 (× 1.84). Fill pans about half to two thirds, and check a wider, thinner cake early.'],
          link: { href: '/recipe-converter', label: 'Scale the whole recipe by the pan factor' },
        },
      ]}
      faqs={FAQS}
    />
  );
}
