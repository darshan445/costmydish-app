import { PortionCalculator } from '@/components/PortionCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { ALMANAC, BBQ_MEAT, fred, FSIS_LEFTOVERS, USDA_MEATS } from '@/lib/food-sources';
import { ogImageUrl } from '@/lib/og-pages';
import { guestRows, poundsText } from '@/lib/portions';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/how-much-meat-per-person';
const TITLE = 'How Much Meat per Person? Raw and Cooked Weights';
const DESCRIPTION =
  'Serve about ⅓ lb of cooked meat per person, ½ lb for big eaters. See the raw weight to buy for beef, chicken, pork and turkey, for 10 to 100 guests.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('how-much-meat-per-person') });

const FAQS = [
  {
    q: 'How much chicken per person?',
    a: 'About ½ lb of raw boneless chicken each, which cooks down to ⅓ lb. With the bone in, buy ¾ lb of thighs a person. From whole chickens, plan ¾ lb a person, so a 4 lb bird feeds five.',
  },
  {
    q: 'How much meat per person for tacos?',
    a: '4 oz cooked, enough for two or three tacos. With 80% lean ground beef that is about 5½ oz raw, or 3½ lb for ten people.',
  },
  {
    q: 'How much meat do I need for 50 people?',
    a: 'About 17 lb cooked for a main with sides. That is 23 lb of raw ground beef, 24 lb of boneless chicken or 28 lb of boneless pork shoulder.',
  },
  {
    q: 'How much meat per person when there are two or three meats?',
    a: 'Keep the total close to ⅓ to ½ lb cooked and split it. With two meats, 4 oz of each is generous, because most people take some of both.',
  },
  {
    q: 'How much do children eat?',
    a: 'Count a child under 12 as half an adult. The calculator does this for you.',
  },
];

const cut = (kind) => guestRows('meat', kind, (plan) => poundsText(plan.pounds)).map((row) => row[2]);
const [ground, chicken, thighs, pork] = ['ground', 'breast', 'thigh', 'shoulder'].map(cut);
const counts = guestRows('meat', 'ground', (plan) => poundsText(plan.cookedPounds)).map((row) => [row[0], row[2]]);

export default function MeatPerPersonPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="How much meat per person"
      eyebrow="Free · no sign-up"
      h1="How much meat per person"
      updated="2026-12-23"
      answerFirst
      metaDescription={DESCRIPTION}
      campaign="how-much-meat-per-person"
      quickAnswer={{
        q: 'How much meat should you plan per person?',
        a: 'About ⅓ lb cooked for a main with sides, ¼ lb for sandwiches, tacos or two meats, and ½ lb for big eaters. Meat shrinks, so buy about ½ lb raw per person without bones and ¾ lb with bones.',
      }}
      tool={<PortionCalculator food="meat" title="Meat calculator" />}
      sections={[
        {
          h2: 'Raw to cooked: what is left after cooking',
          body: ['Meat loses water and fat in the heat, and bones don’t get eaten. This table is why “half a pound each” can mean two very different dinners.'],
          table: {
            caption: 'Cooked meat from 1 lb bought',
            head: ['Cut', 'Left to serve', 'Buy for ⅓ lb cooked'],
            rows: [
              ['Ground beef, 80% lean', '74%', '7¼ oz'],
              ['Chicken, boneless', '70%', '7¾ oz'],
              ['Pork shoulder, boneless', '60%', '9 oz'],
              ['Pork loin roast, boneless', '58%', '9¼ oz'],
              ['Whole turkey', '53%', '10 oz'],
              ['Pork loin chops, bone in', '45%', '12 oz'],
              ['Whole chicken', '44%', '12¼ oz'],
              ['Chicken thighs, bone in, meat only', '43%', '12½ oz'],
            ],
          },
          sources: [USDA_MEATS],
        },
        {
          h2: 'Meat for a crowd: raw pounds for 10 to 100 guests',
          table: {
            caption: 'Main course with sides, ⅓ lb cooked each',
            head: ['Guests', 'Cooked', 'Ground beef', 'Boneless chicken', 'Bone-in thighs', 'Boneless pork shoulder'],
            wide: true,
            rows: counts.map(([guests, cooked], index) => [guests, cooked, ground[index], chicken[index], thighs[index], pork[index]]),
          },
          links: [
            { href: '/how-much-brisket-per-person', label: 'Smoking a brisket? It loses about half: see its own page' },
            { href: '/how-much-pulled-pork-per-person', label: 'Pulled pork by the sandwich or the plate' },
          ],
        },
        {
          h2: 'How much chicken per person, by cut',
          list: [
            'Boneless breasts or thighs: ½ lb raw each. One large breast is often 10 to 12 oz, so it can feed more than one person when sliced.',
            'Bone-in thighs: two each if they are 6 oz, about ¾ lb.',
            'Drumsticks: three each for a main. Children take one or two.',
            'Wings: the Almanac counts ½ lb, or 4 to 6 pieces. As the only food at a party people eat more.',
            'Whole birds: ¾ lb raw each. Two 4 lb birds feed ten with good sides.',
          ],
          sources: [ALMANAC, USDA_MEATS],
        },
        {
          h2: 'When to buy more, and when less',
          items: [
            { h3: 'More', body: 'Dinner instead of lunch, a buffet people serve themselves from, few sides, a crowd of adults who came for the meat. Add 10 to 15%.' },
            { h3: 'Less', body: 'Three or more filling sides, appetizers before the meal, many children, a sliced roast served by you instead of a self-service tray.' },
            { h3: 'The same', body: 'A longer party. People come back for snacks and dessert, and rarely for a second main.' },
          ],
          sources: [BBQ_MEAT, ALMANAC],
        },
        {
          h2: 'Worked example: burgers and chicken for 40',
          body: [
            '40 adults, two meats, 4 oz cooked of each. Ground beef: 40 × 4 oz is 10 lb cooked, ÷ 0.74 is 13.5 lb raw, or forty 5.4 oz patties. Boneless chicken: 10 lb ÷ 0.70 is 14.3 lb, so buy 14.5 lb.',
            'At US average prices for November 2026 that is $91 of beef at $6.76 and $58 of chicken at $4.02: $149, or $3.74 a guest. Swapping the beef for chicken would save about $33.',
          ],
          sources: [fred('APU0000703112', 'ground beef'), fred('APU0000FF1101', 'boneless chicken breast')],
          link: { href: '/catering-pricing-calculator', label: 'Turn it into a price per person with staff and sides' },
        },
        {
          h2: 'Cook it through and chill it in time',
          body: ['Use a thermometer: 145°F and a 3-minute rest for whole cuts of beef and pork, 160°F for ground meat, 165°F for all poultry. Keep it above 140°F on the buffet, put leftovers in the fridge within 2 hours, and eat them in 3 to 4 days.'],
          sources: [FSIS_LEFTOVERS],
        },
      ]}
      faqs={FAQS}
    />
  );
}
