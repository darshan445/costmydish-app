import { MenuEngineeringMatrix } from '@/components/MenuEngineeringMatrix';
import { ToolArticle } from '@/components/ToolArticle';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/menu-engineering';
const UPDATED = '2026-12-22';
const TITLE = 'Menu Engineering Matrix: Free Worksheet and Guide';
const DESCRIPTION =
  'Fill in what each dish costs, its price and how many you sold. See your Stars, Plowhorses, Puzzles and Dogs, and what to do about each. Download it free.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('menu-engineering') });

const FAQS = [
  {
    q: 'What is menu engineering?',
    a: 'Menu engineering is a way to analyse a menu by two numbers per dish: contribution margin (price minus food cost) and popularity (share of items sold). Each dish becomes a star, plowhorse, puzzle or dog, which tells you whether to promote, reprice, rework or remove it.',
  },
  {
    q: 'What are stars, plowhorses, puzzles and dogs?',
    a: 'Stars are profitable and popular. Plowhorses are popular but earn less per plate. Puzzles earn a lot per plate but sell little. Dogs earn little and sell little.',
  },
  {
    q: 'How is popularity calculated in menu engineering?',
    a: 'An item counts as popular when its share of total items sold is at least 70% of an equal share. With 10 items, an equal share is 10%, so an item needs 7% of sales to be popular.',
  },
  {
    q: 'Is there a free menu engineering worksheet for Excel?',
    a: 'Yes. Fill in the worksheet on this page and choose “Download worksheet”. You get a CSV file with every dish, its margin, menu mix and class, which opens in Excel or Google Sheets.',
  },
  {
    q: 'How often should I do menu engineering?',
    a: 'Every time you change the menu, and at least every quarter, using sales from your POS and up-to-date plate costs. Re-cost dishes first: old ingredient prices make the margins wrong.',
  },
  {
    q: 'Where do I get plate costs for menu engineering?',
    a: 'Cost each recipe from what you pay for ingredients. The free food cost calculator does one dish at a time; a free CostMyDish account keeps every dish’s cost up to date as prices change.',
  },
];

