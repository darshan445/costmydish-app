import { PortionCalculator } from '@/components/PortionCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { ALMANAC, FDA_AMOUNTS, fred, FSIS_LEFTOVERS, USDA_GRAINS } from '@/lib/food-sources';
import { ogImageUrl } from '@/lib/og-pages';
import { guestRows, poundsText } from '@/lib/portions';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/how-much-pasta-per-person';
const TITLE = 'How Much Pasta per Person? Ounces, Cups and Boxes';
const DESCRIPTION =
  'Plan 2 oz of dry pasta per person as a side, 3 to 4 oz as a main. Get the pounds and boxes for 10 to 100 guests, and what each shape makes when cooked.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('how-much-pasta-per-person') });

const POST = { href: 'https://www.spokesman.com/stories/2025/jan/22/how-much-is-a-serving-of-pasta-its-not-always-2-ou', label: 'The Washington Post, in The Spokesman-Review: how much is a serving of pasta' };

const FAQS = [
  {
    q: 'How many people does a 1 lb box of pasta feed?',
    a: 'Eight as a side at 2 oz each, five as a main at 3 oz, or four big plates at 4 oz.',
  },
  {
    q: 'How much spaghetti do I need for 50 people?',
    a: 'About 9½ lb as a main with a meat or cream sauce, so ten 1 lb boxes. Allow 12½ lb if you know they are hungry, or 6¼ lb beside other dishes.',
  },
  {
    q: 'Is a serving of pasta 2 ounces?',
    a: 'That is the serving on the box, and it is made for comparing brands. The FDA bases it on surveys of what people eat at one time. As a dinner on its own most cooks find it small.',
  },
  {
    q: 'How do I measure 2 oz of pasta without a scale?',
    a: 'Divide the box. A 1 lb box is eight 2 oz portions, so half a box is four. Cups are a poor guide, because ten cups of egg noodles weigh the same as five of spaghetti.',
  },
  {
    q: 'How much fresh pasta per person?',
    a: 'More by weight, because fresh pasta already holds water. 4 to 5 oz of fresh is a usual main. The calculator is for dry pasta only.',
  },
];

export default function PastaPerPersonPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="How much pasta per person"
      eyebrow="Free · no sign-up"
      h1="How much pasta per person"
      updated="2026-12-23"
      answerFirst
      metaDescription={DESCRIPTION}
      campaign="how-much-pasta-per-person"
      quickAnswer={{
        q: 'How much dry pasta do you need per person?',
        a: '2 oz (57 g) as a side or first course, 3 oz (85 g) as a main with a rich sauce, and 4 oz (113 g) for a big plate. One 1 lb box feeds eight, five or four people.',
      }}
      tool={<PortionCalculator food="pasta" title="Pasta calculator" />}
      sections={[
        {
          h2: 'Three portions, and when to use each',
          items: [
            { h3: '2 oz: beside something else', body: 'A first course, pasta next to chicken, or a buffet with several dishes. It is also the serving printed on the box. The FDA’s own figure is 55 g dry.' },
            { h3: '3 oz: dinner with a full sauce', body: 'Bolognese, meatballs, baked ziti, anything with meat, cream or cheese. The sauce does part of the work.' },
            { h3: '4 oz: pasta is all there is', body: 'Aglio e olio, pesto, or a table of athletes. A chef interviewed by The Washington Post uses 4 oz in his restaurants, and the Almanac’s crowd table also gives ¼ lb.' },
          ],
          sources: [FDA_AMOUNTS, POST, ALMANAC],
        },
        {
          h2: 'Pasta for a crowd: 10 to 100 people',
          table: {
            caption: 'Dry pasta to buy',
            head: ['People', 'Side, 2 oz', 'Main, 3 oz', 'Big plate, 4 oz', '1 lb boxes for a main'],
            wide: true,
            rows: guestRows('pasta', 'spaghetti', (plan) => plan.pounds).map(([people, side, main, big]) => [people, poundsText(side), poundsText(main), poundsText(big), String(Math.ceil(main - 1e-9))]),
          },
          body: ['The weight is the same for every shape. What changes is how much room it takes, in the pot and in the serving dish.'],
        },
        {
          h2: 'How much one pound makes, by shape',
          table: {
            caption: 'Cooked cups from 1 lb of dry pasta',
            head: ['Shape', 'Cooked cups', 'For 25 mains (4.7 lb)'],
            rows: [
              ['Spaghetti', '5¼', '25 cups'],
              ['Large shells', '7⅝', '36 cups'],
              ['Penne', '7¾', '36 cups'],
              ['Rotini, fusilli', '8½', '40 cups'],
              ['Egg noodles', '10', '47 cups'],
            ],
          },
          body: ['Spaghetti packs tight and short shapes trap air. By weight they gain about the same: a pound of dry spaghetti becomes 2.37 lb, a pound of penne 2.6 lb. USDA packs its measuring cups firmly, so a loose cup at home looks bigger.'],
          sources: [USDA_GRAINS],
        },
        {
          h2: 'Cooking pasta for 25 or more',
          list: [
            'Water first: about 1 gallon per pound is the classic advice, and few home pots hold more than 2 gallons. Cook in batches of 2 lb.',
            'Cook each batch 2 minutes short, drain, toss with a little oil and spread it on a tray. Dip it in boiling water for 30 seconds to serve.',
            'For a buffet choose short shapes. Spaghetti clumps, tangles and is slow to serve.',
            'Baked pasta is the easiest for a crowd. Undercook the pasta, add more sauce than looks right, and let the oven finish it.',
          ],
        },
        {
          h2: 'What pasta for 30 costs',
          body: [
            'Thirty mains at 3 oz are 90 oz, or 5⅝ lb. You would buy 5¾ lb, which is six boxes. At the US average of $1.40 a pound in November 2026 the pasta itself is about $8, or 27 cents each.',
            'The sauce decides the budget. Two pounds of ground beef and four cans of tomatoes cost several times as much, so spend your time pricing that.',
          ],
          sources: [fred('APU0000701322', 'spaghetti and macaroni')],
          links: [
            { href: '/recipe-cost-calculator', label: 'Cost the whole dish, sauce included' },
            { href: '/recipe-converter', label: 'Scale your sauce recipe to 30 servings' },
          ],
        },
        {
          h2: 'If there is pasta left',
          body: ['Sauced pasta keeps 3 to 4 days in the fridge if it went in within 2 hours of cooking. Plain pasta is more useful: it goes into soup, a frittata or a cold salad the next day.'],
          sources: [FSIS_LEFTOVERS],
        },
      ]}
      faqs={FAQS}
    />
  );
}
