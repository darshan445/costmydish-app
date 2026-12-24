import { formatTotal, planFood, styleItems } from '@/lib/catering';
import { BASE_CURRENCY, moneyFor } from '@/lib/currency';
import { cakePrice, dishSummary, formatPercent, roundPriceUp } from '@/lib/food-cost';
import { BUSINESS_MONTHLY_PRICE, FREE_PLAN_LIMITS } from '@/lib/plans';
import { CAKE_EXTRAS, costRows, presetExample } from '@/lib/presets';
import { TACOS_RECIPE } from '@/lib/pricing-recipes';

/** "30.0%" → "30%" for prose. */
const pct = (value) => formatPercent(value).replace(/\.0%$/, '%');

/** Plate example used across the guides: $3.20 plate cost, $12 selling price, 30% target. */
function plateExample(c) {
  const cost = c.p(3.2);
  const sell = c.p(12);
  return { cost, sell, percent: (cost / sell) * 100, profit: sell - cost, minimum: roundPriceUp(cost / 0.3) };
}

/** Stock-method example: 8,000 + 5,000 − 7,000 = 6,000 used on 20,000 sales = 30%. */
function inventoryExample(c) {
  const opening = c.p(8000);
  const purchases = c.p(5000);
  const closing = c.p(7000);
  const sales = c.p(20000);
  const used = opening + purchases - closing;
  return { opening, purchases, closing, sales, used, percent: (used / sales) * 100 };
}

function cookieExample(c) {
  const cookies = presetExample('cookies', c.code);
  const perCookie = cookies.totalCost / Number(cookies.makes);
  return { ...cookies, perCookie, minimum: roundPriceUp(perCookie / 0.3) };
}

function cakeExample(c) {
  const cake = presetExample('cake', c.code);
  const packaging = c.p(CAKE_EXTRAS.packaging);
  const hourlyRate = c.p(CAKE_EXTRAS.hourlyRate);
  const hours = Number(CAKE_EXTRAS.hours);
  const result = cakePrice({
    ingredientCost: cake.totalCost,
    packaging,
    hours,
    hourlyRate,
    overheadPercent: CAKE_EXTRAS.overheadPercent,
    profitPercent: CAKE_EXTRAS.profitPercent,
    portions: cake.makes,
  });
  const perSlice = cake.totalCost / Number(cake.makes);
  return {
    ...result,
    ingredients: cake.totalCost,
    perSlice,
    packaging,
    hourlyRate,
    hours,
    direct: cake.totalCost + packaging + result.labour,
    sliceAt30: roundPriceUp(perSlice / 0.3),
  };
}

/** Three-tier wedding cake for 100 on /how-to-price-cakes. Costs are our example; servings are Wilton's. */
function weddingCakeExample(c) {
  const ingredients = c.p(110);
  const packaging = c.p(35);
  const hourlyRate = c.p(20);
  const delivery = c.p(50);
  const result = cakePrice({ ingredientCost: ingredients, packaging, hours: 14, hourlyRate, overheadPercent: CAKE_EXTRAS.overheadPercent, profitPercent: CAKE_EXTRAS.profitPercent, portions: 100 });
  return { ...result, ingredients, packaging, hourlyRate, delivery, direct: ingredients + packaging + result.labour, quote: result.price + delivery };
}

function pastaExample(c) {
  const pasta = presetExample('pasta', c.code);
  const fettuccine = pasta.line('Fettuccine');
  const chicken = pasta.line('Chicken breast');
  const cream = pasta.line('Heavy cream');
  const garlic = pasta.line('Garlic');
  const perPlate = pasta.totalCost / Number(pasta.makes);
  const summary = dishSummary({ totalCost: pasta.totalCost, quantityMade: pasta.makes, targetPercent: 30, sellingPrice: String(c.p(14)) });
  return {
    ...pasta,
    fettuccine,
    chicken,
    cream,
    garlic,
    chickenBeforeWaste: chicken.price * 0.5,
    garlicBeforeWaste: garlic.price * 0.015,
    perPlate,
    sellAt: c.p(14),
    summary,
  };
}

/** Catering tray used on /catering-pricing-calculator: typical US prices, converted for other currencies. */
const CATERING_TRAY = {
  dishName: 'Chicken and rice catering trays (25 guests)',
  makes: 25,
  unitWord: 'guest',
  rows: [
    ['Chicken thighs, boneless', '8.80', '1', 'kg', '4', 'kg', '5'],
    ['Long-grain rice', '2.40', '1', 'kg', '2', 'kg'],
    ['Onions', '2.00', '1', 'kg', '1', 'kg', '10'],
    ['Bell peppers', '5.50', '1', 'kg', '1', 'kg', '10'],
    ['Chicken stock', '3.00', '1', 'l', '2', 'l'],
    ['Cooking oil', '4.00', '1', 'l', '200', 'ml'],
    ['Spice mix', '20.00', '1', 'kg', '80', 'g'],
    ['Green salad mix', '9.00', '1', 'kg', '1.5', 'kg', '5'],
    ['Bread rolls', '4.00', '12', 'each', '25', 'each'],
    ['Foil trays with lids', '25.00', '10', 'piece', '4', 'piece'],
    ['Plates, cutlery, napkins', '30.00', '50', 'piece', '25', 'piece'],
  ],
};

function cateringExample(c) {
  const { totalCost } = costRows(CATERING_TRAY.rows, c.code);
  const perGuest = totalCost / CATERING_TRAY.makes;
  const foodPrice = roundPriceUp(perGuest / 0.3);
  return { totalCost, perGuest, foodPrice, eventFood: foodPrice * CATERING_TRAY.makes };
}

/** Steak plate on /food-cost-calculator (typical US prices): portion sizes in oz, trim and peel as waste %. */
const STEAK_PLATE_ROWS = [
  ['Sirloin steak', '11.99', '1', 'lb', '8', 'oz', '10'],
  ['Potatoes', '4.99', '5', 'lb', '8', 'oz', '15'],
  ['Green beans', '3.49', '1', 'lb', '4', 'oz', '5'],
  ['Butter', '4.99', '1', 'lb', '1', 'oz'],
  ['Garlic', '0.69', '2', 'oz', '0.25', 'oz', '10'],
];

function steakExample(c) {
  const { lines, totalCost } = costRows(STEAK_PLATE_ROWS, c.code);
  return { lines, total: totalCost, price: roundPriceUp(totalCost / 0.3) };
}

function truckExample(c) {
  const { totalCost } = costRows(TACOS_RECIPE.rows, c.code);
  const perTaco = totalCost / TACOS_RECIPE.makes;
  return { perTaco, perPlate: perTaco * 3, platePrice: roundPriceUp((perTaco * 3) / 0.3) };
}

/** Resolves copy that depends on the visitor's currency: plain strings pass through, functions get money helpers. */
export function resolveCopy(value, code = BASE_CURRENCY) {
  return typeof value === 'function' ? value(moneyFor(code)) : value;
}

export function resolveFaqs(faqs, code = BASE_CURRENCY) {
  return faqs.map((faq) => ({ q: faq.q, a: resolveCopy(faq.a, code) }));
}

/**
 * SEO pages served at /[slug].
 * kind 'tool'  — calculator-first landing pages (target "… calculator" searches)
 * kind 'guide' — how-to articles with an embedded calculator (target "how to …" searches)
 * extraCalculators: [{ afterSection, mode, anchorId, … }] puts more calculators between the sections.
 * Section extras: formula (string or list), table, items ([{ h3, body }]), sources (outside pages), link or links.
 */
