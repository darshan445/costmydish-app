import { PortionCalculator } from '@/components/PortionCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { FDA_AMOUNTS, fred, FSIS_LEFTOVERS, USDA_GRAINS } from '@/lib/food-sources';
import { ogImageUrl } from '@/lib/og-pages';
import { cupsText, guestRows, poundsText } from '@/lib/portions';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/how-much-rice-per-person';
const TITLE = 'How Much Rice per Person? Dry and Cooked Cups';
const DESCRIPTION =
  'Allow ¼ cup of dry rice per person as a side and ½ cup as a main. See the cups, pounds and cooked amount for 10 to 100 guests, white or brown.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('how-much-rice-per-person') });

const LIVE_EAT_LEARN = { href: 'https://www.liveeatlearn.com/how-much-rice-per-person/', label: 'Live Eat Learn: rice per person' };

const FAQS = [
  {
    q: 'How much rice do I need for 50 people?',
    a: 'As a side: 12½ cups of dry long-grain rice, which is 5½ lb and makes about 40 cups cooked. As a main: 25 cups, or 11 lb.',
  },
  {
    q: 'How many people does 1 cup of dry rice feed?',
    a: 'Four as a side dish, two as a main. One cup of dry long-grain white rice cooks up to about 3¼ cups.',
  },
  {
    q: 'How many people does a 5 lb bag of rice feed?',
    a: 'A 5 lb bag of long-grain white holds about 11⅔ cups. That is 46 side portions or 23 mains.',
  },
  {
    q: 'Is brown rice different from white?',
    a: 'A little. A pound of long-grain brown makes about 6½ cups cooked, against 7½ for long-grain white. Buy the same number of dry cups and expect a slightly smaller pot.',
  },
  {
    q: 'How much rice per person for a burrito or poke bowl?',
    a: 'Half a cup dry, about 1½ cups cooked, if the bowl is the whole meal. For a burrito with beans and meat inside, ¼ cup dry is plenty.',
  },
];

export default function RicePerPersonPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="How much rice per person"
      eyebrow="Free · no sign-up"
      h1="How much rice per person"
      updated="2026-12-23"
      answerFirst
      metaDescription={DESCRIPTION}
      campaign="how-much-rice-per-person"
      quickAnswer={{
        q: 'How much rice should you cook per person?',
        a: '¼ cup of dry rice each as a side dish, ½ cup as a main. Dry long-grain rice cooks to a little over three times its volume, so that is about ¾ cup or 1½ cups on the plate.',
      }}
      tool={<PortionCalculator food="rice" title="Rice calculator" />}
      sections={[
        {
          h2: 'Rice for a crowd: 10 to 100 people',
          table: {
            caption: 'Dry long-grain white rice to buy, and what it makes',
            head: ['People', 'Side: dry', 'Side: cooked', 'Main: dry', 'Main: cooked'],
            wide: true,
            rows: guestRows('rice', 'long', (plan) => [`${cupsText(plan.dryCups)}, ${poundsText(plan.pounds)}`, cupsText(plan.cookedCups)]).map(([people, side, main]) => [people, ...side, ...main]),
          },
          body: ['Weigh the rice when you cook more than a few cups. Counting to 25 cups is where most mistakes happen, and a bag has its weight printed on it.'],
        },
        {
          h2: 'Dry cups to cooked cups, by type of rice',
          table: {
            caption: 'What one pound of dry rice gives',
            head: ['Rice', 'Dry cups in 1 lb', 'Cooked cups from 1 lb', '1 dry cup makes'],
            rows: [
              ['Long-grain white', '2⅓', '7½', '3¼ cups'],
              ['Short or medium-grain white', '2¼', '6¾', '3 cups'],
              ['Parboiled white', '2½', '7', '2¾ cups'],
              ['Long-grain brown', '2¼', '6½', '2⅞ cups'],
              ['Instant white', '4½', '7', '1½ cups'],
            ],
          },
          body: ['Instant rice is the odd one. It is already cooked and dried, so it only grows by half. If your bag says instant, allow ½ cup dry for a side. The calculator needs the same change: set the portion to 0.5.'],
          sources: [USDA_GRAINS],
        },
        {
          h2: 'Where the ¼ cup comes from',
          body: [
            'US food labels use 45 g of dry rice, or 140 g cooked, as the amount people usually eat at one time. A quarter cup of long-grain weighs about 49 g, so the kitchen rule and the label agree. Recipe site Live Eat Learn gives the same ¼ and ½ cup.',
            'Go lower when there is bread, potatoes or a second starch. Go higher for teenagers, or when the rice is the meal: fried rice, biryani, risotto.',
          ],
          sources: [FDA_AMOUNTS, LIVE_EAT_LEARN],
        },
        {
          h2: 'Cooking a big pot without mush',
          list: [
            'Know your pot. 25 people as a side need about 20 cups cooked, which is 5 quarts, so use an 8-quart pot or two smaller ones.',
            'Two pots are safer than one. The bottom of a deep pot overcooks before the top is done.',
            'A hotel pan in the oven, covered tightly with foil, cooks large amounts more evenly than a burner.',
            'Follow the water on the bag for the first batch and write down what worked. Big batches lose less steam, so they often need a little less.',
          ],
        },
        {
          h2: 'Worked example and cost: 25 guests, side dish',
          body: [
            '25 × ¼ cup is 6¼ cups of dry rice. Divide by 2⅓ cups to a pound: 2.7 lb, so buy 2¾ lb. It makes about 20 cups. At the US average of $1.12 a pound in November 2026, that is $3.08, or 12 cents a guest.',
            'Rice is so cheap that running out is the only expensive mistake. Making 10% more costs about 30 cents here.',
          ],
          sources: [fred('APU0000701312', 'long-grain white rice')],
          links: [
            { href: '/catering-pricing-calculator', label: 'Plan and price the whole catering menu' },
            { href: '/how-much-meat-per-person', label: 'How much meat to serve with it' },
          ],
        },
        {
          h2: 'Leftover rice: cool it fast',
          body: ['Cooked rice keeps heat in the middle of the pot, which is where bacteria grow. Spread it in shallow trays and get it into the fridge within 2 hours, or 1 hour if it is above 90°F outside. Eat it within 3 to 4 days and reheat it to 165°F.'],
          sources: [FSIS_LEFTOVERS],
        },
      ]}
      faqs={FAQS}
    />
  );
}
