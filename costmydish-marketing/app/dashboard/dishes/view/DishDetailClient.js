'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { EasyPrices } from '@/components/EasyPrices';
import { track } from '@/lib/analytics';
import { DashboardError, deleteDish, isPaidTier, loadAccountCurrency, loadDish, loadTier, updateSellingPrice } from '@/lib/dashboard-data';
import { usedText } from '@/lib/dish-rows';
import { loadCostDefaults, saveExtraCosts } from '@/lib/extra-costs';
import { formatMoney, formatPercent } from '@/lib/food-cost';
import { countryOf, outsideUS } from '@/lib/country';
import { EMPTY_EXTRAS, countsWork, extrasAreValid, fullCost, goalText, hasExtras, keepsExtras, withFullCost } from '@/lib/full-cost';
import { loadPackaging } from '@/lib/packaging-store';
import { feeText } from '@/lib/selling-fees';
import { useDashboardUser } from '../../DashboardGate';
import {
  ConfirmDialog,
  DishStatus,
  ErrorState,
  ListSkeleton,
  PageBody,
  primaryButtonClass,
  secondaryButtonClass,
  unitLabel,
  unitWord,
  yieldText,
} from '../../ui';
import { ActionRow } from './ActionRow';
import { CategoryPicker } from './CategoryPicker';
import { ExtraCosts } from './ExtraCosts';
import { KitchenCard } from './KitchenCard';
import { SizesTable } from './SizesTable';
import { WholesalePrice } from './WholesalePrice';

function Stat({ label, value, tone, hint }) {
  const toneClass = tone === 'bad' ? 'text-red-600' : tone === 'good' ? 'text-emerald-700' : 'text-text';
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">{label}</p>
      <p className={`mt-1 text-xl font-extrabold ${toneClass}`}>{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-text-secondary">{hint}</p> : null}
    </div>
  );
}

function quantityText(quantity) {
  return Number.isInteger(quantity) ? String(quantity) : String(Number(quantity.toFixed(3)));
}

/** Packaging, labour and overhead are typed here, on the saved dish: the dish form is the same as in the app. */
function ExtraCostsForm({ dish, symbol, word, onSaved, onClose }) {
  const user = useDashboardUser();
  const { main, totalCost, lines } = dish.cost;
  const [extras, setExtras] = useState(dish.extras ?? EMPTY_EXTRAS);
  const [startRate, setStartRate] = useState(dish.extras?.labourRate ?? '');
  const [state, setState] = useState('');
  const [saved, setSaved] = useState([]);
  const [savedFees, setSavedFees] = useState([]);

  useEffect(() => {
    let current = true;
    loadPackaging().then((items) => { if (current) setSaved(items); }, () => {});
    return () => { current = false; };
  }, []);

  useEffect(() => {
    // What an earlier dish left: her fees to pick from, and her hourly pay, unless this dish or the person has one already
    let current = true;
    loadCostDefaults(user.id).then(({ labourRate: rate, fees }) => {
      if (!current) return;
      setSavedFees(fees);
      if (!rate || dish.extras?.labourRate) return;
      setStartRate(rate);
      setExtras((before) => (before.labourRate.trim() ? before : { ...before, labourRate: rate }));
    });
    return () => { current = false; };
  }, [dish, user.id]);

  const price = main.price ?? withFullCost(dish.ingredientCost, extras).main.suggestedPrice;
  const full = fullCost(extras, { ingredientCost: totalCost, makes: main.quantity, price });
  const valid = extrasAreValid(extras);
  const us = symbol === '$' && !outsideUS(countryOf(user));

  async function save(event) {
    event.preventDefault();
    if (!valid || state === 'saving') return;
    setState('saving');
    try {
      await saveExtraCosts({ userId: user.id, recipeId: dish.id, extras, saved: dish.extras, startRate });
      onSaved(keepsExtras(extras) ? extras : null);
      onClose();
    } catch {
      setState('failed');
    }
  }

  return (
    <form onSubmit={save} className="@container mt-6 rounded-2xl border border-border bg-surface p-4 sm:p-5" data-testid="extra-costs-form">
      <h2 className="text-lg font-bold text-text">Packaging, labor, overhead and fees</h2>
      <p className="mb-4 mt-0.5 text-xs text-text-secondary">All optional. They show on the website only, not in the phone app. Your food cost % still counts ingredients only.</p>
      <ExtraCosts extras={extras} onChange={setExtras} full={full} currency={symbol} word={word} ingredientNames={lines.map((line) => line.name)} saved={saved} fees={{ price, us, saved: savedFees }} />
      <p className="mt-5 flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-border pt-4 text-sm text-text" aria-live="polite">
        <span>Full cost per {word}: <strong>{formatMoney(full.perItem + full.fees.each, symbol)}</strong></span>
        {full.realProfit != null ? <span>{countsWork(extras) ? 'Real profit' : 'Left'} per {word}: <strong className={full.realProfit < 0 ? 'text-red-600' : 'text-emerald-700'}>{formatMoney(full.realProfit, symbol)}</strong></span> : null}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={!valid || state === 'saving'} className={primaryButtonClass}>{state === 'saving' ? 'Saving…' : 'Save these costs'}</button>
        <button type="button" onClick={onClose} className={secondaryButtonClass}>Cancel</button>
      </div>
      {valid ? null : <p className="mt-2 text-xs font-semibold text-red-600">Fix the marked field to save.</p>}
      {state === 'failed' ? <p role="alert" className="mt-2 text-xs font-semibold text-red-600">Couldn’t save these costs. Check your connection and try again.</p> : null}
    </form>
  );
}

