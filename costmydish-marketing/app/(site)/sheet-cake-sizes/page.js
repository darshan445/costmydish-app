import { SheetCakeCalculator } from '@/components/SheetCakeCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { WEBSTAURANT_SHEETS, WILTON } from '@/lib/food-sources';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/sheet-cake-sizes';
const TITLE = 'Sheet Cake Sizes: Full, Half and Quarter in Inches';
const DESCRIPTION =
  'A full sheet is about 18 × 24 inches, a half 12 × 18 and a quarter 9 × 13. See how each one cuts, what fits in a home oven and how many cakes you need.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('sheet-cake-sizes') });

const FAQS = [
  {
    q: 'What size is a full sheet cake?',
    a: 'Usually 18 × 24 or 18 × 26 inches. It needs a commercial oven. Bakers without one bake two 12 × 18 cakes and push them together, which makes 18 × 24.',
  },
  {
    q: 'What size is a half sheet cake?',
    a: 'Most bakeries mean about 12 × 18 inches. A half sheet pan from a restaurant shop is 13 × 18, and some warehouse cakes are 12 × 16.',
  },
  {
    q: 'What size is a quarter sheet cake?',
    a: '9 × 13 inches: the ordinary cake pan most homes own.',
  },
  {
    q: 'How big a sheet cake do I need for 100 guests?',
    a: 'With 2 × 2 inch pieces, one 18 × 24 full sheet gives 108. With 2 × 3 inch pieces you need three half sheets of 12 × 18, at 36 each.',
  },
  {
    q: 'Can I bake a half sheet cake at home?',
    a: 'Measure the inside of your oven first. A 12 × 18 pan needs about an inch of air on every side, so 14 × 20 inches or more. If it is too small, bake two 9 × 13 cakes: 18 × 13 when they are side by side.',
  },
];

export default function SheetCakeSizesPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Sheet cake sizes"
      eyebrow="Free · no sign-up"
      h1="Sheet cake sizes: full, half and quarter"
      updated="2026-12-23"
      answerFirst
      metaDescription={DESCRIPTION}
      campaign="sheet-cake-sizes"
      quickAnswer={{
        q: 'What are the standard sheet cake sizes?',
        a: 'Full: about 18 × 24 inches. Half: about 12 × 18. Quarter: 9 × 13. In 2 × 2 inch pieces they cut into 108, 54 and 24. There is no official standard, so always ask a bakery for the inches.',
      }}
      tool={<SheetCakeCalculator />}
      sections={[
        {
          h2: 'Sheet cake sizes in inches and centimetres',
          table: {
            caption: 'What bakeries and shops sell under each name',
            head: ['Name', 'Common size', 'Also sold as', 'In cm'],
            rows: [
              ['Full sheet', '18 × 24 in', '18 × 26 or 16 × 24 in', '46 × 61'],
              ['Half sheet', '12 × 18 in', '13 × 18, 12 × 16 or 11 × 15 in', '30 × 46'],
              ['Quarter sheet', '9 × 13 in', '9½ × 13 or 8 × 13 in', '23 × 33'],
            ],
          },
          body: ['Two halves make a full and two quarters make roughly a half, which is where the names come from. WebstaurantStore, which sells the pans, says itself that no industry standard exists.'],
          sources: [WEBSTAURANT_SHEETS],
        },
        {
          h2: 'Sheet cake servings by piece size',
          formula: 'Pieces = (length ÷ piece length) × (width ÷ piece width), whole pieces only',
          table: {
            caption: 'Whole pieces from one cake',
            head: ['Cake', '2 × 2 in', '2 × 3 in', '3 × 3 in'],
            rows: [
              ['9 × 13 in', '24', '18', '12'],
              ['12 × 16 in', '48', '32', '20'],
              ['12 × 18 in', '54', '36', '24'],
              ['18 × 24 in', '108', '72', '48'],
            ],
          },
          body: ['These are pieces of a single-layer cake, about 2 inches high. A two-layer cake is cut thinner and feeds up to twice as many, so its chart looks very different.'],
          link: { href: '/cake-serving-chart', label: 'Two-layer half and quarter sheets, rounds and tiers: the cake serving chart' },
        },
        {
          h2: 'The pan and the finished cake are not the same size',
          list: [
            'Sheet pans are measured across the outside rim. The inside of a 13 × 18 pan is about an inch less each way.',
            'Cake pans with straight sides are measured inside, so a 9 × 13 cake pan gives a 9 × 13 cake.',
            'A cake shrinks slightly from the sides as it cools, and trimming the edges takes another ¼ to ½ inch each side.',
            'Buttercream adds about ¼ inch back, and the box must be bigger again: a 9 × 13 cake sits on a 10 × 14 board.',
            'Sheet pans are only 1 inch deep. For a cake 2 inches high use a cake pan, or a sheet pan with an extender.',
          ],
        },
        {
          h2: 'How much batter does each sheet need?',
          table: {
            caption: 'Batter for one layer in a 2-inch pan',
            head: ['Pan', 'Batter', 'Compared with a 9 × 13'],
            rows: [
              ['7 × 11 in', '5½ cups', '× 0.55'],
              ['9 × 13 in', '10 cups', '× 1'],
              ['11 × 15 in', '11½ cups', '× 1.15'],
              ['12 × 18 in', '16 cups', '× 1.6'],
            ],
          },
          body: ['Wilton’s 11 × 15 figure is low for its area, so expect a thinner layer there. One box of cake mix is not enough for a half sheet: measure what one box gives you and count from there.'],
          sources: [WILTON],
          link: { href: '/recipe-converter', label: 'Scale your 9 × 13 recipe to a half sheet' },
        },
        {
          h2: 'Worked example: 60 guests and one half sheet',
          body: [
            'A 12 × 18 cake cut 9 by 4 gives 36 pieces of 2 × 3 inches. For 60 guests that is two cakes, with 12 pieces to spare. Cut 9 by 6 into 2 × 2 inch pieces and one cake gives 54, so it still falls 6 short.',
            'If one cake costs you $32 to make, a 2 × 3 piece costs $0.89 and a 2 × 2 piece $0.59. Sheets are the cheapest way to feed a crowd, because one pan replaces several rounds of filling and stacking.',
          ],
          links: [
            { href: '/cake-pricing-calculator', label: 'Price a sheet cake with your time in it' },
            { href: '/how-to-price-cakes', label: 'How to price cakes by the slice' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
