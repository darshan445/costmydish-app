'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StatusNote } from './StatusNote';
import { yieldText } from '@/app/dashboard/ui';
import { IngredientNameInput } from '@/components/IngredientNameInput';
import { SuggestIngredientsDialog } from '@/components/SuggestIngredientsDialog';
import { track } from '@/lib/analytics';
import { getCurrency } from '@/lib/currency';
import { rowFromLine, rowNeeds, sureLibraryMatch, withBuyUnit, withLibraryItem } from '@/lib/dish-rows';
import { isCostedRow, isFilledRow, saveBlocker } from '@/lib/dish-save-rule';
import {
  NAME_MAX_LENGTH, dishSummary, foodCostPercentError, formatMoney, ingredientLineCost, priceError as sellingPriceErrorOf, sellingUnitWord, toSellingUnit, typedError, wholeNumberError,
} from '@/lib/food-cost';
import { EMPTY_EXTRAS, extrasAreValid, fullCost, normalizeExtras } from '@/lib/full-cost';
import { nameKey } from '@/lib/library-match';
import { FREE_INGREDIENT_LIMIT, UPGRADE_PATH, WEB_BILLING_ENABLED, editWithoutNewHint, overIngredientLimit } from '@/lib/plans';
import { MAX_PASTE_LINES, UNREAD_REASONS, readRecipe } from '@/lib/recipe-paste';
import { parseIngredientLine } from '@/lib/recipe-scale';
import { findLibraryMatch, hasMoreStoredSuggestions, namesLooselyMatch, resolveSuggestedIngredientNames } from '@/lib/suggest-ingredients';
import { DishResult } from './DishResult';
import { ExtraCosts } from './ExtraCosts';
import { Field, SELLING_UNIT_OPTIONS, SelectField, cardClass, inputClass, linkButtonClass } from './fields';
import { IngredientRow } from './IngredientRow';
import { PasteRecipe, PasteSummary, UnreadLines } from './PasteRecipe';

const EMPTY_ROW = { name: '', buyPrice: '', buyQty: '1', buyUnit: 'kg', useQty: '', useUnit: 'g', wastePercent: '', said: '' };
const PRICE_FIELDS = ['buyPrice', 'buyQty', 'buyUnit', 'wastePercent'];

let lastId = 0;
function nextId(prefix) {
  lastId += 1;
  return `${prefix}-${lastId}`;
}

/** How a new row opens: finished ones on one line, the rest asking only for what is missing. */
function modeFor(row) {
  const needs = rowNeeds(row);
  if (needs === 'done') return 'closed';
  return needs === 'price' ? 'price' : needs === 'name' ? 'edit' : 'use';
}

function makeRow(fields) {
  const row = { ...EMPTY_ROW, ...fields, id: nextId('row') };
  return { ...row, mode: fields.mode ?? modeFor(row) };
}

const countNeeds = (rows) => rows.filter((row) => rowNeeds(row) !== 'done').length;

const rowFields = ({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent }) => ({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent });

/**
 * The dashboard's dish form, for a new dish and for editing one: paste or type the ingredients, fill in the
 * missing prices, see the cost, save.
 *
 * initial: { name, yieldQty, yieldUnit, targetPercent, sellingPrice, ingredients, unread, extras }, all as typed.
 * savedRowCount: how many of initial.ingredients are already saved with the dish (editing).
 * plan: { isFree, libraryCount } for the free-plan notice. editing: the dish is already saved.
 * extrasFailed: the saved extra costs couldn't be loaded; after onRetryExtras works, loadedExtras holds them.
 * onDraftChange: called after each edit with the dish in the `initial` shape. draftStatus: autosave state to show.
 * renderSave: ({ blocker, dish, extras, left }) => the save panel. left: { ingredients, unread } not in this save.
 */
