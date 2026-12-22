import Link from 'next/link';
import { FREE_PLAN_LIMITS } from '@/lib/plans';

const STEPS = ['Type what you make', 'Add what you paid', 'See your cost and your price'];

/** Sign-up box at the bottom of every public page. campaign: the page's name, kept on the box for reports. */
export function CtaSection({
  campaign = 'home',
  title = 'Ready to cost your next dish?',
  description = 'Open CostMyDish in your browser. Type what you’re making, add ingredients with what you paid, and see your cost and a selling price in about 2 minutes.',
}) {
  return (
    <section id="start" className="px-4 py-20 sm:px-6" data-cta-location="bottom-signup" data-campaign={campaign}>
      <div className="mx-auto flex max-w-4xl flex-col gap-10 rounded-3xl bg-primary px-8 py-14 text-center text-white sm:px-12 md:flex-row md:items-center md:text-left">
        <div className="flex-1">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{title}</h2>
          <p className="mx-auto mt-4 max-w-lg text-white/90 md:mx-0">{description}</p>
          <Link href="/signup" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-white px-8 text-base font-bold text-primary shadow-md transition hover:bg-white/90">
            Start free
          </Link>
          <p className="mt-4 text-xs text-white/85">Free plan: {FREE_PLAN_LIMITS}. No credit card, nothing to install.</p>
        </div>
        <ol className="hidden shrink-0 space-y-4 text-left lg:block">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-center gap-3 text-sm font-semibold">
              <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 font-extrabold">{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
