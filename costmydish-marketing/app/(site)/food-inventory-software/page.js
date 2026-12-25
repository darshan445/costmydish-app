import { StockCountTool } from '@/components/StockCountTool';
import { ToolArticle } from '@/components/ToolArticle';
import { formatMoney } from '@/lib/food-cost';
import { ogImageUrl } from '@/lib/og-pages';
import { readRow } from '@/lib/pending-stock';
import { BUSINESS_MONTHLY_PRICE, FREE_INGREDIENT_LIMIT } from '@/lib/plans';
import { buildPageMetadata } from '@/lib/seo';
import { stockRow, stockTotals } from '@/lib/stock';
import { STOCK_EXAMPLE } from '@/lib/stock-example';

const PATH = '/food-inventory-software';
const TITLE = 'Food Inventory Software: Free Online Stock Count';
const DESCRIPTION =
  'Count your kitchen’s stock online, see what it is worth and what to buy. Free, no sign-up. See who needs bigger restaurant inventory software and why.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('food-inventory-software') });

// The worked example comes from the tool itself, so text and tool can't disagree
const example = STOCK_EXAMPLE.map((row) => { const { item, entry } = readRow(row); return stockRow(item, entry); });
const valueOf = (name) => formatMoney(example.find((row) => row.name === name).value, '$');
const TOTAL = formatMoney(stockTotals(example).total, '$');
const CHECKED = '22 December 2026';

const FAQS = [
  {
    q: 'Is this food inventory software free?',
    a: `Yes. The count on this page is free without an account. A free account keeps your count for up to ${FREE_INGREDIENT_LIMIT} ingredients. Business is ${BUSINESS_MONTHLY_PRICE} a month and adds past counts and a shopping list of everything that is low.`,
  },
  {
    q: 'Does it connect to my register or my suppliers?',
    a: 'No. It is a count you do yourself. Sales don’t change it, and it doesn’t send orders or read invoices. If you need that, look at one of the bigger systems in the table above.',
  },
  {
    q: 'Is there a restaurant inventory app for the phone?',
    a: 'The inventory count runs in your phone’s browser, so there is nothing to install. It isn’t in the CostMyDish iPhone and Android app, which costs recipes. Both use the same ingredients and prices.',
  },
  {
    q: 'What happens if I lose the connection while counting?',
    a: 'What you typed stays in your browser, and the page tells you it isn’t saved yet. It saves by itself when the connection is back. That helps in a basement or a walk-in fridge.',
  },
  {
    q: 'How often should I count?',
    a: 'Once a week, on the same day and before the delivery, is enough for most small kitchens. Count meat, fish and spirits more often, because that is where most of the money sits.',
  },
  {
    q: 'Does it take sold dishes off my inventory?',
    a: 'Not from sales. When you have cooked a batch of a saved dish, you can take its ingredients off the count yourself. You see the amounts before and after, and you can undo it.',
  },
];

