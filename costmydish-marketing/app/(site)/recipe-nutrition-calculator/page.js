import { RecipeNutritionCalculator } from '@/components/NutritionTools';
import { ToolArticle } from '@/components/ToolArticle';
import { amountWords, NUTRIENTS, portions, recipeTotals } from '@/lib/nutrition';
import { countedLines, linesFromRows, resolveLines } from '@/lib/nutrition-recipe';
import { ogImageUrl } from '@/lib/og-pages';
import { buildPageMetadata } from '@/lib/seo';
import { COOKIES, knownFoods } from '@/lib/server/nutrition-example';

const PATH = '/recipe-nutrition-calculator';
const TITLE = 'Recipe Nutrition Calculator: Free Recipe Calorie Calculator';
const DESCRIPTION =
  'Type your recipe and see calories, protein, carbs, fat, fiber, sugar and sodium per serving and per 100 g. USDA food data, and you can correct every match.';

export const metadata = buildPageMetadata({ title: TITLE, description: DESCRIPTION, pathname: PATH, ogImage: ogImageUrl('recipe-nutrition-calculator') });

// The worked example comes from the calculator itself, so text and tool can't disagree
const foods = knownFoods(COOKIES.rows);
const lines = countedLines(resolveLines(linesFromRows(COOKIES.rows).lines, { choices: {}, ...foods }));
const totals = recipeTotals(lines);
const FINISHED = 1100;
const cookie = portions(totals, { servings: 24, finished: FINISHED });
const raw = portions(totals, { servings: 24, finished: null });
const whole = (value) => Math.round(value).toLocaleString('en-US');
const per = (key) => amountWords(cookie.perServing[key].value, NUTRIENTS[key].unit);

const FAQS = [
  {
    q: 'How do I calculate the calories in a homemade recipe?',
    a: 'Weigh every ingredient, multiply each weight by its calories per 100 g and divide by 100, add the results, then divide by the number of servings. The calculator does this for every ingredient you type.',
  },
  {
    q: 'Does cooking change the calories?',
    a: 'Baking and boiling mostly drive off water, so the food gets lighter while the calories of the batch stay the same. That is why 100 g of baked cookies has more calories than 100 g of dough. Fat you pour away, or a marinade you throw out, does take calories with it, and this calculator doesn’t subtract that for you.',
  },
  {
    q: 'Should I weigh ingredients raw or cooked?',
    a: 'Use the weight you wrote in the recipe and pick the food in the same state. Rice, pasta and meat start as dry or raw here. If you add rice that is already cooked, change the match to “White rice, cooked”.',
  },
  {
    q: 'Where do the nutrition numbers come from?',
    a: 'From USDA FoodData Central: the SR Legacy and Foundation Foods lists, which are free to use. For a branded product, enter the numbers from its package instead.',
  },
  {
    q: 'How accurate is the result?',
    a: 'It is an estimate. Your butter, flour and eggs differ a little from USDA’s averages, and a cup can hold more or less than ours. Weighing in grams and entering the package numbers for branded products brings it closer. Only a lab test measures your own food.',
  },
  {
    q: 'What happens to an ingredient you can’t find?',
    a: 'It is listed as not counted, and the result says it isn’t complete. You can search for another food, enter the package numbers or leave it out on purpose.',
  },
];

