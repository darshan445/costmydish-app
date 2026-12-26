'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { track } from '@/lib/analytics';
import { loadHome } from '@/lib/dashboard-data';
import { dishStatus } from '@/lib/dish-status';
import { readDishDraft } from '@/lib/dish-draft';
import { formatMoney, formatPercent } from '@/lib/food-cost';
import { planLimits, recipesUsed } from '@/lib/plans';
import { useDashboardUser } from './DashboardGate';
import { DishRow } from './DishRow';
import { ThisWeek } from './ThisWeek';
import {
  DishStatus,
  ErrorState,
  ListSkeleton,
  PageBody,
  primaryButtonClass,
  secondaryButtonClass,
} from './ui';

const RECENT_COUNT = 5;

function StatCard({ label, value, detail, href, tone = 'default' }) {
  const valueClass = tone === 'danger' ? 'text-red-600' : 'text-primary';
  return (
    <Link href={href} className="block min-w-0 rounded-2xl border border-border bg-surface p-3 transition hover:border-primary/30 hover:shadow-sm sm:p-4">
      <p className="text-xs font-semibold text-text-secondary sm:uppercase sm:tracking-wide">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold ${valueClass}`}>{value}</p>
      {detail ? <div className="mt-0.5 text-xs text-text-secondary">{detail}</div> : null}
    </Link>
  );
}

function AttentionRow({ dish, status, symbol }) {
  const { format } = status;
  const over = format && !format.goal ? format.foodCostPercent - format.target : 0;
  return (
    <li>
      <Link
        href={`/dashboard/dishes/view?id=${dish.id}`}
        className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50/60 p-4 transition hover:border-red-300"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-text">{dish.name}</p>
          <p className="mt-0.5 text-xs text-text-secondary">
            {status.key === 'loss' ? 'The price doesn’t cover the cost' : format?.goal ? `A price of ${formatMoney(format.suggestedPrice, symbol)} gives you the profit you want` : format ? `Food cost ${formatPercent(format.foodCostPercent)}, target ${formatPercent(format.target)}` : 'Add the missing price to see what it really costs'}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <DishStatus dish={dish} />
          {status.key === 'over' && over > 0 ? <span className="text-xs text-red-600">+{formatPercent(over)} over</span> : null}
        </div>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-red-500" aria-hidden>
          <path d="m9 6 6 6-6 6" />
        </svg>
      </Link>
    </li>
  );
}

const JOBS = [
  { job: 'price', href: '/dashboard/calculate', title: 'Price a recipe', text: 'What it costs and what to charge' },
  { job: 'quote', href: '/dashboard/quotes', title: 'Make a quote', text: 'A price for a customer’s order or event' },
  { job: 'label', href: '/dashboard/labels', title: 'Make a food label', text: 'Ingredients and allergens, no prices needed' },
  { job: 'nutrition', href: '/dashboard/nutrition', title: 'See the nutrition', text: 'Calories per serving, no prices needed' },
  { job: 'batch', href: '/dashboard/batch', title: 'Scale & shopping list', text: 'Make more or less, and see what to buy' },
];

/** What a person can do here, each on its own. A new account can start with any of them. */
function Jobs({ emptyLibrary }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-extrabold text-text">What do you want to do?</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {JOBS.map(({ job, href, title, text }, index) => (
          <li key={job} className={index === 0 ? 'sm:col-span-2 lg:col-span-1' : undefined}>
            <Link
              href={href}
              onClick={() => track('home_job_opened', { job, is_new: true })}
              className={`flex h-full items-center justify-between gap-3 rounded-2xl border p-4 transition hover:shadow-sm lg:flex-col lg:items-start lg:justify-start lg:gap-1 ${index === 0 ? 'border-primary bg-primary text-white hover:bg-primary-dark' : 'border-border bg-surface text-text hover:border-primary/40'}`}
            >
              <span className="min-w-0"><span className="block font-bold">{title}</span><span className={`mt-0.5 block text-xs leading-relaxed ${index === 0 ? 'text-white' : 'text-text-secondary'}`}>{text}</span></span>
              <span aria-hidden="true" className="shrink-0 text-lg lg:hidden">›</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/dashboard/library" className={secondaryButtonClass}>Add ingredients first</Link>
        {emptyLibrary ? <Link href="/dashboard/library/scan" onClick={() => track('receipt_scan_opened', { source: 'home' })} className={secondaryButtonClass}>Scan a receipt</Link> : null}
      </div>
    </section>
  );
}

/** The same for someone who is at home here: one line, without the recipe that has its button at the top. */
function JobLinks() {
  return (
    <nav aria-label="Other things to do" className="mt-8 flex flex-wrap gap-2">
      {JOBS.filter(({ job }) => job !== 'price').map(({ job, href, title }) => (
        <Link key={job} href={href} onClick={() => track('home_job_opened', { job, is_new: false })} className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-4 text-sm font-semibold text-text transition hover:border-primary/40 hover:text-primary">{title}</Link>
      ))}
    </nav>
  );
}

export function DashboardHome() {
  const user = useDashboardUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isWelcome = searchParams.get('welcome') === '1';
  const wantsTemplate = searchParams.get('template') === '1';

  const [home, setHome] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [draftName, setDraftName] = useState(null);

  const refresh = useCallback(async () => {
    setLoadError(false);
    setDraftName(readDishDraft()?.dish.name.trim() ?? null);
    try {
      setHome(await loadHome(user.id));
    } catch {
      setLoadError(true);
    }
  }, [user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  const firstName = (user.user_metadata?.full_name ?? '').trim().split(/\s+/)[0];
  const dishes = home?.dishes ?? [];
  const used = home ? recipesUsed(home.tier, { dishes: dishes.length, unpriced: home.unpricedCount }) : 0;
  const states = dishes.map((dish) => ({ dish, status: dishStatus(dish) }));
  const attention = states.filter(({ status }) => status.urgent);
  const count = (key) => states.filter(({ status }) => status.key === key).length;
  const [losing, over] = [count('loss'), count('over')];
  const hasDishes = dishes.length > 0;

  return (
    <PageBody>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-text sm:text-3xl">{firstName ? `Hi, ${firstName}` : 'Welcome'}</h1>
          <p className="mt-1 text-sm text-text-secondary">
            {hasDishes ? 'Your orders, what to buy, and how your recipes do' : 'Costs and prices, quotes, labels and nutrition for the food you make'}
          </p>
        </div>
        {hasDishes ? <Link href="/dashboard/calculate" className={primaryButtonClass}>New recipe</Link> : null}
      </div>

      {wantsTemplate ? (
        <div className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div>
            <p className="font-bold text-text">Your recipe costing template</p>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
              The Excel / Google Sheets template is here whenever you need it. Or cost the recipe right here: prices you
              save update every recipe that uses them.
            </p>
          </div>
          <div className="mt-4 flex shrink-0 flex-wrap gap-2 sm:mt-0">
            <a href="/templates/recipe-costing-template.xlsx" download className={primaryButtonClass}>Download template</a>
            <Link href="/dashboard/calculate" className="inline-flex items-center rounded-full border border-border px-5 py-2.5 text-sm font-bold text-text transition hover:border-primary/30">
              Cost a recipe online
            </Link>
          </div>
        </div>
      ) : null}

      {isWelcome ? (
        <div className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:flex sm:items-start sm:justify-between sm:gap-6">
          <div>
            <p className="font-bold text-primary-dark">Your account is ready</p>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
              Everything you save here also shows up in the CostMyDish app — sign in there with{' '}
              <strong className="text-text">{user.email}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.replace('/dashboard')}
            className="mt-3 min-h-11 shrink-0 text-sm font-semibold text-primary hover:underline sm:mt-0"
          >
            Got it
          </button>
        </div>
      ) : null}

      {draftName != null ? (
        <div className="mt-6 rounded-2xl border border-primary/20 bg-surface p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div>
            <p className="font-bold text-text">{draftName ? `“${draftName}” is waiting to be saved` : 'Your recipe is waiting to be saved'}</p>
            <p className="mt-1 text-sm text-text-secondary">You calculated it before signing in. Save it to your account now.</p>
          </div>
          <Link href="/dashboard/calculate" className={`${primaryButtonClass} mt-3 shrink-0 sm:mt-0`}>Save recipe</Link>
        </div>
      ) : null}

      {loadError && !home ? (
        <div className="mt-8">
          <ErrorState message="Couldn’t load your recipes." onRetry={refresh} />
        </div>
      ) : !home ? (
        <div className="mt-8 space-y-6" aria-busy="true" aria-label="Loading">
          <div className="grid gap-4 lg:grid-cols-2">
            {[0, 1].map((n) => <div key={n} className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />)}
          </div>
          <ListSkeleton rows={4} />
        </div>
      ) : !hasDishes ? (
        <Jobs emptyLibrary={home.ingredientCount === 0} />
      ) : (
        <>
          <ThisWeek dishes={dishes} />
          <div className="mt-4 grid grid-cols-3 gap-3 sm:gap-4">
            <StatCard
              label="Recipes"
              href="/dashboard/dishes"
              value={dishes.length}
              detail={home.isBusiness ? 'See them all' : `${used === dishes.length ? '' : `${used} with the ones without prices, `}of ${planLimits(home.tier).dishes} on the ${planLimits(home.tier).name} plan`}
            />
            <StatCard
              label="Losing money"
              href={losing ? '/dashboard/dishes?show=loss' : '/dashboard/dishes'}
              value={losing}
              tone={losing > 0 ? 'danger' : 'default'}
              detail={losing ? 'The price doesn’t cover the cost' : 'No recipe you priced'}
            />
            <StatCard
              label="Over target"
              href={over ? '/dashboard/dishes?show=over' : '/dashboard/dishes'}
              value={over}
              detail={over ? 'Food cost is above your target' : 'No recipe you priced'}
            />
          </div>

          {attention.length > 0 ? (
            <section className="mt-8">
              <h2 className="text-lg font-extrabold text-red-600">Needs attention</h2>
              <p className="mt-0.5 text-sm text-text-secondary">These lose money, cost more than your target, or miss a cost.</p>
              <ul className="mt-3 space-y-3">
                {attention.map(({ dish, status }) => <AttentionRow key={dish.id} dish={dish} status={status} symbol={home.symbol} />)}
              </ul>
            </section>
          ) : null}

          <section className="mt-8">
            <div className="flex items-end justify-between gap-4">
              <h2 className="text-lg font-extrabold text-text">Newest recipes</h2>
              {dishes.length > RECENT_COUNT ? (
                <Link href="/dashboard/dishes" className="text-sm font-semibold text-primary hover:underline">
                  View all {dishes.length}
                </Link>
              ) : null}
            </div>
            <ul className="mt-3 space-y-3">
              {dishes.slice(0, RECENT_COUNT).map((dish) => <DishRow key={dish.id} dish={dish} symbol={home.symbol} />)}
            </ul>
          </section>
          <JobLinks />
        </>
      )}
    </PageBody>
  );
}