export default function MenuEngineeringPage() {
  return (
    <ToolArticle
      kind="guide"
      path={PATH}
      crumb="Menu engineering"
      eyebrow="Guide · Menu engineering"
      h1="Menu engineering matrix: free worksheet and guide"
      published="2026-12-09"
      updated={UPDATED}
      metaDescription={DESCRIPTION}
      campaign="menu-engineering"
      quickAnswer={{
        q: 'What is the menu engineering matrix?',
        a: 'The menu engineering matrix sorts every dish by contribution margin (price − plate cost) and popularity (share of items sold). High margin + popular = Star; low margin + popular = Plowhorse; high margin + unpopular = Puzzle; low margin + unpopular = Dog. Keep stars, reprice plowhorses, promote puzzles, rework or drop dogs.',
      }}
      tool={<MenuEngineeringMatrix />}
      sections={[
        {
          h2: 'How the menu engineering matrix works: the formulas',
          formula: [
            'Contribution margin = menu price − plate cost',
            'Popularity line = 70% × (100% ÷ number of items)',
          ],
          list: [
            'Average contribution margin = total contribution margin of all items sold ÷ total items sold',
            'High profit: the item’s contribution margin is at or above that average',
            'Menu mix % = items of this dish sold ÷ total items sold × 100',
            'Popular: menu mix % is at least 70% of (100% ÷ number of items on the menu)',
          ],
          body: [
            'This is the classic method from Kasavana and Smith. The 70% is there so an item doesn’t have to sell a full equal share to count as popular. The average margin is weighted by sales, so a dish you sell 200 of counts more than one you sell 20 of.',
          ],
          table: {
            caption: 'Example: four of the eight dishes in the worksheet',
            head: ['Dish', 'Margin per plate', 'Menu mix', 'Class'],
            rows: [
              ['Chicken alfredo', '$17.00 − $4.40 = $12.60', '180 of 1,035 = 17.4%', 'Star'],
              ['Cheeseburger', '$13.50 − $4.10 = $9.40', '260 of 1,035 = 25.1%', 'Plowhorse'],
              ['Ribeye steak', '$34.00 − $12.50 = $21.50', '45 of 1,035 = 4.3%', 'Puzzle'],
              ['Caesar salad', '$11.00 − $2.20 = $8.80', '60 of 1,035 = 5.8%', 'Dog'],
            ],
          },
          sources: [{ href: 'https://psu.pb.unizin.org/hmd329/chapter/ch9/', label: 'Penn State: menu analysis (engineering)' }],
        },
        {
          h2: 'Menu analysis: read the example',
          body: [
            'With eight items the popularity line is 70% × 12.5% = 8.75%, and the average margin is $10.92. The cheeseburger outsells everything but earns $1.52 less than average, so it is a Plowhorse. The ribeye has the highest food cost % on the menu and still earns the most per plate, so it is a Puzzle worth selling more of.',
            'The most profitable menu items are not always the ones with the lowest food cost %. In this example the cheeseburger earns the most in total ($2,444) because so many are sold, and tiramisu, with a 20% food cost, earns $576.',
            'Compare similar dishes. A dessert will almost always look weak next to a steak, so run mains, starters and desserts as separate worksheets.',
          ],
        },
        {
          h2: 'Menu mix analysis and menu profitability',
          formula: 'Menu mix % = items of one dish sold ÷ all items sold × 100',
          body: [
            'Menu mix is the split of what guests actually order. Menu profitability depends on it: total margin is each dish’s margin × the number sold, so profit can rise with no price change if guests move from a low-margin dish to a high-margin one.',
            'In the example, if 50 of the 260 cheeseburger orders became chicken alfredo, total margin would go up by 50 × ($12.60 − $9.40) = $160 for the same number of plates.',
          ],
        },
        {
          h2: 'What to do with each category',
          list: [
            'Stars: keep the recipe and portion consistent, give them the best spots on the menu, don’t discount them',
            'Plowhorses: raise the price a little, trim the portion, or swap one expensive ingredient; pair them with a high-margin side',
            'Puzzles: move them to the top or bottom of their section, describe them better, have staff recommend them, or lower the price slightly',
            'Dogs: rework the dish or remove it, unless it serves a purpose (a kids’ meal or a vegan option)',
          ],
        },
        {
          h2: 'How to do menu engineering step by step',
          list: [
            'Export item sales for one period from your POS',
            'Cost every dish from current ingredient prices (plate cost)',
            'Enter cost, price and number sold for each dish in the matrix above',
            'Read the four groups and decide one action per dish',
            'Change the menu, then compare the next period’s total contribution margin',
          ],
          links: [
            { href: '/food-cost-calculator', label: 'Cost each dish with the free food cost calculator →' },
            { href: '/menu-pricing-calculator', label: 'Set a new price with the menu pricing calculator →' },
            { href: '/restaurant-profit-calculator', label: 'See what the change does to monthly profit →' },
          ],
        },
        {
          h2: 'Menu psychology: what the studies found',
          items: [
            { h3: 'Position in a section', body: 'In a study of menu positions, items at the top or bottom of their category were ordered more often than the same items placed in the middle. Put Puzzles and Stars there.' },
            { h3: 'Currency signs', body: 'In a Cornell study of 201 diners, guests given a menu with plain numerals (20, not $20) spent about 8% more on average. It was one restaurant, so test it on your own menu before you count on it.' },
          ],
          sources: [
            { href: 'https://www.cambridge.org/core/journals/judgment-and-decision-making/article/nudge-to-nobesity-ii-menu-positions-influence-food-orders/8CBE6FB7505ECCD31C09157A74007EC9', label: 'Dayan and Bar-Hillel: menu positions influence food orders' },
            { href: 'https://news.cornell.edu/stories/2009/12/beware-menus-dont-use-dollar-signs', label: 'Cornell Chronicle: menus and dollar signs' },
          ],
        },
        {
          h2: 'Do you need menu engineering software?',
          body: [
            'For one menu, a worksheet like this is enough: you need three numbers per dish and a few minutes each month. Menu engineering software earns its price when it reads sales from your POS for you, or when you run several sites.',
            'The slow part is usually the plate costs. This worksheet does not save your menu, so download it to keep a copy. A CostMyDish account does not have the matrix or your sales; it keeps every dish’s cost up to date, so the plate costs you type here are right.',
          ],
          link: { href: '/recipe-costing-software', label: 'Compare food costing software →' },
        },
      ]}
      faqs={FAQS}
    />
  );
}