export default function RecipeNutritionCalculatorPage() {
  return (
    <ToolArticle
      kind="tool"
      path={PATH}
      crumb="Recipe nutrition calculator"
      eyebrow="Free · no sign-up"
      h1="Recipe nutrition calculator: calories and macros per serving"
      updated="2026-12-22"
      metaDescription={DESCRIPTION}
      campaign="recipe-nutrition-calculator"
      quickAnswer={{
        q: 'How do you work out the nutrition of a recipe?',
        a: `Add up the calories and nutrients of every ingredient by weight, then divide by the servings. In the example, ${whole(totals.grams)} g of cookie dough holds ${whole(totals.values.calories.value)} calories, so each of 24 cookies has about ${whole(cookie.perServing.calories.value)}.`,
      }}
      tool={<RecipeNutritionCalculator start={COOKIES} foods={foods} />}
      sections={[
        {
          h2: 'How the recipe calorie calculator adds it up',
          formula: ['Calories of an ingredient = grams used × calories per 100 g ÷ 100', 'Calories per serving = calories of all ingredients ÷ servings'],
          table: {
            caption: `24 chocolate chip cookies: ${whole(totals.values.calories.value)} calories in the batch`,
            head: ['Ingredient', 'Weight', 'Per 100 g', 'In the batch'],
            rows: lines.map((line) => [line.name, `${line.grams < 10 ? Number(line.grams.toFixed(1)) : whole(line.grams)} g`, `${whole(line.food.per100.calories)} kcal`, `${whole((line.food.per100.calories * line.grams) / 100)} kcal`]),
          },
          body: [
            'Cups and spoons become grams first. We use the weights from our baking charts, then USDA’s household measures. When neither knows what a cup or a piece weighs, the calculator asks you instead of guessing.',
          ],
          links: [{ href: '/cups-to-grams', label: 'See what a cup of flour, sugar or butter weighs' }],
        },
        {
          h2: 'Use it as a recipe macro calculator',
          body: [
            `Macros are protein, carbohydrate and fat. One example cookie has ${per('protein')} of protein, ${per('carbs')} of carbs and ${per('fat')} of fat. Fiber and sugars are part of the carbs, and saturated fat is part of the fat, so don’t add them again.`,
            'As a macro calculator for recipes you make every week, weigh your portion of the finished dish and use the per 100 g column: a 250 g plate is 2.5 times that number.',
          ],
          list: ['Protein has 4 calories per gram', 'Carbohydrate has 4 calories per gram', 'Fat has 9 calories per gram', 'Alcohol has 7 calories per gram, and part of it cooks off'],
        },
        {
          h2: 'Per serving or per 100 g: why the finished weight matters',
          body: [
            `The dough in the example weighs ${whole(totals.grams)} g. Say the baked cookies weigh ${FINISHED.toLocaleString('en-US')} g, because water left in the oven. A cookie still has ${whole(cookie.perServing.calories.value)} calories, but 100 g goes from ${whole(raw.per100.calories.value)} to ${whole(cookie.per100.calories.value)}.`,
            'Weigh the whole batch when it has cooled and type that number under “Finished weight”. Leave it empty if you only need the numbers per serving.',
          ],
        },
        {
          h2: 'Cookie calorie calculator, cake, soup or dinner: tips for a better number',
          items: [
            { h3: 'Baking', body: 'Butter, sugar and chocolate carry most of the calories, so weigh those first. As a cookie calorie calculator, count the cookies you really got from the dough, not the number in the recipe.' },
            { h3: 'Meat and fish', body: 'Pick the cut and whether it is raw. Ground beef with 20% fat has about 80 calories more per 100 g than the 10% kind.' },
            { h3: 'Frying', body: 'Only the oil the food soaks up counts. Weigh the oil before and after, and enter the difference.' },
            { h3: 'Salt', body: 'A teaspoon of table salt has over 2,000 mg of sodium. “Salt to taste” can’t be counted, so give it an amount.' },
          ],
        },
        {
          h2: 'What this calculator can’t tell you',
          list: [
            'How much fat drained away or how much marinade stayed in the bowl',
            'Vitamins lost in cooking',
            'What is inside a branded product, until you enter its package numbers',
            'Whether a diet or a food is right for you. Ask a doctor or dietitian about that',
          ],
          sources: [
            { href: 'https://fdc.nal.usda.gov/', label: 'USDA FoodData Central: the food data' },
            { href: 'https://www.ecfr.gov/current/title-21/section-101.9', label: '21 CFR 101.9: calories per gram of protein, carbohydrate and fat' },
          ],
          links: [
            { href: '/nutrition-label-maker', label: 'Turn the result into a printable Nutrition Facts label' },
            { href: '/recipe-cost-calculator', label: 'Work out what the same recipe costs' },
            { href: '/recipe-converter', label: 'Scale the recipe to more or fewer servings' },
          ],
        },
      ]}
      faqs={FAQS}
    />
  );
}
