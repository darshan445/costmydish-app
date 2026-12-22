import { RestaurantProfitCalculator } from '@/components/RestaurantProfitCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/restaurant-profit-calculator';
const TITLE = 'Restaurant Profit Calculator: Margin and Prime Cost';
const DESCRIPTION =
  'Turn sales, stock, wages and rent into a one-page profit and loss. See what you keep, your labour share and the sales you need each month to break even.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'What is the average restaurant profit margin?',
    a: 'The National Restaurant Association reports 2024 medians for full-service restaurants of 4.3% before tax with sales of $2 million or more, and 1.1% for smaller ones. Restaurant365 puts most restaurants between 3% and 9%, depending on the type.',
  },
  {
    q: 'What is a good prime cost for a restaurant?',
    a: '7shifts puts typical prime cost at 55–65% of sales: lower for quick service, higher for full service. Above 65%, little is left for rent, power and profit.',
  },
  {
    q: 'What percentage should labor cost be in a restaurant?',
    a: 'ChowNow gives 20–30% of revenue on average, up to 30–35% for fine dining. Look at it together with food cost: a kitchen that buys prepared food has lower labour and higher food cost.',
  },
  {
    q: 'How do I calculate break-even sales for a restaurant?',
    a: 'Divide fixed costs by the share of each sale left after variable costs. With $35,700 of fixed costs and 33% variable costs, 35,700 ÷ 0.67 = $53,284 of sales a month.',
  },
  {
    q: 'Should I pay myself in the labour cost?',
    a: 'Yes. Put in what you would pay someone else to do your job. Without it, a profit may only be your unpaid wages.',
  },
];

export default function RestaurantProfitCalculatorPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Restaurant profit calculator"
      eyebrow="Free · no sign-up"
      h1="Restaurant profit calculator: margin, prime cost and break-even"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="restaurant-profit-calculator"
      quickAnswer={{
        q: 'How do you calculate restaurant profit?',
        a: 'Restaurant profit = sales − cost of goods sold − labour − rent and other costs. Divide it by sales for the restaurant profit margin. On $60,000 of monthly sales with $55,500 of costs, profit is $4,500, or 7.5%.',
      }}
      tool={<RestaurantProfitCalculator />}
      sections={[
        {
          h2: 'Break even calculator: the sales you need',
          formula: ['Break-even sales = fixed costs ÷ (1 − variable costs ÷ sales)'],
          body: [
            'The break even calculator is the first number in the result box. In the example month, food and card fees take 33% of each sale, so 67% is left to pay $35,700 of fixed costs: 35,700 ÷ 0.67 = $53,284.',
            'Fixed costs stay the same on a quiet day: rent, insurance, salaries. Variable costs move with sales: food, card fees, delivery commission. This restaurant break even calculator treats all labour as fixed unless you enter the share that changes, which is the careful choice.',
            'Divide the monthly number by your opening days for a daily target. $53,284 over 26 days is about $2,050 a day. The tool shows this for a kitchen open 6 days a week.',
          ],
        },
        {
          h2: 'Restaurant profit and loss statement: a worked month',
          table: {
            caption: 'The example in the calculator',
            head: ['Line', 'Amount', '% of sales'],
            rows: [
              ['Sales', '$60,000', '100%'],
              ['Cost of goods sold', '$18,000', '30%'],
              ['Labour', '$19,200', '32%'],
              ['Rent', '$4,800', '8%'],
              ['Utilities', '$2,100', '3.5%'],
              ['Other fixed costs', '$9,600', '16%'],
              ['Card fees and commission', '$1,800', '3%'],
              ['Profit before tax', '$4,500', '7.5%'],
            ],
          },
          body: ['Read the restaurant cost breakdown from the top: food first, then people, then the building. The first two are the ones you can change this week. The tool prints the same page with your numbers.'],
        },
        {
          h2: 'Cost of goods sold calculator: restaurant COGS from stock',
          formula: ['Cost of goods sold = opening stock + purchases − closing stock'],
          body: [
            'With $6,000 of stock at the start, $18,500 bought and $6,500 left, restaurant COGS is $18,000. Purchases alone would say $18,500, because some of what you bought is still on the shelf.',
            'To use the tool as a COGS calculator only, fill in sales and the three stock boxes, and set the rest to 0.',
          ],
          link: { href: '/restaurant-inventory-template', label: 'Count your stock with the free Excel sheet' },
        },
        {
          h2: 'Prime cost formula',
          formula: ['Prime cost = cost of goods sold + labour', 'Prime cost % = prime cost ÷ sales × 100'],
          body: [
            'In the example, $18,000 + $19,200 = $37,200, and 37,200 ÷ 60,000 = 62%. Many owners check restaurant prime cost every week, because a monthly statement arrives too late to act on.',
          ],
          table: {
            caption: 'Prime cost restaurant benchmarks from 7shifts, by type',
            head: ['Type', 'Prime cost, % of sales'],
            rows: [['Quick service', '55–60%'], ['Fast casual', '58–63%'], ['Full service', '60–65%'], ['Fine dining', 'Sometimes above 65%']],
          },
          sources: [{ href: 'https://7shifts.com/blog/restaurant-prime-cost-guide/', label: '7shifts: restaurant prime cost guide' }],
        },
        {
          h2: 'Restaurant labor cost percentage',
          formula: ['Labor cost % = wages, payroll taxes and benefits ÷ sales × 100'],
          body: [
            'As a restaurant labor cost calculator, the tool shows this share next to food cost. Include managers, payroll taxes and your own pay. ChowNow gives 20–30% of revenue as typical, 25–30% for full service and 30–35% for fine dining.',
          ],
          sources: [{ href: 'https://get.chownow.com/blog/restaurant-industry-benchmarks/', label: 'ChowNow: restaurant industry benchmarks' }],
        },
        {
          h2: 'Average profit margins: restaurant, coffee shop, bakery, food truck and catering',
          table: {
            caption: 'Published net margins. Most come from company blogs, so use them as rough guides',
            head: ['Business', 'Net margin', 'Source'],
            rows: [
              ['Full-service restaurant', '4.3% (sales of $2M+), 1.1% (smaller)', 'National Restaurant Association, 2024 medians'],
              ['Coffee shop profit margin', '10–20% is what most small shops aim for', '7shifts'],
              ['Bakery profit margin', '5–15% once established', 'Metrobi'],
              ['Food truck profit margin', '0–15%, about 7–8% on average', 'Groupon Merchant'],
              ['Catering profit margin', '7–8% on average', 'Restaurant365'],
            ],
          },
          body: ['The average restaurant profit margin hides a wide spread. Compare yourself with your own last quarter first. You can use the page as a restaurant profit margin calculator for any of these businesses: the lines are the same.'],
          sources: [
            { href: 'https://restaurant.org/research-and-media/research/restaurant-economic-insights/analysis-commentary/higher-volume-restaurants-reported-lower-food-cost-ratios-in-2024/', label: 'National Restaurant Association: 2024 cost ratios' },
            { href: 'https://www.7shifts.com/blog/coffee-shop-profitability/', label: '7shifts: coffee shop profitability' },
            { href: 'https://metrobi.com/blog/profitable-bakery/', label: 'Metrobi: how to make a bakery profitable' },
            { href: 'https://www.groupon.com/merchant/managing-your-business/accounting-legal/food-truck-profit-margin', label: 'Groupon Merchant: food truck profit margin' },
            { href: 'https://restaurant365.com/blog/what-is-the-average-profit-margin-for-a-restaurant/', label: 'Restaurant365: average restaurant profit margin' },
          ],
        },
        {
          h2: 'Restaurant expenses list: don’t miss these',
          list: [
            'Food, drinks and packaging',
            'Wages, payroll taxes, benefits and your own pay',
            'Rent, property tax and shared building fees',
            'Power, gas, water, waste collection and internet',
            'Card fees and delivery app commission',
            'Insurance, licences and permits',
            'Repairs, cleaning, linen and small equipment',
            'Marketing, software and accounting',
            'Loan payments (for cash; only the interest is a cost in the accounts)',
          ],
          links: [
            { href: '/menu-engineering', label: 'Find the dishes that bring in the most profit' },
            { href: '/food-cost-calculator', label: 'Lower food cost one plate at a time' },
            { href: '/menu-pricing-calculator', label: 'Reprice a dish from its cost' },
            { href: '/catering-invoice-template', label: 'Bill private events with the catering invoice' },
            { href: '/pour-cost-calculator', label: 'Check the pour cost of your drinks' },
            { href: '/margin-vs-markup', label: 'Margin and markup side by side' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
