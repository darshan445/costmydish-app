import Image from 'next/image';
import Link from 'next/link';
import { AppLinks } from '@/components/AppLinks';
import { FoodCostCalculator } from '@/components/FoodCostCalculator';
import { PizzaExampleText } from '@/components/LocalMoney';
import { FREE_PLAN_LIMITS, FREE_RECEIPT_SCANS } from '@/lib/plans';
import { HOME_TOOL_GROUPS, PARTY_LINKS } from '@/lib/site-menu';

const linkClass = 'font-semibold text-primary underline';

function SectionHead({ eyebrow, title, children }) {
  return (
    <div className="max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-wider text-primary">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-extrabold text-text sm:text-4xl">{title}</h2>
      {children ? <p className="mt-4 text-lg leading-relaxed text-text-secondary">{children}</p> : null}
    </div>
  );
}

export function HomeHero() {
  return (
    <section className="px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 sm:mb-10">
          <h1 className="max-w-4xl text-3xl font-extrabold leading-tight tracking-tight text-text sm:text-4xl lg:text-[2.75rem]">
            Recipe costing software for home bakers, caterers and restaurants
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-text-secondary">
            Add your ingredients and get the cost, price, nutrition and label. Free to start, in your browser.
          </p>
          <ul className="mt-5 hidden flex-wrap gap-x-6 gap-y-2 text-sm text-text lg:flex">
            {['Cups, grams, ounces and liters are converted for you', 'You type what you paid, so the cost is yours', `Free plan: ${FREE_PLAN_LIMITS}. No card`].map((item) => (
              <li key={item} className="flex gap-2"><span aria-hidden="true" className="font-bold text-primary">✓</span>{item}</li>
            ))}
          </ul>
          <p className="mt-4 hidden text-sm text-text-secondary lg:block">
            Only need the percentage? Open the free <Link href="/food-cost-calculator" className={linkClass}>food cost calculator</Link>.
          </p>
        </div>
        <FoodCostCalculator preset="shortbread" title="Try it with your recipe" />
      </div>
    </section>
  );
}

/** Section ids follow the group, so the menu's "Templates" can open its own list. */
const GROUP_IDS = { 'Templates and inventory': 'templates' };