/** The price doesn't pay for everything: offers the one that does. Nothing changes until the person taps it. */
function RaiseToSuggested({ formatId, from, to, symbol, onDone }) {
  const [state, setState] = useState('');
  async function change() {
    setState('saving');
    try {
      await updateSellingPrice(formatId, to);
      track('dish_price_raised', { percent: Math.round((to / from - 1) * 100), from: 'full_cost' });
      onDone();
    } catch {
      setState('failed');
    }
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" data-testid="loses-money">
      <p><strong>You lose money at {formatMoney(from, symbol)}.</strong> {formatMoney(to, symbol)} covers everything and leaves a profit.</p>
      <button type="button" disabled={state === 'saving'} onClick={change} className={secondaryButtonClass}>{state === 'saving' ? 'Saving…' : `Change my price to ${formatMoney(to, symbol)}`}</button>
      {state === 'failed' ? <span role="alert" className="text-xs font-semibold">Couldn’t change the price. Try again.</span> : null}
    </div>
  );
}

/**
 * The four numbers at the top. One cost: with packaging, labor and overhead when the dish has them, and it says so when it hasn't.
 * A cost that misses an ingredient is never shown as the dish's cost, price or margin.
 */
function CostSummary({ dish, symbol, word }) {
  const { cost } = dish;
  const { main } = cost;
  const money = (amount) => formatMoney(amount, symbol);
  const count = cost.lines.length;
  const full = cost.missing === 0 && hasExtras(dish.extras) ? fullCost(dish.extras, { ingredientCost: cost.totalCost, makes: main.quantity, price: main.price ?? main.suggestedPrice }) : null;
  let stats;
  if (cost.missing) {
    stats = [
      { label: 'Cost so far', value: money(cost.totalCost), hint: `${count - cost.missing} of ${count} ingredients priced` },
      { label: `Cost per ${word}`, value: '—', hint: 'Shows when every ingredient has a price' },
      { label: main.price != null ? `Price per ${word}` : 'Suggested price', value: money(main.price), hint: main.price != null ? 'Your price' : 'Needs every price first' },
      { label: 'Food cost', value: '—', hint: 'Needs every price first' },
    ];
  } else {
    const price = main.price != null
      ? { label: `Price per ${word}`, value: money(main.price), hint: `Suggested ${money(main.suggestedPrice)}` }
      : { label: 'Suggested price', value: money(main.suggestedPrice), hint: cost.goal ? `For the ${goalText(cost.goal, symbol, word)} you want${cost.pricedInFull ? '' : '. No packaging or labor added yet'}` : cost.pricedInFull || cost.feesCounted ? `Covers ingredients at ${formatPercent(cost.target)}, plus ${[cost.pricedInFull ? 'packaging, labor and overhead' : '', cost.feesCounted ? 'your selling fees' : ''].filter(Boolean).join(', and ')}` : `Ingredients only, at ${formatPercent(cost.target)} food cost` };
    const food = { label: 'Food cost', value: formatPercent(main.foodCostPercent), hint: main.price != null ? 'Ingredients as a share of your price' : 'Add a price to see it' };
    stats = full
      ? [
        { label: `Full cost per ${word}`, value: money(full.perItem + full.fees.each), hint: `Ingredients ${money(main.costPerUnit)}${countsWork(dish.extras) ? `, everything else ${money(full.perItem - main.costPerUnit)}` : ''}${full.fees.each > 0 ? `, fees ${money(full.fees.each)}` : ''}${countsWork(dish.extras) ? '' : '. Packaging and labor not added yet'}` },
        price,
        { label: countsWork(dish.extras) ? `Real profit per ${word}` : 'Left after ingredients and fees', value: money(full.realProfit), tone: full.realProfit < 0 ? 'bad' : 'good', hint: `${main.price != null ? '' : 'At the suggested price. '}${countsWork(dish.extras) ? 'After every cost' : `Per ${word}. Packaging and labor come off this`}` },
        food,
      ]
      : [
        { label: `Ingredients per ${word}`, value: money(main.costPerUnit), hint: dish.extrasFailed ? 'Couldn’t load packaging, labor and overhead' : 'Packaging, labor and overhead not added yet' },
        price,
        { label: 'Left after ingredients', value: money(main.profit), tone: main.profit == null ? undefined : main.profit < 0 ? 'bad' : 'good', hint: main.profit != null ? `Per ${word}. Packaging and labor come off this` : 'Add a price to see it' },
        food,
      ];
  }
  return (
    <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="cost-summary">
      {stats.map((stat) => <Stat key={stat.label} {...stat} />)}
    </div>
  );
}