export const SEO_LANDING_PAGES = [
  {
    kind: 'tool',
    slug: 'food-cost-calculator',
    eyebrow: 'Free · no sign-up',
    navLabel: 'Food cost calculator',
    h1: 'Food cost calculator: food cost %, plate cost and menu price',
    subtitle:
      'Enter what you paid and how much each dish uses. Get the plate cost, food cost %, a menu price and profit, with unit conversion and waste.',
    metaTitle: 'Food Cost Calculator (Free): Food Cost %, Plate & Menu Price',
    compactIntro: true,
    answerFirst: true,
    metaDescription:
      'Enter what you paid for each ingredient and see the cost per serving, food cost %, profit and a price to charge. For restaurants, cafés and caterers.',
    dateModified: '2026-12-23',
    quickAnswer: {
      q: 'How do you calculate food cost?',
      a: 'Food cost per plate = total ingredient cost ÷ number of plates. Food cost % = food cost per plate ÷ selling price × 100; most restaurants aim for 28–35%. This free food cost calculator does both, with unit conversion and waste.',
    },
    calculator: { mode: 'recipe', preset: 'pasta', costLabel: 'Cost per serving', fullCost: true },
    extraCalculators: [{ afterSection: 2, mode: 'portion', anchorId: 'portion-calculator', title: 'Portion cost calculator: one ingredient' }],
    sections: [
      {
        h2: 'How the food cost calculator works',
        list: [
          'Name the dish and how many plates or portions the recipe makes',
          'For each ingredient, enter what you paid and the pack size, then how much the dish uses (any units: kg, g, oz, lb, l, ml, cups)',
          'Add a waste % for anything you trim: the cost is divided by the usable share',
          'Read the cost per serving, then set a target food cost % to get the menu price, or type your own price to see food cost % and profit',
        ],
        formula: 'Food cost % = plate cost ÷ menu price × 100 · Menu price = plate cost ÷ target %',
        link: { href: '/how-to-calculate-food-cost', label: 'Read the food cost formula guide, with worked examples →' },
      },
      {
        h2: 'How to calculate food cost per plate',
        formula: 'Plate cost formula: plate cost = the cost of every portion on the plate added together',
        body: (c) => {
          const steak = steakExample(c);
          return [
            `Plate cost is every component a guest gets, including sauce and garnish. This example is a sirloin steak plate with trim and peel counted. The plate costs ${c.m(steak.total)}, so at a 30% food cost it should sell for at least ${c.m(steak.price)}.`,
          ];
        },
        table: (c) => {
          const steak = steakExample(c);
          return {
            caption: 'Plate cost example: sirloin steak plate',
            head: ['On the plate', 'Portion', 'Waste', 'Cost'],
            rows: [
              ...steak.lines.map((line) => [line.name, `${line.useQty} ${line.useUnit}`, line.wastePercent ? `${line.wastePercent}%` : 'None', c.m(line.cost)]),
              ['Plate cost', '', '', c.m(steak.total)],
            ],
          };
        },
      },
      {
        h2: 'Portion cost calculator: what one portion costs',
        formula: 'Portion cost = price paid ÷ pack size × portion size ÷ (1 − waste %)',
        body: (c) => {
          const steak = steakExample(c);
          const sirloin = steak.lines[0];
          return [
            `Use this one when you only need a single item: a steak, a fish fillet, a scoop of slaw. Sirloin at ${c.m(sirloin.price)} a pound, an 8 oz portion and 10% trim: ${c.m(sirloin.price)} ÷ 16 × 8 ÷ 0.90 = ${c.m(sirloin.cost)}.`,
            'Waste pushes the cost up because you pay for 100% of the steak and serve 90% of it. Portion control matters for the same reason: an 8 oz portion plated at 9 oz costs 12.5% more, and the guest pays the same price.',
          ];
        },
      },
      {
        h2: 'How to calculate food cost per serving for a batch',
        body: (c) => [
          `For soup, curry, pasta bake or anything made in one pot, cost the whole batch and divide by the servings you get out of it. A pot of soup with ${c.m(c.p(14.4))} of ingredients that fills 12 bowls has a cost per serving of ${c.m(c.p(14.4) / 12)}. In the calculator, put 12 in “Yield” and pick “Serving” as the unit, and it works as a cost per serving calculator.`,
          'Count the servings you really get, after cooking and with your own ladle. A recipe that says 12 but fills 10 bowls costs 20% more per serving than you think.',
        ],
        link: { href: '/recipe-cost-calculator', label: 'Costing a batch of baked goods? Use the recipe cost calculator →' },
      },
      {
        h2: 'What people use this food costing calculator for',
        items: [
          {
            h3: 'Restaurant food cost calculator',
            body: 'Cost each dish on the menu with its trim, then check which ones are over your target. It works as a restaurant cost calculator for ingredients only: labor, rent and energy have to come out of the profit it shows.',
          },
          {
            h3: 'Plate cost calculator',
            body: 'Set the yield to 1 plate and add every component, down to the lemon wedge. The result is what that plate costs you to send out.',
          },
          {
            h3: 'Meal cost calculator for meal prep',
            body: 'Enter the whole cook, set the yield to the number of boxes, and add the containers as an ingredient. The cost per meal is the batch divided by the boxes.',
          },
          {
            h3: 'Food pricing calculator',
            body: 'Already know what the dish costs? Change the target % and watch the suggested price move, or type the price you have in mind and see what is left as profit.',
          },
        ],
        links: [
          { href: '/menu-pricing-calculator', label: 'Pricing a whole menu? Use the menu pricing calculator →' },
          { href: '/catering-pricing-calculator', label: 'Cooking for an event? Use the catering calculator →' },
          { href: '/restaurant-inventory-template', label: 'Counting stock? Get the free inventory spreadsheet →' },
          { href: '/food-inventory-software', label: 'Or count your inventory online, free →' },
        ],
      },
      {
        h2: 'Food cost, cost per serving and menu price: what each number means',
        list: [
          'Portion cost: one item on the plate, such as an 8 oz steak or a 4 oz side',
          'Cost per serving (plate cost): all the ingredients one guest gets',
          'Food cost %: the share of the menu price that goes on ingredients',
          'Suggested menu price: the price that hits your target food cost %',
          'Profit per plate: menu price minus plate cost, before labor and overheads',
        ],
      },
    ],
    bulletsTitle: 'Want to keep your numbers? The free CostMyDish app also:',
    bullets: [
      'Saves every ingredient price to your Library, ready to reuse in any dish',
      'Updates every dish automatically when a buy price changes',
      'Lets you sell one recipe several ways (by the slice and whole) with profit for each',
      'Flags dishes that drift over your target food cost %',
      `Free plan: ${FREE_PLAN_LIMITS}, no credit card`,
    ],
    faqs: [
      {
        q: 'Is this food cost calculator free?',
        a: 'Yes. You can use the food cost calculator free, as often as you like, without an account. If you want to keep a dish, a free CostMyDish account saves it.',
      },
      {
        q: 'How does this food cost calculator work?',
        a: 'For each ingredient it divides what you paid by the amount you bought, converts units (kg to g, liters to ml, cups to ml and so on), multiplies by the amount you use, and adds waste. It adds the lines up, divides by how many servings the recipe makes, and divides that by your target food cost % to suggest a price.',
      },
      {
        q: 'Can I use it as a food price calculator for things I sell?',
        a: 'Yes, for anything made from ingredients: plates, sandwiches, jars, boxes and drinks. Count the packaging as an ingredient, set your target food cost % and read the price per serving.',
      },
      {
        q: 'What food cost percentage should I enter?',
        a: 'Most restaurants aim for 28–35%, so the calculator starts at 30%. Our food cost formula guide lists the sources and explains when to go higher or lower.',
      },
      {
        q: 'Why does waste % make the cost go up?',
        a: 'If 10% of a chicken breast is trimmed off, only 90% of what you paid for ends up on the plate. The calculator divides by the usable share (cost ÷ 0.9), so the trim is charged to the portions you serve.',
      },
      {
        q: 'What does a 30% food cost mean?',
        a: (c) => `It means ingredients take 30% of the selling price. A dish that costs ${c.m(c.p(3))} to make and sells for ${c.m(c.p(3) / 0.3)} has a 30% food cost; the other 70% has to cover labor, rent, other costs and profit.`,
      },
      {
        q: 'Is there a free app that calculates food cost?',
        a: 'Yes. CostMyDish has a free plan on the web, iPhone and Android: it saves your ingredient prices once, costs every recipe from them and updates all your dishes when a price changes. This calculator needs no account at all.',
      },
      {
        q: 'Is this the same maths as the CostMyDish app?',
        a: 'Yes. The calculator uses the same unit conversions, waste formula and price rounding as the app, so a dish costed here shows the same numbers in the app.',
      },
    ],
  },
  {
    kind: 'tool',
    slug: 'recipe-cost-calculator',
    eyebrow: 'Free · no sign-up',
    navLabel: 'Recipe cost calculator',
    h1: 'Free recipe cost calculator: cost per serving and selling price',
    subtitle:
      'Work out exactly what a recipe costs to make, what each serving costs, and what to charge. Change the example cookies or start with your own recipe.',
    compactIntro: true,
    metaTitle: 'Free Recipe Cost Calculator: Cost Any Recipe in Minutes',
    metaDescription:
      'Type what you paid and how much you use. See what the batch costs, what each cookie, slice or serving costs, and what to charge. Any unit, any currency.',
    dateModified: '2026-12-23',
    quickAnswer: {
      q: 'How do you calculate the cost of a recipe?',
      a: 'For each ingredient: price paid ÷ amount bought × amount used. Add the ingredients for the recipe cost, then divide by the number of servings. The recipe cost calculator above does it for you: type what you paid for each pack and how much of it you use.',
    },
    calculator: { mode: 'recipe', preset: 'cookies', title: 'Recipe cost calculator', fullCost: true },
    sections: [
      {
        h2: 'How to calculate food cost for a recipe',
        list: [
          'List every ingredient, including small ones like salt, oil and vanilla',
          'Next to each, write what you paid and the pack size (for example 1 kg of butter)',
          'Write how much the recipe uses, in the same kind of unit: weight with weight, volume with volume',
          'Work out each line: price paid ÷ pack size × amount used',
          'Add the lines for the batch cost, then divide by how many the recipe makes',
        ],
        formula: ['Ingredient cost = price paid ÷ amount bought × amount used', 'Cost per serving = total recipe cost ÷ number of servings'],
        link: { href: '/recipe-costing', label: 'Read the full recipe costing guide: yield, waste and keeping prices up to date →' },
      },
      {
        h2: 'Recipe costing example: 24 chocolate chip cookies',
        body: (c) => {
          const cookies = cookieExample(c);
          return [
            `This is the recipe the calculator opens with. The batch costs ${c.m(cookies.totalCost)} and makes ${cookies.makes}, so each cookie costs about ${c.m(cookies.perCookie)}. At a 30% food cost, the lowest price per cookie is ${c.m(cookies.minimum)}, before your time and packaging.`,
          ];
        },
        table: (c) => {
          const cookies = cookieExample(c);
          return {
            caption: 'What goes into the batch cost',
            head: ['Ingredient', 'You paid', 'Used', 'Cost'],
            rows: [
              ...cookies.lines.map((line) => [line.name, `${c.m(line.price)} for ${line.buyQty} ${line.buyUnit}`, `${line.useQty} ${line.useUnit}`, c.m(line.cost)]),
              ['Batch total', '', '', c.m(cookies.totalCost)],
            ],
          };
        },
      },
      {
        h2: 'How to calculate ingredient cost',
        body: (c) => {
          const cookies = cookieExample(c);
          const butter = cookies.line('Butter');
          return [
            `Divide what you paid by the pack size to get a price per gram, ml or piece, then multiply by the amount used. Butter at ${c.m(butter.price)} for 1 kg is ${c.m(butter.price)} ÷ 1,000 per gram, so 150 g costs ${c.m(butter.cost)}.`,
            'You can use this page as an ingredient cost calculator on its own: clear the example, add one ingredient and read the cost next to its name. Add a waste % for anything you peel, trim or bone, because you pay for the part you throw away.',
            'Recipe in cups, flour bought by the kilo? Turn the cups into grams first.',
          ];
        },
        links: [
          { href: '/cups-to-grams', label: 'Convert cups to grams for flour, sugar, butter and more →' },
          { href: '/recipe-converter', label: 'Scale the recipe to a bigger or smaller batch →' },
          { href: '/recipe-nutrition-calculator', label: 'See calories and macros per serving →' },
          { href: '/nutrition-label-maker', label: 'Make a Nutrition Facts label from the recipe →' },
          { href: '/unit-price-calculator', label: 'Find the cheapest pack of an ingredient →' },
        ],
      },
      {
        h2: 'How to calculate cost per serving and set a price',
        body: (c) => [
          `Put the number of servings, slices or pieces in “Yield”. A traybake with ${c.m(c.p(9.6))} of ingredients cut into 16 costs ${c.m(c.p(9.6) / 16)} a piece. Cut it into 12 and each piece costs ${c.m(c.p(9.6) / 12)}.`,
          'To use it as a recipe price calculator, set your target food cost %. The suggested price is the cost per serving divided by that target. Type your own price instead and you see the food cost % and the profit.',
        ],
        link: { href: '/food-cost-calculator', label: 'Costing restaurant plates? Use the food cost calculator →' },
      },
      {
        h2: 'Recipe cost calculator for baking',
        body: [
          'Bakers usually buy flour and sugar in big bags and use them in grams, so the unit conversion does most of the work. Add boxes, liners and labels as ingredients, bought by the pack and used by the piece.',
          'As a cookie pricing calculator it gives you the ingredient cost per cookie and a price from your target %. That price does not pay you for your time. If you decorate by hand or sell custom orders, add your hours with one of these:',
        ],
        links: [
          { href: '/bakery-pricing-calculator', label: 'Bakery pricing calculator →' },
          { href: '/pricing/cookies', label: 'What to charge for cookies →' },
        ],
      },
    ],
    bulletsTitle: 'Keep your recipes in a free account:',
    bullets: [
      'Type what you’re making, add ingredients, and see the cost live as you go',
      'Ingredients you add are saved to your Library for the next recipe',
      'Per-ingredient breakdown shows which ingredient eats your margin',
      'Mix kg, g, oz, lb, ml, cups and spoons: conversions are automatic',
      'Any currency: $, £, €, ₹, A$, C$ and more',
    ],
    faqs: [
      {
        q: 'Is the recipe cost calculator free?',
        a: 'Yes. You can use the recipe cost calculator free, without an account or email. Create a free account only if you want to save the recipe.',
      },
      {
        q: 'How do you cost out a recipe quickly?',
        a: 'Keep your receipts next to you, enter the most expensive ingredients first (butter, meat, cheese, chocolate), then fill in the small ones. If you want to learn how to cost out a recipe by hand, follow the steps and the worked example above.',
      },
      {
        q: 'How is recipe cost different from food cost %?',
        a: (c) => {
          const cost = c.p(0.6);
          const price = c.p(2);
          return `Recipe cost is what the ingredients cost you. Food cost % compares that to the selling price: cost per serving ÷ price × 100. A ${c.m(cost)} cookie sold for ${c.m(price)} has a ${pct((cost / price) * 100)} food cost.`;
        },
      },
      {
        q: 'How much should I sell a recipe for?',
        a: (c) => `Divide the cost per serving by your target food cost %. With a 30% target, a serving that costs ${c.m(c.p(1.5))} should sell for at least ${c.m(c.p(1.5) / 0.3)} (cost ÷ 0.30). Bakers who make everything by hand usually add their time on top.`,
      },
      {
        q: 'Can I cost a recipe that uses cups but I buy flour by the kg?',
        a: 'Convert the cups to grams first, because volume and weight only convert if you know the ingredient. One US cup of all-purpose flour is about 120 g. Then buy in kg, use in grams, and the calculator does the rest.',
      },
      {
        q: 'Is there an app that calculates the cost of a recipe?',
        a: 'Yes. The CostMyDish app (web, iPhone and Android, with a free plan) costs recipes from your saved ingredient prices and recalculates every recipe when a price changes.',
      },
      {
        q: 'Can I download a free recipe cost calculator for Excel?',
        a: 'Yes. The free recipe costing template works in Excel, Google Sheets and Numbers, with unit conversion, waste % and suggested price built in.',
      },
      {
        q: 'Who uses a recipe costing calculator?',
        a: 'Home bakers selling cakes and cookies, cafés, food trucks, caterers, meal-prep businesses and independent restaurants: anyone who needs to price food so it makes a profit.',
      },
    ],
  },
  {
    kind: 'tool',
    slug: 'bakery-pricing-calculator',
    eyebrow: 'Bakery pricing calculator',
    navLabel: 'Bakery pricing calculator',
    h1: 'How to price baked goods: free baked goods pricing calculator',
    subtitle:
      'A baking cost calculator for home bakers and bakeries: find what each slice, cookie or loaf really costs you, then the price that covers your time and hits your margin.',
    metaTitle: 'How to Price Baked Goods: Free Bakery Pricing Calculator',
    metaDescription:
      'Free bakery pricing calculator: cost any recipe, get cost per slice, cookie or loaf, add packaging and your time, and set a profitable price.',
    dateModified: '2026-12-23',
    calculator: { mode: 'recipe', preset: 'cake', title: 'Bakery pricing calculator', fullCost: 'open' },
    sections: [
      {
        h2: 'How to price baked goods in 4 steps',
        list: [
          'Cost the recipe: every ingredient from what you paid, including frosting, fillings and toppings',
          'Divide by what the batch makes to get the cost per slice, cookie, cupcake or loaf',
          'Add packaging (boxes, liners, bags, labels) per item',
          'Set the price: either cost per item ÷ 25–35% target, or ingredients + packaging + your time + 10–20% overheads, plus profit',
        ],
        body: [
          'Home bakers selling custom orders should use the second method — time is usually the biggest cost. Shops selling at volume often start from the food cost % method. Open “Packaging, time and overheads” in the calculator to see the full cost and what is really left per item, or use the cake pricing calculator to build the price up from your hours.',
        ],
        links: [
          { href: '/how-to-start-a-home-bakery', label: 'Not selling yet? How to start a home bakery →' },
          { href: '/bakery-ingredient-prices', label: 'What US bakers pay for butter, flour, sugar and eggs (2026 data) →' },
          { href: '/bakery-order-form', label: 'Take custom orders with a free order form and invoice →' },
          { href: '/food-label-maker', label: 'Print ingredient and allergen labels →' },
        ],
      },
      {
        h2: 'What a baking cost calculator should include',
        list: [
          'Ingredients at today’s prices — butter, eggs and chocolate move the most',
          'Small items: vanilla, baking powder, salt, sprinkles',
          'Waste: trimmed cake tops, broken cookies, test bakes',
          'Packaging per item, not per pack',
          'Your hours and an hourly rate, plus energy and fees',
        ],
      },
    ],
    bulletsTitle: 'What bakers do with a free account:',
    bullets: [
      'Price the same cake by the slice and as a whole cake, with profit for each',
      'Save packaging, minutes and overheads with each bake and see the real profit',
      'Update the price of butter or eggs once — every bake recalculates',
      'See which bakes are over your target food cost %',
      'Start free — upgrade only when your menu grows',
    ],
    faqs: [
      {
        q: 'What food cost % should a bakery aim for?',
        a: 'Many bakeries aim for 25–35% ingredient cost. Home bakers who sell custom cakes often land well below that, because their time is the biggest cost. See our guide on how to price cakes for including labor.',
      },
      {
        q: 'How do I price a cake by the slice?',
        a: 'Set “It makes” to the number of slices (for example 12) and enter your price per slice. The calculator shows cost per slice, profit per slice and the suggested slice price.',
      },
      {
        q: 'Is this only for professional bakeries?',
        a: `No. Home bakers selling at markets, online or to friends use it to stop undercharging. The free plan covers ${FREE_PLAN_LIMITS}.`,
      },
    ],
  },
  {
    kind: 'tool',
    slug: 'menu-pricing-calculator',
    eyebrow: 'Free · no sign-up',
    navLabel: 'Menu pricing calculator',
    h1: 'Menu pricing calculator: how to price a menu for profit',
    subtitle:
      'Cost a menu item from your supplier prices, including trim and waste, and get the menu price that hits your target food cost %. Built for restaurants, cafés and food trucks.',
    compactIntro: true,
    metaTitle: 'Menu Pricing Calculator: How to Price a Menu',
    metaDescription:
      'Cost a dish from your supplier prices and get a menu price that hits your target. Free, with the formula and five pricing methods, each worked through.',
    dateModified: '2026-12-23',
    quickAnswer: {
      q: 'How do you calculate menu prices?',
      a: (c) => `Menu price = plate cost ÷ target food cost %. With a 30% target, a dish that costs ${c.m(c.p(4.2))} to plate should sell for at least ${c.m(c.p(14))} (cost ÷ 0.30). This menu pricing calculator costs the plate, waste included, and works out the price.`,
    },
    calculator: { mode: 'recipe', preset: 'pasta', title: 'Menu pricing calculator', fullCost: true },
    menuList: true,
    sections: [
      {
        h2: 'How to price menu items in 4 steps',
        formula: 'Menu pricing formula: menu price = plate cost ÷ target food cost %',
        list: (c) => {
          const plate = plateExample(c);
          return [
            'Cost the plate: add up every ingredient from your current supplier prices, including trim and waste',
            'Pick a target food cost %. Most restaurants aim for 28–35%',
            `Divide the plate cost by the target: ${c.m(plate.cost)} ÷ 0.30 = ${c.m(plate.minimum)} minimum menu price`,
            `Round up to a menu-friendly price (${c.$(10.95)} or ${c.$(11.5)}) and check it against what nearby places charge`,
          ];
        },
        link: { href: '/how-to-calculate-food-cost', label: 'How to calculate food cost percentage, with worked examples →' },
      },
      {
        h2: 'Menu pricing methods, each with a worked number',
        body: (c) => [
          `Every row prices the same dish, which costs ${c.m(c.p(4.2))} to plate. The methods land close together here, but they drift apart on very cheap and very expensive dishes, which is why it pays to check two.`,
        ],
        table: (c) => {
          const cost = c.p(4.2);
          const costs = c.p(30000);
          const perPlate = costs / 3000;
          const rival = c.p(14.5);
          return {
            caption: 'Five menu pricing methods for one dish',
            head: ['Method', 'How it works', 'Worked example', 'Best for'],
            rows: [
              ['Food cost %', 'Plate cost ÷ target %', `${c.m(cost)} ÷ 0.30 = ${c.m(cost / 0.3)}`, 'A first price for any dish'],
              ['Pricing factor (mark-up)', '1 ÷ target %, then multiply', `1 ÷ 0.30 = 3.33; ${c.m(cost)} × 3.33 = ${c.m(cost * 3.33)}`, 'Pricing many dishes quickly'],
              ['Contribution margin (gross profit)', 'Plate cost + what each plate must earn', `${c.w(costs).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} labor, rent and profit ÷ 3,000 plates = ${c.m(perPlate)}; ${c.m(cost)} + ${c.m(perPlate)} = ${c.m(cost + perPlate)}`, 'Expensive mains such as steak'],
              ['Competitor pricing', 'Start from local prices, then check your cost', `Nearby price ${c.m(rival)}; ${c.m(cost)} ÷ ${c.m(rival)} = ${pct((cost / rival) * 100)} food cost`, 'Dishes guests compare, like burgers'],
              ['Value pricing', 'Charge for what makes it special', `A signature version at ${c.m(c.p(17))}: ${pct((cost / c.p(17)) * 100)} food cost, ${c.m(c.p(17) - cost)} left`, 'Dishes only you serve'],
            ],
          };
        },
        sources: [{ href: 'https://psu.pb.unizin.org/hmd329/chapter/ch8/', label: 'Penn State: menu and recipe pricing (mark-up and contribution margin)' }],
      },
      {
        h2: 'Restaurant menu pricing strategies',
        items: (c) => [
          { h3: 'Mix your targets', body: 'One food cost % for the whole menu makes steak look too expensive and leaves money behind on soup. Set a higher % for costly mains and a lower one for drinks, soup and desserts, then check the average.' },
          { h3: 'Price by section', body: 'Keep dishes in one section within a narrow range, so guests choose what they feel like eating rather than the cheapest line.' },
          { h3: 'Offer sizes', body: `A small and a large plate share the same labor. If the large uses ${c.m(c.p(1.4))} more food and sells for ${c.m(c.p(4))} more, it adds ${c.m(c.p(2.6))} of profit.` },
          { h3: 'Re-cost when supplier prices move', body: 'A menu price is only right for the ingredient prices it was set on. Re-check your best sellers first, because a small loss on each one adds up fastest.' },
        ],
        link: { href: '/menu-engineering', label: 'Next step: sort your dishes with the menu engineering matrix →' },
      },
      {
        h2: 'Menu costing: work out the whole menu',
        body: [
          'Menu costing means knowing the plate cost, price, food cost % and profit of every dish, side by side. Cost a plate in the calculator, then type each plate cost into “Price several dishes at once” to price the whole list with one target and one rounding rule. Download it as a spreadsheet, or keep the dishes in a free account.',
          'Cost each dish on its own rather than averaging the menu. An average can sit on target while one popular dish loses money on every plate.',
        ],
        links: [
          { href: '/recipe-costing-template', label: 'Download the free Excel template with a menu costing sheet →' },
          { href: '/food-truck-menu-pricing', label: 'Pricing a food truck menu? Read the food truck guide →' },
          { href: '/pour-cost-calculator', label: 'Selling drinks too? Work out the pour cost →' },
        ],
      },
      {
        h2: 'How to price food in a restaurant when costs are uneven',
        body: (c) => [
          `Food cost % is a starting point, not a rule. A ${c.m(c.p(1))} soup at 30% would sell for only ${c.m(roundPriceUp(c.p(1) / 0.3))}, which leaves ${c.m(roundPriceUp(c.p(1) / 0.3) - c.p(1))} to pay for the bowl to be served and washed. A ${c.m(c.p(12))} steak at 30% would need to sell for ${c.m(c.p(40))}, which may be more than your guests will pay.`,
          `Priced at ${c.m(c.p(6))}, the soup runs at ${pct(100 / 6)} food cost and earns ${c.m(c.p(5))}. Priced at ${c.m(c.p(32))}, the steak runs at 37.5% and earns ${c.m(c.p(20))}. Both are better menu prices than the formula gave on its own.`,
        ],
      },
    ],
    bulletsTitle: 'Keep your whole menu on target with a free account:',
    bullets: [
      'Home screen highlights dishes that are over your target food cost %',
      'Filter dishes by On target and Over target',
      'Update a supplier price once and every dish that uses it recalculates',
      'Count your inventory on the website with the same ingredients, no POS needed',
      `Free to start; unlimited dishes on Business for ${BUSINESS_MONTHLY_PRICE}/month`,
    ],
    faqs: [
      {
        q: 'What is the 30% rule in restaurants?',
        a: 'It is the rule of thumb that ingredients should cost about 30% of a dish’s menu price, leaving 70% for labor, rent, other costs and profit. Most restaurants aim for 28–35%.',
      },
      {
        q: 'How do I calculate the cost of a whole menu?',
        a: 'Cost each dish separately (ingredients per plate, including waste), then compare each plate cost with its menu price. Price the menu dish by dish rather than averaging, so one cheap dish doesn’t hide an expensive one.',
      },
      {
        q: 'Is this menu price calculator free?',
        a: 'Yes. Cost as many dishes as you like without an account. If you want to keep them, a free CostMyDish account saves your dishes and ingredient prices.',
      },
      {
        q: 'How often should I update my menu prices?',
        a: 'Check your best sellers whenever a main ingredient changes price, and the whole menu each time you reprint it. If a dish has moved a few points over its target, change the price, the portion or the ingredient.',
      },
      {
        q: 'How does CostMyDish compare to meez or xtraCHEF?',
        a: 'meez and xtraCHEF add team, inventory and invoice features; meez’s pricing page lists plans from $24 a month up to Enterprise. CostMyDish focuses on dish costs and margins for one owner or a small team kitchen, with labels, nutrition, scaling and an inventory count on the website: free to start, and unlimited dishes for $9.99 a month. See our food costing software comparison for details.',
      },
      {
        q: 'How do I include waste and trim?',
        a: 'Enter a waste % on the ingredient, for example 10% for chicken trim. The cost is divided by the usable share, so the plate cost reflects what you actually paid for.',
      },
      {
        q: 'What about food trucks and caterers?',
        a: 'Same calculator and app. Cost combos, catering trays and single items, and add more than one way to sell the same recipe.',
      },
    ],
  },

  {
    kind: 'guide',
    slug: 'how-to-calculate-food-cost',
    eyebrow: 'Guide · Food cost formula',
    navLabel: 'Food cost formula & percentage',
    h1: 'How to calculate food cost: formula, percentage and examples',
    compactIntro: true,
    subtitle:
      'The food cost formula for one dish and for a week or month, with a calculator, worked examples and the food cost percentage to aim for.',
    metaTitle: 'Food Cost Formula: How to Calculate Food Cost Percentage',
    metaDescription:
      'Work out what a plate costs and the share of its price that goes on ingredients. Free calculator, worked examples, yield, variance and a good target to aim for.',
    datePublished: '2026-10-28',
    dateModified: '2026-12-22',
    quickAnswer: {
      q: 'What is the food cost formula?',
      a: (c) => {
        const plate = plateExample(c);
        return `Food cost % = ingredient cost per serving ÷ selling price × 100. A plate with ${c.m(plate.cost)} of ingredients that sells for ${c.w(plate.sell)} has a ${formatPercent(plate.percent)} food cost. For a week or month, use (opening stock + purchases − closing stock) ÷ food sales × 100. Most restaurants aim for 28–35%.`;
      },
    },
    calculator: { mode: 'quick', title: 'Food cost percentage calculator' },
    extraCalculators: [
      { afterSection: 0, mode: 'inventory', anchorId: 'stock-method-calculator', title: 'Food cost percentage for a week or month (stock method)' },
    ],
    secondCalculator: { mode: 'recipe', preset: 'pasta', anchorId: 'plate-calculator', title: 'Food cost per plate: chicken alfredo, 4 plates' },
    sections: [
      {
        h2: 'The food cost percentage formula, for a dish and for a month',
        formula: [
          'One dish: food cost % = ingredient cost per serving ÷ selling price × 100',
          'Week or month: food cost % = (opening stock + purchases − closing stock) ÷ food sales × 100',
        ],
        body: (c) => {
          const plate = plateExample(c);
          const inv = inventoryExample(c);
          return [
            `Use the first formula when you set or check a price. A pasta dish that costs ${c.m(plate.cost)} in ingredients and sells for ${c.m(plate.sell)}: ${c.m(plate.cost)} ÷ ${c.m(plate.sell)} × 100 = ${formatPercent(plate.percent)}. The other ${c.m(plate.profit)} is gross profit.`,
            `Use the second to see how the whole kitchen did. Opening stock ${c.w(inv.opening)} + purchases ${c.w(inv.purchases)} − closing stock ${c.w(inv.closing)} = ${c.w(inv.used)} of food used. On ${c.w(inv.sales)} of food sales that is ${c.w(inv.used)} ÷ ${c.w(inv.sales)} × 100 = ${pct(inv.percent)}. Accountants call the food used your cost of goods sold (COGS).`,
            'The same food cost equation works in three directions. Know any two of the numbers and you can find the third:',
          ];
        },
        table: (c) => {
          const plate = plateExample(c);
          return {
            caption: 'One food costing formula, three uses',
            head: ['You want', 'Formula', 'Example'],
            rows: [
              ['Food cost %', 'cost ÷ price × 100', `${c.m(plate.cost)} ÷ ${c.m(plate.sell)} = ${formatPercent(plate.percent)}`],
              ['Selling price', 'cost ÷ target %', `${c.m(plate.cost)} ÷ 0.30 = ${c.m(plate.minimum)}`],
              ['Most you can spend on ingredients', 'price × target %', `${c.m(plate.sell)} × 0.30 = ${c.m(plate.sell * 0.3)}`],
            ],
          };
        },
      },
      {
        h2: 'What is food cost?',
        body: [
          'Food cost is what you spend on the ingredients in the food you sell. It does not include labor, rent or energy.',
          'What is food cost percentage, then? It is that spend as a share of the selling price. A percentage lets you compare a sandwich with a steak, or this month with last month.',
          'Restaurant food cost is worth tracking both ways: per dish when you write the menu, and per week or month to check that the kitchen is hitting the numbers you planned.',
        ],
      },
      {
        h2: 'How to calculate food cost percentage, step by step',
        list: [
          'Cost one batch of the recipe: for each ingredient, (price paid ÷ amount bought) × amount used',
          'Divide the batch cost by the number of portions to get the cost per serving',
          'Divide the cost per serving by the selling price',
          'Multiply by 100: that is your food cost percentage',
          'Compare it with your target (for example 30%) and change the price or the recipe if it is over',
        ],
        body: (c) => {
          const cookies = cookieExample(c);
          const price = c.p(1);
          return [
            `Example: a batch of ${cookies.makes} cookies costs ${c.m(cookies.totalCost)}, so each cookie costs about ${c.m(cookies.perCookie)}. Sold at ${c.m(price)}, the food cost percentage is ${c.m(cookies.perCookie)} ÷ ${c.m(price)} × 100 ≈ ${pct((cookies.perCookie / price) * 100)}.`,
          ];
        },
      },
      {
        h2: 'Food costing example: one plate, line by line',
        list: (c) => {
          const pasta = pastaExample(c);
          return [
            `Write down what you paid and the pack size: fettuccine ${c.m(pasta.fettuccine.price)} for 500 g, chicken breast ${c.m(pasta.chicken.price)} per kg, cream ${c.m(pasta.cream.price)} per liter. Use today’s prices, not last year’s.`,
            'Write down what one batch uses: 400 g pasta, 500 g chicken, 300 ml cream, 80 g parmesan, 40 g butter, 15 g garlic. Weigh where you can.',
            `Convert units and cost each line. Cream: 300 ÷ 1,000 × ${c.m(pasta.cream.price)} = ${c.m(pasta.cream.cost)}. Pasta: 400 ÷ 500 × ${c.m(pasta.fettuccine.price)} = ${c.m(pasta.fettuccine.cost)}.`,
            `Add waste and trim by dividing by the usable share. Chicken at 10% trim: ${c.m(pasta.chickenBeforeWaste)} ÷ 0.90 = ${c.m(pasta.chicken.cost)}.`,
            `Add the lines (${c.m(pasta.totalCost)} for the batch) and divide by the ${pasta.makes} plates: about ${c.m(pasta.perPlate)} per plate. At a 30% target the minimum price is ${c.m(pasta.summary.suggestedPrice)}; at ${c.m(pasta.sellAt)} the food cost is ${formatPercent(pasta.summary.foodCostPercent)}.`,
          ];
        },
        body: [
          'Food costing goes wrong when units mix. Weight converts to weight and volume to volume, but you can’t turn grams into cups without knowing the ingredient’s density, so buy and use in the same kind of unit. The calculator at the bottom of this page follows this exact example.',
        ],
        links: [
          { href: '/food-cost-calculator', label: 'Cost your own plate with the food cost calculator →' },
          { href: '/recipe-costing', label: 'Costing a batch? Read the recipe costing guide →' },
        ],
      },
      {
        h2: 'Yield percentage formula: cost the food you can use',
        formula: 'Yield % = usable weight ÷ weight bought × 100 · Real cost = price paid ÷ yield %',
        body: (c) => {
          const price = c.p(9);
          return [
            `You pay for the trim, the peel and the bones too. Food yield percentage tells you how much of what you bought reaches the plate. Buy 2 kg of chicken, trim it to 1.8 kg, and the yield is 1.8 ÷ 2 × 100 = 90%.`,
            `If that chicken cost ${c.m(price)} per kg, the usable meat really costs ${c.m(price)} ÷ 0.90 = ${c.m(price / 0.9)} per kg. Cost your recipes with that number. A 90% yield is the same as 10% waste in our calculators.`,
          ];
        },
      },
      {
        h2: 'How to calculate a menu price from a target food cost %',
        formula: 'Selling price = food cost per serving ÷ target food cost % (as a decimal)',
        list: (c) => {
          const pasta = c.p(4.2);
          const item = c.p(2);
          const burger = c.p(5.5);
          return [
            `A pasta dish costs ${c.m(pasta)} to make and you want a 30% food cost: ${c.m(pasta)} ÷ 0.30 = ${c.m(pasta / 0.3)}.`,
            `An item costs ${c.m(item)} and the target is 25%: ${c.m(item)} ÷ 0.25 = ${c.m(item / 0.25)}.`,
            `A burger costs ${c.m(burger)} and the target is 32%: ${c.m(burger)} ÷ 0.32 = ${c.m(burger / 0.32)}. Round up to a menu-friendly price.`,
          ];
        },
        body: [
          'Dividing by the target is not the same as adding the target on top: a 30% food cost means the price is 3.33 times the cost, not cost + 30%.',
        ],
        link: { href: '/menu-pricing-calculator', label: 'Compare the main ways to price a menu →' },
      },
      {
        h2: 'What is a good food cost percentage?',
        body: [
          'For most restaurants, a good food cost percentage is between 28% and 35%. There is no single ideal food cost percentage: a steakhouse normally runs higher than a pizza shop, and a kitchen with high rent or labor needs a lower number than one without.',
          'Real results sit in the same range. In the National Restaurant Association’s 2024 data, food and non-alcoholic drinks took a median 31.0% of sales at full-service restaurants selling $2 million or more a year, and 33.7% at smaller ones.',
          'If you are not sure where to start, set 30%, cost your five best sellers and see how far off they are. Count takeaway boxes and cups in the cost if every order leaves in one.',
        ],
        sources: [
          { href: 'https://restaurant.org/research-and-media/research/restaurant-economic-insights/analysis-commentary/higher-volume-restaurants-reported-lower-food-cost-ratios-in-2024/', label: 'National Restaurant Association' },
          { href: 'https://get.chownow.com/blog/restaurant-food-cost-percentage/', label: 'ChowNow' },
          { href: 'https://www.spoton.com/blog/how-to-calculate-food-cost/', label: 'SpotOn' },
        ],
      },
      {
        h2: 'Actual vs theoretical food cost',
        formula: 'Food cost variance = actual food cost % − theoretical food cost %',
        body: (c) => {
          const inv = inventoryExample(c);
          const theoretical = 27;
          return [
            'Theoretical food cost is what your dishes should cost if every plate is made exactly to the recipe. Actual food cost comes from stock counts and purchases, so it also includes waste, spillage, staff meals and heavy portions.',
            `The gap between them is your food cost variance. If stock counts say ${pct(inv.percent)} and your recipes say ${theoretical}%, the variance is ${Math.round(inv.percent) - theoretical} points. On ${c.w(inv.sales)} of food sales, that is ${c.w((inv.sales * (inv.percent - theoretical)) / 100)} of food you paid for and did not sell.`,
            'A small gap is normal. A gap that grows from one month to the next is the thing to look into.',
          ];
        },
      },
      {
        h2: 'How to control food cost',
        body: ['Food cost control is mostly routine: the same few checks, done every week.'],
        list: [
          'Count stock on the same day each week, at cost price, and work out the actual percentage',
          'Weigh portions and write the size on the recipe card',
          'Check deliveries against the invoice, and note any price that has moved',
          'Keep a waste sheet by the bin: what was thrown away, how much and why',
          'Re-cost a dish as soon as one of its main ingredients changes price',
        ],
      },
      {
        h2: 'How to reduce food cost when it is too high',
        list: [
          'Fix old prices first: re-cost your menu at what you pay today',
          'Raise the price of dishes that are over target, or swap one expensive ingredient',
          'Use trim in stocks, soups and specials instead of throwing it out',
          'Shorten the menu so you buy fewer ingredients that spoil',
          'Promote dishes that earn the most per plate, not just the ones with a low percentage',
        ],
        link: { href: '/menu-engineering', label: 'Find the dishes worth promoting with a menu engineering matrix →' },
      },
    ],
    bulletsTitle: 'Track food cost % for every dish with the free app:',
    bullets: [
      'Live food cost % and profit while you build a dish',
      'Green, yellow and red status against your own target',
      'Update an ingredient price once: every dish recalculates',
      `Free plan: ${FREE_PLAN_LIMITS}`,
    ],
    faqs: [
      {
        q: 'How do I calculate food cost percentage?',
        a: (c) => {
          const plate = plateExample(c);
          return `Divide the ingredient cost of one serving by its selling price and multiply by 100. ${c.m(plate.cost)} ÷ ${c.m(plate.sell)} × 100 = ${formatPercent(plate.percent)}.`;
        },
      },
      {
        q: 'How do I calculate food cost for one plate?',
        a: (c) => {
          const pasta = pastaExample(c);
          return `Cost each ingredient as (price paid ÷ amount bought) × amount used, add them up, and divide by the number of plates. A ${c.m(pasta.totalCost)} batch that makes ${pasta.makes} plates costs ${c.m(pasta.perPlate)} per plate.`;
        },
      },
      {
        q: 'How do I calculate a menu price from food cost percentage?',
        a: (c) => {
          const cost = c.p(4.2);
          return `Divide the cost per serving by the target as a decimal. A dish that costs ${c.m(cost)} at a 30% target should sell for at least ${c.m(cost / 0.3)}.`;
        },
      },
      {
        q: 'What is the ideal food cost percentage for a restaurant?',
        a: 'Most restaurants aim for 28–35%. The right target for yours depends on your labor, rent and price level: a dish that needs little prep can carry a higher food cost than one that takes a cook half an hour.',
      },
      {
        q: 'Should food cost % include packaging?',
        a: 'For takeaway, delivery and bakery boxes, yes: include packaging so the price covers it. In the CostMyDish app you can add packaging as an ingredient.',
      },
      {
        q: 'How often should I recalculate food cost?',
        a: 'Check a dish whenever one of its main ingredients changes price, and work out actual food cost weekly or monthly from stock counts so problems show up early.',
      },
      {
        q: 'What does a 28% food cost mean?',
        a: (c) => `Ingredients take 28% of the selling price. A dish selling for ${c.m(c.p(15))} at a 28% food cost uses ${c.m(c.p(15) * 0.28)} of ingredients.`,
      },
      {
        q: 'What is the 30/30/30 rule for restaurants?',
        a: 'A budgeting rule of thumb: about 30% of sales on food cost, 30% on labor, 30% on rent and other costs, and 10% left as profit. Treat it as a starting point; actual splits vary by concept.',
      },
      {
        q: 'How do I calculate food cost for a day or a week?',
        a: 'Use the stock method: (opening stock + purchases − closing stock) ÷ food sales × 100. Compare the result with the theoretical food cost from your recipes to spot waste or portioning problems.',
      },
    ],
  },
  {
    kind: 'guide',
    slug: 'recipe-costing',
    dateModified: '2026-12-23',
    eyebrow: 'Guide · Recipe costing',
    navLabel: 'Recipe costing guide',
    h1: 'Recipe costing guide: units, yield and cost per portion',
    subtitle:
      'A practical recipe costing method for bakers, cafés and restaurants — what to record, how to handle units and yield, and how to keep costs up to date.',
    metaTitle: 'Recipe Costing Guide: Yield, Units and Cost per Portion',
    metaDescription:
      'Recipe costing explained: what to write down, how units and yield change the numbers, and how to keep costs current. With a 24-cookie worked example.',
    quickAnswer: {
      q: 'How does recipe costing work?',
      a: 'List every ingredient with what you paid and the pack size, work out the cost of the amount each recipe uses, and add them up for the batch cost. Divide by the number of portions the batch makes for the cost per portion.',
    },
    calculator: { mode: 'recipe', preset: 'cookies', title: 'Worked example: 24 chocolate chip cookies' },
    calculatorAfterSection: 2,
    sections: [
      {
        h2: 'What is recipe costing?',
        body: [
          'Recipe costing means working out exactly what one batch of a recipe — and one portion of it — costs in ingredients. It is the starting point for pricing, spotting dishes that lose money, and noticing when supplier price rises eat your margin.',
        ],
        link: { href: '/how-to-calculate-food-cost', label: 'The food cost formula and food cost percentage, explained →' },
      },
      {
        h2: 'What you need for each recipe',
        list: [
          'Every ingredient, including small ones (salt, oil, vanilla, garnish)',
          'The price you paid and the pack size for each ingredient',
          'The amount used in one batch, in a weight, volume or count unit',
          'Waste or trim % where it applies (meat, fish, fruit, vegetables)',
          'The yield: how many portions, slices or pieces the batch makes',
        ],
      },
      {
        h2: 'Worked example: chocolate chip cookies',
        body: (c) => {
          const cookies = cookieExample(c);
          const line = (name) => cookies.line(name);
          const smalls = line('Baking powder').cost + line('Salt').cost;
          return [
            `Flour at ${c.m(line('All-purpose flour').price)}/kg, 250 g used → ${c.m(line('All-purpose flour').cost)}. Butter ${c.m(line('Butter').price)}/kg, 150 g → ${c.m(line('Butter').cost)}. 2 eggs at ${c.m(line('Eggs').price)} → ${c.m(line('Eggs').cost)}. Sugar ${c.m(line('Sugar').price)}/kg, 100 g → ${c.m(line('Sugar').cost)}. Chocolate chips ${c.m(line('Chocolate chips').price)}/kg, 150 g → ${c.m(line('Chocolate chips').cost)}. Vanilla ${c.m(line('Vanilla extract').price)}/L, 5 ml → ${c.m(line('Vanilla extract').cost)}. Baking powder and salt add ${c.m(smalls)}.`,
            `The batch costs about ${c.m(cookies.totalCost)} and makes ${cookies.makes} cookies, so each cookie costs about ${c.m(cookies.perCookie)}. At a 30% target food cost the minimum price is ${c.m(cookies.minimum)} per cookie.`,
          ];
        },
      },
      {
        h2: 'Yield: the step most people skip',
        body: [
          'Cost is only useful per portion. Count what the batch actually produces after baking or cooking — not what the recipe card promises. If a cake is cut into 10 slices instead of 12, every slice costs 20% more.',
          'If you sell the same recipe in different ways — by the slice and as a whole cake, or a single item and a combo — work out the price for each one.',
        ],
      },
      {
        h2: 'Keep your recipe costs up to date',
        body: [
          'A recipe costing sheet is out of date the day an ingredient price changes. Keep one list of ingredient prices and have every recipe read from it, so one update fixes every recipe. That is how a free CostMyDish account works.',
        ],
      },
      {
        h2: 'Recipe costing template vs. an app',
        body: [
          'A spreadsheet template works for a handful of recipes, but formulas break when units mix and you have to update prices in many places. A recipe costing app stores your prices once, converts units for you and recalculates every recipe when a price changes.',
        ],
        link: { href: '/recipe-costing-template', label: 'Download our free recipe costing template (Excel & Google Sheets) →' },
      },
    ],
    bulletsTitle: 'Keep your recipes in a free account:',
    bullets: [
      'Type what you’re making and add ingredients — cost updates live',
      'Ingredients are saved to your Library and reused across recipes',
      'Per-ingredient breakdown, cost per portion and suggested price',
    ],
    faqs: [
      {
        q: 'How do you cost a recipe?',
        a: 'List every ingredient with the price you paid and pack size, work out the cost of the amount used, add them up, and divide by the number of portions.',
      },
      {
        q: 'What is the difference between recipe cost and plate cost?',
        a: 'Recipe cost is the whole batch; plate (portion) cost is the batch divided by the number of portions it makes.',
      },
      {
        q: 'Is there a free recipe costing template?',
        a: 'Yes — download our free recipe costing template for Excel or Google Sheets from the recipe costing template page. It converts units, adds waste and works out cost per portion and a suggested price. To save recipes and update prices in one place, use a free CostMyDish account.',
      },
    ],
  },
  {
    kind: 'tool',
    slug: 'cake-pricing-calculator',
    dateModified: '2026-12-23',
    eyebrow: 'Free tool · Cake pricing',
    navLabel: 'Cake pricing calculator',
    h1: 'Cake pricing and cake cost calculator: what to charge for a cake',
    subtitle:
      'Add your ingredients, packaging and hours. The calculator adds overheads and profit and gives you a price for the whole cake and per slice — free, no sign-up.',
    metaTitle: 'Cake Pricing & Cost Calculator (Free): What to Charge',
    metaDescription:
      'Free cake pricing and cake cost calculator: add ingredients, packaging, your hours and overheads to get the price to charge for a cake, whole and per slice.',
    quickAnswer: {
      q: 'How much does a cake cost to make?',
      a: (c) => {
        const cake = cakeExample(c);
        return `Our example 12-slice layer cake costs ${c.m(cake.ingredients)} in ingredients, about ${c.m(cake.perSlice)} a slice. With a box, ${cake.hours} hours of your time, overheads and profit, a fair price is about ${c.m(cake.price)}. Put your own numbers in the calculator above.`;
      },
    },
    calculator: { mode: 'recipe', preset: 'cake', pricing: 'cake', title: 'Cake cost and pricing calculator' },
    sections: [
      {
        h2: 'How the cake pricing calculator works',
        formula: 'Cake price = (ingredients + packaging + hours × hourly rate) × (1 + overheads %) × (1 + profit %)',
        body: (c) => {
          const cake = cakeExample(c);
          return [
            `The example is a 12-slice vanilla layer cake with cream cheese frosting: ${c.m(cake.ingredients)} ingredients + ${c.m(cake.packaging)} box and board + ${cake.hours} hours at ${c.w(cake.hourlyRate)} = ${c.m(cake.direct)}. Add ${CAKE_EXTRAS.overheadPercent}% overheads → ${c.m(cake.totalCost)}. Add ${CAKE_EXTRAS.profitPercent}% profit → ${c.m(cake.price)}, or ${c.m(cake.pricePerPortion)} a slice.`,
            `Ingredients end up around ${Math.round(cake.ingredientShare)}% of a fair custom-cake price. If your price is close to your ingredient cost, you are working for free.`,
          ];
        },
      },
      {
        h2: 'What to put in each box',
        list: (c) => [
          'Ingredients: everything in the cake, filling, frosting and decorations, costed from what you paid',
          'Packaging: cake box, board, dowels, toppers, ribbon',
          'Hours: baking, cooling, filling, decorating, clean-up and messaging the customer — not just oven time',
          `Hourly rate: what you would accept for any other job; ${c.$w(15)}–${c.$w(25)} is common for home bakers`,
          'Overheads: electricity, gas, equipment wear, card and marketplace fees, delivery — usually 10–20%',
          'Profit: on top of paying yourself, so the business can grow — usually 15–30%',
        ],
      },
      {
        h2: 'Cake pricing by the slice',
        body: [
          'Divide the whole-cake price by the number of slices for a per-slice price. Cafés selling single slices usually charge more per slice than the whole-cake price works out to, because each slice needs its own handling and packaging.',
        ],
        links: [
          { href: '/how-to-price-cakes', label: 'Read the full guide: how to price cakes →' },
          { href: '/bakery-order-form', label: 'Taking custom orders? Use the free cake order form →' },
          { href: '/cake-serving-chart', label: 'How many people each cake size serves →' },
        ],
      },
    ],
    bulletsTitle: 'What bakers do with a free account:',
    bullets: [
      'Save ingredient prices once and re-cost every cake in seconds',
      'Price the same cake by the slice and whole',
      'Save the box, your hours and overheads with each cake',
      'See every cake update when butter or eggs go up',
    ],
    faqs: [
      {
        q: 'What is a normal price for a cake?',
        a: 'Home bakers in the US commonly charge about $35–$60 for a plain 8-inch cake and $4–$8 per serving for decorated or custom cakes. Your price should start from your own ingredient cost plus your time, not from what others charge.',
      },
      {
        q: 'How do you calculate a cake’s selling price?',
        a: 'Add ingredient cost, packaging, your hours × hourly rate and an overhead percentage, then add profit. The calculator above does this and also shows the price per slice.',
      },
      {
        q: 'How much should I charge for a cake?',
        a: (c) => {
          const cake = cakeExample(c);
          return `Add ingredients, packaging and your hours at a fair rate, then add 10–20% for overheads and 15–30% profit. A 12-slice layer cake that costs ${c.m(cake.ingredients)} in ingredients and takes ${cake.hours} hours comes to about ${c.w(Math.round(cake.price))} at ${c.w(cake.hourlyRate)} an hour.`;
        },
      },
      {
        q: 'How do I calculate the cost of making a cake?',
        a: 'For each ingredient: (price paid ÷ pack size) × amount used. Add them all together for the ingredient cost, then add packaging. The calculator converts units (kg to g, liters to ml, dozen to each) for you.',
      },
      {
        q: 'Should I charge for my time?',
        a: 'Yes. Your time is usually the biggest cost in a custom cake. Leaving it out means you are paying customers to take your cakes.',
      },
      {
        q: 'How much should a slice of cake cost?',
        a: 'Divide the whole-cake price by the number of slices. For single slices sold in a café, many bakers aim for ingredients to be 25–35% of the slice price.',
      },
    ],
  },
  {
    kind: 'guide',
    slug: 'recipe-costing-template',
    eyebrow: 'Free download · Excel & Google Sheets',
    navLabel: 'Recipe costing template',
    h1: 'Free recipe costing template (food cost spreadsheet)',
    subtitle:
      'A ready-made recipe costing template for Excel, Google Sheets and Numbers. Enter what you paid and how much you use: it converts units, adds waste, and works out cost per portion, a suggested price and your food cost %. A menu costing sheet compares all your dishes.',
    compactIntro: true,
    metaTitle: 'Free Recipe Costing Template for Excel and Google Sheets',
    metaDescription:
      'Download a food cost spreadsheet that does the maths: unit conversion, waste, cost per portion and a suggested price, plus a sheet to cost your whole menu.',
    dateModified: '2026-12-23',
    quickAnswer: {
      q: 'How do you make a recipe costing sheet?',
      a: 'List each ingredient with the price you paid, the pack size and how much the recipe uses. Cost per ingredient = price ÷ pack size × amount used. Add them up, divide by the number of portions for cost per portion, and divide that by your target food cost % for the price.',
    },
    downloads: {
      files: [{ href: '/templates/recipe-costing-template.xlsx', label: 'Download the template (.xlsx)' }],
      note: 'Works in Excel, Google Sheets (upload to Drive, then open with Sheets) and Apple Numbers. No sign-up. Includes a filled-in example (24 chocolate chip cookies), a blank recipe sheet and a menu costing sheet for 50 dishes.',
      signup: true,
    },
    calculator: { mode: 'recipe', preset: 'cookies', title: 'Prefer not to download? Use the online version' },
    calculatorAfterSection: 1,
    sections: [
      {
        h2: 'What’s in the recipe costing template',
        list: [
          'Recipe cost card: recipe name, how many portions it makes, your target food cost % and selling price',
          'Up to 30 ingredient lines: price paid, pack size and unit, amount used and unit, waste %',
          'Automatic unit conversion: kg ↔ g ↔ oz ↔ lb, liters ↔ ml ↔ cups ↔ spoons, each ↔ dozen',
          'Results: total batch cost, cost per portion, suggested price, food cost % and profit per portion',
          'Clear warnings when units can’t be converted (weight to volume) or a unit is misspelled',
          'Menu costing sheet: every dish with its food cost, menu price, food cost % and profit, and the price that would hit your target',
        ],
        link: { href: '/how-to-calculate-food-cost', label: 'How to calculate food cost percentage (the formula the template uses) →' },
      },
      {
        h2: 'How to use the food cost spreadsheet',
        list: (c) => [
          'Open the “Your recipe” sheet and type the recipe name and how many portions it makes',
          `For each ingredient, enter what you paid and the pack size from your receipt (for example ${c.$(8)} for 1 kg butter)`,
          'Enter how much the recipe uses, picking the unit from the dropdown (for example 150 g)',
          'Add a waste % for anything you trim, such as meat, fish, fruit and vegetables',
          'Read the cost per portion and suggested price at the top; add your selling price to see food cost % and profit',
        ],
        body: [
          'Make one copy of the sheet per recipe. When an ingredient price changes, update it in every recipe that uses it, or bring the sheet into a free account, which updates every recipe at once.',
        ],
      },
      {
        h2: 'Menu costing template: every dish on one sheet',
        body: [
          'The “Menu costing” sheet lists up to 50 dishes, one per line. Type the food cost and the menu price, and it fills in the rest. To bring in a cost from a recipe sheet, type = in the Food cost cell and click that recipe’s “Cost per portion”, so the menu updates when the recipe does.',
          'Dishes over your target food cost % turn red. These are the example rows in the file, at a 30% target:',
        ],
        table: {
          caption: 'Menu costing example from the template',
          head: ['Dish', 'Food cost', 'Menu price', 'Food cost %', 'Profit', 'Price at 30%'],
          rows: [
            ['Tomato soup', '1.20', '6.00', '20.0%', '4.80', '4.00'],
            ['Chicken and rice bowl', '3.40', '11.00', '30.9%', '7.60', '11.34'],
            ['Steak plate', '7.80', '22.00', '35.5%', '14.20', '26.00'],
          ],
        },
        link: { href: '/menu-pricing-calculator', label: 'How to choose a menu price once you know the cost →' },
      },
      {
        h2: 'Who uses this food costing template',
        items: [
          { h3: 'Restaurant food cost spreadsheet', body: 'Cost each plate on its own recipe sheet with trim counted as waste, then list the dishes on the menu costing sheet to see which ones are over target.' },
          { h3: 'Bakery costing spreadsheet', body: 'Set “Batch makes” to the number of cookies, slices or loaves and count boxes and liners as ingredients. The cost per portion is then the cost per piece you sell.' },
          { h3: 'Food cost sheet for caterers and meal prep', body: 'Enter the whole cook, set the portions to your guests or boxes, and use the suggested price as the food part of your quote.' },
        ],
      },
      {
        h2: 'What goes on a recipe cost card',
        body: [
          'A recipe cost card (or recipe costing sheet) records everything needed to cost one recipe: each ingredient, its purchase price and pack size, the amount used, waste, the yield and the resulting cost per portion. Kitchens keep one for every menu item so prices can be checked whenever supplier costs move.',
          'This recipe cost template uses one formula per line: line cost = (price paid ÷ pack size) × amount used ÷ (1 − waste %). Cost per portion = total ÷ portions. Suggested price = cost per portion ÷ target food cost %.',
        ],
        link: { href: '/recipe-costing', label: 'Read the step-by-step recipe costing guide →' },
      },
      {
        h2: 'When to switch from a spreadsheet to an app',
        list: [
          'You have more than a handful of recipes and the same ingredient appears in many of them',
          'Prices change often and you keep forgetting to update every sheet',
          'You want to cost on your phone while shopping or in the kitchen',
          'You sell one recipe several ways (by the slice and whole, single and box)',
        ],
        links: [
          { href: '/recipe-cost-calculator', label: 'Cost one recipe online with the recipe cost calculator →' },
          { href: '/recipe-costing-software', label: 'Compare food costing software →' },
        ],
      },
    ],
    bulletsTitle: 'Outgrown the spreadsheet? A free CostMyDish account:',
    bullets: [
      'Saves each ingredient price once and reuses it in every recipe',
      'Updates every recipe automatically when a price changes',
      'Converts units for you and flags dishes over your target food cost %',
      `Free plan: ${FREE_PLAN_LIMITS}`,
    ],
    faqs: [
      {
        q: 'Is there a free food cost template for Excel or Google Sheets?',
        a: 'Yes, this food cost template. Download the .xlsx for Excel or Numbers, or upload it to Google Drive and open it with Google Sheets. It is free and needs no sign-up.',
      },
      {
        q: 'Can I use it as a food cost calculator (Excel or Sheets)?',
        a: 'Yes. Everything is a live formula, so the file works as a recipe cost calculator in Excel: change a price, an amount or your target % and the cost per portion and suggested price change with it. Nothing is locked, and there are no macros.',
      },
      {
        q: 'What is the difference between a recipe costing sheet and a menu costing sheet?',
        a: 'A recipe costing sheet works out what one recipe costs, ingredient by ingredient. A menu costing sheet takes those results and compares every dish: cost, price, food cost % and profit. This download has both.',
      },
      {
        q: 'What is the formula for costing a recipe?',
        a: 'Ingredient cost = price paid ÷ amount bought × amount used. Recipe cost = the sum of every ingredient. Cost per portion = recipe cost ÷ portions. Selling price = cost per portion ÷ target food cost %.',
      },
      {
        q: 'Is this recipe costing template free?',
        a: 'Yes. Download it, change it and use it in your business. No sign-up or email needed.',
      },
      {
        q: 'Does it work in Google Sheets?',
        a: 'Yes. Upload the .xlsx file to Google Drive and open it with Google Sheets. The formulas and unit dropdowns carry over. It also opens in Excel and Apple Numbers.',
      },
      {
        q: 'Can the template convert cups to grams?',
        a: 'No. Cups are volume and grams are weight, and converting between them needs each ingredient’s density. Buy and use in the same kind of unit (weigh flour in grams, measure milk in ml). The sheet warns you if units don’t match.',
      },
      {
        q: 'What is a good food cost percentage to put in the template?',
        a: 'Most restaurants aim for 28–35%, so the template starts at 30%. Change it to your own target; our food cost guide has the sources and explains when to go higher or lower.',
      },
    ],
  },
  {
    kind: 'guide',
    slug: 'how-to-price-cakes',
    dateModified: '2026-12-23',
    eyebrow: 'Guide · Cake pricing',
    navLabel: 'How to price cakes',
    h1: 'How to price cakes: a simple cake pricing formula (with your time)',
    subtitle:
      'A simple cake pricing formula for home bakers and bakeries: ingredients, packaging, your time, overheads and profit — with a free cake cost calculator.',
    metaTitle: 'How to Price Cakes: Free Cake Pricing Formula & Calculator',
    metaDescription:
      'How much to charge for a cake: cost ingredients, add packaging, pay yourself per hour, cover overheads, add profit. Free cake cost calculator for home bakers.',
    calculator: { mode: 'recipe', preset: 'cake', title: 'Step 1: what your cake costs in ingredients' },
    calculatorAfterSection: 1,
    sections: [
      {
        h2: 'The cake pricing formula',
        formula: 'Cake price = (ingredients + packaging + your time + overheads) × (1 + profit %)',
        body: [
          'Most home bakers undercharge because they only count ingredients. Ingredients are usually the smallest part of a custom cake’s price — your hours are the biggest.',
        ],
      },
      {
        h2: 'Step 1: cost the ingredients',
        body: (c) => {
          const cake = cakeExample(c);
          return [
            `Use the calculator to cost the cake and frosting from what you paid. In the example, a 12-slice vanilla layer cake with cream cheese frosting costs about ${c.m(cake.ingredients)} in ingredients — about ${c.m(cake.perSlice)} a slice.`,
          ];
        },
      },
      {
        h2: 'Step 2: add packaging',
        body: (c) => [
          `Cake box, board, dowels, toppers, ribbon, cupcake liners. A box and board might be ${c.$(CAKE_EXTRAS.packaging)} per cake. In a free account you can save packaging with the cake (for example “Cake box, ${c.$(1.2)}, 1 per cake”) so it is always counted.`,
        ],
      },
      {
        h2: 'Step 3: pay yourself',
        body: (c) => {
          const cake = cakeExample(c);
          return [
            `Track the real time: baking, cooling, filling, decorating, cleaning and talking to the customer. If a cake takes ${cake.hours} hours and you pay yourself ${c.w(cake.hourlyRate)} an hour, that is ${c.w(cake.labour)} — already about ${Math.round(cake.labour / cake.ingredients)} times the ingredient cost.`,
          ];
        },
      },
      {
        h2: 'Step 4: cover overheads and add profit',
        body: (c) => {
          const cake = cakeExample(c);
          return [
          'Overheads are electricity, gas, equipment wear, card fees, delivery fuel and marketplace fees. Many home bakers add 10–20% for these. Then add profit on top so the business can grow — 15–30% is common.',
            `Example: ${c.m(cake.ingredients)} ingredients + ${c.m(cake.packaging)} packaging + ${c.w(cake.labour)} time = ${c.m(cake.direct)}. Add ${CAKE_EXTRAS.overheadPercent}% overheads → ${c.m(cake.totalCost)}. Add ${CAKE_EXTRAS.profitPercent}% profit → about ${c.w(Math.round(cake.price))}. Ingredients are then roughly ${Math.round(cake.ingredientShare)}% of the price.`,
          ];
        },
        links: [
          { href: '/cake-pricing-calculator', label: 'Work out your full cake price with the cake pricing calculator →' },
          { href: '/bakery-order-form', label: 'Write the quote on a cake order form with deposit and balance →' },
        ],
      },
      {
        h2: 'Pricing by the slice vs. whole cake',
        body: (c) => {
          const cake = cakeExample(c);
          return [
            `Slices take more handling and packaging, so they usually carry a higher price per portion. For a café, cost per slice is often priced at 25–35% food cost; a 12-slice cake costing ${c.m(cake.perSlice)} a slice suggests at least ${c.m(cake.sliceAt30)} a slice for ingredients alone at 30%, before labor.`,
          'In a free account you can add both ways to sell the same cake, by the slice and whole, and see the profit on each.',
          ];
        },
      },
      {
        h2: 'How much does a wedding cake cost?',
        body: (c) => {
          const cake = weddingCakeExample(c);
          return [
            'In the US, Zola’s Wedding Cost Index puts the average spend on cake and desserts at $917, with most couples paying $700 to $1,100. NPR quotes Zola at about $5.50 a slice. Those are the prices couples pay. Your own price has to start from your costs.',
            `Worked example: a three-tier buttercream cake for 100 guests. By Wilton’s wedding portions, 6, 9 and 12-inch round tiers give 12 + 32 + 56 = 100 servings. Say it takes ${c.w(cake.ingredients)} of ingredients, ${c.w(cake.packaging)} of boards, dowels and boxes, and 14 hours at ${c.w(cake.hourlyRate)}: ${c.w(cake.direct)} in total. Add ${CAKE_EXTRAS.overheadPercent}% overheads → ${c.m(cake.totalCost)}. Add ${CAKE_EXTRAS.profitPercent}% profit → ${c.m(cake.price)}, or ${c.m(cake.pricePerPortion)} a serving. With ${c.w(cake.delivery)} for delivery and setup, the quote is about ${c.w(Math.round(cake.quote))}.`,
            'Quote delivery and setup on their own line. Fondant, sugar flowers and extra tiers add hours more than ingredients, so change the hours first when a design gets harder.',
          ];
        },
        sources: [
          { href: 'https://www.zola.com/expert-advice/decor-inspiration/cakes/a-guide-to-wedding-cake-costs', label: 'Zola: wedding cake cost guide (December 2026)' },
          { href: 'https://www.wfae.org/united-states-world/2026-10-17/weddings-are-expensive-how-about-a-grocery-store-cake', label: 'NPR on WFAE: wedding cake prices (October 2026)' },
          { href: 'https://wilton.com/baking-inspiration/cake-baking-serving-guide/', label: 'Wilton: cake serving guide' },
        ],
        links: [
          { href: '/cake-serving-chart', label: 'Pick tiers for your guest count with the cake serving chart →' },
        ],
      },
      {
        h2: 'Checklist before you quote',
        list: [
          'Did you use today’s ingredient prices (butter and eggs change often)?',
          'Did you include frosting, fillings and decorations?',
          'Did you count packaging and delivery?',
          'Did you pay yourself for every hour, not just baking time?',
          'Would you still be happy at this price after 20 orders?',
        ],
      },
    ],
    bulletsTitle: 'What bakers do with a free account:',
    bullets: [
      'Keep ingredient prices in one place and re-cost every bake in seconds',
      'Price by the slice and whole cake from one recipe',
      'Add packaging as an ingredient so it is never forgotten',
    ],
    faqs: [
      {
        q: 'How much should I charge for a homemade cake?',
        a: 'Add ingredients, packaging, your hours at a fair hourly rate and 10–20% for overheads, then add 15–30% profit. Ingredients alone are rarely more than a quarter of a fair custom-cake price.',
      },
      {
        q: 'How do I calculate the cost of a cake?',
        a: 'Cost each ingredient from what you paid: (price ÷ pack size) × amount used. Add the cake, filling and frosting together, then divide by slices for cost per slice.',
      },
      {
        q: 'Should I charge for my time when baking at home?',
        a: 'Yes. If you don’t, you are paying customers to take your cakes. Track your real hours for a few orders and set an hourly rate you would accept for any other job.',
      },
    ],
  },
  {
    kind: 'tool',
    slug: 'catering-pricing-calculator',
    eyebrow: 'Free · no sign-up',
    navLabel: 'Catering pricing calculator',
    h1: 'Catering calculator: how much food to make and what to charge',
    subtitle:
      'Enter your guest count and meal style to see how much food to make, what it costs, and a price per person that covers staff and delivery.',
    compactIntro: true,
    metaTitle: 'Catering Calculator: Pricing, Cost per Person and Food',
    metaDescription:
      'Enter your guests and meal style. See how much of each food to make, what it costs you, and a price per person that covers staff, delivery and rentals.',
    dateModified: '2026-12-23',
    quickAnswer: {
      q: 'How much should I charge per person for catering?',
      a: (c) => {
        const ex = cateringExample(c);
        return `Divide your food and disposables cost per guest by your target food cost %, then add staff, delivery and rentals per guest. Our 25-guest chicken and rice example costs ${c.m(ex.perGuest)} a guest, so at 30% the food alone is ${c.m(ex.foodPrice)} per person. This catering calculator works out the food quantities too.`;
      },
    },
    planner: 'catering',
    extraCalculators: [{ afterSection: 1, mode: 'recipe', recipe: CATERING_TRAY, defaultTarget: 30, title: 'Cost your catering menu: example for 25 guests' }],
    sections: [
      {
        h2: 'How much food per person for catering',
        body: ['These totals come from the food calculator above, at its starting portions, with 10% extra and no children. Change the portions there and you get your own version. “Print the shopping list” puts the totals for your guest count on one page.'],
        table: (c) => {
          const row = (guests) => (style, id) => formatTotal(planFood({ items: styleItems(style, c.code === 'USD'), adults: guests }).lines.find((line) => line.id === id));
          const [fifty, hundred] = [row(50), row(100)];
          const per = (style, id) => {
            const item = styleItems(style, c.code === 'USD').find((entry) => entry.id === id);
            return item.kind === 'count' ? String(item.perAdult) : `${item.perAdult} ${item.perUnit}`;
          };
          return {
            caption: 'How much food for 50 people and how much food for 100 people',
            head: ['Food', 'How much food per person', '50 people', '100 people'],
            rows: [
              ['Buffet: cooked protein in total', 'buffet', 'protein'],
              ['Buffet: rice, pasta or potatoes', 'buffet', 'starch'],
              ['Buffet: vegetables', 'buffet', 'vegetables'],
              ['Buffet: salads', 'buffet', 'salads'],
              ['Buffet: bread rolls', 'buffet', 'rolls'],
              ['BBQ: cooked meat', 'bbq', 'bbqMeat'],
              ['BBQ: slaw, potato salad and beans', 'bbq', 'bbqSides'],
              ['Taco bar: meat', 'taco', 'tacoMeat'],
              ['Appetizers instead of dinner', 'appetizers', 'appetizers'],
            ].map(([label, style, id]) => [label, per(style, id), fifty(style, id), hundred(style, id)]),
          };
        },
        links: [
          { href: '/how-much-meat-per-person', label: 'How much meat per person →' },
          { href: '/how-much-rice-per-person', label: 'How much rice per person →' },
          { href: '/how-much-pasta-per-person', label: 'How much pasta per person →' },
        ],
      },
      {
        h2: 'Taco bar calculator and BBQ catering calculator',
        items: [
          { h3: 'Taco bar', body: 'Pick “Taco bar” in step 1. As a taco bar calculator it plans the meat, shells, soft tortillas, lettuce, cheese and beans for your guests. At the starting portions, 50 adults need about 22 lb of cooked taco meat with the 10% extra.' },
          { h3: 'BBQ', body: 'Pick “BBQ” for cooked meat, sides and buns. The BBQ catering calculator shows cooked weight. Brisket and pork shoulder lose a third to a half of their weight in the smoker, so check the raw amount on the brisket and pulled pork pages before you shop.' },
        ],
        links: [
          { href: '/how-much-brisket-per-person', label: 'How much brisket to buy →' },
          { href: '/how-much-pulled-pork-per-person', label: 'How much pulled pork to buy →' },
        ],
      },
      {
        h2: 'How to price catering: the formula',
        formula: 'Price per person = (food + disposables per guest) ÷ target food cost % + staff, delivery and rentals per guest',
        body: (c) => {
          const ex = cateringExample(c);
          const staff = 2 * 5 * c.p(20);
          const delivery = c.p(60);
          return [
            `The example menu for 25 guests (chicken and rice, salad, bread rolls, foil trays and plates) costs ${c.m(ex.totalCost)}, or ${c.m(ex.perGuest)} per guest. At a 30% food cost, the food part of the price is ${c.m(ex.foodPrice)} per person.`,
            `Now add the event. Two staff for 5 hours at ${c.m(c.p(20))} an hour is ${c.m(staff)}, and delivery is ${c.m(delivery)}. Shared across 25 guests that is ${c.m((staff + delivery) / 25)} each, so you would charge about ${c.m(roundPriceUp(ex.foodPrice + (staff + delivery) / 25))} per person.`,
            'Keep staff, delivery and rentals on their own lines in the quote. If the guest list grows, the food cost grows with it, but a delivery run costs the same.',
            'With an account you can make the quote from your saved dishes: guests, staff, delivery and deposit on one page, and your profit where only you see it.',
          ];
        },
      },
      {
        h2: 'Average catering cost per person',
        body: ['Published catering prices per person vary a lot with the city, the menu and how much service is included. These are US figures from two event sites; use them to sanity-check your price, not to set it.'],
        table: {
          caption: 'Catering prices per person in the US, in dollars',
          head: ['Service style', 'Giggster (events)', 'Zola (weddings)'],
          rows: [
            ['Buffet', '$15–$45', '$40–$65'],
            ['Family style', '$25–$60', 'Not listed here'],
            ['Plated', '$40–$80', '$65–$85'],
            ['Cocktail and appetizers', '$12–$38', 'Not listed here'],
          ],
        },
        sources: [
          { href: 'https://giggster.com/guide/portions/catering-cost', label: 'Giggster: catering cost guide' },
          { href: 'https://www.zola.com/expert-advice/cost-of-wedding-caterers', label: 'Zola: cost of wedding caterers' },
        ],
      },
      {
        h2: 'How to charge for catering',
        items: [
          { h3: 'Per person', body: 'One price per guest. Easy for clients to compare and simple to update when the guest count changes. Set a minimum so small events still pay for your time.' },
          { h3: 'Per tray or platter', body: 'A price for a tray that feeds a stated number, which suits drop-off orders with no staff. Cost the tray in the calculator above and divide by your target food cost %.' },
          { h3: 'Tiered catering pricing', body: 'Two or three menus at set prices per person. Cost each one separately: a cheaper main can leave you more profit than the premium menu.' },
          { h3: 'Custom quote', body: 'Food, staff, delivery and rentals listed line by line. Best for weddings and large events, where the service can cost more than the food.' },
        ],
      },
      {
        h2: 'What to include in a catering quote',
        list: [
          'Every ingredient at the quantity you will actually prepare, including the extra for safety',
          'Disposables: trays, lids, plates, cutlery, napkins, serving utensils',
          'Staff hours for prep, cooking, service and clean-up, at your hourly rate',
          'Delivery, mileage, and equipment you rent (chafing dishes, tables, linen)',
          'A deposit and a minimum guest count',
        ],
        links: [
          { href: '/food-cost-calculator', label: 'Cost a single plate with the food cost calculator →' },
          { href: '/menu-pricing-calculator', label: 'Price a full menu with the menu pricing calculator →' },
          { href: '/catering-invoice-template', label: 'Write the quote and the invoice with the free template →' },
          { href: '/how-to-start-a-catering-business', label: 'New to this? How to start a catering business →' },
          { href: '/how-to-calculate-food-cost', label: 'How to calculate food cost and food cost % →' },
        ],
      },
    ],
    bulletsTitle: 'Quote catering jobs faster with a free account:',
    bullets: [
      'Save each catering menu once and reuse it for the next event',
      'Ingredient prices live in one Library: update one, every menu recalculates',
      'See cost and profit per guest before you send the quote',
      `Free plan: ${FREE_PLAN_LIMITS}`,
    ],
    faqs: [
      {
        q: 'How much food do I need per person for catering?',
        a: 'For a buffet or plated dinner, plan 6–8 oz (170–230 g) of protein, ½ cup each of a starch and a vegetable, 1–1.5 bread rolls and dessert for each adult. Plan 12–15 appetizer pieces if they replace dinner. Then add a little extra, such as 10%. The catering food calculator above gives the totals for your guest count.',
      },
      {
        q: 'Does this work as a food calculator for party planning?',
        a: 'Yes. Enter the adults and children, pick a style and read the “Total to make” column. As a party food calculator you can ignore step 2, which is for caterers setting a price.',
      },
      {
        q: 'How do I count children?',
        a: 'The calculator counts a child as half an adult. Change “A child eats” to 75% for teenagers with big appetites, or lower it for toddlers.',
      },
      {
        q: 'How do I calculate catering cost per person?',
        a: 'Cost the full menu for the event, including disposables, then divide by the number of guests. That is your cost. The price per person is higher, because it also covers staff, delivery, overheads and profit.',
      },
      {
        q: 'What food cost percentage should caterers use?',
        a: 'The calculator starts at 30% as an example. Use a lower target when your price has to cover more kitchen labor and overheads, and check the profit left after staff, delivery and rentals before you send the quote.',
      },
      {
        q: 'Should I charge a minimum for small catering orders?',
        a: 'Yes. Shopping, prep and delivery take almost as long for 10 guests as for 25, so set a minimum order or a minimum guest count so small jobs still cover your time.',
      },
    ],
  },
  {
    kind: 'guide',
    slug: 'food-truck-menu-pricing',
    dateModified: '2026-12-23',
    eyebrow: 'Guide · Food truck pricing',
    navLabel: 'Food truck menu pricing',
    h1: 'Food truck menu pricing: how to price your menu for profit',
    subtitle:
      'Cost every item on your truck menu, set prices from a target food cost %, and make sure each sale also covers packaging, fuel, permits and event fees. With a free calculator.',
    metaTitle: 'Food Truck Menu Pricing: How to Price Your Menu',
    metaDescription:
      'How to price a food truck menu: cost each item with packaging, set prices from a 28–35% food cost target and cover event fees. Free calculator included.',
    quickAnswer: {
      q: 'How do you price a food truck menu?',
      a: (c) => {
        const ex = truckExample(c);
        return `Cost each menu item including its packaging, then divide by your target food cost (most trucks aim for about 28–35%). A plate of 3 tacos that costs ${c.m(ex.perPlate)} to make should sell for at least ${c.m(ex.platePrice)} at 30% food cost.`;
      },
    },
    calculator: { mode: 'recipe', recipe: TACOS_RECIPE, defaultTarget: 30, title: 'Food truck item calculator: tacos' },
    calculatorAfterSection: 0,
    sections: [
      {
        h2: 'The food truck pricing formula',
        formula: 'Menu price = (ingredients + packaging per item) ÷ target food cost %',
        body: [
          'Start from the cost of one serving as you hand it out of the window: the food, the tray or wrapper, the napkin and the sauce cup. Then divide by your target food cost to get the lowest price that keeps your margins.',
        ],
      },
      {
        h2: 'Costs that are easy to forget on a truck',
        list: [
          'Packaging: clamshells, boats, foil, cups, lids, straws, napkins and sauce cups',
          'Event and pitch fees, which some events take as a share of sales',
          'Fuel and generator running costs per service',
          'Card payment fees on every sale',
          'Waste and unsold prep at the end of a slow day',
        ],
      },
      {
        h2: 'Pricing tips for food trucks',
        list: [
          'Price to round numbers that are quick to take at the window, and round up, not down',
          'Build combos (main + side + drink) with a higher total profit than the items alone',
          'Re-cost your menu when protein, oil or packaging prices change',
          'Keep a few high-margin items (drinks, sides, extra toppings) to lift the average order',
        ],
        links: [
          { href: '/menu-pricing-calculator', label: 'Price a full menu with the menu pricing calculator →' },
          { href: '/catering-invoice-template', label: 'Booked for a private event? Send a catering quote →' },
        ],
      },
    ],
    bulletsTitle: 'Run your truck menu from any phone or laptop:',
    bullets: [
      'Cost every menu item, including packaging, in about 2 minutes',
      'See which items drift over your target food cost % when prices change',
      'One ingredient Library: update the price of beef once, every item updates',
      `Free plan: ${FREE_PLAN_LIMITS}`,
    ],
    faqs: [
      {
        q: 'What is a good food cost percentage for a food truck?',
        a: 'Most food trucks aim for roughly 28–35% food cost. Drinks and sides usually run lower, which helps balance higher-cost proteins.',
      },
      {
        q: 'Should packaging be part of food cost on a food truck?',
        a: 'Yes. On a truck, almost every item leaves in packaging, so count trays, cups, lids and napkins as ingredients. Otherwise your real food cost % is higher than you think.',
      },
      {
        q: 'How often should a food truck update menu prices?',
        a: 'Check your costs whenever a key ingredient or packaging price changes, and review the whole menu every few months. The CostMyDish app flags items that go over your target.',
      },
    ],
  },
];

export function getLandingPage(slug) {
  return SEO_LANDING_PAGES.find((page) => page.slug === slug) ?? null;
}
