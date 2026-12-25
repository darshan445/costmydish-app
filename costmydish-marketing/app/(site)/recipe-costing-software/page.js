import { ComparisonArticle } from '@/components/ComparisonArticle';
import { CHECKED_ON, COMPETITORS, COSTMYDISH } from '@/lib/competitors';
import { BUSINESS_ANNUAL_PRICE, BUSINESS_MONTHLY_PRICE, FREE_PLAN_LIMITS } from '@/lib/plans';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/recipe-costing-software';
const TITLE = 'Best Food Costing Software: 8 Tools Compared (2026)';
const DESCRIPTION =
  'What each tool costs, what it leaves out and who it fits: CostMyDish (ours), meez, ReciPal, Fillet, MarketMan, Apicbase, Galley and a spreadsheet.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('recipe-costing-software') });

const FAQS = [
  {
    q: 'What is the best food costing software?',
    a: 'There is no single best one, and we make one of the tools here, so read the table rather than our word. One kitchen, café, bakery, caterer or food truck usually needs costs and prices: CostMyDish or a spreadsheet. A chef-led team that shares recipes: meez. Vendor orders in a small kitchen: Fillet. Packaged food labels: ReciPal. Several sites with registers and invoices: MarketMan, Apicbase or Galley.',
  },
  {
    q: 'How much does food costing software cost?',
    a: `On their pricing pages (read 23 December 2026): meez starts at $24 a month ($19 billed yearly), Fillet at $29.99, ReciPal at $59 or $29 per recipe, and MarketMan at $249. Apicbase and Galley quote. CostMyDish has a free plan, and Business is ${BUSINESS_MONTHLY_PRICE} a month or ${BUSINESS_ANNUAL_PRICE} a year.`,
  },
  {
    q: 'Is any food cost software free?',
    a: `Yes, with limits. CostMyDish’s free plan covers ${FREE_PLAN_LIMITS} with no card, and our online calculators need no account. A spreadsheet is free if you are happy to look after the formulas. Fillet has a 7-day trial.`,
  },
  {
    q: 'What is the difference between food cost software and recipe management software?',
    a: 'A food cost program works out what each dish costs and what to charge. Recipe management software also stores methods, photos, versions and training for a team. meez and Galley put recipes and teams first; CostMyDish puts the cost first and has no staff roles.',
  },
  {
    q: 'Does CostMyDish do inventory or nutrition labels?',
    a: 'Yes, on the website: an inventory count with values and low levels, a receipt scan that updates prices, and US Nutrition Facts labels worked out from USDA food data. It does not send orders to suppliers, connect to a register, run several locations or make Canadian labels.',
  },
];

