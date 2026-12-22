import { PourCostCalculator } from '@/components/PourCostCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/pour-cost-calculator';
const TITLE = 'Pour Cost Calculator for Liquor, Wine and Cocktails';
const DESCRIPTION =
  'Enter a bottle or keg and your pour size to see what one drink costs and what to charge. Build a cocktail from several bottles, with waste and garnish.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'What is a good pour cost?',
    a: 'It depends on the drink. Small Business Trends gives 18–24% for liquor and 20–30% for bottled or canned beer. Provi puts wine anywhere from 22% to 45%. A higher % can still earn more money per glass on an expensive drink.',
  },
  {
    q: 'How many 1.5 oz pours are in a 750 ml bottle?',
    a: '16 full pours. A 750 ml bottle holds 25.4 fl oz, and 25.4 ÷ 1.5 = 16.9. With 5% lost to spills and over-pouring it is still 16, with less left over.',
  },
  {
    q: 'How many glasses of wine are in a bottle?',
    a: 'Five glasses of 5 fl oz from a 750 ml bottle, with almost nothing left. At 6 fl oz you get four.',
  },
  {
    q: 'What is the difference between pour cost and liquor cost?',
    a: 'People use both for the same number: what the drink cost you as a share of what you sold it for. Pour cost can be for one drink, or for the whole bar over a month.',
  },
  {
    q: 'Why is my real pour cost higher than the calculator says?',
    a: 'Free pours, spills, staff drinks, comps and theft don’t show in the recipe. Compare the drink’s pour cost with your monthly bar cost. The gap is what you lose behind the bar.',
  },
];

export default function PourCostCalculatorPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Pour cost calculator"
      eyebrow="Free · no sign-up"
      h1="Pour cost calculator for bars: cost and price per drink"
      updated="2026-12-22"
      metaDescription={DESCRIPTION}
      campaign="pour-cost-calculator"
      quickAnswer={{
        q: 'How do you calculate pour cost?',
        a: 'Pour cost % = cost of the drink ÷ selling price × 100. A 1.5 oz pour from a $22 bottle of 750 ml costs $1.30, so at $7 the pour cost is 18.6%. This pour cost calculator also adds waste and works backwards to a price.',
      }}
      tool={<PourCostCalculator />}
      sections={[
        {
          h2: 'Pour cost formula',
          formula: ['Cost per pour = bottle price ÷ bottle size × pour size ÷ (1 − waste %)', 'Pour cost % = cost per drink ÷ menu price × 100', 'Menu price = cost per drink ÷ target pour cost %'],
          body: ['Example: $22 ÷ 750 ml × 44.4 ml (1.5 fl oz) = $1.30. With 5% waste it is $1.37. At a 20% target, 1.37 ÷ 0.20 = $6.85. Round it to a price that looks right on your menu.'],
        },
        {
          h2: 'Beverage cost formula for the whole bar',
          formula: ['Beverage cost % = (opening stock + purchases − closing stock) ÷ drink sales × 100'],
          body: [
            'The tool above is a beverage cost calculator for one drink. To check the whole bar, count stock at the start and end of the month. If you opened with $4,000, bought $6,000 and closed with $4,500, you used $5,500. On $25,000 of drink sales that is 22%.',
          ],
          links: [
            { href: '/restaurant-inventory-template', label: 'Count bottles with the free stock sheet' },
            { href: '/food-cost-calculator', label: 'The same maths for the kitchen' },
          ],
        },
        {
          h2: 'Pour cost by drink: liquor, beer and wine',
          table: {
            caption: 'Published ranges differ, so set your own target',
            head: ['Drink', 'Small Business Trends', 'Provi'],
            rows: [
              ['Liquor', '18–24%', '14–20%'],
              ['Draft beer', 'In the 20s', '15–18%'],
              ['Bottled beer', '20–30%', '24–28%'],
              ['Wine', '—', '22–45%'],
            ],
          },
          body: ['Used as a liquor cost calculator, start at 20% and adjust. Premium spirits often run higher: a $6 pour at 30% leaves you $14, while a $1.30 pour at 20% leaves $5.20.'],
          sources: [
            { href: 'https://smallbiztrends.com/2023/06/how-to-price-liquor.html', label: 'Small Business Trends: how to price liquor' },
            { href: 'https://www.provi.com/blog/operations/understanding-bar-and-beverage-costs', label: 'Provi: understanding bar and beverage costs' },
          ],
        },
        {
          h2: 'Cocktail cost calculator: a margarita',
          body: ['Choose “Cocktail” and add every bottle, juice and syrup. This is the example in the tool, with 5% waste on the liquids. Don’t leave out juice and garnish: here they are 37 cents of a $3.70 drink.'],
          table: {
            caption: 'One margarita, example prices',
            head: ['Ingredient', 'Pour', 'Cost'],
            rows: [
              ['Tequila, $28 for 750 ml', '2 fl oz', '$2.21'],
              ['Orange liqueur, $24 for 750 ml', '1 fl oz', '$0.95'],
              ['Lime juice, $7 for 32 fl oz', '1 fl oz', '$0.22'],
              ['Waste, 5%', '—', '$0.18'],
              ['Garnish, ice and straw', '—', '$0.15'],
              ['Total', '—', '$3.70'],
            ],
          },
        },
        {
          h2: 'Wine markup: restaurant by the glass and by the bottle',
          body: [
            'On wine markup, restaurant lists follow their own habits. One restaurant wine consultant quoted by Reluctant Gourmet puts the average at two and a half to three times the wholesale price for a bottle, and the site has seen far more in large cities.',
            'By the glass, Wine Folly describes a common habit: one glass is priced at the wholesale cost of the whole bottle. Include what you throw away too. If a bottle gives five glasses but you often pour away the last one, enter 20% waste. A $12 bottle then costs $2.96 a glass, not $2.37.',
          ],
          sources: [{ href: 'https://reluctantgourmet.com/restaurant-w-wine-markups', label: 'Reluctant Gourmet: restaurant wine markups' }, { href: 'https://winefolly.com/tips/wine-by-the-glass/', label: 'Wine Folly: wine by the glass' }],
        },
        {
          h2: 'Use it as a bar cost calculator for the whole menu',
          list: [
            'Cost your ten best sellers first: they decide the monthly number',
            'Measure real pours for one shift. A 1.5 oz recipe poured at 1.75 oz costs 17% more',
            'Recheck when a supplier price changes',
            'Compare the money left per drink, not only the %',
          ],
          body: ['The same steps work for coffee, juice or smoothies: put the pack size and the amount used into the drink cost calculator.'],
          links: [
            { href: '/pricing', label: 'What lattes, juices and other items cost to make' },
            { href: '/restaurant-profit-calculator', label: 'See what drinks do to total profit' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
