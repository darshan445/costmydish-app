import { RecipeConverter } from '@/components/RecipeConverter';
import { ToolArticle } from '@/components/ToolArticle';
import { buildPageMetadata } from '@/lib/seo';

const PATH = '/recipe-converter';
const TITLE = 'Recipe Converter and Recipe Calculator with Cost';
const DESCRIPTION =
  'Paste your ingredients, tap ½×, 2× or 3× or type the servings you need, and get tidy amounts in cups or grams. Add pack prices for the cost of the new batch.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH });

const FAQS = [
  {
    q: 'How do I convert a recipe to more or fewer servings?',
    a: 'Divide the servings you want by the servings the recipe makes, then multiply every ingredient by that number. From 4 servings to 10 the number is 10 ÷ 4 = 2.5, so 200 g of rice becomes 500 g.',
  },
  {
    q: 'What is a recipe conversion factor?',
    a: 'It is the number you multiply every ingredient by: new yield ÷ original yield. Above 1 makes a bigger batch, below 1 makes a smaller one.',
  },
  {
    q: 'How do I halve a recipe that uses one egg?',
    a: 'Beat the egg, weigh it and use half. The converter shows ½ egg so you can see it. The other half keeps for another dish.',
  },
  {
    q: 'Can I just double the yeast, baking powder and salt?',
    a: 'Be careful. The Culinary Institute of America suggests starting with about 75% of the calculated amount for yeast, gelatine and starches when you scale up, and about two-thirds for flavourings. Then test and adjust.',
  },
  {
    q: 'Does the recipe calculator also show the cost?',
    a: 'Yes. Choose “Add prices”, enter what you paid for each pack next to the ingredient, and you get the cost of the scaled batch and the cost per serving. You can also print a shopping list with the packs to buy.',
  },
  {
    q: 'What happens to a line the converter can’t read?',
    a: 'It stays in your list, unchanged and marked, so you can fix it. “Salt to taste” has no amount, for example, so it is copied as it is.',
  },
];