export default function FoodInventorySoftwarePage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Food inventory software"
      eyebrow="Free · no sign-up"
      h1="Food inventory software for small kitchens: count your stock free"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="food-inventory-software"
      quickAnswer={{
        q: 'What does food inventory software do?',
        a: 'It keeps a list of what you have, what it is worth and what is running low. Simple tools are a count you do yourself, like the one on this page. Bigger systems also connect to your register and suppliers, and cost from tens to hundreds of dollars a month.',
      }}
      tool={<StockCountTool />}
      sections={[
        {
          h2: 'How the inventory count works',
          formula: ['Value = amount counted ÷ pack size × pack price'],
          body: [
            `In the example, 32 lb of flour from a 50 lb bag at $18.00 is 32 ÷ 50 × $18.00 = ${valueOf('All-purpose flour')}. All counted items together are worth ${TOTAL}. The canned tomatoes have no amount yet, so they are left out. “Not counted” and “none left” are different things.`,
            'You can count in any unit that converts to the pack: a gallon of oil in quarts, or eggs by the piece from a case of 15 dozen. Set a low level and the tool tells you how many whole packs bring you back to it.',
          ],
        },
        {
          h2: 'What our food inventory management software does and doesn’t do',
          table: {
            caption: 'The CostMyDish inventory count, with an account',
            head: ['Task', 'Included?'],
            rows: [
              ['Count on a phone, tablet or computer', 'Yes'],
              ['Value of each item and of everything', 'Yes, from the price you paid'],
              ['Low levels', 'Yes'],
              ['Take a cooked batch off the count', 'Yes, when you say so, with undo'],
              ['Shopping list of low items', 'Paid plans'],
              ['Past counts and how the value changed', 'Paid plans'],
              ['Sales from your register taking stock off', 'No'],
              ['New prices from a photo of a receipt or invoice', 'Yes, a few scans free each month'],
              ['Orders to suppliers', 'No'],
              ['Barcodes, several sites, staff roles', 'No'],
            ],
          },
          body: ['It is a small food inventory app that runs in the browser. The prices are the ones you use for recipe costs, so a new butter price changes your stock value and your dishes at the same time.'],
        },
        {
          h2: 'When you need bigger restaurant inventory software',
          body: [
            'A hand count is enough for many cafés, bakeries, caterers and food trucks. Restaurant inventory management software earns its price when several of these are true:',
          ],
          list: [
            'You have more than one site, or stock moves between kitchens',
            'You want sales from the register to show what should have been used',
            'You place many orders a week and check them against invoices',
            'You need batch or lot numbers to trace a product',
            'Someone has time to set it up and keep it right',
          ],
        },
        {
          h2: 'Restaurant inventory systems and what they cost',
          table: {
            caption: `Prices and features on the companies’ own pages, ${CHECKED}`,
            head: ['Product', 'Listed price', 'What stands out'],
            rows: [
              ['MarketMan', '$249 or $299 a month, Enterprise from $449', 'Counts, transfers, waste, invoice scans, register and accounting links on every plan'],
              ['meez', 'Pro $89 a month, Premium $179, billed yearly', 'Recipes and staff training first; inventory from Pro, invoices from Premium'],
              ['Sortly', 'Free for 100 items; paid from $24 a month in the first year, billed yearly', 'For any kind of stock; barcode and QR code scanning in the app'],
              ['Stocksmith (was Craftybase)', 'Studio $41 a month, Indie $83, billed yearly', 'For makers who sell products; batch and lot tracking from Indie'],
            ],
          },
          body: ['These are examples of different kinds of tools, not a ranking. Prices change, so check their pages before you decide.'],
          sources: [
            { href: 'https://www.marketman.com/pricing-for-restaurant-inventory-management-system', label: 'MarketMan pricing' },
            { href: 'https://www.getmeez.com/pricing', label: 'meez pricing' },
            { href: 'https://www.sortly.com/pricing/', label: 'Sortly pricing' },
            { href: 'https://stocksmith.io/pricing/', label: 'Stocksmith pricing' },
          ],
        },
        {
          h2: 'How to choose the best restaurant inventory software for you',
          body: ['The best restaurant inventory software is the one your team still uses in three months. Before you pay, try this:'],
          list: [
            'Count one shelf with it, on the phone you would really use',
            'Change one price and see whether the stock value follows',
            'Ask which register and which of your suppliers it connects to, by name',
            'Add up the full price: setup, extra sites, extra users, and what a yearly contract means',
            'Check that you can take your data out again',
          ],
        },
        {
          h2: 'Restaurant inventory management in 15 minutes a week',
          body: [
            'Good restaurant inventory management is mostly a habit. Count on the same day, before the delivery, and walk the shelves in the same order. Use one unit for each item. Then look at two things: what is low, and whether the total moved for a reason you know.',
            'A value that climbs every week means money is standing on the shelf. A value that drops while sales stay the same can mean waste, theft or a missed delivery. With two counts and your purchases you can also work out your real food cost.',
          ],
          links: [
            { href: '/food-cost-calculator', label: 'Work out food cost % from two counts' },
            { href: '/restaurant-inventory-template', label: 'Prefer a spreadsheet? Get the free Excel count sheet' },
          ],
        },
        {
          h2: 'Bakery inventory management',
          body: [
            'Bakery inventory management software has one extra job: most of the stock goes into batches, not plates. Count flour, sugar and butter in the unit you weigh with. After a bake, take the batch off the count, so 60 cookies take their own flour, butter and eggs with them.',
            'Set higher low levels for vanilla, chocolate and boxes before a holiday week. Running out of those stops sales, and they are often on a longer delivery.',
          ],
          links: [
            { href: '/recipe-cost-calculator', label: 'Cost a bake from the same ingredient prices' },
            { href: '/unit-price-calculator', label: 'See which pack size is cheaper' },
          ],
        },
        {
          h2: 'A kitchen inventory app or a spreadsheet?',
          body: [
            'A spreadsheet is fine when one person counts at a desk. It gets awkward on a phone, and one wrong cell can break the total. A kitchen inventory app saves each amount as you type and keeps the units straight. If you like paper, print this count and fill it in with a pen.',
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
