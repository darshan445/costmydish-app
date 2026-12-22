import { PortionCalculator } from '@/components/PortionCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { ALMANAC, BBQ_BRISKET, FSIS_LEFTOVERS, USDA_MEATS } from '@/lib/food-sources';
import { ogImageUrl } from '@/lib/og-pages';
import { guestRows, poundsText } from '@/lib/portions';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/how-much-brisket-per-person';
const TITLE = 'How Much Brisket per Person? Raw Weight to Buy';
const DESCRIPTION =
  'Buy 1 lb of raw brisket per person to serve ½ lb, or ⅔ lb with plenty of sides. Find how many whole briskets you need for 10 to 100 guests, and the cost.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('how-much-brisket-per-person') });

const FAQS = [
  {
    q: 'How many people does a 12 lb brisket feed?',
    a: 'It gives about 6 lb to slice. That is 12 people at ½ lb, 18 at ⅓ lb, or 24 when it is one of several meats.',
  },
  {
    q: 'How much brisket do I need for 20 people?',
    a: '20 lb raw if brisket is the main event, which is two smaller briskets. With good sides 13½ lb is enough, so one large packer does it.',
  },
  {
    q: 'How much brisket for sandwiches?',
    a: '4 oz cooked per sandwich, so ½ lb raw. A 13 lb packer fills about 26 sandwiches.',
  },
  {
    q: 'Does brisket really lose half its weight?',
    a: 'Close to it. Smoked BBQ Source reports 30–40% shrinkage from cooking and rounds to 50% to cover trimming. USDA counts 46% for cooked brisket when only the lean is served. A flat that is already trimmed loses much less.',
  },
  {
    q: 'Should I buy one big brisket or two small ones?',
    a: 'Two small ones cook faster and give more burnt ends and bark. One big one is less work to trim. For more than about 25 people you need two in any case.',
  },
];

export default function BrisketPerPersonPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="How much brisket per person"
      eyebrow="Free · no sign-up"
      h1="How much brisket per person"
      updated="2026-12-23"
      answerFirst
      metaDescription={DESCRIPTION}
      campaign="how-much-brisket-per-person"
      quickAnswer={{
        q: 'How much brisket do you need per person?',
        a: 'Plan ½ lb of cooked brisket each when it is the star, or ⅓ lb with several sides. A whole brisket loses about half its weight to trimming and smoking, so buy 1 lb or ⅔ lb raw per person.',
      }}
      tool={<PortionCalculator food="brisket" title="Brisket calculator" />}
      sections={[
        {
          h2: 'From the butcher’s paper to the cutting board',
          body: ['Follow one 13 lb packer. You trim off the hard fat, the smoker drives out water, and the rest of the fat melts. The exact split depends on the animal, your knife and your fire, so treat the steps as an illustration and the last line as the plan.'],
          table: {
            caption: 'Where a 13 lb brisket goes (illustration)',
            head: ['Step', 'Lost', 'Left'],
            rows: [
              ['Bought', '—', '13 lb'],
              ['Trimmed to ¼ inch of fat', 'about 2½ lb', '10½ lb'],
              ['Smoked and rested', 'about 4 lb', '6½ lb'],
              ['Ready to slice', '', '6½ lb = 13 half-pound plates'],
            ],
          },
          sources: [BBQ_BRISKET],
        },
        {
          h2: 'Brisket for 10 to 100 guests',
          table: {
            caption: 'Raw whole brisket to buy, and packers of 13 lb',
            head: ['Guests', 'With other meats', 'Main with sides', 'The star', 'Packers for the star'],
            wide: true,
            rows: guestRows('brisket', 'packer', (plan) => plan.pounds).map(([guests, light, main, big]) => [guests, poundsText(light), poundsText(main), poundsText(big), String(Math.ceil(big / 13 - 1e-9))]),
          },
          body: ['A packer usually weighs 12 to 15 lb. If yours is lighter or heavier, change “Weight of one brisket” in the calculator.'],
          sources: [BBQ_BRISKET],
        },
        {
          h2: 'Packer, flat or corned: the cut changes the shopping list',
          table: {
            caption: 'Raw weight for 10 people at ⅓ lb cooked each',
            head: ['Cut', 'Left after cooking', 'Buy'],
            rows: [
              ['Whole packer', 'about 50%', poundsText(3.333 / 0.5)],
              ['Whole, lean slices only', '46%', poundsText(3.333 / 0.46)],
              ['Well-trimmed flat', '69%', poundsText(3.333 / 0.69)],
              ['Corned beef brisket', '70%', poundsText(3.333 / 0.7)],
            ],
          },
          body: ['The flat costs more a pound and wastes less. Compare the price of a cooked pound: $6 for a packer at 50% is $12 cooked, and $8.50 for a trimmed flat at 69% is $12.32. The two are closer than the tickets suggest.'],
          sources: [USDA_MEATS],
        },
        {
          h2: 'Guides don’t agree, and here is why',
          body: [
            'The Old Farmer’s Almanac says ½ to ¾ lb raw per person. Smoked BBQ Source says 1 lb raw when brisket is the main dish. Both are right for different tables: the first is a family meal with sides, the second a barbecue where people came for the brisket.',
            'Pick by the event. Lunch, children and heavy sides such as mac and cheese point to the lower number. An evening with a self-service tray points to the higher one.',
          ],
          sources: [ALMANAC, BBQ_BRISKET],
        },
        {
          h2: 'What brisket for 20 costs per plate',
          body: ['20 guests at ½ lb need 10 lb cooked and 20 lb raw. At an example price of $6 a pound that is $120, or $6 a plate before wood, rub, sides and a night of your time. At a 35% food cost, the meat alone puts a plate at about $17.'],
          links: [
            { href: '/food-cost-calculator', label: 'Work out the food cost of the whole plate' },
            { href: '/how-much-meat-per-person', label: 'Other meats, raw and cooked' },
          ],
        },
        {
          h2: 'Holding and keeping brisket',
          list: [
            'Finish early. A wrapped brisket holds for hours in a dry cooler lined with towels, but late brisket can’t be hurried.',
            'Keep it above 140°F until you serve, and check with a probe.',
            'Slice only what you need. Whole pieces stay moist, and slices dry in minutes.',
            'Chill leftovers within 2 hours. They keep 3 to 4 days in the fridge and 3 to 4 months in the freezer.',
          ],
          sources: [FSIS_LEFTOVERS],
        },
      ]}
      faqs={FAQS}
    />
  );
}