export default function RecipeConverterPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Recipe converter"
      eyebrow="Free · no sign-up"
      h1="Recipe converter: scale any recipe up or down"
      updated="2026-12-23"
      metaDescription={DESCRIPTION}
      campaign="recipe-converter"
      quickAnswer={{
        q: 'How do you scale a recipe?',
        a: 'Divide the servings you want by the servings the recipe makes, then multiply every ingredient by the answer. This recipe converter does it from a pasted ingredient list, turns 6 teaspoons into 2 tablespoons, changes cups to grams if you want, and shows what the new batch costs.',
      }}
      tool={<RecipeConverter />}
      sections={[
        {
          h2: 'Recipe conversion factor: the formula',
          formula: ['Recipe conversion factor = servings you want ÷ servings the recipe makes', 'New amount = original amount × conversion factor'],
          table: {
            caption: 'Cookies for 24 scaled to 60: factor 60 ÷ 24 = 2.5',
            head: ['Ingredient', 'Original', '× 2.5', 'Easy to measure'],
            rows: [
              ['Flour', '2¼ cups', '5.625 cups', '5⅝ cups'],
              ['Butter', '1 cup', '2.5 cups', '2½ cups (5 US sticks)'],
              ['Baking soda', '1 tsp', '2.5 tsp', '2½ tsp, or start with less'],
              ['Eggs', '2', '5', '5'],
            ],
          },
          body: ['The recipe conversion calculator above does this for every line at once. Use it as a recipe serving calculator when you know how many people you are feeding, or as a recipe size converter when the change is in trays, loaves or boxes: any count works, as long as both numbers use the same one.'],
        },
        {
          h2: 'Recipe multiplier: half, double or triple a batch',
          body: [
            'Tap ½×, 2× or 3× to use the tool as a recipe multiplier. “Other ×” takes any number, such as 1.5.',
            'Volumes get awkward when you multiply. This table shows where to switch to a bigger measure.',
          ],
          table: {
            caption: 'Common amounts at ½×, 2× and 3×',
            head: ['Original', '½×', '2×', '3×'],
            rows: [
              ['1 tsp', '½ tsp', '2 tsp', '1 tbsp'],
              ['1 tbsp', '1½ tsp', '2 tbsp', '3 tbsp'],
              ['¼ cup', '2 tbsp', '½ cup', '¾ cup'],
              ['⅓ cup', '2 tbsp + 2 tsp', '⅔ cup', '1 cup'],
              ['½ cup', '¼ cup', '1 cup', '1½ cups'],
              ['¾ cup', '6 tbsp', '1½ cups', '2¼ cups'],
            ],
          },
        },
        {
          h2: 'Recipe doubler, tripler and half batches',
          items: [
            { h3: 'Double a recipe calculator (2×)', body: 'Every amount is multiplied by 2: 1¾ cups becomes 3½ cups and 3 eggs become 6. As a recipe doubler, also double the pan area or use two pans. Weigh the batter so both bake evenly.' },
            { h3: 'Triple recipe calculator (3×)', body: 'Every amount is multiplied by 3. Teaspoons often turn into tablespoons, because 3 tsp is 1 tbsp. Check that your mixer bowl holds it: three small batches can be quicker than one that overflows.' },
            { h3: 'Half a recipe calculator (½×)', body: 'Every amount is divided by 2. The awkward ones are ⅓ cup, which is 2 tbsp + 2 tsp, and one egg. A large egg out of its shell weighs about 50 g, so beat it and use 25 g.' },
          ],
          sources: [{ href: 'https://www.kingarthurbaking.com/learn/ingredient-weight-chart', label: 'King Arthur Baking: ingredient weight chart (egg, large)' }],
        },
        {
          h2: 'Cups to grams for the whole recipe',
          body: [
            'Under “Show amounts in”, pick “Grams and ml” or “Cups and spoons”. The tool uses the same weights as our cups to grams chart, so 2 cups of flour shows as 240 g. If the recipe already gives a gram figure in brackets, that figure is used.',
            'Ingredients we have no weight for go from cups to millilitres, not grams, and small spoon amounts stay in spoons.',
          ],
        },
        {
          h2: 'What a recipe scaler can’t do for you',
          body: ['The recipe scaling calculator multiplies amounts. These four things need your judgement, because they don’t grow in a straight line.'],
          items: [
            { h3: 'Baking time', body: 'More trays of the same cookies bake in about the same time, though a full oven can be slower. One deeper cake takes longer. Check early and use a skewer or thermometer.' },
            { h3: 'Pan size', body: 'Keep the depth of the batter the same. Double the batter needs double the pan area, so two pans are usually easier than one large one.' },
            { h3: 'Yeast, baking powder and thickeners', body: 'The Culinary Institute of America suggests starting at about 75% of the calculated amount when you scale up.' },
            { h3: 'Salt, spices and strong flavours', body: 'Start with about two-thirds of the calculated amount, taste, and add more.' },
          ],
          sources: [
            { href: 'https://www.ciafoodies.com/scaling-baking-recipes-up-and-down', label: 'CIA Foodies: scaling baking recipes up and down' },
            { href: 'https://www.escoffier.edu/?p=29316', label: 'Auguste Escoffier School of Culinary Arts: scaling recipes for a crowd' },
          ],
        },
        {
          h2: 'See what the bigger batch costs',
          body: [
            'The ingredient cost of a batch grows with the recipe, but the cost per serving stays the same until you buy in bigger packs. Add your pack prices to the recipe converter calculator, then change a pack size to see what buying bigger saves.',
            'Cups and spoons of common baking ingredients can be priced by weight: flour bought in 5 lb bags and measured in cups is converted for you.',
          ],
          links: [
            { href: '/recipe-cost-calculator', label: 'Work out waste, food cost % and a selling price' },
            { href: '/recipe-nutrition-calculator', label: 'See the calories and macros of a serving' },
            { href: '/nutrition-label-maker', label: 'Make a Nutrition Facts label for a recipe you sell' },
            { href: '/cups-to-grams', label: 'Change cups to grams before you scale' },
            { href: '/catering-pricing-calculator', label: 'Price a scaled menu for an event' },
            { href: '/bakery-pricing-calculator', label: 'Price a bigger bake with your time included' },
            { href: '/grams-to-cups', label: 'Turn grams back into cups and spoons' },
            { href: '/kitchen-conversion-chart', label: 'Print a one-page conversion chart' },
            { href: '/pizza-dough-calculator', label: 'Making pizza? Get the dough by weight' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
