import { StartupCostCalculator } from '@/components/StartupCostCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';
import { startupSources } from '@/lib/startup-costs';

const PATH = '/how-to-start-a-food-truck';
const TITLE = 'How to Start a Food Truck: Costs, Permits, Break-Even';
const DESCRIPTION =
  'Food truck startup costs with sources, the permits to ask about, and the number of plates a day that pays for the truck. Type your own numbers.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('how-to-start-a-food-truck') });

const SQUARE = { href: 'https://squareup.com/us/en/the-bottom-line/operating-your-business/food-truck-cost', label: 'Square: food truck cost' };
const TEXAS = { href: 'https://www.dshs.texas.gov/retail-food-establishments/mobile-food-vendors', label: 'Texas DSHS: mobile food vendors' };
const SONOMA = { href: 'https://sonomacounty.gov/health-and-human-services/health-services/divisions/public-health/environmental-health/programs-and-services/food-safety-program/mobile-food-facilities/trucks-and-trailers', label: 'Sonoma County, California: trucks and trailers' };

const FAQS = [
  {
    q: 'How much does it cost to start a food truck?',
    a: 'Our example with a used, fitted-out truck is $68,500, or about $80,000 with three months of running costs. The truck is most of it: Square gives $40,000–150,000, with used ones at $40,000–80,000 and new made-to-order ones at $75,000–150,000.',
  },
  {
    q: 'Can I start a food truck with no money?',
    a: 'Not really, but you can start smaller. Square puts renting a truck at $2,000–3,000 a month for six months or more. A cart, a trailer or a tent at a market costs less than a truck and tests the same menu.',
  },
  {
    q: 'What permits does a food truck need?',
    a: 'Usually a business licence, a health permit for the truck, food safety training, a fire check if you cook with gas, and an agreement with a commissary kitchen. Cities add rules about where you may park. Your county health department has the exact list.',
  },
  {
    q: 'What is a commissary?',
    a: 'A licensed kitchen where a truck is parked, cleaned and restocked. Many counties require one because a truck is too small to store and wash everything. Get a written agreement: the health department may ask to see it.',
  },
  {
    q: 'How many plates a day does a food truck need to sell?',
    a: 'Divide your monthly fixed costs by what one plate leaves. In our example $3,746 ÷ $8.50 is 441 plates a month, or 23 a day over 20 days, before the owner is paid and before any loan.',
  },
];

