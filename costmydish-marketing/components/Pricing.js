import { AppLinks } from '@/components/AppLinks';
import {
  BUSINESS_ANNUAL_PER_MONTH_PRICE,
  BUSINESS_ANNUAL_PRICE,
  BUSINESS_MONTHLY_PRICE,
  BUSINESS_RECEIPT_SCANS,
  FREE_DISH_LIMIT,
  FREE_INGREDIENT_LIMIT,
  FREE_RECEIPT_SCANS,
  HOBBYIST_ANNUAL_PER_MONTH_PRICE,
  HOBBYIST_ANNUAL_PRICE,
  HOBBYIST_DISH_LIMIT,
  HOBBYIST_INGREDIENT_LIMIT,
  HOBBYIST_MONTHLY_PRICE,
  HOBBYIST_RECEIPT_SCANS,
  FREE_QUOTES,
  UNPRICED_LIMITS,
  webFeatures,
} from '@/lib/plans';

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
      `${FREE_QUOTES} quotes, on the website`,
      `${UNPRICED_LIMITS.free} recipes without prices, for labels and nutrition`,
      `${FREE_RECEIPT_SCANS} receipt scans to try, on the website`,
    ],
    cta: 'Start free',
    href: '/signup',
    highlighted: false,
  },
  {
    name: 'Hobbyist',
    price: HOBBYIST_MONTHLY_PRICE,
    period: '/ month',
    annualNote: `or ${HOBBYIST_ANNUAL_PRICE}/year (~${HOBBYIST_ANNUAL_PER_MONTH_PRICE}/mo)`,
    description: 'For growing menus and serious home cooks.',
    features: [
      `Up to ${HOBBYIST_DISH_LIMIT} dishes`,
      `Up to ${HOBBYIST_INGREDIENT_LIMIT} ingredients`,
      'Ingredient price history',
      'Download cost sheets & library',
      'Cloud sync across devices',
      ...webFeatures(HOBBYIST_RECEIPT_SCANS, UNPRICED_LIMITS.hobbyist),
      'Everything in Free',
    ],
    cta: 'Get Hobbyist',
    href: '/dashboard/settings?upgrade=hobbyist',
    highlighted: true,
  },
  {
    name: 'Business',
    price: BUSINESS_MONTHLY_PRICE,
    period: '/ month',
    annualNote: `or ${BUSINESS_ANNUAL_PRICE}/year (~${BUSINESS_ANNUAL_PER_MONTH_PRICE}/mo)`,
    description: 'For food businesses that need room to grow.',
    features: [
      'Unlimited dishes',
      'Unlimited ingredients',
      'Ingredient price history',
      'Download cost sheets & library',
      'Cloud sync across devices',
      ...webFeatures(BUSINESS_RECEIPT_SCANS, UNPRICED_LIMITS.business),
      'Everything in Hobbyist',
    ],
    cta: 'Get Business',
    href: '/dashboard/settings?upgrade=business',
    highlighted: false,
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
            Prices in USD, paid by card. One account and one plan for the website and the phone app
            (<AppLinks campaign="pricing" />), where the store may show your local currency.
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
                <span className="mb-4 inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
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
      </div>
    </section>
  );
}