export function HomeTools() {
  return (
    <section id="tools" className="scroll-mt-16 bg-surface-alt px-4 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <SectionHead eyebrow="Free tools" title="Do one job now, without an account">
          Every calculator, chart and template below is free and opens in your browser.
        </SectionHead>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {HOME_TOOL_GROUPS.map((group) => (
            <div key={group.title} id={GROUP_IDS[group.title]} className="scroll-mt-20 rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <h3 className="text-lg font-bold text-text">{group.title}</h3>
              <ul className={`mt-3 grid gap-x-6 ${group.links.length > 5 ? 'sm:grid-cols-2' : ''}`}>
                {group.links.map((link) => (
                  <li key={link.href}><Link href={link.href} className="flex min-h-10 items-center text-sm font-medium text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary">{link.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm leading-8 text-text-secondary">
          Feeding a crowd?{' '}
          {PARTY_LINKS.map((link, index) => <span key={link.href}>{index ? ' · ' : ''}<Link href={link.href} className={linkClass}>{link.label}</Link></span>)}
        </p>
      </div>
    </section>
  );
}

// Pictures of the real screens, filled with an example bakery
const FEATURES = [
  { image: 'dish', alt: 'A saved dish: chocolate chip cookies with total cost, cost per piece, price per piece and a food cost of 29.2%', title: 'Dishes that stay up to date', text: 'Save a recipe once and see its cost per serving. When butter goes up, change one price and every dish that uses it is costed again. A color shows which dishes are over your food cost target.' },
  { image: 'shopping-list', alt: 'A shopping list in whole packs: 3 bags of flour, 2 packs of butter, 3 bags of chocolate chips', title: 'Bigger batches and a shopping list', text: 'Say how many you need to make. You get the new amounts and what to buy in whole packs, with what is left over.' },
  { image: 'label', alt: 'A printed label with ingredients, allergens, net weight and a Nutrition Facts panel', title: 'Labels from the recipe', text: 'Ingredients in order of weight, likely allergens for you to check, net weight and a date, on common label sheets.' },
  { image: 'nutrition', alt: 'Calories per serving with protein, carbs and fat, per serving and per 100 g', title: 'Calories and nutrition', text: 'Worked out from USDA food data, per serving and per 100 g. An estimate, not a lab test.' },
  { image: 'quote', alt: 'A quote for 48 cookies and a cake with the total for the customer, and the cost and profit only the baker sees', title: 'Quotes that show your profit', text: 'Pick your dishes, add delivery or staff, and print the quote or copy it as a message. Your customer sees the price. Only you see the cost and profit.' },
  { image: 'receipt', alt: 'After a receipt scan: the cookies went from $0.44 to $0.52 a piece and are now over target', title: 'Prices from a photo of your receipt', text: `Check the lines we read, save them, and see which dishes now cost more. The free plan includes ${FREE_RECEIPT_SCANS} scans to try.` },
  { image: 'stock', alt: 'An inventory count with flour and salt marked as low', title: 'A quick inventory count', text: 'Count on your phone in the storeroom. See what it is worth and what is running low.' },
];

export function HomeFeatures() {
  return (
    <section id="features" className="scroll-mt-16 px-4 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <SectionHead eyebrow="With an account" title="A food cost app that remembers your recipes">
          CostMyDish is a food costing app for chefs, bakers and caterers, on the web, iPhone and Android. As a recipe costing app it keeps your ingredients, prices and dishes together. As food cost management software it tells you which dish needs a new price.
        </SectionHead>
        <div className="mt-10 flex flex-wrap justify-center gap-6">
          {FEATURES.map((feature) => (
            <article key={feature.image} className="w-full overflow-hidden sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)] rounded-2xl border border-border bg-surface">
              <Image src={`/product/${feature.image}.webp`} alt={feature.alt} width={840} height={840} sizes="(min-width: 1024px) 360px, (min-width: 640px) 46vw, 92vw" className="aspect-[4/3] w-full sm:aspect-square border-b border-border object-cover object-top" />
              <div className="p-5">
                <h3 className="text-lg font-bold text-text">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">{feature.text}</p>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-4 text-xs text-text-secondary">Real screens with an example bakery. Some features have limits on the free plan: see <a href="#pricing" className="underline">pricing</a>.</p>

        <div id="how-it-works" className="mt-12 scroll-mt-20 rounded-2xl bg-primary-dark p-6 text-white sm:p-10">
          <h3 className="text-xl font-bold">From “what does it cost?” to a price</h3>
          <ol className="mt-5 grid gap-5 text-sm leading-relaxed text-white/85 md:grid-cols-3">
            <li><strong className="block text-base text-white">1. Add the recipe</strong>Name the dish, say how many it makes and add each ingredient with the amount you use.</li>
            <li><strong className="block text-base text-white">2. Type what you paid</strong>The price and the pack size. Add trim or waste if there is any. Each price is saved for the next dish.</li>
            <li><strong className="block text-base text-white">3. Set the price</strong>See cost per serving, food cost % and profit, for a slice and for the whole cake.</li>
          </ol>
          <p className="mt-6 border-t border-white/20 pt-5 text-sm leading-relaxed text-white/85"><strong className="text-white">Example, Margherita pizza:</strong> <PizzaExampleText /></p>
        </div>
      </div>
    </section>
  );
}

const PEOPLE = [
  {
    title: 'Home bakers',
    text: 'Price a cake with your hours in it, take the order and print the label.',
    links: [['/how-to-start-a-home-bakery', 'Start a home bakery'], ['/how-to-price-cakes', 'How to price cakes'], ['/bakery-pricing-calculator', 'Bakery pricing calculator'], ['/bakery-order-form', 'Order form and invoice']],
  },
  {
    title: 'Caterers and food trucks',
    text: 'Work out portions, buy the right amount and quote per person.',
    links: [['/catering-pricing-calculator', 'Catering calculator'], ['/how-to-start-a-catering-business', 'Start a catering business'], ['/how-to-start-a-food-truck', 'Start a food truck'], ['/food-truck-menu-pricing', 'Food truck menu pricing']],
  },
  {
    title: 'Cafés and restaurants',
    text: 'Restaurant costing software for one kitchen: cost each plate, price the menu and count your inventory.',
    links: [['/menu-pricing-calculator', 'Menu pricing calculator'], ['/how-to-calculate-food-cost', 'Food cost formula'], ['/restaurant-profit-calculator', 'Restaurant profit calculator'], ['/food-inventory-software', 'Online inventory count']],
  },
];

export function HomePeople() {
  return (
    <section id="who-for" className="scroll-mt-16 bg-surface-alt px-4 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <SectionHead eyebrow="Who it is for" title="Food cost software for small kitchens">
          Use it as menu costing software for a café, or as recipe cost software for a home oven. The sums are the same.
        </SectionHead>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {PEOPLE.map((group) => (
            <article key={group.title} className="rounded-2xl border border-border bg-surface p-6">
              <h3 className="text-lg font-bold text-text">{group.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">{group.text}</p>
              <ul className="mt-3">
                {group.links.map(([href, label]) => <li key={href}><Link href={href} className="flex min-h-10 items-center text-sm font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary">{label}</Link></li>)}
              </ul>
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-primary/20 bg-surface p-6 sm:p-8">
          <h3 className="text-xl font-bold text-primary-dark">What to look for in the best food costing app</h3>
          <ul className="mt-4 grid gap-x-8 gap-y-3 text-sm leading-relaxed text-text md:grid-cols-2">
            <li><strong>Unit conversion.</strong> You buy flour by the pound and use it by the cup. The app should convert, not you.</li>
            <li><strong>One price, every dish.</strong> A new butter price should reach every recipe at once. Spreadsheets often miss one.</li>
            <li><strong>More than one way to sell.</strong> A slice and a whole cake need their own price and food cost %.</li>
            <li><strong>A size that fits.</strong> Groups with several sites, ordering and registers need a bigger system. We are not that.</li>
          </ul>
          <p className="mt-4 text-sm"><Link href="/recipe-costing-software" className={linkClass}>See eight tools compared, with prices</Link> or <Link href="/compare" className={linkClass}>find which one fits you</Link>.</p>
        </div>
      </div>
    </section>
  );
}

export function HomeAppLine() {
  return (
    <p className="px-4 pb-14 text-center text-sm text-text-secondary sm:px-6">
      On the move? The recipe cost calculator app is also on the <AppLinks campaign="home" />, with the same account.
    </p>
  );
}
