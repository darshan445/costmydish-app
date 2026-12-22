import { CateringQuoteTemplate } from '@/components/CateringQuoteTemplate';
import { StartupCostCalculator } from '@/components/StartupCostCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';
import { startupSources } from '@/lib/startup-costs';

const PATH = '/how-to-start-a-catering-business';
const TITLE = 'How to Start a Catering Business: Costs and First Quote';
const DESCRIPTION =
  'What a small caterer needs to buy, which permits to ask about, and how to price a first event of 40 guests, with a cost calculator and a quote to print.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('how-to-start-a-catering-business') });

const FAQS = [
  {
    q: 'How much does it cost to start a catering business?',
    a: 'The example in the calculator is $9,200 before the first event, plus three months of running costs: $12,647 to have ready. It uses the low end of each range, a rented kitchen and a rented van. Buying a refrigerated van adds $15,000–45,000.',
  },
  {
    q: 'Can I run a catering business from home?',
    a: 'Usually not from your home kitchen. Cottage food laws are mostly for baked goods and other foods that are safe without a fridge, not for hot meals. Most new caterers rent a licensed kitchen by the hour. A few places license home kitchens for meals, so ask your county.',
  },
  {
    q: 'What licences does a caterer need?',
    a: 'It depends on the state, county and city. Expect a business licence, a food establishment or caterer’s permit from the health department, food safety training, and a separate licence to serve alcohol. Your local health department will tell you which apply.',
  },
  {
    q: 'Is a catering business profitable?',
    a: 'It can be, because you know the number of guests and the price before you buy the food. In the example each event leaves $780 after food, staff and delivery, and $1,149 a month goes on kitchen, insurance and phone. Two events a month cover that and leave $411; most of your own pay comes from the third on.',
  },
  {
    q: 'How do I find the first catering clients?',
    a: 'Start with people who feed groups again and again: offices, churches, schools, event halls. Offer one short menu at one price per person. One good lunch for 25 people is a better advert than a page of offers.',
  },
];

export default function CateringBusinessGuidePage() {
  return (
    <ToolArticle
      kind="guide"
      path={PATH}
      crumb="How to start a catering business"
      eyebrow="Guide with a cost calculator"
      h1="How to start a catering business"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="how-to-start-a-catering-business"
      quickAnswer={{
        q: 'What do you need to start a catering business?',
        a: 'A licensed kitchen, a health permit, insurance, a way to keep food hot or cold on the road, and one menu you can price per person. Rent the kitchen and the van at first. Starting that way costs about $9,200, plus a few months of running costs.',
      }}
      tool={<StartupCostCalculator kind="catering" />}
      sections={[
        {
          h2: 'How to start a catering business in 7 steps',
          items: [
            { h3: '1. Pick one kind of event', body: 'Office lunches, birthday buffets and weddings need different staff, tools and prices. Office lunches are the gentlest start: small, in the daytime, and they repeat.' },
            { h3: '2. Call the health department', body: 'Ask what a caterer needs, whether your menu changes the permit, and which kitchens nearby are already approved. This call decides your budget.' },
            { h3: '3. Rent a licensed kitchen', body: 'Shared kitchens rent by the hour or month. Churches, clubs and restaurants on their closing day sometimes rent theirs too. Get the hours, storage and cleaning rules in writing.' },
            { h3: '4. Register and insure the business', body: 'The SBA lists the federal and state licences by activity. Venues often ask for proof of liability insurance before they let you in.' },
            { h3: '5. Build a menu that travels', body: 'Test every dish after an hour in a hot box. Braises, rice and roast vegetables survive. Fried food mostly doesn’t.' },
            { h3: '6. Price per person', body: 'Work out the food per guest, then add the staff, disposables and delivery of that event. The next section shows one.' },
            { h3: '7. Quote, deposit, final number', body: 'Send a written quote with an end date, take a deposit to hold the day, and set a date for the final guest number.' },
          ],
          sources: [
            { href: 'https://www.sba.gov/business-guide/launch-your-business/apply-licenses-permits', label: 'SBA: licenses and permits' },
            { href: 'https://www.fda.gov/food/food-industry/how-start-food-business', label: 'FDA: how to start a food business' },
          ],
        },
        {
          h2: 'Catering startup costs, line by line',
          body: [
            'The ranges under the calculator’s fields come from ZenBusiness and the insurance figures are Insureon’s medians for caterers. Kitchen hire after the first month and the phone line are our examples.',
          ],
          table: {
            caption: 'What to rent first and what to buy',
            head: ['Item', 'Start with', 'Buy when'],
            rows: [
              ['Kitchen', 'Hourly or monthly hire', 'You use it most days'],
              ['Van', 'Hire per event, food in insulated carriers', 'Hire costs more than a loan payment'],
              ['Chafing dishes, carriers', 'Buy a small set', 'You hire the same extra pieces every month'],
              ['Tables, linen, china', 'Hire and put it on the quote', 'Rarely: storage and washing cost too'],
            ],
          },
          sources: startupSources('catering'),
        },
        {
          h2: 'Pricing your first event: 40 guests',
          formula: 'Price per person = (food + disposables) ÷ target food cost % + staff and delivery ÷ guests',
          table: {
            caption: 'A buffet lunch for 40 (example prices)',
            head: ['Line', 'How', 'Amount'],
            rows: [
              ['Food and disposables', '$9.00 + $1.50 a guest', '$10.50'],
              ['Food price at a 35% target', '$10.50 ÷ 0.35', '$30.00'],
              ['Staff', '2 people × 6 hours × $20 = $240', '$6.00 a guest'],
              ['Delivery and rentals', '$90', '$2.25 a guest'],
              ['Price per person', '$30.00 + $6.00 + $2.25', '$38.25'],
              ['Quote', '40 × $38.25', '$1,530'],
            ],
          },
          body: [
            'The event itself costs $750: $420 of food and disposables, $240 of staff and $90 of delivery. The $780 left pays for the kitchen, insurance, shopping, planning and you. That is why a quote that only “covers the food” loses money.',
          ],
          links: [
            { href: '/catering-pricing-calculator', label: 'Work out portions and the price for your own guest count' },
            { href: '/how-much-meat-per-person', label: 'How much meat to buy per person' },
          ],
        },
        {
          h2: 'Catering quote template',
          body: ['The first button prints an empty quote with room for the event, menu, deposit and signature. The second is the 40-guest example. To fill one in on screen, open the quote and invoice tool.'],
          node: <CateringQuoteTemplate />,
          link: { href: '/catering-invoice-template', label: 'Fill in a quote or invoice online' },
        },
        {
          h2: 'Mistakes that cost new caterers money',
          list: [
            'Quoting before you know the venue. Stairs, no kitchen and a long drive are hours of staff time.',
            'No date for the final guest number. You pay for the food of people who don’t come.',
            'Forgetting the shopping and washing-up. For a 4-hour party, count the whole day.',
            'Taking a wedding as the first job. One mistake is expensive, and it takes your best Saturday.',
            'Leaving food out. Hot food stays at 140°F or above, and leftovers go in a fridge within 2 hours, or 1 hour above 90°F.',
          ],
          sources: [{ href: 'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/leftovers-and-food-safety', label: 'USDA FSIS: leftovers and food safety' }],
        },
      ]}
      faqs={FAQS}
    />
  );
}
