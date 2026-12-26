import { NutritionLabelMaker } from '@/components/NutritionTools';
import { ToolArticle } from '@/components/ToolArticle';
import { EXEMPTION_URL, RULE_URL } from '@/lib/nutrition-label';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';
import { COOKIES, knownFoods } from '@/lib/server/nutrition-example';

const PATH = '/nutrition-label-maker';
const TITLE = 'Nutrition Label Maker: Free Nutrition Facts Generator';
const DESCRIPTION =
  'Make a Nutrition Facts label from your recipe or your own numbers. Rounding and % Daily Value are done for you. Print it, or print a blank template.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('nutrition-label-maker') });

const FAQS = [
  {
    q: 'Is this nutrition label maker free?',
    a: 'Yes. You can make and print a label from a recipe or from your own numbers without an account. With a free account you can also keep a label with one saved dish. Paid plans keep one for every dish.',
  },
  {
    q: 'Is the label approved by the FDA?',
    a: 'No. The FDA doesn’t approve Nutrition Facts labels, and no tool can promise that yours is right. This one follows the FDA label format: the order, rounding, Daily Values and type sizes in 21 CFR 101.9. You are responsible for the numbers and for which rules apply to your food.',
  },
  {
    q: 'Do I need a Nutrition Facts label for homemade food?',
    a: 'It depends on how much you sell and where. Many small sellers may be exempt, but not when the pack or the advertising gives nutrition information or makes a nutrition claim. Check the FDA page linked above and your state’s cottage food rules.',
  },
  {
    q: 'Can I use database numbers instead of a lab test?',
    a: 'The rule doesn’t say how you must get your numbers, but it holds you to them: the FDA can test the food and compare. Database numbers are estimates. For foods that lose fat or soak up oil, or for a claim such as “low fat”, ask a lab.',
  },
  {
    q: 'What is the difference between total sugars and added sugars?',
    a: 'Total sugars are all sugars, including those in milk and fruit. Added sugars are the ones you put in: sugar, honey, syrups and sweetened ingredients. The label shows both, with a % Daily Value for added sugars only.',
  },
  {
    q: 'Can I get a blank label to fill in by hand?',
    a: 'Yes. Choose “Print blank template”. You get the standard layout with lines in place of the numbers, six to a letter page.',
  },
];

