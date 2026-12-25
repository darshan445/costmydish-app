'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadAccountCurrency, loadDishes } from '@/lib/dashboard-data';
import { dishStatus } from '@/lib/dish-status';
import { useDashboardUser } from '../DashboardGate';
import { DishRow } from '../DishRow';
import { EmptyState, ErrorState, ListSkeleton, PageBody, PageHeader, SearchInput, primaryButtonClass } from '../ui';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'loss', label: 'Losing money', none: 'No recipe loses money at the price you set.' },
  { key: 'over', label: 'Over target', none: 'No recipe is over its food cost target.' },
  { key: 'good', label: 'On target', none: 'No recipe is on target with every cost counted.' },
  { key: 'unfinished', label: 'To finish', none: 'Every recipe has its price and costs.' },
];

export function DishesClient() {
  const user = useDashboardUser();
  const [dishes, setDishes] = useState(null);
  const [symbol, setSymbol] = useState('$');
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [picked, setFilter] = useState(null);
  // ?show=loss, from the numbers on Home
  const asked = useSearchParams().get('show');
  const filter = picked ?? FILTERS.find(({ key }) => key === asked)?.key ?? 'all';

  const refresh = useCallback(async () => {
    setLoadError(false);
    try {
      const [list, currency] = await Promise.all([loadDishes(), loadAccountCurrency(user.id)]);
      setSymbol(currency.symbol);
      setDishes(list);
    } catch {
      setLoadError(true);
    }
  }, [user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (dishes ?? []).filter((dish) => {
      if (query && !dish.name.toLowerCase().includes(query)) return false;
      return filter === 'all' || dishStatus(dish).key === filter;
    });
  }, [dishes, search, filter]);

  return (
    <PageBody>
      <PageHeader
        title="Recipes"
        subtitle={dishes ? `${dishes.length} recipe${dishes.length === 1 ? '' : 's'} · Your food cost results` : 'Your food cost results'}
        action={<Link href="/dashboard/calculate" className={primaryButtonClass}>New recipe</Link>}
      />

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
              <SearchInput value={search} onChange={setSearch} placeholder="Search recipes…" />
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
                    {item.label}{item.key === 'all' ? '' : ` ${dishes.filter((dish) => dishStatus(dish).key === item.key).length}`}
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
                      ? `No recipes matching “${search.trim()}”.`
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
