/**
 * Publication dates and a short "how it was made" note for the calculators and guides.
 * published = the day the page first went live (git history), shown in the author line and the schema.
 * note: what the page counts, what it leaves out and where its numbers come from. Keep each one specific to its page.
 */
const KING_ARTHUR = { href: 'https://www.kingarthurbaking.com/learn/ingredient-weight-chart', label: 'King Arthur Baking: ingredient weight chart' };
const NRA = {
  href: 'https://restaurant.org/research-and-media/research/restaurant-economic-insights/analysis-commentary/higher-volume-restaurants-reported-lower-food-cost-ratios-in-2024/',
  label: 'National Restaurant Association: 2024 food cost ratios',
};

export const PAGE_NOTES = {
  'how-to-calculate-food-cost': {
    published: '2026-10-28',
    h2: 'How this guide was put together',
    note: ['The formulas are standard kitchen maths, and every worked example can be checked with a pocket calculator. The benchmark figures come from the sources linked in the section on good food cost percentages. Prices in the examples are made up, so use your own invoices for real decisions.'],
  },
  'food-cost-calculator': {
    published: '2026-10-28',
    h2: 'What the calculator counts',
    note: ['It turns your pack price into a cost per unit, divides by the part you can use after waste, and multiplies by the amount on the plate. It does not add wages, rent or tax. The plate shown when you open the page is an example, not market data. The 28–35% range sits around the medians restaurants report.'],
    sources: [NRA],
  },
  'recipe-cost-calculator': {
    published: '2026-10-28',
    h2: 'How the recipe cost is worked out',
    note: ['Weights convert to weights and volumes to volumes, with the usual kitchen factors. A line that mixes the two, such as flour bought by the pound and used by the cup, needs a weight first. The recipe cost covers the ingredients you list. Packaging, your time and overheads are only counted when you open that part of the tool, and they stay out of the food cost %.'],
    links: [{ href: '/cups-to-grams', label: 'Look up what a cup of an ingredient weighs' }],
  },
  'catering-pricing-calculator': {
    published: '2026-12-04',
    h2: 'Where the portions and prices come from',
    note: ['The portion sizes are planning figures from the guides linked beside the tables. Your menu, the time of day and the mix of guests can move them a lot. Food and staff prices in the calculator are examples, so replace them with your own before you quote.'],
  },
  'recipe-costing-template': {
    published: '2026-11-03',
    h2: 'How the template was tested',
    note: ['The workbook uses ordinary formulas, with no macros and nothing hidden. We recalculate the cookie example and compare it with the online calculator on this page: both must give the same cost per portion. Its 30% food cost target is a starting point near the medians restaurants report.'],
    sources: [NRA],
  },
  'product-pricing-calculator': {
    published: '2026-12-20',
    h2: 'What this price does and doesn’t tell you',
    note: ['The result is the lowest price that covers the costs you typed and leaves the margin you chose. It knows nothing about demand or what others charge. The overheads and profit it starts with are example settings.'],
  },
  'menu-pricing-calculator': {
    published: '2026-11-03',
    h2: 'How the suggested menu price is set',
    note: ['The tool divides the cost of one serving by your target food cost %. It starts at 30%, close to the medians full-service restaurants report. It can’t see your wages, your rent or the restaurant next door, so treat the price as a floor to check against your menu.'],
    sources: [NRA],
  },
  'menu-engineering': {
    published: '2026-12-09',
    h2: 'The method behind the worksheet',
    note: ['The worksheet follows the classic menu engineering method taught in hospitality courses. A dish counts as popular when it sells at least 70% of its fair share. It counts as profitable when it earns more than the average contribution margin. The dishes filled in at the start are invented.'],
  },
  'recipe-costing-software': {
    published: '2026-12-09',
    h2: 'How we compared the tools',
    note: ['CostMyDish is our own product, so read this page with that in mind. We did not run paid trials of the others. Prices, platforms and features come from each company’s own website on the date under the table, and every row links to its source. The order is not a ranking by test score.'],
  },
  'profit-margin-calculator': {
    published: '2026-12-09',
    h2: 'Which margin this works out',
    note: ['The tool gives you the margin on the costs you enter. Enter ingredients only and you get a gross margin. Add wages, rent and fees and you get closer to a net margin. It doesn’t handle income tax or loan payments.'],
  },
  'cups-to-grams': {
    published: '2026-12-20',
    h2: 'How the cup weights were chosen',
    note: ['One cup here is 240 ml, the size US food labels use. Flour, cocoa and powdered sugar are spooned and levelled, and brown sugar is packed. A chart can’t know how you fill a cup, so expect some difference: scooped flour can weigh 140 g instead of 120 g.'],
  },
  'recipe-converter': {
    published: '2026-12-22',
    h2: 'How the converter reads a recipe',
    note: ['It looks for an amount and a unit at the start of each line, multiplies them, and rounds to measures a kitchen has. Lines it can’t read stay as you typed them, so check those by eye. Rounding can move an amount slightly, which matters most for salt and yeast.'],
  },
  'food-label-maker': {
    published: '2026-12-22',
    h2: 'What this label maker checks, and what it doesn’t',
    note: ['The layout follows the federal labelling rules linked above. The allergen prompts only look for words in your ingredient names. They can miss an allergen inside a ready-made ingredient, so read every packet. It doesn’t make a Nutrition Facts panel and it isn’t legal advice.'],
  },
  'food-inventory-software': {
    published: '2026-12-22',
    h2: 'How the value and the packs to buy are worked out',
    note: ['The amount is turned into the unit of the pack, divided by the pack size and multiplied by its price. Nothing is taken off for age or damage. Packs to buy are rounded up to whole packs, enough to reach the low level. The items filled in are examples with made-up prices. We make this tool, so we list what it can’t do and read the other companies’ prices on their own pages.'],
  },
  'restaurant-inventory-template': {
    published: '2026-12-22',
    h2: 'How the stock sheet works out orders',
    note: ['The order quantity is the par level minus what you counted, never below zero. Stock value is the count times your unit cost. We recalculated every formula in both workbooks before publishing. The items filled in are examples to type over.'],
  },
  'bakery-order-form': {
    published: '2026-12-22',
    h2: 'How the form adds up an order',
    note: ['Tax is worked out on the items, not on delivery. The deposit is a share of the full total. Rules on taxing cakes and delivery change from state to state, so set the tax rate your own state asks for. The Excel version uses the same sums.'],
  },
  'recipe-nutrition-calculator': {
    published: '2026-12-22',
    h2: 'Where the food data comes from',
    note: ['Food values are from USDA FoodData Central: SR Legacy (April 2018) and Foundation Foods (October 2026), both in the public domain. We leave out baby food, restaurant food and brands. An everyday name such as “flour” goes to one plain food we picked by hand. Any other match has to be confirmed by you before it counts. The food list lives on our server: ingredient names are sent there to be looked up and are not stored.'],
    sources: [{ href: 'https://fdc.nal.usda.gov/', label: 'U.S. Department of Agriculture, Agricultural Research Service: FoodData Central' }],
  },
  'nutrition-label-maker': {
    published: '2026-12-22',
    h2: 'How the label is worked out',
    note: ['Values come from USDA FoodData Central (SR Legacy, April 2018, and Foundation Foods, October 2026) or from what you type. Rounding, Daily Values and type sizes follow 21 CFR 101.9 as read in December 2026. When a missing value could change a printed number, we ask you for it. Protein is shown without a % because that needs a protein quality test, which matters most for foods made with gelatin or collagen.'],
    sources: [{ href: 'https://fdc.nal.usda.gov/', label: 'U.S. Department of Agriculture, Agricultural Research Service: FoodData Central' }],
  },
  'catering-invoice-template': {
    published: '2026-12-22',
    h2: 'How the invoice totals are worked out',
    note: ['The menu price is multiplied by the guest count, then the service charge, delivery and tax are added. Whether tax applies to a service charge depends on where you work, so there is a tick box for it. Ask your tax office which is right. The percentages filled in are examples.'],
  },
  'unit-price-calculator': {
    published: '2026-12-22',
    h2: 'How packs are compared',
    note: ['Each pack is turned into one common unit first: ounces for weight, fluid ounces for volume, or pieces. Packs sold by weight, by volume and by the piece are listed in separate groups, because they can’t be compared. It ignores quality, waste and shelf life.'],
  },
  'pizza-dough-calculator': {
    published: '2026-12-22',
    h2: 'Where the dough settings come from',
    note: ['Each style starts from the hydration, salt and ball weight in the baking sources linked above. They are middle values, not rules. Yeast depends on your room and your fridge, so treat it as the first thing to adjust after a test batch.'],
  },
  'restaurant-profit-calculator': {
    published: '2026-12-22',
    h2: 'What the profit figure includes',
    note: ['The result is profit before income tax: sales minus the stock you used and every cost you enter. New equipment only counts if you add it. Many published margin ranges come from companies that sell to restaurants, so compare yourself with your own last quarter first.'],
  },
  'pour-cost-calculator': {
    published: '2026-12-22',
    h2: 'How each drink is costed',
    note: ['A US fluid ounce is 29.57 ml here, so a 750 ml bottle holds 25.4 of them. The waste % is taken off the bottle before it is divided into pours. The target ranges come from two trade sites that don’t fully agree, which is why both are shown.'],
  },
  'markup-calculator': {
    published: '2026-12-22',
    h2: 'How the calculator rounds',
    note: ['It works with full precision and rounds only what you see: money to the cent and markup to one decimal place. Prices are before sales tax. If you round a price up for the menu, type the rounded price back in to see the markup you really get.'],
  },
  'margin-vs-markup': {
    published: '2026-12-22',
    h2: 'How the charts were made',
    note: ['Both charts are calculated from the two formulas on this page and rounded to one decimal place. The converter keeps two. The row marked 33.3% is an exact third, so its markup is exactly 50%.'],
  },
  'grams-to-cups': {
    published: '2026-12-22',
    h2: 'How the cup amounts are rounded',
    note: ['The exact answer is rounded to the nearest half teaspoon, then written with the fewest scoops from a normal set of cups and spoons. For a few grams it rounds to a quarter teaspoon. The exact cups are shown beside it if you prefer decimals.'],
  },
  'kitchen-conversion-chart': {
    published: '2026-12-22',
    h2: 'Where the chart’s numbers come from',
    note: ['Spoon weights for salt, baking powder, baking soda and yeast are King Arthur Baking’s. The others are our cup weights divided by 16. Oven temperatures follow the rounded pairs cookbooks print. Pan areas are plain geometry from the inside size.'],
    sources: [KING_ARTHUR],
  },
  'cake-serving-chart': {
    published: '2026-12-23',
    h2: 'Where the serving numbers come from',
    note: ['The servings and batter amounts are Wilton’s, for two-layer cakes. Suggested tiers come from a list of stacks that step down evenly, and the tool picks the one with the fewest servings left over. Pan volumes are plain geometry, filled to the brim. Real slices depend on who holds the knife.'],
  },
  'sheet-cake-sizes': {
    published: '2026-12-23',
    h2: 'How the pieces are counted',
    note: ['The tool counts whole pieces from straight cuts and turns the piece whichever way gives more. Some charts divide the area instead and show a few pieces more, which you can’t cut in practice. Names and sizes follow what bakery suppliers sell, because no standard exists.'],
  },
  'how-much-rice-per-person': {
    published: '2026-12-23',
    h2: 'How the rice amounts are worked out',
    note: ['The portion is in dry cups. USDA’s cups per pound turn it into weight, and USDA’s cooked yield into the size of the pot. The pounds are rounded up to the next quarter or half. Brands and pots differ, so note what your own rice gives.'],
  },
  'how-much-pasta-per-person': {
    published: '2026-12-23',
    h2: 'How the pasta amounts are worked out',
    note: ['The tool works in ounces of dry pasta, because weight is the same for every shape. The cooked cups are USDA’s, for pasta cooked al dente. The three portion sizes are common kitchen practice, not nutrition advice.'],
  },
  'how-much-meat-per-person': {
    published: '2026-12-23',
    h2: 'How raw weight is worked out',
    note: ['The cooked portion is divided by the share that is left after cooking. Those shares are USDA’s figures for kitchens that buy in bulk, except brisket, where we use a rounder half. Your oven, your trimming and the fat in the meat move them. Prices are US averages where we could cite one and examples elsewhere.'],
  },
  'how-much-brisket-per-person': {
    published: '2026-12-23',
    h2: 'How the brisket weight is worked out',
    note: ['The whole packer uses 50%, the figure barbecue guides plan with. The lean-only, flat and corned lines are USDA’s. The price of $6 a pound is an example. We have not weighed briskets ourselves, so if you have, trust your own number.'],
  },
  'how-much-pulled-pork-per-person': {
    published: '2026-12-23',
    h2: 'How the pork and buns are worked out',
    note: ['The cooked portion is divided by what is left after cooking, then rounded up to a weight a shop sells. Buns are one for each sandwich portion. Smoked pork uses half, on the safe side; the other lines are USDA’s. The price is an example.'],
  },
  'wedding-alcohol-calculator': {
    published: '2026-12-23',
    h2: 'What the drinks list counts',
    note: ['One drink an hour is a planning rule from wedding and cooking guides, not a survey. Glasses per bottle follow the US standard drink. Water is one 8 oz glass an hour for every guest, and soft drinks are one an hour for guests who don’t drink alcohol: both are our own planning figures. Beer is priced by the full case.'],
  },
  'how-to-start-a-home-bakery': {
    published: '2026-12-23',
    h2: 'How this guide was put together',
    note: ['The rules come from state and federal pages we read in December 2026, and each cost range links to its page. Lines marked as our example have no source we would trust. The worked prices are examples too. This is not legal or tax advice: your state’s own page has the last word.'],
  },
  'how-to-start-a-catering-business': {
    published: '2026-12-23',
    h2: 'How this guide was put together',
    note: ['Cost ranges are from ZenBusiness and insurance medians from Insureon, read in December 2026. The 40-guest event is an invented example, priced with the same method as our catering calculator. Permits differ by county, so call before you spend.'],
  },
  'how-to-start-a-food-truck': {
    published: '2026-12-23',
    h2: 'How this guide was put together',
    note: ['Cost ranges are from Square and ZenBusiness, insurance medians from Insureon, and permit examples from the offices that charge them, all read in December 2026. The taco plate and the 1,000 plates a month are invented to show the sum. Loan payments and your own pay are not in it.'],
  },
};

export function pageNote(path) {
  return PAGE_NOTES[path.replace(/^\//, '')] ?? null;
}

export function sectionId(h2) {
  return h2.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