export default function RecipeCostingSoftwarePage() {
  return (
    <ComparisonArticle
      path={PATH}
      crumb="Food costing software"
      h1="Best food costing software in 2026: 8 tools compared"
      published="2026-12-09"
      updated={CHECKED_ON}
      description={DESCRIPTION}
      campaign="recipe-costing-software"
      shortAnswer={`Pick by size and by what you need besides costs. For one kitchen, café, bakery, caterer or food truck: CostMyDish (free to start, ${BUSINESS_MONTHLY_PRICE}/month for unlimited dishes) or a spreadsheet. For a team that shares recipes: meez. For vendor orders in a small kitchen: Fillet. For packaged food labels: ReciPal. For several sites with registers, orders and invoices: MarketMan, Apicbase or Galley. We make CostMyDish, so it is listed first but not ranked.`}
      rows={[COSTMYDISH, ...COMPETITORS]}
      sections={[
        {
          h2: 'How we chose these tools',
          body: [
            'CostMyDish is our product. That is a good reason to doubt a page like this, so here is how it was made. We listed tools that cost a recipe from ingredient prices, that are sold today, and that say on their own site what they do. We read each price on the maker’s pricing page on the date under the table. We have not tested the other tools in a working kitchen, so there are no scores or stars.',
            'The order in the table is not a ranking. Where a rival does something we don’t, the table says so.',
          ],
        },
        {
          h2: 'Which tool fits which business',
          list: [
            'One site, costing and pricing first: CostMyDish, or a spreadsheet for a handful of recipes',
            'One or two cooks who also order from vendors by email: Fillet',
            'Chef-led kitchens that share and teach recipes: meez',
            'Packaged food brands that need US or Canadian nutrition labels: ReciPal',
            'Restaurants to chains that run inventory, ordering and invoices: MarketMan',
            'Multi-site restaurant, hotel and catering groups: Apicbase or Galley',
          ],
          body: [
            'Price is more than the monthly fee. Bigger platforms can involve onboarding, integrations and a license per location, which pay off when you have the volume to use them.',
          ],
        },
        {
          h2: 'What to check before you pay',
          list: [
            'It costs each recipe from what you paid, with unit conversion (kg, g, oz, lb, ml, cups) and waste %',
            'One price per ingredient: change it once and every recipe follows',
            'It shows cost per serving, food cost % and a suggested menu price',
            'It handles one recipe sold several ways, such as a whole cake and by the slice',
            'You can take your recipes out again, as a file',
          ],
        },
        {
          h2: 'Menu pricing software: from plate cost to menu price',
          body: [
            'Menu pricing software takes the cost of a dish and tells you what to charge. The first price is the easy part. The useful part is the warning later, when an ingredient goes up and a dish that was fine in March loses money in June.',
            'In CostMyDish you set a target food cost % and get a suggested price for every dish, or type your own price and see the profit. Packaging, labor and overhead can be added on the website for the full cost. It does not read sales from your register.',
          ],
          links: [
            { href: '/menu-pricing-calculator', label: 'Price several dishes at once, free' },
            { href: '/menu-engineering', label: 'Sort dishes with the menu engineering matrix' },
          ],
        },
        {
          h2: 'Recipe management software or a food cost program?',
          body: [
            'Recipe management software is a shared cookbook for a team: methods, photos, scaling, prep lists and training, with costs attached. meez and Galley are built that way. A food cost program starts from the money: what the plate costs, what to charge, what changed.',
            'If the owner is also the cook, start with costs. If ten people cook from the same recipes, start with recipe management.',
          ],
          links: [{ href: '/recipe-converter', label: 'Only need to scale a recipe? Use the free converter' }],
        },
        {
          h2: 'Food cost management software: when you need more than costing',
          body: [
            'Food cost management software covers the operational side as well: stock counts, purchase orders, invoice scanning and POS sales. With those it can compare what you should have used with what you did use, which is how you find over-portioning, waste and theft.',
            'CostMyDish covers a small part of this on the website: an inventory count you do by hand and a receipt scan that updates prices. It has no ordering, register link or accounting link. Look at MarketMan, Apicbase, Galley or the higher meez plans if several of these are true:',
          ],
          list: [
            'You run more than one site, or buy from many suppliers every week',
            'Your food cost in the accounts is well above what your recipes say it should be',
            'Someone on your team has time to count stock and check invoices',
            'You want food cost control software that connects to your POS and accounting',
          ],
          links: [{ href: '/how-to-calculate-food-cost', label: 'How to check actual vs theoretical food cost by hand' }],
        },
        {
          h2: 'Restaurant food cost software by type of business',
          list: [
            'Single restaurant or café: recipe costing software for one site is usually enough. Cost the best sellers first',
            'Bakery or home baker: look for selling by the slice, box and whole cake, and for labor in the price',
            'Caterer: you need cost per guest, with packaging, staff and delivery. On our website you can turn costed dishes into a quote and see your profit next to the price',
            'Food truck: a short menu fits a free plan or a spreadsheet',
            'Restaurant group: restaurant recipe costing software with inventory and roles for each site',
          ],
        },
        {
          h2: 'Menu costing software vs a spreadsheet',
          body: [
            'A spreadsheet is free and flexible, but every supplier price change means editing every recipe by hand, and unit mix-ups quietly break formulas. Software keeps each ingredient price in one place and recalculates everything when it changes.',
          ],
          links: [
            { href: '/recipe-costing-template', label: 'Free recipe costing template, with import into an account' },
            { href: '/food-cost-calculator', label: 'Free food cost calculator' },
            { href: '/meez-alternative', label: 'CostMyDish vs meez' },
            { href: '/recipal-alternative', label: 'CostMyDish vs ReciPal' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