export default function FoodTruckGuidePage() {
  return (
    <ToolArticle
      kind="guide"
      path={PATH}
      crumb="How to start a food truck"
      eyebrow="Guide with a cost calculator"
      h1="How to start a food truck"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="how-to-start-a-food-truck"
      quickAnswer={{
        q: 'How do you start a food truck?',
        a: 'Call your county health department before you look at trucks, because it decides what the truck must have. Then test a short menu, find a commissary, buy or rent the truck, pass the inspection and book your spots. Plan about $68,500 with a used truck, and more if you buy new.',
      }}
      tool={<StartupCostCalculator kind="food-truck" />}
      sections={[
        {
          h2: 'Starting a food truck: what to do in which order',
          items: [
            { h3: '1. Get the rules in writing', body: 'Ask the health department for its mobile food checklist. Sinks, water tanks, hood and floor plan are on it. A cheap truck from another state can fail here.' },
            { h3: '2. Test the menu without a truck', body: 'Sell the food at a market stall or a friend’s event. Time how long one plate takes. If it is over a couple of minutes, the lunch line will walk away.' },
            { h3: '3. Find a commissary and three regular spots', body: 'Do this before the truck. A brewery, an office park and a weekly market give you a week. Ask each for its fee and what sells there.' },
            { h3: '4. Buy, rent or convert', body: 'Have a mechanic look at the engine and a gas fitter at the kitchen. Send the plan to the health department before you pay for changes.' },
            { h3: '5. Register, insure, train', body: 'You need vehicle insurance for business use as well as liability. An EIN is free from the IRS.' },
            { h3: '6. Pass the inspection', body: 'Turn up with everything running: hot water, fridges at temperature, extinguishers in date, commissary letter in hand.' },
            { h3: '7. Open with five dishes', body: 'Fewer dishes mean a shorter line and less waste. Look at the price of each after two weeks, and change it before customers get used to it.' },
          ],
        },
        {
          h2: 'How much does it cost to start a food truck?',
          body: [
            'The calculator holds the full list. These are the lines that move the total most:',
          ],
          table: {
            caption: 'Food truck startup costs from two sources',
            head: ['Cost', 'Range', 'What moves it'],
            rows: [
              ['Truck, used', '$40,000–80,000', 'Age, engine, whether the kitchen passes'],
              ['Truck, new', '$75,000–150,000', 'Size and equipment'],
              ['Permits and licences', '$1,864–28,276', 'The city. This includes yearly compliance'],
              ['Paint or wrap', '$2,500–8,000', 'Full wrap or a painted logo'],
              ['Fuel and repairs', '$500–1,000 a month', 'Distance and generator hours'],
            ],
          },
          sources: startupSources('food-truck'),
        },
        {
          h2: 'Food truck permits: the same truck, very different bills',
          body: [
            'Square quotes the U.S. Chamber of Commerce’s Food Truck Index: $28,276 on average to start and stay compliant for a year. Permit fees alone were $590 in Indianapolis, $6,211 in Seattle and $17,066 in Boston.',
            'Two examples of what an office asks for. Texas moved to one state licence on 1 July 2026: a truck that cooks pays an $876 application fee and a $500 inspection fee. Sonoma County in California wants plans checked before you build, a state insignia on the truck, a commissary, and an agreement for a restroom if you park for more than an hour.',
          ],
          sources: [SQUARE, TEXAS, SONOMA],
          link: { href: '/how-to-start-a-catering-business', label: 'Private events need fewer spots and permits: how to start in catering' },
        },
        {
          h2: 'Your first price and the break-even day',
          formula: ['Price = plate cost ÷ target food cost %', 'Plates to break even = monthly fixed costs ÷ (price − plate cost)'],
          table: {
            caption: 'A plate of three tacos (example prices)',
            head: ['Step', 'Sum', 'Result'],
            rows: [
              ['Food and packaging', '$3.15 + $0.35', '$3.50'],
              ['Price at a 30% target', '$3.50 ÷ 0.30 = $11.67', '$12'],
              ['Left per plate', '$12 − $3.50', '$8.50'],
              ['Fixed costs a month', 'Insurance, fuel, commissary, one helper', '$3,746'],
              ['Break-even', '$3,746 ÷ $8.50', '441 plates a month'],
              ['On 20 selling days', '441 ÷ 20', '23 plates a day'],
            ],
          },
          body: [
            'At 50 plates a day the truck leaves $4,754 a month. That has to pay you, the tax and any loan, so the 15 months in the calculator are the best case. Rainy days count as days with no plates: plan on fewer selling days than the calendar shows.',
            'Card fees and a spot that takes a share of sales belong in the plate cost. A 10% share is $1.20 on a $12 plate and moves the break-even to 514 plates.',
          ],
          sources: [{ href: 'https://www.sba.gov/business-guide/plan-your-business/calculate-your-startup-costs', label: 'SBA: startup costs and break-even' }],
          links: [
            { href: '/food-truck-menu-pricing', label: 'Price a whole food truck menu' },
            { href: '/food-cost-calculator', label: 'Work out the plate cost' },
          ],
        },
        {
          h2: 'Buy, rent or start with a trailer?',
          table: {
            caption: 'Three ways in',
            head: ['Way', 'Good', 'Watch out for'],
            rows: [
              ['Rent a truck', 'Small deposit, quick start, an exit if it doesn’t work', '$2,000–3,000 a month is up to 353 plates at $8.50 each'],
              ['Used truck', 'You own something you can sell again', 'Repairs, and equipment that fails your county’s check'],
              ['Trailer', 'No engine to break; tow it with your own car', 'Slower to move and park; needs the same permits'],
            ],
          },
          sources: [SQUARE],
        },
      ]}
      faqs={FAQS}
    />
  );
}
