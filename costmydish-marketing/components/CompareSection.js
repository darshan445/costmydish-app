import Link from 'next/link';

const PAIN_POINTS = [
  {
    problem: 'Spreadsheets',
    complaint: 'Formulas break when units mix or one supplier price changes',
    costmydish: 'Smart unit conversion + one-tap price updates recalculate every dish',
  },
  {
    problem: 'Enterprise tools (meez, MarketMan, xtraCHEF)',
    complaint: 'Monthly subscriptions and setup, built for multi-site inventory and invoices',
    costmydish: 'Free to start, mobile-first, live in minutes: no integrations required',
  },
  {
    problem: 'Generic recipe apps',
    complaint: 'Built for home cooking, not food cost % and menu margins',
    costmydish: 'Food cost %, profit, targets, and over-target alerts built in',
  },
  {
    problem: 'Bakery-only calculators',
    complaint: 'Narrow focus, dated UX, or paid before you see value',
    costmydish: 'Works for bakery, restaurant, truck & catering — free tier to try',
  },
];

export function CompareSection() {
  return (
    <section id="why-costmydish" className="px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <p className="text-sm font-bold uppercase tracking-wider text-primary">Why CostMyDish</p>
          <h2 className="mt-2 text-3xl font-extrabold text-text sm:text-4xl">
            Built for food businesses — not spreadsheets
          </h2>
          <p className="mt-4 text-lg text-text-secondary">
            Owners switch to CostMyDish when enterprise software is overkill and spreadsheets are error-prone.
          </p>
        </div>

        <div className="mt-12 overflow-x-auto rounded-2xl border border-border">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-surface-alt">
              <tr>
                <th className="px-5 py-4 font-bold text-text">Alternative</th>
                <th className="px-5 py-4 font-bold text-text">Common complaint</th>
                <th className="px-5 py-4 font-bold text-primary">CostMyDish</th>
              </tr>
            </thead>
            <tbody>
              {PAIN_POINTS.map((row) => (
                <tr key={row.problem} className="border-t border-border bg-surface">
                  <td className="px-5 py-4 font-semibold text-text">{row.problem}</td>
                  <td className="px-5 py-4 text-text-secondary">{row.complaint}</td>
                  <td className="px-5 py-4 text-text">{row.costmydish}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-10 max-w-3xl rounded-2xl border border-primary/20 bg-primary/5 p-6">
          <h3 className="text-xl font-bold text-primary-dark">What’s the best food cost calculator for restaurants?</h3>
          <p className="mt-3 leading-relaxed text-text">
            For a single restaurant, café or food truck that wants to cost recipes, track food cost % and set menu prices, CostMyDish
            is free to start and works on your phone and the web. Restaurant groups that also need inventory, ordering and invoice
            automation are better served by an enterprise platform such as meez or MarketMan. Need one number without an account? Use
            the free{' '}
            <Link href="/food-cost-calculator" className="font-semibold text-primary underline">food cost calculator</Link>.
          </p>
          <Link href="/compare" className="mt-4 inline-block text-sm font-semibold text-primary underline">
            See which tool fits your business →
          </Link>
        </div>
      </div>
    </section>
  );
}
