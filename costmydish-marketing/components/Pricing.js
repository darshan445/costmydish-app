import { AppLinks } from '@/components/AppLinks';
import { APP_NOTE, FREE_DISH_LIMIT, FREE_INGREDIENT_LIMIT, FREE_QUOTES, FREE_RECEIPT_SCANS, PAID_PLANS, UNPRICED_LIMITS } from '@/lib/plans';

const paidPlan = ({ name, monthly, annual, annualPerMonth, features }) => ({
  name,
  price: monthly,
  period: '/ month',
  annualNote: `or ${annual}/year (~${annualPerMonth}/mo)`,
  features,
  cta: `Get ${name}`,
});

const PLANS = [
  {
    name: 'Free',
    price: '$0',
    period: 'forever',
    description: 'Try CostMyDish and cost your first recipes.',
    features: [
      `Up to ${FREE_DISH_LIMIT} dishes`,
      `Up to ${FREE_INGREDIENT_LIMIT} ingredients`,
      'Full cost calculations',
      'Profit for each way you sell',
      'Margin status badges',
      `${FREE_QUOTES} quotes`,
      `${UNPRICED_LIMITS.free} recipes without prices, for labels and nutrition`,
      `${FREE_RECEIPT_SCANS} receipt scans to try`,
      'A nutrition label for 1 dish',
    ],
    cta: 'Start free',
    href: '/signup',
    highlighted: false,
  },
  {
    ...paidPlan(PAID_PLANS.hobbyist),
    description: 'For people who want to know what their food costs.',
    href: '/dashboard/settings?upgrade=hobbyist',
    highlighted: false,
  },
  {
    ...paidPlan(PAID_PLANS.business),
    description: 'For people who sell food: orders, shops and labels.',
    href: '/dashboard/settings?upgrade=business',
    highlighted: true,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-16 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <p className="text-sm font-bold uppercase tracking-wider text-primary">Pricing</p>
          <h2 className="mt-2 text-3xl font-extrabold text-text sm:text-4xl">
            Start free. Upgrade when you need more.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-text-secondary">
            Prices in USD, paid by card.
          </p>
        </div>

        <div className="mx-auto mt-12 grid max-w-5xl items-stretch gap-6 md:grid-cols-3">
          {PLANS.map((plan) => (
            <article
              key={plan.name}
              className={`flex flex-col rounded-2xl border ${
                plan.highlighted
                  ? 'border-2 border-primary bg-primary/5 p-8 shadow-lg'
                  : 'border-border bg-surface p-8'
              }`}
            >
              {plan.highlighted && (
                <span className="mb-4 self-start rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                  Most popular
                </span>
              )}
              <h3 className="text-xl font-bold text-text">{plan.name}</h3>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-text">{plan.price}</span>
                <span className="text-text-secondary">{plan.period}</span>
              </div>
              {plan.annualNote && (
                <p className="mt-1 text-sm text-primary font-medium">{plan.annualNote}</p>
              )}
              <p className="mt-3 text-sm text-text-secondary">{plan.description}</p>
              <ul className="mb-8 mt-6 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-text">
                    <span className="mt-0.5 text-primary">✓</span>
                    {feature}
                  </li>
                ))}
              </ul>
              <a
                href={plan.href}
                className={`mt-auto block rounded-full py-3 text-center text-sm font-bold transition ${
                  plan.highlighted
                    ? 'bg-primary text-white hover:bg-primary-dark'
                    : 'border border-border bg-surface-alt text-text hover:border-primary/30'
                }`}
              >
                {plan.cta}
              </a>
            </article>
          ))}
        </div>
        <p className="mx-auto mt-8 max-w-2xl text-center text-sm leading-relaxed text-text-secondary" data-testid="app-note">
          {APP_NOTE.business} One account for both: <AppLinks campaign="pricing" />.
        </p>
      </div>
    </section>
  );
}
