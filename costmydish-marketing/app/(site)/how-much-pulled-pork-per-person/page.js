import { PortionCalculator } from '@/components/PortionCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { BBQ_PORK, FSIS_LEFTOVERS, USDA_MEATS } from '@/lib/food-sources';
import { ogImageUrl } from '@/lib/og-pages';
import { guestRows, poundsText } from '@/lib/portions';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/how-much-pulled-pork-per-person';
const TITLE = 'How Much Pulled Pork per Person? Raw Pork and Buns';
const DESCRIPTION =
  'Allow ¼ lb of cooked pulled pork per sandwich and ⅓ lb on a plate. The calculator gives the raw shoulder to buy, how many pieces and the buns.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('how-much-pulled-pork-per-person') });

const FAQS = [
  {
    q: 'How many people does an 8 lb pork butt feed?',
    a: 'About 4 lb of pulled pork: 16 sandwiches, or 12 plates.',
  },
  {
    q: 'How much pulled pork for 50 people?',
    a: 'For sandwiches 12½ lb cooked, from 25 lb of raw boneless pork. For plates with sides, 33½ lb raw. In 8 lb shoulders that is four or five.',
  },
  {
    q: 'How many sandwiches does 1 lb of pulled pork make?',
    a: 'Four at 4 oz on a normal bun, or three on a large one. On slider buns, count 2 oz and make eight.',
  },
  {
    q: 'Bone in or boneless?',
    a: 'The bone is a small part of the weight. USDA gets 52% from a bone-in butt and 60% from a boneless one. Buy whichever costs less for each cooked pound.',
  },
  {
    q: 'Does the sauce count?',
    a: 'No. The portions here are meat. Sauce adds weight and stretches the pork a little, so weigh the meat before you dress it.',
  },
];

export default function PulledPorkPerPersonPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="How much pulled pork per person"
      eyebrow="Free · no sign-up"
      h1="How much pulled pork per person"
      updated="2026-12-23"
      answerFirst
      metaDescription={DESCRIPTION}
      campaign="how-much-pulled-pork-per-person"
      quickAnswer={{
        q: 'How much pulled pork do you need per person?',
        a: '¼ lb cooked for a sandwich, ⅓ lb on a plate with sides, ½ lb for big eaters. A smoked shoulder gives back about half its raw weight, so buy twice what you want to serve.',
      }}
      tool={<PortionCalculator food="pork" title="Pulled pork calculator" />}
      sections={[
        {
          h2: 'Sandwich, slider or plate?',
          table: {
            caption: 'Cooked pork for each way of serving it',
            head: ['Served as', 'Cooked pork', 'Raw boneless pork', 'From one 8 lb shoulder'],
            rows: [
              ['Slider', '2 oz each', '4 oz', '32 sliders'],
              ['Sandwich on a normal bun', '4 oz', '8 oz', '16 sandwiches'],
              ['Sandwich on a large bun', '5–6 oz', '10–12 oz', '10–12 sandwiches'],
              ['Plate with sides', '5⅓ oz', '10⅔ oz', '12 plates'],
            ],
          },
          body: ['A bun sets its own limit: a hamburger bun holds about 5 oz. If guests build their own sandwiches they fill it, so plan closer to 5 oz than 4.'],
          sources: [BBQ_PORK],
        },
        {
          h2: 'Pulled pork per person calculator: the sums behind it',
          formula: 'Raw pork = guests × cooked portion ÷ share left after cooking',
          body: [
            'For 40 sandwiches: 40 × 4 oz is 160 oz, or 10 lb cooked. Divide by 0.5 and you need 20 lb raw: three 8 lb shoulders, with pork to spare, and 40 buns.',
            'The same 40 people with plates: 40 × 5⅓ oz is 13⅓ lb cooked and 26⅔ lb raw, so four shoulders.',
          ],
        },
        {
          h2: 'Raw pork shoulder for 10 to 100 guests',
          table: {
            caption: 'Boneless pork butt, long smoke',
            head: ['Guests', 'Sandwiches', 'Plates with sides', 'Big eaters', '8 lb shoulders for sandwiches'],
            wide: true,
            rows: guestRows('pork', 'boneless', (plan) => plan.pounds).map(([guests, sandwich, plate, big]) => [guests, poundsText(sandwich), poundsText(plate), poundsText(big), String(Math.ceil(sandwich / 8 - 1e-9))]),
          },
        },
        {
          h2: 'Smoker, oven or slow cooker',
          table: {
            caption: 'How much of the raw weight you get back',
            head: ['Pork', 'Left to serve', 'Source'],
            rows: [
              ['Boneless butt, long smoke', 'about 50%', 'Smoked BBQ Source, on the safe side'],
              ['Boneless butt, cooked lean and fat', '60%', 'USDA'],
              ['Bone-in butt', '52%', 'USDA'],
              ['Boneless picnic', '57%', 'USDA'],
              ['Bone-in picnic', '43%', 'USDA'],
            ],
          },
          body: ['A smoker dries the outside for ten hours or more. In a covered pan or a slow cooker the pork sits in its own juice and keeps more weight. Weigh yours once, before and after, and use your own number from then on: set it by changing the cut in the calculator to the nearest line.'],
          sources: [USDA_MEATS, BBQ_PORK],
        },
        {
          h2: 'Food truck and catering cost per sandwich',
          body: [
            'At an example price of $3.50 a pound for boneless butt, a cooked pound costs $7.00 and the 4 oz in a sandwich $1.75. Add 45 cents for the bun, 30 for slaw and sauce and 20 for the paper: $2.70. At a 30% food cost that is a $9 sandwich.',
            'The yield matters more than the price. If your pork comes back at 43% instead of 50%, the meat goes from $1.75 to $2.03 a sandwich.',
          ],
          links: [
            { href: '/food-truck-menu-pricing', label: 'Price a food truck menu' },
            { href: '/catering-pricing-calculator', label: 'Quote a pulled pork buffet per person' },
          ],
        },
        {
          h2: 'Make it the day before',
          list: [
            'Pulled pork reheats better than most barbecue, so cook it a day early and sleep.',
            'Pull it while it is hot, save the juice, and cool it in shallow trays. It should be in the fridge within 2 hours.',
            'Reheat it covered, with the juice, to 165°F, then hold it above 140°F.',
            'Leftovers keep 3 to 4 days cold, or 3 to 4 months frozen in one-pound bags.',
          ],
          sources: [FSIS_LEFTOVERS],
          link: { href: '/how-much-brisket-per-person', label: 'Serving brisket too? Work out both' },
        },
      ]}
      faqs={FAQS}
    />
  );
}
