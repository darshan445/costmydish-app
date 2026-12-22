import { StartupCostCalculator } from '@/components/StartupCostCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';
import { startupSources } from '@/lib/startup-costs';

const PATH = '/how-to-start-a-home-bakery';
const TITLE = 'How to Start a Home Bakery: Costs, Rules and Prices';
const DESCRIPTION =
  'Check your state’s cottage food rules, add up what you need to buy, price your first dozen and see how many orders cover the costs. Free calculator inside.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('how-to-start-a-home-bakery') });

const FDA = { href: 'https://www.fda.gov/food/food-industry/how-start-food-business', label: 'FDA: how to start a food business' };
const TEXAS = { href: 'https://www.dshs.texas.gov/retail-food-establishments/texas-cottage-food-production', label: 'Texas DSHS: cottage food production' };
const FLORIDA = { href: 'https://ask.ifas.ufl.edu/publication/FS425', label: 'University of Florida IFAS: cottage food law' };
const CALIFORNIA = { href: 'https://www.cdph.ca.gov/Programs/CEH/DFDCS/CDPH%20Document%20Library/FDB/FoodSafetyProgram/CottageFood/CFOAdjustedGrossAnnualSalesLimit2026.pdf', label: 'California CDPH: 2026 cottage food sales limits' };

const FAQS = [
  {
    q: 'Can I start a baking business from home legally?',
    a: 'In most cases yes, under your state’s cottage food law. The state decides which foods you may sell, where, how much a year, and whether you need a permit, a course or an inspection. Search for your state’s name with “cottage food” and read the page of the health or agriculture department, not a blog.',
  },
  {
    q: 'How much does it cost to start a home bakery?',
    a: 'The example on this page comes to $2,400 before the first sale, for someone whose oven is good enough. With a mixer already on the counter it is $1,900. A new oven can add $2,000–5,000 by itself.',
  },
  {
    q: 'Do I need an LLC to be a cottage baker?',
    a: 'Cottage food rules are about food, not about the kind of company. Many one-person businesses start as sole proprietors. An LLC is a separate choice about liability and tax, so ask an accountant or your state’s small business office. An EIN from the IRS is free if you need one.',
  },
  {
    q: 'What is the difference between a cottage bakery, a home bakery and a micro bakery?',
    a: 'A home bakery is any bakery run from a home kitchen. A cottage bakery is one that works under a state’s cottage food law. A micro bakery is a very small bakery, often for bread, with one or two people: it can be in a home, a garage or a rented kitchen, and the last two usually need a food permit.',
  },
  {
    q: 'What sells best from a home bakery?',
    a: 'We don’t have sales figures that would answer this honestly. Start with what your state allows, what you already bake well, and what still leaves money after your time: work out the price of three items before you print a menu.',
  },
  {
    q: 'Do I need insurance to bake from home?',
    a: 'Your state may not ask for it, but markets and shops often do, and a home policy may not cover a business. Insureon reports a median of $39 a month for general liability among the bakeries it insures.',
  },
];

