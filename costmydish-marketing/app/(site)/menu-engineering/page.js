import { MenuEngineeringMatrix } from '@/components/MenuEngineeringMatrix';
import { ToolArticle } from '@/components/ToolArticle';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/menu-engineering';
const UPDATED = '2026-12-09';
const TITLE = 'Menu Engineering: Matrix, Formula & Free Calculator';
const DESCRIPTION =
  'Menu engineering explained: sort dishes into stars, plowhorses, puzzles and dogs by profit and popularity, with the formulas, what to do with each, and a free menu engineering matrix calculator.';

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
    q: 'How often should I do menu engineering?',
    a: 'Every time you change the menu, and at least every quarter, using sales from your POS and up-to-date plate costs. Re-cost dishes first: old ingredient prices make the margins wrong.',
  },
  {
    q: 'Where do I get plate costs for menu engineering?',
    a: 'Cost each recipe from what you pay for ingredients. The free food cost calculator does one dish at a time; the CostMyDish app keeps every dish’s cost up to date as prices change.',
  },
];

export default function MenuEngineeringPage() {
  return (
    <ToolArticle
      kind="guide"
      path={PATH}
      crumb="Menu engineering"
      eyebrow="Guide · Menu engineering"
      h1="Menu engineering: the matrix, the formulas and a free calculator"
      updated={UPDATED}
      metaDescription={DESCRIPTION}
      campaign="menu-engineering"
      quickAnswer={{
        q: 'What is the menu engineering matrix?',
        a: 'It sorts every dish by contribution margin (price − plate cost) and popularity (share of items sold). High margin + popular = Star; low margin + popular = Plowhorse; high margin + unpopular = Puzzle; low margin + unpopular = Dog. Keep stars, reprice plowhorses, promote puzzles, rework or drop dogs.',
      }}
      tool={<MenuEngineeringMatrix />}
      sections={[
        {
          h2: 'Menu engineering formulas',
          formula: 'Contribution margin = menu price − plate cost',
          list: [
            'Average contribution margin = total contribution margin of all items sold ÷ total items sold',
            'High profit: the item’s contribution margin is at or above that average',
            'Menu mix % = items of this dish sold ÷ total items sold × 100',
            'Popular: menu mix % is at least 70% of (100% ÷ number of items on the menu)',
          ],
          body: [
            'This is the classic method from Kasavana and Smith. Use one period of sales (a week or a month) and the plate costs for that period.',
          ],
        },
        {
          h2: 'What to do with each category',
          list: [
            'Stars: keep the recipe and portion consistent, give them the best spots on the menu, don’t discount them',
            'Plowhorses: raise the price a little, trim the portion, or swap one expensive ingredient; pair them with a high-margin side',
            'Puzzles: move them to the top right of the menu, rename or describe them better, have staff recommend them, or lower the price slightly',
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
          link: { href: '/food-cost-calculator', label: 'Cost each dish with the free food cost calculator →' },
        },
      ]}
      faqs={FAQS}
    />
  );
}
