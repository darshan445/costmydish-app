import { ParLevelTool } from '@/components/ParLevelTool';
import { ToolArticle } from '@/components/ToolArticle';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/restaurant-inventory-template';
const TITLE = 'Restaurant Inventory Template: Free Excel Sheet';
const DESCRIPTION =
  'Count stock, see its value and get order quantities from par levels. Includes an order sheet, waste log, prep list and a bakery version. No sign-up needed.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'How do I do inventory in a restaurant?',
    a: 'List every item in the order it sits on the shelf, count it at the same time each week, and multiply the count by what you paid per unit. Add the values up. Compare each count with its par level to see what to order.',
  },
  {
    q: 'What is par level in inventory?',
    a: 'Par is the amount you want on the shelf after a delivery, so you don’t run out before the next one. Par level = (weekly use + safety stock) ÷ deliveries per week.',
  },
  {
    q: 'How often should a restaurant count inventory?',
    a: 'Weekly works for most small kitchens, always before the same delivery. Count expensive items such as meat and spirits more often. A monthly count is the least you need to work out food cost from stock.',
  },
  {
    q: 'Does the template work in Google Sheets?',
    a: 'It is an Excel file that uses basic formulas only, with no macros. In Google Drive choose New, then File upload, and open it with Google Sheets.',
  },
  {
    q: 'Can I count inventory online instead of in Excel?',
    a: 'Yes. A free CostMyDish account has an inventory count on the website, with values, low levels and a list of packs to buy. It covers one location and does not send orders to suppliers. The count is not in the phone app.',
  },
];

export default function RestaurantInventoryTemplatePage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Restaurant inventory template"
      eyebrow="Free Excel download · no sign-up"
      h1="Restaurant inventory template with par levels and order sheet"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="restaurant-inventory-template"
      quickAnswer={{
        q: 'What should a restaurant inventory sheet include?',
        a: 'Storage area, item, counting unit, cost per unit, par level and count. This free restaurant inventory template turns those into the value of your stock and how much to order, and adds an order sheet, waste log and prep list in the same Excel file.',
      }}
      tool={<ParLevelTool />}
      sections={[
        {
          h2: 'What’s in the food inventory template',
          table: {
            caption: 'Sheets in the workbook',
            head: ['Sheet', 'You type', 'You get'],
            rows: [
              ['Count sheet', 'Item, unit, cost, par level, count', 'Stock value, order quantity, order cost'],
              ['Order sheet', 'Nothing: it reads the count sheet', 'One list to filter by supplier'],
              ['Par levels', 'Weekly use, safety %, deliveries', 'Par level for each item'],
              ['Waste log', 'Date, item, quantity, cost, reason', 'Cost of waste by reason'],
              ['Prep list', 'Prep par and what is ready', 'What is left to prepare'],
            ],
          },
          body: [
            'The first rows are a food inventory list of examples with made-up prices, so you can see how it works. Type over them. The restaurant food inventory template has room for 200 items.',
          ],
          link: { href: '/food-inventory-software', label: 'Prefer to count online? Use the free inventory count' },
        },
        {
          h2: 'Par level formula',
          formula: ['Par level = (weekly use + safety stock) ÷ deliveries per week', 'Order quantity = par level − on hand'],
          body: [
            'You use 64 lb of chicken a week and want 25% extra: 64 + 16 = 80 lb. With 2 deliveries a week, par is 80 ÷ 2 = 40 lb. With 14 lb on the shelf, order 26 lb.',
            'MarketMan, which sells restaurant inventory software, suggests safety stock of about 20–30% of weekly use. Par level inventory works best when you check it: raise par for anything you ran out of, and lower it for anything you threw away.',
            'More deliveries also split the safety stock. If your busy days fall before one delivery, set a higher par for that day.',
          ],
          sources: [{ href: 'https://www.marketman.com/blog/how-to-calculate-par-level-in-a-restaurant', label: 'MarketMan: how to calculate par level in a restaurant' }],
        },
        {
          h2: 'How to use the restaurant inventory spreadsheet each week',
          list: [
            'Write the restaurant inventory list in shelf order, area by area, so nobody has to search',
            'Count in the unit you buy: cases, bags, bottles. Half a case is 0.5',
            'Count before the delivery arrives, on the same day each week',
            'Update the cost per unit from the latest invoice',
            'Filter the order sheet by supplier and send it',
          ],
          body: ['The restaurant order sheet doubles as a restaurant order guide template: it keeps each item, its unit and its supplier in one place, so anyone can place the order. The restaurant inventory sheet can also be printed for counting with a pen. It prints landscape, with the headings on every page.'],
        },
        {
          h2: 'Restaurant waste log: find where money goes',
          body: [
            'Log each item once, with a reason. After two weeks look at the totals. A lot under “Over-prepped” means your prep pars are too high. A lot under “Spoiled” means you order too much or don’t rotate.',
            'The restaurant prep list template on the next sheet uses the same idea: prep par less what is ready is what to make today.',
          ],
        },
        {
          h2: 'Bakery inventory template',
          body: [
            'The bakery inventory spreadsheet is a separate file with the same sheets and bakery items: flour and sugar by the bag, butter by the pound, eggs by the case, and boxes. Packaging belongs in the count, because running out of cake boxes stops sales as surely as running out of flour.',
          ],
        },
        {
          h2: 'From inventory to food cost',
          body: [
            'Two counts and your purchases give you real food cost: opening stock + purchases − closing stock, divided by food sales. The food inventory spreadsheet gives you both stock values. Use the “Total stock value” from each count.',
          ],
          links: [
            { href: '/food-cost-calculator', label: 'Work out food cost % from your stock counts' },
            { href: '/food-inventory-software', label: 'Count inventory online instead of in a sheet' },
            { href: '/recipe-cost-calculator', label: 'Cost one recipe, with waste' },
            { href: '/menu-engineering', label: 'See which dishes earn their place on the menu' },
            { href: '/how-to-calculate-food-cost', label: 'Food cost formulas with examples' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