/** Some dishes have nothing to add. Zero minutes says so, and the dish no longer waits for it. */
function NoOtherCosts({ dish, onSaved }) {
  const user = useDashboardUser();
  const [state, setState] = useState('');
  async function save() {
    const extras = { ...(dish.extras ?? EMPTY_EXTRAS), labourMinutes: '0' };
    setState('saving');
    try {
      await saveExtraCosts({ userId: user.id, recipeId: dish.id, extras, saved: dish.extras });
      onSaved(extras);
    } catch {
      setState('failed');
    }
  }
  return (
    <>
      <button type="button" disabled={state === 'saving'} onClick={save} className="min-h-11 text-xs font-semibold text-text-secondary underline">This recipe has no other costs</button>
      {state === 'failed' ? <span role="alert" className="text-xs font-semibold text-red-600">Not saved. Try again.</span> : null}
    </>
  );
}

/** No price of her own yet: the suggested one becomes hers in one tap, never by itself. */
function TakeSuggested({ format, word, symbol, onDone }) {
  const [state, setState] = useState('');
  async function take(price) {
    setState('saving');
    try {
      await updateSellingPrice(format.id, price);
      track('suggested_price_taken', { from: 'dish' });
      onDone();
    } catch {
      setState('failed');
    }
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-text" data-testid="no-price">
      <p>You haven’t set a price for one {word} yet. We suggest <strong>{formatMoney(format.suggestedPrice, symbol)}</strong>.</p>
      <button type="button" disabled={state === 'saving'} onClick={() => take(format.suggestedPrice)} className={secondaryButtonClass}>{state === 'saving' ? 'Saving…' : `Make ${formatMoney(format.suggestedPrice, symbol)} my price`}</button>
      <EasyPrices suggested={format.suggestedPrice} currency={symbol} onPick={take} disabled={state === 'saving'} />
      {state === 'failed' ? <span role="alert" className="text-xs font-semibold text-red-600">Not saved. Try again.</span> : null}
    </div>
  );
}