export default function NutritionLabelMakerPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Nutrition label maker"
      eyebrow="Free · no sign-up"
      h1="Nutrition label maker for the food you make and sell"
      updated="2026-12-26"
      metaDescription={DESCRIPTION}
      campaign="nutrition-label-maker"
      quickAnswer={{
        q: 'How do I make a nutrition label?',
        a: 'Type your ingredients and amounts, check the foods we matched, and type the serving size and how many servings are in a pack. The nutrition label maker adds up the numbers from USDA food data, rounds them the way the rule asks and works out the % Daily Value. Check the added sugars, then print.',
      }}
      tool={<NutritionLabelMaker start={{ ...COOKIES, label: { size: '1 cookie', container: '12' } }} foods={knownFoods(COOKIES.rows)} />}
      sections={[
        {
          h2: 'What the nutrition label generator works out',
          body: [
            'US labels don’t show exact numbers. Each nutrient has its own rounding step, and the % Daily Value is counted from the rounded amount. The nutrition facts label maker does both, and tells you when USDA has no figure for something instead of printing a zero.',
          ],
          table: {
            caption: 'Rounding and Daily Values used on the label',
            head: ['Nutrient', 'Rounded to', 'Shown as 0 below', 'Daily Value'],
            rows: [
              ['Calories', '5 up to 50, then 10', '5', 'none'],
              ['Total fat', '0.5 g below 5 g, then 1 g', '0.5 g', '78 g'],
              ['Saturated fat', '0.5 g below 5 g, then 1 g', '0.5 g', '20 g'],
              ['Trans fat', '0.5 g below 5 g, then 1 g', '0.5 g', 'none'],
              ['Cholesterol', '5 mg', '2 mg', '300 mg'],
              ['Sodium', '5 mg up to 140 mg, then 10 mg', '5 mg', '2,300 mg'],
              ['Total carbohydrate', '1 g', '0.5 g', '275 g'],
              ['Dietary fiber', '1 g', '0.5 g', '28 g'],
              ['Added sugars', '1 g', '0.5 g', '50 g'],
              ['Protein', '1 g', '0.5 g', '50 g, % optional'],
            ],
          },
          sources: [{ href: RULE_URL, label: '21 CFR 101.9: nutrition labeling of food' }],
        },
        {
          h2: 'One serving from exact numbers to the printed label',
          body: ['Say one serving has 233.2 calories, 12.42 g of fat, 7.43 g of saturated fat and 127.6 mg of sodium. This is what the label shows.'],
          table: {
            caption: 'From the exact number to the printed one',
            head: ['Nutrient', 'Exact', 'Printed', '% Daily Value'],
            rows: [
              ['Calories', '233.2', '230', 'none'],
              ['Total fat', '12.42 g', '12g', '12 ÷ 78 = 15%'],
              ['Saturated fat', '7.43 g', '7g', '7 ÷ 20 = 35%'],
              ['Sodium', '127.6 mg', '130mg', '130 ÷ 2,300 = 6%'],
            ],
          },
        },
        {
          h2: 'Free nutrition label template to fill in by hand',
          body: [
            'Need a nutrition label template without numbers? “Print blank template” in the tool gives you the standard box with lines to write on, six labels to a letter page. Pick a layout first if your pack is wide or small.',
            'If you already have lab results, choose “Numbers I have”. The nutrition facts label template then fills itself in, with the rounding done.',
          ],
        },
        {
          h2: 'Which label layout fits your package',
          items: [
            { h3: 'Standard, vertical', body: 'For most boxes, bags and jars. It is 2.4 inches wide here and about 4.5 inches high.' },
            { h3: 'Tabular, side by side', body: 'For a pack with less than about 3 inches of unbroken height, or a small pack where the standard one doesn’t fit.' },
            { h3: 'Linear, one block of text', body: 'Only for packs with 40 square inches or less to print on, when neither of the others fits.' },
          ],
          body: ['A pack that holds two to three servings has to show the whole pack too. Type the servings in one pack and the tool offers the layout with two columns. Food for children under 4 and food sold with a second language need other formats. This tool doesn’t make those.'],
        },
        {
          h2: 'Do small food businesses need Nutrition Facts?',
          body: [
            'US rules leave out some small sellers. One exemption is for shops that sell straight to consumers with total sales of $500,000 a year or less, or food sales of $50,000 or less. Another is for products that sell fewer than 100,000 units a year from a business with fewer than 100 full-time workers, usually with a yearly notice to the FDA.',
            'Both end when the label or the advertising gives nutrition information or makes a nutrition claim. So if you are exempt, printing a panel is a choice that brings the full rule with it. This is general information, not legal advice.',
          ],
          sources: [
            { href: EXEMPTION_URL, label: 'FDA: small business nutrition labeling exemption' },
            { href: RULE_URL, label: '21 CFR 101.9(j): the exemptions' },
          ],
        },
        {
          h2: 'Using an FDA nutrition label generator the right way',
          list: [
            'Weigh your ingredients in grams, and enter the package numbers for branded ones',
            'Use the serving size from the FDA table for your kind of food',
            'Check the added sugars yourself: chocolate and jam are only partly added sugar',
            'Weigh the finished batch, so the grams behind the serving size are right',
            'Print at 100%. The rule sets a smallest type size, and scaling down can break it',
            'Make the label again when the recipe or a supplier changes',
          ],
          body: ['Tools like this are often called an FDA nutrition label generator. It means the format follows the FDA rule, not that the FDA made or checked the label.'],
        },
        {
          h2: 'Nutrition panel, ingredient list or both?',
          body: [
            'A Nutrition Facts panel is one part of a pack. As a free food label maker for the whole pack you also need the product name, ingredients by weight, allergens, net weight and your address. Our food label generator for ingredients and allergens is a separate tool.',
          ],
          links: [
            { href: '/food-label-maker', label: 'Make the ingredient and allergen label' },
            { href: '/recipe-nutrition-calculator', label: 'See calories and macros without a label' },
            { href: '/recipe-cost-calculator', label: 'Work out what each pack costs you' },
            { href: '/recipe-converter', label: 'Scale the recipe for a bigger batch' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