export default function HomeBakeryGuidePage() {
  return (
    <ToolArticle
      kind="guide"
      path={PATH}
      crumb="How to start a home bakery"
      eyebrow="Guide with a cost calculator"
      h1="How to start a home bakery"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="how-to-start-a-home-bakery"
      quickAnswer={{
        q: 'How do you start a baking business from home?',
        a: 'Read your state’s cottage food law first: it decides what you can sell and where. Then pick three to five items, work out what each one costs with your time in it, register if your state asks, label every pack and take your first orders with a deposit. A careful start costs about $2,400 if your oven is good enough.',
      }}
      tool={<StartupCostCalculator kind="home-bakery" />}
      sections={[
        {
          h2: 'How to start a baking business from home in 8 steps',
          items: [
            { h3: '1. Read your state’s cottage food page', body: 'Look for five things: allowed foods, where you may sell, the yearly sales limit, the course or permit, and the label. Cream fillings, custard and cheesecake are the usual problem, because they need a fridge.' },
            { h3: '2. Check your address', body: 'City zoning, a lease or a homeowners’ association can say no even when the state says yes. Ask before you buy a mixer.' },
            { h3: '3. Choose three to five items', body: 'Pick bakes that share ingredients and boxes. A short menu means less waste, fewer labels and faster work.' },
            { h3: '4. Cost each one', body: 'Weigh the recipe, add the box and the label, then add your time. Do this before you tell anyone a price.' },
            { h3: '5. Register and get insured', body: 'Follow your state’s list. You may need a business name, a sales tax number or a local licence. An EIN is free from the IRS, so never pay a website for one.' },
            { h3: '6. Make a label that follows the rules', body: 'Most states want your name or number, the ingredients by weight, the allergens and a sentence saying the food was made at home. Copy the wording from the state’s own page.' },
            { h3: '7. Take orders in writing', body: 'Use one form for every order: date, size, flavours, allergies, price, deposit. It prevents most arguments.' },
            { h3: '8. Look at the numbers after a month', body: 'Which item left the most money per hour? Raise a price or drop an item now, while your menu is small.' },
          ],
          links: [
            { href: '/bakery-order-form', label: 'Free bakery order form' },
            { href: '/food-label-maker', label: 'Make an ingredient and allergen label' },
          ],
        },
        {
          h2: 'Cottage baker rules: how much states differ',
          body: [
            'The FDA does not register a private home as a food facility, and leaves home food businesses to state and local rules. Those rules are far apart. Three large states show how much:',
          ],
          table: {
            caption: 'Three cottage food laws, read in December 2026',
            head: ['State', 'Yearly sales limit', 'Permit or course'],
            rows: [
              ['Texas', '$150,000', 'No permit to sell direct. A food handler course is required. Foods that need a fridge: register with the state'],
              ['Florida', '$250,000', 'No state permit or routine inspection. Direct sales only, no wholesale'],
              ['California', '$88,878 (Class A) or $177,756 (Class B)', 'Class A registers and sells direct. Class B has a permit and can also sell through shops'],
            ],
          },
          list: [
            'Limits and food lists change, so check the date on the state’s page.',
            'If you want to sell what your state doesn’t allow, renting a licensed kitchen by the hour is the usual way round it.',
          ],
          sources: [FDA, TEXAS, FLORIDA, CALIFORNIA],
        },
        {
          h2: 'What a home bakery business costs to start',
          body: [
            'The calculator above starts with an oven you already own, a new mixer and the low end of the ranges we could find. Type 0 for anything you have. The permit, power and phone lines are our own examples, because we found no figure worth citing.',
            'A shop is another scale. ZenBusiness lists $2,000–5,000 for small tools and $3,000–8,000 for ingredients alone, before rent and ovens. It also says a home cottage operation costs much less.',
          ],
          sources: [...startupSources('home-bakery'), { href: 'https://www.zenbusiness.com/start-a-business/food-service/bakery/', label: 'ZenBusiness: bakery' }],
        },
        {
          h2: 'Your first price: a dozen cookies',
          formula: 'Price = (ingredients + packaging + time + overheads) + profit',
          table: {
            caption: 'One dozen decorated cookies (example prices)',
            head: ['Cost', 'How', 'Amount'],
            rows: [
              ['Ingredients', 'From the recipe', '$4.80'],
              ['Box and label', 'One of each', '$1.20'],
              ['Your time', '45 minutes at $18 an hour', '$13.50'],
              ['Overheads', 'A share of power, insurance and fees', '$1.00'],
              ['Full cost', '', '$20.50'],
              ['Price with 20% profit on top', '$20.50 × 1.20 = $24.60', '$25'],
            ],
          },
          body: [
            'Ingredients are only 19% of that price. People who multiply ingredients by three would charge $14.40 and earn about $11 an hour before overheads. For small, slow bakes the time is the price.',
            'With $99 a month of running costs, a $25 price and $19.50 of ingredients, box and pay per dozen, 18 dozens a month cover the running costs. Your own pay is already inside the $19.50.',
          ],
          links: [
            { href: '/bakery-pricing-calculator', label: 'Price your own bakes, time and boxes included' },
            { href: '/how-to-price-cakes', label: 'How to price custom cakes' },
          ],
        },
        {
          h2: 'How to start a cottage bakery at a farmers market',
          list: [
            'Ask the market manager for the stall fee, the insurance they want and how many bakers they already have.',
            'Work out the stall fee per item: $30 for the day and 60 items sold is 50 cents on each one.',
            'Bake for the number you expect to sell, not the number that fits the table. Every unsold loaf is paid for by the others.',
            'Put prices on everything, and one clear sign with your name and how to order in the week.',
            'Write down what sold out and at what time. After four markets you have a baking plan.',
          ],
        },
        {
          h2: 'How to start a micro bakery for bread',
          body: [
            'Bread is cheap in ingredients and heavy on time and oven space, so the oven decides the business. Count the loaves that fit in one bake, the bakes in a morning, and you have your weekly limit.',
            'An example: 6 loaves a bake and 4 bakes is 24 loaves. At $9 a loaf with $1.60 of flour, power and bag, that leaves $177.60 for one bake day. If the day takes 9 hours, it pays $19.73 an hour before tax. Preorders help more than a new recipe, because you never bake a loaf without a buyer.',
          ],
          link: { href: '/pizza-dough-calculator', label: 'Scale bread and sourdough dough, with the cost per loaf' },
        },
      ]}
      faqs={FAQS}
    />
  );
}
