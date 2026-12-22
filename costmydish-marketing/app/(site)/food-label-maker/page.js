import { FoodLabelMaker } from '@/components/FoodLabelMaker';
import { ToolArticle } from '@/components/ToolArticle';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/food-label-maker';
const TITLE = 'Food Label Maker: Free Ingredient Labels to Print';
const DESCRIPTION =
  'List your ingredients by weight, check the allergens, and add net weight, a best-by date and your address. Prints on common sticker sheets or saves as PDF.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'What has to be on a food label for homemade food?',
    a: 'In the US a packaged food label usually needs the product name, ingredients from heaviest to lightest, major allergens, net weight, and your business name and address. Many states add a home-kitchen statement for cottage food. Check your own state’s rules before you sell.',
  },
  {
    q: 'Does this make a Nutrition Facts panel?',
    a: 'No. It makes ingredient and allergen labels only. For the panel, use our separate nutrition label maker. Some small businesses are exempt from Nutrition Facts, but the exemption has limits and can be lost if you make a nutrition claim, so check whether it covers you.',
  },
  {
    q: 'What are the 9 major food allergens in the US?',
    a: 'Milk, egg, fish, Crustacean shellfish, tree nuts, wheat, peanuts, soybeans and sesame. For fish, shellfish and tree nuts, name the type, such as cod, shrimp or almonds.',
  },
  {
    q: 'Which label sheets can I print on?',
    a: 'US Letter sheets with 4 × 3⅓ inch (6 per sheet), 4 × 2 inch (10 per sheet) or 2⅝ × 1 inch (30 per sheet) labels, and 4 × 6 inch labels for a label printer. Print a test page on plain paper first.',
  },
  {
    q: 'Is the label maker free, and is my recipe stored?',
    a: 'It is free with no sign-up. The label is made in your browser and your recipe is not sent to us. To keep labels with your dishes, use a free account on the website.',
  },
];

export default function FoodLabelMakerPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Food label maker"
      eyebrow="Free · no sign-up"
      h1="Food label maker for ingredients and allergens"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="food-label-maker"
      quickAnswer={{
        q: 'How do I make a food label?',
        a: 'Paste your recipe, or type what goes in by weight. This food label maker sorts the ingredients heaviest first, suggests the allergens for you to check, writes the net weight in ounces and grams, and prints a sheet of labels. It does not make a Nutrition Facts panel.',
      }}
      tool={<FoodLabelMaker />}
      sections={[
        {
          h2: 'What goes on an ingredient label',
          body: ['The ingredient label maker follows the order US rules use. This is general information, not legal advice.'],
          table: {
            caption: 'Parts of a US packaged food label',
            head: ['Part', 'What to write', 'Tip'],
            rows: [
              ['Product name', 'The common name of the food', '“Brown sugar cookies”, not only a brand name'],
              ['Ingredients', 'Heaviest to lightest, by weight', 'Weigh in one unit before you compare'],
              ['Sub-ingredients', 'In brackets after the ingredient', 'Butter (cream, salt)'],
              ['Allergens', '“Contains:” next to the ingredient list', 'In type at least as big as the list'],
              ['Net weight', 'Food only, without the packaging', 'Ounces, plus pounds from 1 lb, plus grams'],
              ['Who made it', 'Business name, street, city, state, ZIP', 'Some states accept an ID number instead'],
            ],
          },
          sources: [
            { href: 'https://www.law.cornell.edu/cfr/text/21/101.4', label: '21 CFR 101.4: ingredient order' },
            { href: 'https://www.law.cornell.edu/cfr/text/21/101.5', label: '21 CFR 101.5: name and place of business' },
            { href: 'https://www.law.cornell.edu/cfr/text/21/101.7', label: '21 CFR 101.7: net quantity' },
            { href: 'https://www.law.cornell.edu/uscode/text/21/343', label: '21 USC 343: allergen labelling' },
          ],
        },
        {
          h2: 'Allergen labels for food: the nine to check',
          list: ['Milk', 'Egg', 'Fish, with the type (cod, bass)', 'Crustacean shellfish, with the type (crab, shrimp)', 'Tree nuts, with the type (almonds, pecans)', 'Wheat', 'Peanuts', 'Soybeans', 'Sesame'],
          body: [
            'An allergen label is only as good as the check behind it. Read the packet of every ingredient, including sprinkles, chocolate and spice mixes. The tool looks for words such as “butter” and “tahini”, but it can’t know what is inside a branded product.',
          ],
          sources: [{ href: 'https://www.law.cornell.edu/uscode/text/21/321', label: '21 USC 321(qq): the major food allergens' }],
        },
        {
          h2: 'Cottage food label requirements differ by state',
          body: [
            'If you sell from home, your state’s cottage food law sets extra words, and often the exact sentence and type size. Tick the home-kitchen box in the tool, then replace the example with your state’s wording.',
          ],
          table: {
            caption: 'Three examples of what cottage food labels must say',
            head: ['State', 'Extra wording'],
            rows: [
              ['New Jersey', 'A fixed sentence that names the state rule, printed word for word, plus your town and registration number'],
              ['Maryland', 'A statement that a cottage food business made it and state food safety rules don’t apply, in 10-point type or larger'],
              ['Illinois', 'A statement that it was made in a home kitchen without health department inspection and may contain allergens'],
            ],
          },
          sources: [
            { href: 'https://www.nj.gov/health/cottagefood/requirements/labeling', label: 'New Jersey Department of Health: cottage food labels' },
            { href: 'https://extension.umd.edu/resource/cottage-food-business-law-maryland', label: 'University of Maryland Extension: cottage food law' },
            { href: 'https://extension.illinois.edu/cottage-food-site/food-labeling-and-placards', label: 'Illinois Extension: food labelling and placards' },
          ],
        },
        {
          h2: 'Food label template sizes for cookies, cakes and jars',
          body: ['Use the tool as an ingredient label template: change the example, keep the layout. For a cottage food label template to fill in by hand, choose “Print blank labels”.'],
          items: [
            { h3: 'Bakery labels for boxes and bags', body: '4 × 3⅓ inch gives a long ingredient list room to breathe. Start here if you use the tool as a bakery label maker.' },
            { h3: 'Cookie labels and small bags', body: '4 × 2 inch fits most cookie recipes. If the text doesn’t fit, the tool tells you before you print.' },
            { h3: 'Food prep labels for the fridge', body: '2⅝ × 1 inch works for the kitchen: product name, allergens and a “Made on” or “Use by” date. It is an expiration date label maker too, but you choose the date. The tool doesn’t work out shelf life.' },
          ],
        },
        {
          h2: 'Before you print: a quick check',
          list: [
            'Every ingredient has a weight, so the ingredient label generator can sort them',
            'Sub-ingredients are copied from the packets you use now',
            'Allergens are checked by a person, not only by the tool',
            'Net weight is the food on its own, on a scale',
            'Your state’s cottage food wording is exact',
            'One test page on plain paper lines up with the sticker sheet',
          ],
          links: [
            { href: '/nutrition-label-maker', label: 'Make a Nutrition Facts panel for the same product' },
            { href: '/bakery-pricing-calculator', label: 'Price what goes in the box' },
            { href: '/recipe-converter', label: 'Scale the recipe for a bigger batch' },
            { href: '/recipe-cost-calculator', label: 'Work out what each pack costs you' },
            { href: '/product-pricing-calculator', label: 'Set a wholesale and retail price' },
            { href: '/bakery-order-form', label: 'Take the order with a printable cake order form' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
