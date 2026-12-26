'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { track } from '@/lib/analytics';
import { isPaidTier, loadAccountCurrency, loadDishes, loadTier } from '@/lib/dashboard-data';
import { dishStatus } from '@/lib/dish-status';
import { PAID_FEATURE_COPY, WEB_BILLING_ENABLED, upgradePathFor } from '@/lib/plans';
import { RECIPE_SORTS, categoryCounts, categoryOf, sortRecipes } from '@/lib/recipe-category';
import { useKeptChoice } from '@/lib/use-kept-choice';
import { useDashboardUser } from '../DashboardGate';
import { DishRow } from '../DishRow';
import { EmptyState, ErrorState, ListSkeleton, PageBody, PageHeader, SearchInput, SmallSelect, UpgradePrompt, primaryButtonClass } from '../ui';
import { DownloadMenu } from './DownloadMenu';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'loss', label: 'Losing money', none: 'No recipe loses money at the price you set.' },
  { key: 'over', label: 'Over target', none: 'No recipe is over its food cost target.' },
  { key: 'good', label: 'On target', none: 'No recipe is on target with every cost counted.' },
  { key: 'unfinished', label: 'To finish', none: 'Every recipe has its price and costs.' },
];

export function DishesClient({ appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const [dishes, setDishes] = useState(null);
  const [currency, setCurrency] = useState({ symbol: '$', code: 'USD' });
  const [tier, setTier] = useState(null);
  const [locked, setLocked] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [picked, setFilter] = useState(null);
  const [category, setCategory] = useState('');
  const [sort, setSort] = useKeptChoice('cmd-recipe-sort', RECIPE_SORTS.map(([key]) => key));
  // ?show=loss, from the numbers on Home
  const asked = useSearchParams().get('show');
  const filter = picked ?? FILTERS.find(({ key }) => key === asked)?.key ?? 'all';

  const refresh = useCallback(async () => {
    setLoadError(false);
    try {
      const [list, money, plan] = await Promise.all([loadDishes(), loadAccountCurrency(user.id), loadTier(user.id)]);
      setCurrency(money);
      setTier(plan);
      setDishes(list);
    } catch {
      setLoadError(true);
    }
  }, [user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  const { symbol } = currency;
  const categories = useMemo(() => categoryCounts(dishes ?? []), [dishes]);
  // What the filters count: the recipes of the category that is picked
  const inCategory = useMemo(() => (dishes ?? []).filter((dish) => !category || categoryOf(dish) === category), [dishes, category]);
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return sortRecipes(inCategory.filter((dish) => {
      if (query && !dish.name.toLowerCase().includes(query)) return false;
      return filter === 'all' || dishStatus(dish).key === filter;
    }), sort);
  }, [inCategory, search, filter, sort]);

  return (
    <PageBody>
      <PageHeader
        title="Recipes"
        subtitle={dishes ? `${dishes.length} recipe${dishes.length === 1 ? '' : 's'} · Your food cost results` : 'Your food cost results'}
        action={(
          <div className="flex flex-wrap gap-2">
            {dishes?.length ? <DownloadMenu canExport={isPaidTier(tier)} onUpgrade={() => { track('paywall_triggered', { reason: 'export', source: 'recipes' }); setLocked(true); }} userId={user.id} dishes={dishes} symbol={symbol} code={currency.code} /> : null}
            <Link href="/dashboard/calculate" className={primaryButtonClass}>New recipe</Link>
          </div>
        )}
      />
      {locked ? (
        <div className="mt-6">
          <UpgradePrompt title="Downloads come with Hobbyist and Business" message={PAID_FEATURE_COPY.export} upgradeHref={upgradePathFor('export')} billingEnabled={WEB_BILLING_ENABLED} appStoreHref={WEB_BILLING_ENABLED ? null : appStoreHref} playStoreHref={WEB_BILLING_ENABLED ? null : playStoreHref} onDismiss={() => setLocked(false)} />
        </div>
      ) : null}

      <div className="mt-6">
        {loadError && !dishes ? (
          <ErrorState message="Couldn’t load your recipes." onRetry={refresh} />
        ) : !dishes ? (
          <ListSkeleton />
        ) : dishes.length === 0 ? (
          <EmptyState
            title="No food costs yet"
            description="Add your first recipe to see its cost, food cost % and profit."
            actionLabel="New recipe"
            actionHref="/dashboard/calculate"
          />
        ) : (
          <>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                <div className="flex min-w-60 flex-1"><SearchInput value={search} onChange={setSearch} placeholder="Search recipes…" /></div>
                {categories.length > 1 ? <SmallSelect label="Category" value={category} onChange={setCategory} options={[['', 'All categories'], ...categories.map(([name, count]) => [name, `${name} (${count})`])]} /> : null}
                {dishes.length > 1 ? <SmallSelect label="Sort recipes" value={sort} onChange={setSort} options={RECIPE_SORTS} /> : null}
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter recipes">
                {FILTERS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFilter(item.key)}
                    aria-pressed={filter === item.key}
                    className={`min-h-11 whitespace-nowrap rounded-xl border px-4 text-sm font-semibold transition ${
                      filter === item.key ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text-secondary hover:text-text'
                    }`}
                  >
                    {item.label}{item.key === 'all' ? '' : ` ${inCategory.filter((dish) => dishStatus(dish).key === item.key).length}`}
                  </button>
                ))}
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="No recipes match"
                  description={
                    search.trim()
                      ? `No recipes matching “${search.trim()}”${category ? ` in ${category}` : ''}.`
                      : FILTERS.find(({ key }) => key === filter)?.none
                  }
                />
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {visible.map((dish) => <DishRow key={dish.id} dish={dish} symbol={symbol} />)}
              </ul>
            )}
          </>
        )}
      </div>
    </PageBody>
  );
}