function FullCostSection({ dish, symbol, word, onSaved, onPrice }) {
  const { main, totalCost } = dish.cost;
  const [editing, setEditing] = useState(false);
  if (dish.extrasFailed) {
    return <p className="mt-6 rounded-2xl border border-border bg-surface p-4 text-sm text-text-secondary" role="alert">Couldn’t load the packaging, labor and overhead of this recipe. Reload the page to try again.</p>;
  }
  if (editing) return <ExtraCostsForm dish={dish} symbol={symbol} word={word} onSaved={onSaved} onClose={() => setEditing(false)} />;
  if (!hasExtras(dish.extras)) {
    return (
      <section className="mt-6 flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-bold text-text">What do you really earn?</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">Add packaging, labor, overhead and selling fees to see your real profit. It’s free and optional.</p>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
          <button type="button" onClick={() => setEditing(true)} className={secondaryButtonClass}>Add these costs</button>
          <NoOtherCosts dish={dish} onSaved={onSaved} />
        </div>
      </section>
    );
  }
  const price = main.price ?? main.suggestedPrice;
  const full = fullCost(dish.extras, { ingredientCost: totalCost, makes: main.quantity, price });
  const each = (amount) => formatMoney(amount / main.quantity, symbol);
  const rows = [
    ['Ingredients', totalCost],
    ...full.packagingRows.map((row) => [row.name, row.cost]),
    ...(full.labour > 0 ? [[`Labor, ${quantityText(full.minutes)} min at ${formatMoney(full.rate, symbol)} an hour`, full.labour]] : []),
    ...(full.overhead > 0 ? [[full.overheadType === 'percent' ? `Overhead, ${quantityText(full.overheadValue)}% of ingredients` : 'Overhead', full.overhead]] : []),
    ...full.fees.rows.filter((row) => row.each > 0).map((row) => [`${row.name}, ${feeText(row, (amount) => formatMoney(amount, symbol))}`, row.each * main.quantity]),
  ];
  const single = main.quantity === 1;
  const cell = 'px-3 py-3 text-right sm:px-4';
  const amountCell = `${cell} whitespace-nowrap`; // keeps the minus of a loss next to its number
  return (
    <section className="mt-8" data-testid="full-cost">
      <h2 className="text-lg font-bold text-text">Full cost and real profit</h2>
      <p className="mt-1 text-sm text-text-secondary">A price of {formatMoney(full.breakEvenPrice, symbol)} covers everything. Charge more to earn.</p>
      {full.realProfit < 0 && main.suggestedPrice > main.price ? <RaiseToSuggested formatId={main.id} from={main.price} to={main.suggestedPrice} symbol={symbol} onDone={onPrice} /> : null}
      <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-surface">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-text-secondary">
            <tr>
              <th className="px-3 py-3 font-semibold sm:px-4">Cost</th>
              <th className={`${cell} font-semibold`}>{single ? 'Amount' : 'Batch'}</th>
              {single ? null : <th className={`${cell} font-semibold`}>Per {word}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, amount], index) => (
              <tr key={index} className="border-b border-border/70 last:border-0">
                <td className="px-3 py-3 font-medium text-text [overflow-wrap:anywhere] sm:px-4">{label}</td>
                <td className={`${amountCell} font-semibold`}>{formatMoney(amount, symbol)}</td>
                {single ? null : <td className={`${amountCell} text-text-secondary`}>{each(amount)}</td>}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border font-bold">
              <td className="px-3 py-3 text-text sm:px-4">Full cost</td>
              <td className={amountCell}>{formatMoney(full.total + full.fees.each * main.quantity, symbol)}</td>
              {single ? null : <td className={amountCell}>{formatMoney(full.perItem + full.fees.each, symbol)}</td>}
            </tr>
            <tr className={`border-t border-border font-bold ${full.realProfit < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
              <td className="px-3 py-3 sm:px-4">{countsWork(dish.extras) ? 'Real profit' : 'Left'} at {main.price != null ? 'your price' : 'the suggested price'} of {formatMoney(price, symbol)}</td>
              <td className={amountCell}>{formatMoney(full.realProfit * main.quantity, symbol)}</td>
              {single ? null : <td className={amountCell}>{formatMoney(full.realProfit, symbol)}</td>}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-2 text-xs text-text-secondary">
        These extra costs show on the website only, not in the phone app. <button type="button" onClick={() => setEditing(true)} className="min-h-11 font-semibold text-primary underline">Change them</button>
      </p>
    </section>
  );
}

export function DishDetailClient({ appStoreHref, playStoreHref }) {
  const user = useDashboardUser();
  const router = useRouter();
  const id = useSearchParams().get('id');
  const [dish, setDish] = useState(null);
  const [symbol, setSymbol] = useState('$');
  const [tier, setTier] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const refresh = useCallback(async () => {
    setError(null);
    if (!id) {
      setError({ code: 'not_found' });
      return;
    }
    try {
      const [loaded, currency, plan] = await Promise.all([loadDish(id), loadAccountCurrency(user.id), loadTier(user.id)]);
      setSymbol(currency.symbol);
      setTier(plan);
      setDish(loaded);
    } catch (loadError) {
      setError({ code: loadError instanceof DashboardError ? loadError.code : 'failed' });
    }
  }, [id, user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  async function handleDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteDish(dish.id);
      router.replace('/dashboard/dishes');
    } catch (failure) {
      setDeleteError(failure instanceof DashboardError ? failure.message : 'Couldn’t delete this recipe. Please try again.');
      setDeleting(false);
    }
  }

  const backLink = (
    <Link href="/dashboard/dishes" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">
      ← All recipes
    </Link>
  );

  if (error) {
    return (
      <PageBody>
        {backLink}
        <div className="mt-4">
          {error.code === 'not_found'
            ? <ErrorState message="This recipe doesn’t exist or was deleted." />
            : <ErrorState message="Couldn’t load this recipe." onRetry={refresh} />}
        </div>
      </PageBody>
    );
  }

  if (!dish) {
    return (
      <PageBody>
        {backLink}
        <div className="mt-4"><ListSkeleton rows={4} /></div>
      </PageBody>
    );
  }

  const { cost } = dish;
  const { main } = cost;
  const word = unitWord(main.unitName, main.unitLabel);
  const final = cost.missing === 0;

  return (
    <PageBody>
      {backLink}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="[overflow-wrap:anywhere] text-2xl font-extrabold text-text sm:text-3xl">{dish.name}</h1>
            <DishStatus dish={dish} />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-secondary">
            <span>Makes {yieldText(main.quantity, main.unitName, main.unitLabel)} · {cost.goal ? `You want ${goalText(cost.goal, symbol, word)}` : `Target food cost ${formatPercent(cost.target)}`}</span>
            <CategoryPicker dish={dish} user={user} onSaved={(ownCategory) => setDish((current) => ({ ...current, ownCategory }))} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/dishes/edit?id=${dish.id}`} className={primaryButtonClass}>
            Edit recipe
          </Link>
          <Link href={`/dashboard/dishes/edit?id=${dish.id}&copy=1`} onClick={() => track('recipe_copy_opened')} className={secondaryButtonClass}>
            Copy
          </Link>
          <button type="button" onClick={() => setConfirming(true)} className={`${secondaryButtonClass} text-red-600`}>
            Delete
          </button>
        </div>
      </div>

      <CostSummary dish={dish} symbol={symbol} word={word} />
      {final && main.id && main.price == null && main.suggestedPrice > 0 && !dish.usedIn.length ? <TakeSuggested format={main} word={word} symbol={symbol} onDone={refresh} /> : null}

      {dish.usedIn.length ? (
        <p className="mt-4 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary-dark" data-testid="used-in">
          Used in {dish.usedIn.map((other, index) => (
            <span key={other.id}>{index ? ', ' : ''}<Link href={`/dashboard/dishes/view?id=${other.id}`} className="font-semibold underline">{other.name}</Link></span>
          ))}. When this recipe’s cost changes, {dish.usedIn.length === 1 ? 'that recipe changes' : 'those recipes change'} too.
        </p>
      ) : null}

      {main.id && final && cost.formats.length > 1 ? <SizesTable dish={dish} symbol={symbol} word={word} /> : null}

      <section className="mt-8">
        <h2 className="text-lg font-bold text-text">Ingredient costs</h2>
        <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-text-secondary">
              <tr>
                <th className="px-3 py-3 sm:px-4 font-semibold">Ingredient</th>
                <th className="px-3 py-3 sm:px-4 text-right font-semibold">Used</th>
                <th className="px-3 py-3 sm:px-4 text-right font-semibold">Cost</th>
                <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">Share</th>
              </tr>
            </thead>
            <tbody>
              {cost.lines.map((line) => (
                <tr key={line.id} className="border-b border-border/70 last:border-0">
                  <td className="px-3 py-3 sm:px-4 font-medium text-text [overflow-wrap:anywhere]">
                    {line.recipeId ? <Link href={`/dashboard/dishes/view?id=${line.recipeId}`} className="font-semibold text-primary underline">{line.name}</Link> : line.name}
                    {line.recipeId ? <span className="mt-0.5 block text-xs font-normal text-text-secondary">Your recipe</span> : null}
                    {line.error ? <span className="mt-0.5 block text-xs font-normal text-red-600">{line.error}</span> : null}
                  </td>
                  <td className="px-3 py-3 sm:px-4 whitespace-nowrap text-right text-text-secondary">
                    {line.typed ? <>{usedText(line.typed.quantity, line.typed.unit)}<span className="block text-xs">{usedText(line.quantity, line.unit)}</span></> : usedText(line.quantity, line.unit)}
                  </td>
                  <td className="px-3 py-3 sm:px-4 text-right font-semibold">{formatMoney(line.cost, symbol)}</td>
                  <td className="hidden px-4 py-3 text-right text-text-secondary sm:table-cell">
                    {line.cost != null && cost.totalCost > 0 ? formatPercent((line.cost / cost.totalCost) * 100) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border">
                <td className="px-3 py-3 sm:px-4 font-bold text-text" colSpan={2}>{final ? 'Total' : 'Total so far'}</td>
                <td className="px-3 py-3 sm:px-4 text-right font-bold">{formatMoney(cost.totalCost, symbol)}</td>
                <td className="hidden sm:table-cell" />
              </tr>
            </tfoot>
          </table>
        </div>
        {!final ? (
          <p className="mt-2 text-xs text-amber-700">Some ingredients have no cost yet, so the total may be low. Edit the recipe to fix them.</p>
        ) : null}
        <p className="mt-3 text-xs text-text-secondary">
          Change a price in your <Link href="/dashboard/library" className="font-semibold text-primary underline">ingredients</Link> and
          this recipe updates. To change quantities or ingredients,{' '}
          <Link href={`/dashboard/dishes/edit?id=${dish.id}`} className="font-semibold text-primary underline">edit the recipe</Link>.
        </p>
      </section>

      <ActionRow dish={dish} symbol={symbol} canExport={isPaidTier(tier)} appStoreHref={appStoreHref} playStoreHref={playStoreHref} />

      {final || !hasExtras(dish.extras) ? <FullCostSection dish={dish} symbol={symbol} word={word} onSaved={(extras) => setDish((current) => ({ ...current, extras, cost: withFullCost(current.ingredientCost, extras) }))} onPrice={refresh} /> : null}

      {main.id && final && cost.formats.length < 2 && !dish.usedIn.length ? <SizesTable dish={dish} symbol={symbol} word={word} /> : null}

      <KitchenCard dish={dish} user={user} />

      {final ? <WholesalePrice user={user} dish={dish} symbol={symbol} word={word} /> : null}

      {confirming ? (
        <ConfirmDialog
          title="Delete recipe"
          message={`Delete “${dish.name}”? This removes it from the web and the app. Your ingredients stay.${dish.usedIn.length ? ` It’s used in ${dish.usedIn.map((other) => `“${other.name}”`).join(', ')}: the cost there stays as it is today, but food labels and shopping lists will no longer know what is inside it.` : ''}`}
          confirmLabel="Delete"
          busy={deleting}
          error={deleteError}
          onConfirm={handleDelete}
          onClose={() => {
            setConfirming(false);
            setDeleteError('');
          }}
        />
      ) : null}
    </PageBody>
  );
}
