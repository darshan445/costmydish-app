import { PartyDrinksCalculator } from '@/components/PartyDrinksCalculator';
import { ToolArticle } from '@/components/ToolArticle';
import { drinkPlan } from '@/lib/party-drinks';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/wedding-alcohol-calculator';
const TITLE = 'Wedding Alcohol Calculator: Beer, Wine and Spirits';
const DESCRIPTION =
  'Type the guests who drink and the hours of service. Get whole bottles and cases of wine, beer and spirits, soft drinks, water and the cost per guest.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('wedding-alcohol-calculator') });

const NIAAA = { href: 'https://www.niaaa.nih.gov/alcohols-effects-health/what-standard-drink', label: 'NIAAA: what is a standard drink' };
const ZOLA = { href: 'https://www.zola.com/expert-advice/wedding-planning-101/wedding-planning-tools/how-to-calculate-alcohol-needs-for-your-wedding', label: 'Zola: how much alcohol for a wedding' };
const ATK = { href: 'https://www.americastestkitchen.com/articles/6701-how-much-alcohol-should-i-buy-for-a-party', label: 'America’s Test Kitchen: how much alcohol to buy for a party' };

const plans = [50, 75, 100, 150, 200].map((guests) => {
  const drinkers = Math.round(guests * 0.8);
  const plan = drinkPlan({ guests, drinkers, hours: 5, split: { wine: 50, beer: 20, spirits: 30 } });
  return [String(guests), String(drinkers), String(plan.wine), String(plan.beer), String(plan.spirits), String(plan.soft)];
});

const FAQS = [
  {
    q: 'How much alcohol do I need for a wedding of 100 guests?',
    a: 'If 80 of them drink and service runs 5 hours: 400 drinks. With a full bar that is 40 bottles of wine, 80 beers and 8 bottles of spirits, plus about 100 soft drinks for the other 20.',
  },
  {
    q: 'How many bottles of wine for a wedding?',
    a: 'One bottle pours five 5 oz glasses. Multiply the drinking guests by the hours, take the share that drinks wine and divide by five. For 80 drinkers, 5 hours and 50% wine: 40 bottles.',
  },
  {
    q: 'How many beers are in a keg?',
    a: 'A full US keg is 15.5 gallons, about 165 glasses of 12 oz. It only pays if you will pour most of it, because an open keg doesn’t keep and can’t be returned.',
  },
  {
    q: 'How much champagne do I need for a toast?',
    a: 'One bottle fills about eight small toast glasses. For 100 guests that is 13 bottles, and some of them should be alcohol-free.',
  },
  {
    q: 'Can I return what we don’t open?',
    a: 'Some shops take back unopened bottles and full cases, others can’t by law. Ask before you buy, get it in writing, and don’t chill everything at once: wet labels often can’t go back.',
  },
];

export default function WeddingAlcoholPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Wedding alcohol calculator"
      eyebrow="Free · no sign-up"
      h1="Wedding alcohol calculator"
      updated="2026-12-23"
      answerFirst
      metaDescription={DESCRIPTION}
      campaign="wedding-alcohol-calculator"
      quickAnswer={{
        q: 'How much alcohol do you need for a wedding?',
        a: 'Plan one drink an hour for each guest who drinks. 80 drinkers over 5 hours is 400 drinks: with a full bar, about 40 bottles of wine, 80 beers and 8 bottles of spirits. Buy soft drinks and water for everyone too.',
      }}
      tool={<PartyDrinksCalculator />}
      sections={[
        {
          h2: 'Drinks for 50 to 200 wedding guests',
          table: {
            caption: '5 hours, 80% of guests drinking, half wine, a fifth beer, the rest spirits',
            head: ['Guests', 'Drinking', 'Wine, bottles', 'Beers', 'Spirits, bottles', 'Soft drinks'],
            wide: true,
            rows: plans,
          },
          body: ['The 80% is our assumption, so change it first. You know your families: count the children, the drivers, the people who are pregnant or don’t drink, and take them out.'],
        },
        {
          h2: 'How the wedding drink calculator works',
          formula: ['Drinks = guests who drink × hours of service', 'Bottles = drinks × share ÷ drinks in a bottle'],
          table: {
            caption: 'What is in a bottle',
            head: ['Bottle', 'One drink', 'Drinks in it'],
            rows: [
              ['Wine, 750 ml', '5 oz', '5'],
              ['Beer, 12 oz', '12 oz', '1'],
              ['Spirits, 750 ml', '1½ oz', '16'],
              ['Sparkling wine for a toast', 'a small glass, about 3 oz', '8'],
            ],
          },
          body: ['The sizes of wine, beer and spirits are the US standard drink. Cocktail recipes often use 2 oz of spirits, and then a bottle makes 12: raise the spirits share if your bar pours large. America’s Test Kitchen adds one spare drink per guest, which is the second checkbox.'],
          sources: [NIAAA, ATK, ZOLA],
        },
        {
          h2: 'How to split beer, wine and spirits',
          list: [
            'Full bar: Zola suggests 50% wine, 30% spirits and 20% beer.',
            'Beer and wine only: 75% wine and 25% beer. This is the cheaper and simpler bar, and needs no mixers.',
            'Summer and outdoors: move 10–20% from red wine to beer, white and rosé.',
            'Red or white? Half and half is a fair start with a mixed menu.',
            'One signature cocktail replaces a shelf of bottles: two spirits and three mixers are enough.',
          ],
          sources: [ZOLA],
        },
        {
          h2: 'Alcohol calculator for a party of any kind',
          body: [
            'Looking for an alcohol calculator for party planning in general? The same sums work for a birthday, a retirement or an office do. Only the hours and the share of drinkers change. Example: 30 guests, 24 drinking, 3 hours, beer and wine. That is 72 drinks: 11 bottles of wine and 18 beers.',
            'As a party drink calculator, use the hours people will really be served. A bar that closes for dinner and speeches is not a five-hour bar.',
          ],
        },
        {
          h2: 'What the drinks cost',
          body: [
            'For 100 guests, with Zola’s example prices of $14 for wine, $22 for spirits and $19 for a case of beer: $560 + $176 + $76 is $812. We add a toast with $15 sparkling wine ($195) and 100 soft drinks at 75 cents ($75), which makes $1,082, or $10.82 a guest.',
            'Not included: ice, mixers, lemons, glasses, corkage, the bartender and any license or insurance the venue wants. Ask the venue for its corkage fee before you buy a single bottle.',
          ],
          sources: [ZOLA],
          links: [
            { href: '/pour-cost-calculator', label: 'Running the bar yourself? Cost per pour and price per drink' },
            { href: '/catering-pricing-calculator', label: 'Food for the same guest list' },
          ],
        },
        {
          h2: 'Serve it well',
          list: [
            'Offer water at every table and an alcohol-free option that looks as good as the rest.',
            'Serve food before and during the bar, and close the bar before the party ends.',
            'Hire a trained bartender. They check ages and can say no, so you don’t have to.',
            'Put taxi, shuttle or hotel details on the invitation.',
          ],
          body: ['The calculator tells you what to buy so nobody runs short. It isn’t advice on how much anyone should drink. In the US a standard drink holds 14 g of alcohol, and strong beers and big pours count as more than one.'],
          sources: [NIAAA],
          link: { href: '/cake-serving-chart', label: 'Next: how big a cake for the same guests' },
        },
      ]}
      faqs={FAQS}
    />
  );
}