export function DishEditor({
  initial, title, currencyCode, defaultTarget = 30, defaultRate = '', library, suggest, plan, editing = false, savedRowCount = 0,
  extrasFailed = false, loadedExtras, onRetryExtras, openExtras = false, onDraftChange, draftStatus, renderSave,
}) {
  const currency = getCurrency(currencyCode).symbol;
  const pathname = usePathname();
  const [dishName, setDishName] = useState(initial?.name ?? '');
  const [makes, setMakes] = useState(initial?.yieldQty ?? '');
  const [yieldUnit, setYieldUnit] = useState(() => toSellingUnit(initial?.yieldUnit || 'piece'));
  const [target, setTarget] = useState(String(initial?.targetPercent || defaultTarget));
  const [price, setPrice] = useState(initial?.sellingPrice ?? '');
  const [rows, setRows] = useState(() => (initial?.ingredients ?? []).map(makeRow));
  const [savedIds] = useState(() => new Set(rows.slice(0, savedRowCount).map((row) => row.id)));
  const [unread, setUnread] = useState(() => (initial?.unread ?? []).map((line) => ({ ...line, id: nextId('line') })));
  const [extras, setExtras] = useState(() => {
    const start = normalizeExtras(initial?.extras ?? EMPTY_EXTRAS);
    return start.labourRate.trim() ? start : { ...start, labourRate: defaultRate };
  });
  const [sawFailure, setSawFailure] = useState(extrasFailed);
  if (sawFailure && !extrasFailed) {
    setSawFailure(false);
    if (loadedExtras) setExtras(loadedExtras);
  }
  const [pasteText, setPasteText] = useState('');
  const [pasting, setPasting] = useState(false);
  const [summary, setSummary] = useState(null);
  const [quick, setQuick] = useState('');
  const [quickError, setQuickError] = useState('');
  const [suggestion, setSuggestion] = useState(null);
  const listRef = useRef(null);
  const quickRef = useRef(null);
  const summaryRef = useRef(null);
  // What to focus once the change is on the page: { row: id } · { summary: true } · { quick: true }
  const focusNext = useRef(null);
  const used = useRef(false);

  // One calculator_used per page view, on the first edit (same event as the public calculators)
  function markUsed() {
    if (used.current) return;
    used.current = true;
    track('calculator_used', { calculator: 'recipe-cost', title, page: pathname });
  }

  useEffect(() => {
    const goal = focusNext.current;
    if (!goal) return;
    focusNext.current = null;
    if (goal.summary) {
      summaryRef.current?.focus({ preventScroll: true });
      summaryRef.current?.scrollIntoView({ block: 'center' });
    } else if (goal.quick) quickRef.current?.focus();
    else if (goal.row) {
      const row = listRef.current?.querySelector(`[data-row="${goal.row}"]`);
      (row?.querySelector('[data-missing]') ?? row?.querySelector(goal.amount ? '[data-amount]' : 'input'))?.focus();
    }
  });

  // ---- Rows ----

  const libraryByKey = useMemo(() => new Map((library ?? []).map((item) => [nameKey(item.name), item])), [library]);
  const existingNames = rows.map((row) => row.name).filter((name) => name.trim());
  const usedKeysExcept = (id) => new Set(rows.filter((row) => row.id !== id && row.name.trim()).map((row) => nameKey(row.name)));

  function updateRow(id, field, value) {
    setRows((current) => {
      const key = nameKey(current.find((row) => row.id === id)?.name);
      return current.map((row) => {
        // The same ingredient twice in a dish has one price, so it only needs typing once
        const twin = row.id !== id && key && PRICE_FIELDS.includes(field) && nameKey(row.name) === key;
        if (row.id !== id && !twin) return row;
        const next = field === 'buyUnit' ? withBuyUnit(row, value) : { ...row, [field]: value };
        if (row.mode === 'price' && rowNeeds(next) === 'weight') next.mode = 'use';
        if (row.mode === 'closed' && rowNeeds(next) !== 'done') next.mode = modeFor(next);
        return next;
      });
    });
  }
  // Edit opens on the amount: the name's Library list would cover the other fields
  const setMode = (id, mode) => {
    if (mode === 'edit') focusNext.current = { row: id, amount: true };
    setRows((current) => current.map((row) => (row.id === id ? { ...row, mode: mode === 'closed' ? modeFor(row) : mode } : row)));
  };
  const pickLibraryItem = (id, item) => setRows((current) => current.map((row) => (row.id === id ? withLibraryItem(row, item) : row)));
  const removeRow = (id) => {
    focusNext.current = { quick: true };
    setRows((current) => current.filter((row) => row.id !== id));
  };

  const metric = suggest?.unitSystem !== 'imperial';
  const lineOptions = { library, unitSystem: metric ? 'metric' : 'imperial' };
  // A twin of a row that already has its price takes it over
  const withKnownPrice = (row, others) => {
    const twin = !row.buyPrice && others.find((other) => nameKey(other.name) === nameKey(row.name) && other.buyPrice.trim());
    return twin ? { ...withBuyUnit(row, twin.buyUnit), buyPrice: twin.buyPrice, buyQty: twin.buyQty, wastePercent: twin.wastePercent } : row;
  };
  function addRows(fields) {
    const added = fields.map((row) => makeRow(withKnownPrice(row, rows)));
    setRows((current) => [...current.filter(isFilledRow), ...added]);
    return added;
  }

  // ---- Typing one line ----

  /** Adds "200 g butter" or just "butter". Returns a reason code when the line can't be read. */
  function addTyped(text, item = null) {
    const line = parseIngredientLine(text);
    if (line.status === 'blank') return null;
    if (line.status === 'check' || line.status === 'heading') return line.name ? 'check' : 'no_name';
    let fields;
    if (line.status === 'none') {
      const match = item ?? sureLibraryMatch(line.name, library);
      const start = { ...EMPTY_ROW, name: line.name.slice(0, NAME_MAX_LENGTH), buyUnit: metric ? 'kg' : 'lb', useUnit: metric ? 'g' : 'oz' };
      fields = match ? withLibraryItem(start, match) : start;
    } else {
      fields = rowFromLine(line, item ? { ...lineOptions, library: [item] } : lineOptions);
      if (item) fields = withLibraryItem(fields, item);
    }
    const [added] = addRows([fields]);
    focusNext.current = rowNeeds(added) === 'done' ? { quick: true } : { row: added.id };
    return null;
  }
  function submitQuick(text, item) {
    markUsed();
    const problem = addTyped(text, item);
    setQuickError(problem ? UNREAD_REASONS[problem] : '');
    if (!problem) setQuick('');
  }

  // ---- Pasting ----

  /** Returns an error message, or null when the text was read. */
  function readPaste(text) {
    markUsed();
    const result = readRecipe(text);
    if (result.tooLong) return `That’s a long list. Paste up to ${MAX_PASTE_LINES} ingredients at a time.`;
    if (result.lines.length + result.unread.length === 0 && !result.name) return 'We couldn’t find ingredients in this text. Put one on each line, like “200 g butter”.';

    const undo = { rows, unread, dishName, makes, yieldUnit, text };
    const added = addRows(result.lines.map((line) => rowFromLine(line, lineOptions)));
    const takeName = Boolean(result.name) && !dishName.trim();
    const takeYield = Boolean(result.yieldQty) && !makes.trim();
    if (takeName) setDishName(result.name.slice(0, NAME_MAX_LENGTH));
    if (takeYield) {
      setMakes(result.yieldQty);
      if (result.yieldUnit) setYieldUnit(result.yieldUnit);
    }
    setUnread([...unread, ...result.unread.map((line) => ({ ...line, id: nextId('line') }))]);
    const matched = added.filter((row) => libraryByKey.has(nameKey(row.name))).length;
    const needs = countNeeds(added);
    setSummary({
      added: added.length, ids: new Set(added.map((row) => row.id)), matched, undo,
      name: takeName ? result.name : '',
      yieldText: takeYield ? yieldText(result.yieldQty, result.yieldUnit ?? yieldUnit) : '',
      keptName: result.name && !takeName && nameKey(result.name) !== nameKey(dishName) ? result.name : '',
      leftOut: [
        ...result.leftOut,
        ...(result.yieldQty && !takeYield && result.yieldQty !== makes.trim() ? [{ text: `Makes ${result.yieldQty} (we kept your ${makes.trim()})`, kind: 'other' }] : []),
      ],
      ignoredColumns: result.ignoredColumns,
    });
    setPasteText('');
    setPasting(false);
    focusNext.current = { summary: true };
    // Counts only: the recipe itself never leaves the browser
    track('recipe_pasted', {
      format: result.format, ingredient_count: added.length, library_matches: matched, needs_input_count: needs,
      unread_count: result.unread.length, left_out_count: result.leftOut.length, found_name: Boolean(result.name), found_yield: Boolean(result.yieldQty),
    });
    return null;
  }
  function undoPaste() {
    const { undo } = summary;
    setRows(undo.rows);
    setUnread(undo.unread);
    setDishName(undo.dishName);
    setMakes(undo.makes);
    setYieldUnit(undo.yieldUnit);
    setPasteText(undo.text);
    setPasting(true);
    setSummary(null);
  }
  const dropUnread = (id) => setUnread((current) => current.filter((line) => line.id !== id));

  // ---- AI suggestions: same Edge Function, stored-list rule and events as before ----

  const canSuggestMore = Boolean(suggest) && existingNames.length > 0 && typeof window !== 'undefined'
    && hasMoreStoredSuggestions({ userId: suggest.userId, dishName, existingNames });
  async function openSuggest() {
    const mode = existingNames.length > 0 ? 'more' : 'fill';
    track('dish_auto_fill_tapped', { ingredient_count: existingNames.length, has_name: dishName.trim().length >= 2, mode });
    if (dishName.trim().length < 2) {
      setSuggestion({ mode, names: [], error: 'Enter a dish name first so we can suggest ingredients.' });
      return;
    }
    setSuggestion({ mode, names: [], loading: true });
    const result = await resolveSuggestedIngredientNames({
      userId: suggest.userId, dishName, currency: suggest.currency, unitSystem: suggest.unitSystem, existingNames,
      libraryNames: (library ?? []).map((item) => item.name),
    });
    if (result.error) {
      track('dish_auto_fill_failed', { message: result.error, mode });
      setSuggestion({ mode, names: [], error: result.error });
      return;
    }
    track('dish_auto_fill_loaded', { count: result.names.length, exhausted: result.exhausted, mode, from_storage: Boolean(result.fromStorage) });
    setSuggestion({ mode, names: result.names, exhausted: result.exhausted });
  }
  function confirmSuggest(selected) {
    markUsed();
    const picked = selected.filter((name) => !existingNames.some((existing) => namesLooselyMatch(existing, name)));
    const fields = picked.map((name) => {
      const match = findLibraryMatch(name, library);
      const start = { ...EMPTY_ROW, name, buyUnit: metric ? 'kg' : 'lb', useUnit: metric ? 'g' : 'oz' };
      return match ? withLibraryItem(start, match) : start;
    });
    track('dish_auto_fill_confirmed', {
      selected_count: selected.length,
      library_matches: fields.filter((row) => row.buyPrice).length,
      new_count: fields.filter((row) => !row.buyPrice).length,
    });
    setSuggestion(null);
    if (fields.length) focusNext.current = { row: addRows(fields)[0].id };
  }

  // ---- Costs ----

  const lines = useMemo(() => new Map(rows.map((row) => [row.id, ingredientLineCost(row)])), [rows]);
  const totalCost = [...lines.values()].reduce((sum, line) => sum + (line.cost ?? 0), 0);
  const makesError = typedError(wholeNumberError, makes);
  const targetError = typedError(foodCostPercentError, target);
  const priceError = typedError(sellingPriceErrorOf, price);
  const makesSet = makes.trim() !== '' && !makesError;
  const dishNumbers = dishSummary({ totalCost, quantityMade: makes, targetPercent: target, sellingPrice: price });
  const word = sellingUnitWord(yieldUnit);
  const full = fullCost(extras, { ingredientCost: totalCost, makes: dishNumbers.qty, price: priceError || !price.trim() ? dishNumbers.suggestedPrice : price });
  const showFull = !extrasFailed && full.packaging + full.labour + full.overhead > 0;

  const filledRows = rows.filter(isFilledRow);
  const costedRows = rows.filter(isCostedRow);
  const openRows = filledRows.filter((row) => !isCostedRow(row));
  const blocker = saveBlocker({ dishName, makes, target, sellingPrice: price, rows, extrasValid: extrasFailed || extrasAreValid(extras), savedIds });

  const newCount = new Set(filledRows.map((row) => nameKey(row.name)).filter((key) => key && !libraryByKey.has(key))).size;
  const overLimit = Boolean(plan) && overIngredientLimit({ ...plan, newCount, editing });
  const over = overLimit ? plan.libraryCount + newCount - FREE_INGREDIENT_LIMIT : 0;

  function goToNextMissing(after) {
    const fields = [...(listRef.current?.querySelectorAll('[data-missing]') ?? [])];
    const next = fields.find((field) => !after || after.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING) ?? fields.find((field) => field !== after);
    if (next) {
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'center' });
    } else if (after) quickRef.current?.focus();
    else listRef.current?.querySelector('[data-needs]:not([data-needs="done"]) :is(input, select)')?.focus();
  }

  // Report every edit so the page can autosave the draft
  const draftKey = onDraftChange
    ? JSON.stringify({
      name: dishName, yieldQty: makes, yieldUnit, targetPercent: target, sellingPrice: price,
      ingredients: filledRows.map((row) => ({ ...rowFields(row), said: row.said })),
      unread: unread.map(({ text, reason }) => ({ text, reason })),
      extras,
    })
    : '';
  const onDraftChangeRef = useRef(onDraftChange);
  const lastDraftKey = useRef(draftKey);
  useEffect(() => {
    onDraftChangeRef.current = onDraftChange;
  });
  useEffect(() => {
    if (!draftKey || draftKey === lastDraftKey.current) return;
    lastDraftKey.current = draftKey;
    onDraftChangeRef.current?.(JSON.parse(draftKey));
  }, [draftKey]);

  const empty = rows.length === 0 && unread.length === 0;
  const showPaste = empty || pasting;

  return (
    <div onChangeCapture={markUsed} className="@container/editor">
      <div className="grid items-start gap-4 @4xl/editor:grid-cols-[minmax(0,1fr)_340px] @4xl/editor:gap-6">
        <div className="@container min-w-0 space-y-4">
          <section aria-label="Dish" className={cardClass}>
            <div className="grid grid-cols-2 items-start gap-3 @lg:grid-cols-[minmax(0,1fr)_110px_140px]">
              <Field className="col-span-2 @lg:col-span-1" label="Dish name" numeric="text" value={dishName} onChange={setDishName} placeholder="e.g. Brownies" maxLength={NAME_MAX_LENGTH} />
              <Field label="Makes" numeric="integer" value={makes} onChange={setMakes} error={makesError} placeholder="e.g. 12" maxLength={6} aria-label="How many it makes" />
              <SelectField label="Sold by the" value={yieldUnit} onChange={setYieldUnit} options={SELLING_UNIT_OPTIONS} />
            </div>
          </section>

          <section aria-labelledby="ingredients-heading" className={cardClass}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="ingredients-heading" className="text-base font-bold text-text">Ingredients{filledRows.length ? <span className="font-semibold text-text-secondary"> · {filledRows.length}</span> : null}</h2>
              <StatusNote status={draftStatus} />
            </div>

            <div className="space-y-3">
              {showPaste ? (
                <PasteRecipe text={pasteText} onText={setPasteText} onRead={readPaste} onCancel={empty ? null : () => { setPasting(false); setPasteText(''); }} />
              ) : null}
              {summary ? <PasteSummary summary={summary} needs={countNeeds(rows.filter((row) => summary.ids.has(row.id)))} summaryRef={summaryRef} onUndo={undoPaste} onDismiss={() => setSummary(null)} /> : null}
              {unread.length ? (
                <UnreadLines
                  lines={unread}
                  canName={!dishName.trim()}
                  onAdd={(id, text) => {
                    const line = parseIngredientLine(text);
                    // Here a line without an amount is still unread; typing one by hand below may leave it for later
                    const problem = line.status === 'none' || line.status === 'blank' ? 'no_amount' : addTyped(text);
                    if (!problem) dropUnread(id);
                    return problem;
                  }}
                  onName={(id, text) => { setDishName(text.trim().slice(0, NAME_MAX_LENGTH)); dropUnread(id); }}
                  onSkip={dropUnread}
                  onSkipAll={() => setUnread([])}
                />
              ) : null}
              {overLimit ? (
                <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900" role="status" data-testid="ingredient-limit">
                  {editing ? (
                    <><strong>{newCount === 1 ? 'The new ingredient doesn’t' : 'The new ingredients don’t'} fit in the free plan.</strong> Your Library has {plan.libraryCount}; the free plan holds {FREE_INGREDIENT_LIMIT}. {editWithoutNewHint(newCount)}</>
                  ) : (
                    <><strong>Over the free plan by {over} {over === 1 ? 'ingredient' : 'ingredients'}.</strong> Your Library has {plan.libraryCount} and this dish adds {newCount}; the free plan holds {FREE_INGREDIENT_LIMIT}. You can still see the cost here.</>
                  )}{' '}
                  To save everything,{' '}
                  {WEB_BILLING_ENABLED ? <a href={UPGRADE_PATH} target="_blank" rel="noopener" className="font-semibold underline">choose a plan</a> : 'upgrade in the app'}.
                </p>
              ) : null}

              {rows.length ? (
                <ul ref={listRef} className="space-y-2" aria-label="Ingredients">
                  {rows.map((row) => (
                    <IngredientRow
                      key={row.id}
                      row={row}
                      cost={lines.get(row.id)?.cost}
                      error={lines.get(row.id)?.error}
                      currency={currency}
                      library={library}
                      libraryItem={libraryByKey.get(nameKey(row.name))}
                      usedKeys={usedKeysExcept(row.id)}
                      onChange={updateRow}
                      onMode={setMode}
                      onPick={pickLibraryItem}
                      onRemove={removeRow}
                      onNext={goToNextMissing}
                    />
                  ))}
                </ul>
              ) : null}

              <form
                noValidate
                onSubmit={(event) => { event.preventDefault(); submitQuick(quick); }}
                className={rows.length ? 'pt-1' : ''}
              >
                <label htmlFor="quick-add" className="block text-sm font-bold text-text">{empty ? 'Or type one at a time' : 'Add an ingredient'}</label>
                <div className="mt-1.5 flex items-start gap-2">
                  <IngredientNameInput
                    id="quick-add"
                    value={quick}
                    onChange={(value) => { setQuick(value); setQuickError(''); }}
                    onPick={(item) => submitQuick(parseIngredientLine(quick).qty ? quick : item.name, item)}
                    onSubmit={submitQuick}
                    onPasteLines={(text) => { const problem = readPaste(text); if (problem) setQuickError(problem); }}
                    searchFor={(value) => parseIngredientLine(value).name ?? value}
                    library={library}
                    usedKeys={usedKeysExcept(null)}
                    currency={currency}
                    className={inputClass}
                    placeholder="e.g. 200 g butter"
                    inputRef={quickRef}
                  />
                  <button type="submit" disabled={!quick.trim()} className="min-h-11 shrink-0 rounded-lg border border-primary px-4 text-sm font-bold text-primary transition hover:bg-primary/5 disabled:border-border disabled:text-text-secondary">Add</button>
                </div>
                {quickError ? <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{quickError}</p> : null}
              </form>

              <div className="-mb-2 flex flex-wrap gap-x-5">
                {showPaste ? null : <button type="button" onClick={() => setPasting(true)} className={linkButtonClass}>Paste more ingredients</button>}
                {suggest && (existingNames.length === 0 || canSuggestMore) ? (
                  <button type="button" onClick={openSuggest} className={linkButtonClass}>
                    {existingNames.length === 0 ? 'Suggest ingredients from the dish name' : 'Add from suggestions'}
                  </button>
                ) : null}
              </div>
            </div>
          </section>

          <ExtraCosts
            extras={extras}
            onChange={setExtras}
            full={full}
            currency={currency}
            word={word}
            ingredientNames={existingNames}
            loadFailed={extrasFailed}
            onRetry={onRetryExtras}
            startOpen={openExtras}
          />

          {costedRows.length > 0 || openRows.length > 0 ? (
            <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-3 rounded-2xl bg-primary-dark px-4 py-2.5 text-white shadow-lg lg:bottom-3 @4xl/editor:hidden" data-testid="cost-bar">
              <p className="min-w-0">
                <span className="block text-xs text-white/80">{makesSet ? `Cost per ${word}` : 'Cost so far'}</span>
                <span className="block text-lg font-extrabold leading-tight">{formatMoney(costedRows.length ? (makesSet ? dishNumbers.costPerUnit : totalCost) : null, currency)}</span>
              </p>
              {openRows.length > 0 ? (
                <button type="button" onClick={() => goToNextMissing(document.activeElement?.closest?.('[data-row]') ? document.activeElement : null)} className="min-h-11 shrink-0 rounded-full bg-white px-4 text-sm font-bold text-primary-dark">
                  Next to fill · {openRows.length} left
                </button>
              ) : (
                <a href="#calculator-result" className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-white px-4 text-sm font-bold text-primary-dark">See price and save</a>
              )}
            </div>
          ) : null}
        </div>

        <div className="@4xl/editor:sticky @4xl/editor:top-6 @4xl/editor:max-h-[calc(100vh-3rem)] @4xl/editor:overflow-y-auto">
          <DishResult
            name={dishName}
            word={word}
            currency={currency}
            totalCost={totalCost}
            makesSet={makesSet}
            summary={dishNumbers}
            full={full}
            showFull={showFull}
            target={target}
            onTarget={setTarget}
            targetError={targetError}
            price={price}
            onPrice={setPrice}
            priceError={priceError}
            missingCount={openRows.length}
            onNext={() => goToNextMissing(null)}
          >
            {renderSave({
              blocker,
              extras,
              left: {
                ingredients: openRows.map((row) => ({ ...rowFields(row), said: row.said })),
                unread: unread.map(({ text, reason }) => ({ text, reason })),
              },
              dish: {
                name: dishName,
                yieldQty: makes,
                yieldUnit,
                targetPercent: targetError ? String(defaultTarget) : target,
                sellingPrice: priceError ? '' : price,
                suggestedPrice: dishNumbers.suggestedPrice,
                // Ingredients that can't be costed yet are left out of the save
                ingredients: costedRows.map(rowFields),
              },
            })}
          </DishResult>
        </div>
      </div>

      {suggestion ? (
        <SuggestIngredientsDialog
          key={`${suggestion.loading ? 'loading' : 'ready'}-${suggestion.names.join('|')}`}
          mode={suggestion.mode}
          loading={suggestion.loading}
          error={suggestion.error}
          exhausted={suggestion.exhausted}
          names={suggestion.names}
          preselected={suggestion.names.filter((name) => findLibraryMatch(name, library))}
          onConfirm={confirmSuggest}
          onRetry={openSuggest}
          onClose={() => {
            track('dish_auto_fill_dismissed', { had_names: suggestion.names.length > 0, loading: Boolean(suggestion.loading), mode: suggestion.mode });
            setSuggestion(null);
          }}
        />
      ) : null}
    </div>
  );
}
