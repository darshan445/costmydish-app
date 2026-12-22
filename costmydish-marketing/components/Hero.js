import Image from 'next/image';
import Link from 'next/link';
import { HeroStats } from '@/components/LocalMoney';

export function Hero() {
  return (
    <section className="relative overflow-hidden px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-20 h-72 w-72 rounded-full bg-accent/15 blur-3xl" />

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="mb-4 inline-block rounded-full bg-primary/10 px-4 py-1.5 text-sm font-semibold tracking-wide text-primary">
            Recipe costing on web, iPhone and Android
          </p>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-text sm:text-4xl lg:text-[2.5rem]">
            CostMyDish: the recipe costing app
            <span className="block text-primary">for chefs, bakers &amp; restaurants</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-text-secondary">
            Type what you’re making, add ingredients with what you paid, and see your cost per serving and a selling price in about 2 minutes. For home bakers, cafés, caterers, food trucks and restaurants.
          </p>
          <div className="mt-8 flex flex-wrap gap-4" data-cta-location="hero">
            <Link
              href="/signup"
              className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-primary-dark"
            >
              Start free
            </Link>
            <Link
              href="/food-cost-calculator"
              className="rounded-full border border-border bg-surface px-6 py-3 text-sm font-bold text-text transition hover:border-primary/30"
            >
              Try the calculator
            </Link>
          </div>
          <p className="mt-5 text-sm text-text-secondary">
            Just need a quick number? Use the free{' '}
            <Link href="/food-cost-calculator" className="font-semibold text-primary underline">food cost calculator</Link>,{' '}
            <Link href="/recipe-cost-calculator" className="font-semibold text-primary underline">recipe cost calculator</Link> or{' '}
            <Link href="/how-to-calculate-food-cost" className="font-semibold text-primary underline">food cost formula guide</Link>. No sign-up.
          </p>
        </div>

        <div className="flex justify-center lg:justify-end">
          <div className="rounded-3xl border border-border bg-surface p-8 shadow-lg">
            <Image
              src="/logo.png"
              alt="CostMyDish app"
              width={280}
              height={280}
              className="mx-auto"
              priority
            />
            <HeroStats />
            <p className="mt-3 text-center text-xs leading-relaxed text-text-secondary">
              Live example: Margherita pizza — 4 ingredients, real numbers, instant results.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
