'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StatusNote } from './StatusNote';
import { yieldText } from '@/app/dashboard/ui';
import { IngredientNameInput } from '@/components/IngredientNameInput';
import { SuggestIngredientsDialog } from '@/components/SuggestIngredientsDialog';
import { track } from '@/lib/analytics';
import { getCurrency } from '@/lib/currency';
import { editorRow, rowFromWords, rowNeeds, withBuyUnit, withLibraryItem, withUseUnit } from '@/lib/dish-rows';
import { costState, isConfirmedRow, isCostedRow, isFilledRow, saveBlocker } from '@/lib/dish-save-rule';
import {
  NAME_MAX_LENGTH, dishSummary, foodCostPercentError, formatMoney, ingredientLineCost, priceError as sellingPriceErrorOf, sellingUnitWord, toSellingUnit, typedError, wholeNumberError,
} from '@/lib/food-cost';
import { EMPTY_EXTRAS, extrasAreValid, fullCost, normalizeExtras } from '@/lib/full-cost';
import { nameKey } from '@/lib/library-match';
import { FREE_INGREDIENT_LIMIT, UPGRADE_PATH, WEB_BILLING_ENABLED, editWithoutNewHint, overIngredientLimit } from '@/lib/plans';
import { exampleRows, PRESETS } from '@/lib/presets';
import { UNREAD_REASONS } from '@/lib/recipe-paste';
import { MAX_AI_TEXT, dishFromAnswer, dishFromText, kindOf, readLink, rowsFromUnread } from '@/lib/recipe-reader';
import { RECIPE_AI, readWithAi } from '@/lib/recipe-reader-store';
import { parseIngredientLine } from '@/lib/recipe-scale';
import { browserRegion, findLibraryMatch, hasMoreStoredSuggestions, namesLooselyMatch, resolveSuggestedIngredientNames } from '@/lib/suggest-ingredients';
import { DishResult } from './DishResult';
import { ExtraCosts } from './ExtraCosts';
import { Field, SELLING_UNIT_OPTIONS, SelectField, cardClass, inputClass, linkButtonClass } from './fields';
import { IngredientRow, NotCostedRow } from './IngredientRow';
import { ReadSummary } from './ReadSummary';
import { StartCard } from './StartCard';

const EMPTY_ROW = { name: '', buyPrice: '', buyQty: '1', buyUnit: 'kg', useQty: '', useUnit: 'g', wastePercent: '', said: '' };
// The same ingredient twice in a dish has one price, so it only needs typing once
const PRICE_FIELDS = ['buyPrice', 'buyQty', 'buyUnit', 'wastePercent'];
const AI_PROBLEMS = {
  limit: 'You’ve used all your AI fills.',
  too_many_failed: 'Too many tries failed today. Try again tomorrow, or type the ingredients yourself.',
  signed_out: 'Please sign in again to use this.',
};
const AI_FAILED = { photo: 'We couldn’t read that photo. Try a flat, well-lit one, or type the recipe.', link: 'We couldn’t read that page. Copy the recipe and paste it here instead.' };

let lastId = 0;
function nextId(prefix) {
  lastId += 1;
  return `${prefix}-${lastId}`;
}

function makeRow(fields) {
  const row = { ...EMPTY_ROW, ...fields, id: nextId('row') };
  // A pack size nobody typed is marked as our guess until it is changed or gets a price
  return { ...row, packGuess: !row.buyPrice.trim() && row.buyQty.trim() !== '' };
}

const countNeeds = (rows) => rows.filter((row) => rowNeeds(row) !== 'done').length;

const rowFields = ({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent }) => ({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent });
/** The row as kept in this browser, with what the database has no place for. */
const draftRow = (row) => ({ ...rowFields(row), said: row.said, priceFrom: row.priceFrom, unsure: row.unsure });
const panelFor = (row) => (['name', 'amount'].includes(rowNeeds(row)) ? 'details' : 'price');

/**
 * The dashboard's dish form, for a new dish and for editing one. A new dish starts with one box (StartCard): a name or a
 * recipe to fill in the list, or straight to typing. Then it is one short list with prices, the cost beside it, and save.
 *
 * initial: { name, yieldQty, yieldUnit, targetPercent, sellingPrice, ingredients, unread, extras }, all as typed.
 * savedRowCount: how many of initial.ingredients are already saved with the dish (editing).
 * plan: { isFree, libraryCount } for the free-plan notice. editing: the dish is already saved.
 * extrasFailed: the saved extra costs couldn't be loaded; after onRetryExtras works, loadedExtras holds them.
 * onDraftChange: called after each edit with the dish in the `initial` shape. draftStatus: autosave state to show.
 * renderSave: ({ blocker, dish, extras, left }) => the save panel. left: { ingredients, unread } without a price from the user.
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
  const [older] = useState(() => rowsFromUnread(initial?.unread ?? [], { library, unitSystem: suggest?.unitSystem === 'imperial' ? 'imperial' : 'metric' }));
  const [rows, setRows] = useState(() => [...(initial?.ingredients ?? []), ...older.rows].map(makeRow));
  const [savedIds] = useState(() => new Set(rows.slice(0, savedRowCount).map((row) => row.id)));
  const [notCosted, setNotCosted] = useState(() => older.notCosted.map((text) => ({ text, id: nextId('line') })));
  // The one row that is open: { id, panel: 'price' | 'details' }
  const [open, setOpen] = useState(null);
  const [started, setStarted] = useState(() => editing || Boolean(initial));
  const [extras, setExtras] = useState(() => {
    const start = normalizeExtras(initial?.extras ?? EMPTY_EXTRAS);
    return start.labourRate.trim() ? start : { ...start, labourRate: defaultRate };
  });
  const [sawFailure, setSawFailure] = useState(extrasFailed);
  if (sawFailure && !extrasFailed) {
    setSawFailure(false);
    if (loadedExtras) setExtras(loadedExtras);
  }
  const [startText, setStartText] = useState('');
  const [reading, setReading] = useState('');
  const [problem, setProblem] = useState(null);
  const [allowance, setAllowance] = useState(null);
  const [makesNote, setMakesNote] = useState('');
  const readingRef = useRef(null);
  const [summary, setSummary] = useState(null);
  const [quick, setQuick] = useState('');
  const [quickError, setQuickError] = useState('');
  const [suggestion, setSuggestion] = useState(null);
  const listRef = useRef(null);
  const quickRef = useRef(null);
  const summaryRef = useRef(null);
  const makesRef = useRef(null);
  // What to focus once the change is on the page: { row: id } · { summary: true } · { quick: true } · { start: true }
  const [focusNext, setFocusNext] = useState(null);
  const used = useRef(false);

  // One calculator_used per page view, on the first edit (same event as the public calculators)
  function markUsed() {
    if (used.current) return;
    used.current = true;
    track('calculator_used', { calculator: 'recipe-cost', title, page: pathname });
  }

  useEffect(() => {
    const goal = focusNext;
    if (!goal) return;
    if (goal.summary) {
      summaryRef.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    } else if (goal.quick) quickRef.current?.focus();
    else if (goal.start) document.getElementById('start-text')?.focus();
    else if (goal.row) {
      const row = listRef.current?.querySelector(`[data-row="${goal.row}"]`);
      const field = row?.querySelector('[data-missing]') ?? row?.querySelector('[data-f]');
      field?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'nearest' });
    }
  }, [focusNext]);

  // ---- Rows ----

  const libraryByKey = useMemo(() => new Map((library ?? []).map((item) => [nameKey(item.name), item])), [library]);
  const existingNames = rows.map((row) => row.name).filter((name) => name.trim());
  const usedKeysExcept = (id) => new Set(rows.filter((row) => row.id !== id && row.name.trim()).map((row) => nameKey(row.name)));

  function updateRow(id, patch) {
    setRows((current) => {
      const key = nameKey(current.find((row) => row.id === id)?.name);
      return current.map((row) => {
        const twin = row.id !== id && key && nameKey(row.name) === key;
        if (row.id !== id && !twin) return row;
        const changes = twin ? Object.fromEntries(Object.entries(patch).filter(([field]) => PRICE_FIELDS.includes(field))) : { ...patch };
        if (Object.keys(changes).length === 0) return row;
        let next = row;
        if ('buyUnit' in changes) next = withBuyUnit(next, changes.buyUnit);
        if ('useUnit' in changes) next = withUseUnit('useQty' in changes ? { ...next, useQty: changes.useQty } : next, changes.useUnit, metric ? 'metric' : 'imperial');
        delete changes.useUnit;
        delete changes.buyUnit;
        next = { ...next, ...changes };
        // A price the user typed is theirs, and so is an amount they changed
        if ('buyPrice' in patch) next = { ...next, priceFrom: undefined };
        if ('buyQty' in patch || 'buyUnit' in patch) next = { ...next, packGuess: false };
        if (!twin && ('useQty' in patch || 'useUnit' in patch)) next = { ...next, unsure: undefined };
        return next;
      });
    });
  }
  function openRow(id, panel) {
    if (panel) setFocusNext({ row: id });
    setOpen(panel ? { id, panel } : null);
  }
  /** Ingredients that still need the user, in list order. */
  const waiting = rows.filter((row) => isFilledRow(row) && (rowNeeds(row) !== 'done' || row.unsure));
  /** Next / Done: takes over what the row shows, then opens the next one that needs something. */
  function nextRow(id) {
    const at = rows.findIndex((row) => row.id === id);
    const row = rows[at];
    const key = nameKey(row.name);
    const wasEstimate = open.panel === 'price' && row.priceFrom === 'estimate' && isCostedRow(row);
    if (wasEstimate) setRows((current) => current.map((other) => (nameKey(other.name) === key ? { ...other, priceFrom: undefined } : other)));
    if (rowNeeds(row) === 'fix') return;
    const later = [...rows.slice(at + 1), ...rows.slice(0, at)];
    const needy = (other) => waiting.includes(other) && rowNeeds(other) !== 'done';
    const estimate = (other) => isCostedRow(other) && other.priceFrom === 'estimate' && nameKey(other.name) !== key;
    // The same row first when it now asks for something else, like the price after the amount
    const next = needy(row) && panelFor(row) !== open.panel ? row : later.find(needy) ?? (wasEstimate ? later.find(estimate) : null);
    if (next) openRow(next.id, panelFor(next));
    else if (needy(row)) setFocusNext({ row: id });
    else {
      setOpen(null);
      setFocusNext({ quick: true });
    }
  }
  function openNext() {
    const next = waiting[0] ?? rows.find((row) => isCostedRow(row) && row.priceFrom === 'estimate');
    if (next) openRow(next.id, panelFor(next.unsure ? { ...next, useQty: '' } : next));
  }
  const markSure = (id) => setRows((current) => current.map((row) => (row.id === id ? { ...row, unsure: undefined } : row)));
  const pickLibraryItem = (id, item) => setRows((current) => current.map((row) => (row.id === id ? withLibraryItem(row, item) : row)));
  const removeRow = (id) => {
    setFocusNext({ quick: true });
    if (open?.id === id) setOpen(null);
    setRows((current) => current.filter((row) => row.id !== id));
  };

  const metric = suggest?.unitSystem !== 'imperial';
  const lineOptions = { library, unitSystem: metric ? 'metric' : 'imperial' };
  // A twin of a row that already has its price takes it over
  const withKnownPrice = (row, others) => {
    const twin = !row.buyPrice && others.find((other) => nameKey(other.name) === nameKey(row.name) && other.buyPrice.trim());
    return twin ? { ...withBuyUnit(row, twin.buyUnit), buyPrice: twin.buyPrice, buyQty: twin.buyQty, wastePercent: twin.wastePercent, priceFrom: twin.priceFrom } : row;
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
    if (line.status !== 'none' && !line.name) return 'no_name';
    const fields = line.status === 'none' && item
      ? withLibraryItem({ ...EMPTY_ROW, name: item.name, useUnit: metric ? 'g' : 'oz' }, item)
      : line.status === 'none' ? { ...rowFromWords(line.name, lineOptions), said: '' } : editorRow(line, item ? { ...lineOptions, library: [item] } : lineOptions);
    const [added] = addRows([item ? withLibraryItem(fields, item) : fields]);
    if (rowNeeds(added) === 'done') {
      setFocusNext({ quick: true });
      setOpen(null);
    } else openRow(added.id, panelFor(added));
    return null;
  }
  function submitQuick(text, item) {
    markUsed();
    const problem = addTyped(text, item);
    setQuickError(problem ? UNREAD_REASONS[problem] : '');
    if (!problem) setQuick('');
  }

  // ---- Filling in from the start box, a photo, a link or a paste ----

  /** Puts a read dish into the form. dish: see lib/recipe-reader.js. */
  function addDish(dish, { kind, text = '', source = 'recipe', note = '' }) {
    const undo = { rows, notCosted, dishName, makes, yieldUnit, makesNote, started, text };
    const added = addRows(dish.rows);
    const takeName = Boolean(dish.name) && !dishName.trim();
    const takeYield = Boolean(dish.makes) && !makes.trim();
    if (takeName) setDishName(dish.name.slice(0, NAME_MAX_LENGTH));
    if (takeYield) setMakes(dish.makes);
    if (takeYield && dish.yieldUnit) setYieldUnit(dish.yieldUnit);
    setMakesNote(!takeYield && !makes.trim() ? dish.makesNote ?? '' : '');
    setNotCosted([...notCosted, ...dish.notCosted.map((line) => ({ text: line, id: nextId('line') }))]);
    const matched = added.filter((row) => row.buyPrice && row.priceFrom !== 'estimate' && libraryByKey.has(nameKey(row.name))).length;
    const estimates = added.filter((row) => row.priceFrom === 'estimate').length;
    const needs = countNeeds(added);
    setSummary({
      added: added.length, ids: new Set(added.map((row) => row.id)), matched, estimates, undo, source, note,
      suggested: dish.suggested, truncated: dish.truncated, ignoredColumns: dish.ignoredColumns,
      keptName: dish.name && !takeName && nameKey(dish.name) !== nameKey(dishName) ? dish.name : '',
      leftOut: [
        ...dish.leftOut,
        ...(dish.makes && !takeYield && dish.makes !== makes.trim() ? [{ text: `Makes ${yieldText(dish.makes, dish.yieldUnit ?? yieldUnit)} (we kept your ${makes.trim()})` }] : []),
      ],
    });
    setStarted(true);
    setStartText('');
    setProblem(null);
    setOpen(null);
    setFocusNext({ summary: true });
    // Counts only: the recipe itself is never sent to analytics
    track(kind === 'text' ? 'recipe_pasted' : 'recipe_filled', {
      kind, ai: Boolean(dish.ai), format: dish.format, ingredient_count: added.length, library_matches: matched, estimate_count: estimates, needs_input_count: needs,
      not_costed_count: dish.notCosted.length, unsure_count: added.filter((row) => row.unsure).length, left_out_count: dish.leftOut.length, found_name: Boolean(dish.name), found_yield: Boolean(dish.makes),
    });
  }
  /** Reads pasted text in the browser. Returns an error message, or null when it was added. */
  function readHere(text, note = '') {
    const dish = dishFromText(text, lineOptions, { hasName: Boolean(dishName.trim()) });
    if (dish.error) return dish.error;
    addDish(dish, { kind: 'text', text, note });
    return null;
  }
  /** Without the AI reader a dish name still gets its usual ingredients, without amounts. */
  async function fillFromName(name, note, signal) {
    const result = suggest ? await resolveSuggestedIngredientNames({
      userId: suggest.userId, dishName: name, currency: suggest.currency, unitSystem: suggest.unitSystem, existingNames: [], libraryNames: (library ?? []).map((item) => item.name),
    }) : { error: 'off' };
    if (signal.aborted) return;
    if (result.error || !result.names.length) {
      setProblem({ message: `${note ? `${note} ` : ''}We couldn’t suggest ingredients for that. Try another name, or type them yourself.`, upgrade: Boolean(note) });
      return;
    }
    const rowsFor = result.names.map((item) => {
      const match = findLibraryMatch(item, library);
      return match ? withLibraryItem({ ...EMPTY_ROW, name: match.name, useUnit: metric ? 'g' : 'oz' }, match) : { ...rowFromWords(item, lineOptions), said: '' };
    });
    addDish({ name, makes: '', yieldUnit: null, rows: rowsFor, notCosted: [], leftOut: [], ignoredColumns: [], suggested: false, format: 'names' }, { kind: 'name', text: name, note: `${note ? `${note} ` : ''}These are the usual ingredients. Remove what you don’t use and add the amounts.` });
  }
  async function fill(source) {
    markUsed();
    const text = source.text?.trim() ?? '';
    const kind = source.kind ?? kindOf(text);
    const request = kind === 'link' ? { kind, url: source.url ?? readLink(text) } : { ...source, kind, ...(text ? { text } : {}) };
    setProblem(null);
    if (kind === 'link' && (!RECIPE_AI || !request.url)) {
      setProblem({ message: 'We can’t open that link. Copy the recipe from the page and paste it here.' });
      return;
    }
    if (kind === 'text' && (!RECIPE_AI || text.length > MAX_AI_TEXT)) {
      const message = readHere(text);
      if (message) setProblem({ message });
      return;
    }
    const controller = new AbortController();
    readingRef.current = controller;
    setReading(kind);
    try {
      const result = RECIPE_AI ? await readWithAi(request, { currency: currencyCode, region: browserRegion(), unitSystem: lineOptions.unitSystem, library: library ?? [] }, controller.signal) : null;
      if (controller.signal.aborted) return;
      if (result?.allowance) setAllowance(result.allowance);
      if (result?.answer) {
        const dish = dishFromAnswer(result.answer, lineOptions, kind === 'text' ? text : '');
        addDish(kind === 'name' && !dish.name ? { ...dish, name: text } : dish, { kind, text });
        return;
      }
      const code = result?.error.code;
      const spent = code === 'limit' ? `${AI_PROBLEMS.limit}` : '';
      if (code) track('recipe_read_failed', { kind, code });
      if (kind === 'text') {
        const message = readHere(text, spent ? `${spent} We read this without AI, so there are no estimated prices.` : code ? 'The AI reader isn’t available right now. We read this without it, so there are no estimated prices.' : '');
        if (message) setProblem({ message: `${spent ? `${spent} ` : ''}${message}`, upgrade: Boolean(spent) });
      } else if (kind === 'name') await fillFromName(text, spent, controller.signal);
      else setProblem({ message: AI_PROBLEMS[code] ? `${AI_PROBLEMS[code]}${code === 'limit' ? ' You can still paste or type the recipe.' : ''}` : code === 'not_readable' && result.error.message ? result.error.message : AI_FAILED[kind], upgrade: code === 'limit' });
    } finally {
      if (readingRef.current === controller) setReading('');
    }
  }
  function cancelReading() {
    readingRef.current?.abort();
    readingRef.current = null;
    setReading('');
  }
  useEffect(() => () => readingRef.current?.abort(), []);
  function startByHand(text) {
    markUsed();
    const kind = kindOf(text);
    if (kind === 'name') setDishName(text.trim().slice(0, NAME_MAX_LENGTH));
    else if (kind === 'text' && !/\n/.test(text.trim())) setQuick(text.trim());
    setStarted(true);
    setProblem(null);
    setFocusNext({ quick: true });
    track('dish_typed_by_hand', { had_text: Boolean(kind) });
  }
  function startExample() {
    markUsed();
    const example = PRESETS.cookies;
    const dish = { name: example.dishName, makes: example.makes, yieldUnit: toSellingUnit(example.unitWord), rows: exampleRows('cookies', currencyCode).map((row) => ({ ...row, said: '', priceFrom: 'estimate' })), notCosted: [], leftOut: [], ignoredColumns: [], format: 'example' };
    addDish(dish, { kind: 'example', source: 'example' });
  }
  function undoFill() {
    const { undo } = summary;
    setRows(undo.rows);
    setNotCosted(undo.notCosted);
    setDishName(undo.dishName);
    setMakes(undo.makes);
    setYieldUnit(undo.yieldUnit);
    setMakesNote(undo.makesNote);
    setStarted(undo.started);
    if (undo.started) setQuick('');
    else setStartText(undo.text);
    setSummary(null);
    setOpen(null);
    setFocusNext(undo.started ? { quick: true } : { start: true });
  }
  function costNotCosted(line) {
    setNotCosted((current) => current.filter((other) => other.id !== line.id));
    const [added] = addRows([{ ...rowFromWords(line.text, lineOptions), said: line.text }]);
    openRow(added.id, 'details');
  }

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
      return match ? withLibraryItem({ ...EMPTY_ROW, name: match.name, useUnit: metric ? 'g' : 'oz' }, match) : { ...rowFromWords(name, lineOptions), said: '' };
    });
    track('dish_auto_fill_confirmed', {
      selected_count: selected.length,
      library_matches: fields.filter((row) => row.buyPrice).length,
      new_count: fields.filter((row) => !row.buyPrice).length,
    });
    setSuggestion(null);
    if (fields.length) {
      const [first] = addRows(fields);
      openRow(first.id, panelFor(first));
    }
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
  const state = costState(rows);
  const ready = state.final && makesSet;
  const savedRows = rows.filter(isConfirmedRow);
  const leftRows = filledRows.filter((row) => !isConfirmedRow(row));
  const blocker = saveBlocker({ dishName, makes, target, sellingPrice: price, rows, extrasValid: extrasFailed || extrasAreValid(extras), savedIds });

  // An estimate doesn't take a place in the Library until it is confirmed
  const newCount = new Set(filledRows.filter((row) => row.priceFrom !== 'estimate').map((row) => nameKey(row.name)).filter((key) => key && !libraryByKey.has(key))).size;
  const overLimit = Boolean(plan) && overIngredientLimit({ ...plan, newCount, editing });
  const over = overLimit ? plan.libraryCount + newCount - FREE_INGREDIENT_LIMIT : 0;

  function askMakes() {
    makesRef.current?.focus({ preventScroll: true });
    makesRef.current?.scrollIntoView({ block: 'center' });
  }

  // Report every edit so the page can autosave the draft
  const draftKey = onDraftChange
    ? JSON.stringify({
      name: dishName, yieldQty: makes, yieldUnit, targetPercent: target, sellingPrice: price,
      ingredients: filledRows.map(draftRow),
      unread: notCosted.map(({ text }) => ({ text, reason: 'not_costed' })),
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

  if (!started) {
    return (
      <StartCard
        text={startText}
        onText={(text) => { setStartText(text); setProblem(null); }}
        onFill={fill}
        onManual={startByHand}
        onExample={startExample}
        busy={reading}
        onCancel={cancelReading}
        problem={problem}
        allowance={allowance}
      />
    );
  }

  return (
    <div onChangeCapture={markUsed} className="@container/editor">
      <div className="grid items-start gap-4 @4xl/editor:grid-cols-[minmax(0,1fr)_340px] @4xl/editor:gap-6">
        <div className="@container min-w-0 space-y-4">
          <section aria-label="Dish" className={cardClass}>
            <div className="grid grid-cols-2 items-start gap-3 @lg:grid-cols-[minmax(0,1fr)_110px_140px]">
              <Field className="col-span-2 @lg:col-span-1" label="Dish name" numeric="text" value={dishName} onChange={setDishName} placeholder="e.g. Brownies" maxLength={NAME_MAX_LENGTH} />
              <Field label="Makes" numeric="integer" value={makes} onChange={setMakes} error={makesError} missing={state.count > 0 && !makes.trim()} inputRef={makesRef} placeholder="e.g. 12" maxLength={6} aria-label="How many it makes" />
              <SelectField label="Sold by the" value={yieldUnit} onChange={setYieldUnit} options={SELLING_UNIT_OPTIONS} />
            </div>
            {makesNote && !makes.trim() ? <p className="mt-2 text-xs leading-relaxed text-amber-900">Recipe says “{makesNote}”. Pick one number.</p> : null}
          </section>

          <section aria-labelledby="ingredients-heading" className={cardClass}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="ingredients-heading" className="text-base font-bold text-text">Ingredients{filledRows.length ? <span className="font-semibold text-text-secondary"> · {filledRows.length}</span> : null}</h2>
              <StatusNote status={draftStatus} />
            </div>

            <div className="space-y-3">
              {summary ? <ReadSummary summary={summary} needs={countNeeds(rows.filter((row) => summary.ids.has(row.id)))} summaryRef={summaryRef} onUndo={undoFill} onDismiss={() => setSummary(null)} /> : null}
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

              {rows.length || notCosted.length ? (
                <ul ref={listRef} className="divide-y divide-border rounded-xl border border-border" aria-label="Ingredients">
                  {rows.map((row) => (
                    <IngredientRow
                      key={row.id}
                      row={row}
                      open={open?.id === row.id ? open.panel : ''}
                      cost={lines.get(row.id)?.cost}
                      currency={currency}
                      unitSystem={lineOptions.unitSystem}
                      library={library}
                      libraryItem={libraryByKey.get(nameKey(row.name))}
                      usedKeys={usedKeysExcept(row.id)}
                      hasNext={waiting.some((other) => other.id !== row.id)}
                      onChange={updateRow}
                      onOpen={openRow}
                      onPick={pickLibraryItem}
                      onRemove={removeRow}
                      onNext={nextRow}
                      onSure={markSure}
                    />
                  ))}
                  {notCosted.map((line) => <NotCostedRow key={line.id} text={line.text} onAmount={() => costNotCosted(line)} onRemove={() => setNotCosted((current) => current.filter((other) => other.id !== line.id))} />)}
                </ul>
              ) : null}

              <form
                noValidate
                onSubmit={(event) => { event.preventDefault(); submitQuick(quick); }}
              >
                <label htmlFor="quick-add" className="block text-sm font-bold text-text">{rows.length ? 'Add an ingredient' : 'First ingredient'}</label>
                <div className="mt-1.5 flex items-start gap-2">
                  <IngredientNameInput
                    id="quick-add"
                    value={quick}
                    onChange={(value) => { setQuick(value); setQuickError(''); }}
                    onPick={(item) => submitQuick(parseIngredientLine(quick).qty ? quick : item.name, item)}
                    onSubmit={submitQuick}
                    onPasteLines={(text) => { markUsed(); setQuickError(readHere(text) ?? ''); }}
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
                {quickError
                  ? <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{quickError}</p>
                  : rows.length ? null : <p className="mt-1 text-xs text-text-secondary">Amount and name on one line. Ingredients in your Library bring their price. You can paste several lines too.</p>}
              </form>

              <div className="-mb-2 flex flex-wrap gap-x-5">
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

          {state.count > 0 ? (
            <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-3 rounded-2xl bg-primary-dark px-4 py-2.5 text-white shadow-lg lg:bottom-3 @4xl/editor:hidden" data-testid="cost-bar">
              <p className="min-w-0">
                <span className="block text-xs text-white/80">{ready ? `Cost per ${word}` : state.final ? 'Whole batch' : `${state.priced} of ${state.count} priced`}</span>
                <span className="block text-lg font-extrabold leading-tight">
                  {ready ? formatMoney(dishNumbers.costPerUnit, currency) : `${formatMoney(state.priced ? totalCost : null, currency)}${state.final ? '' : ' so far'}`}
                </span>
                {ready ? <span className="block text-xs text-white/80">{state.estimates ? `${state.estimates} of ${state.count} prices are estimates` : `Suggested price ${formatMoney(dishNumbers.suggestedPrice, currency)}`}</span> : null}
              </p>
              {waiting.length > 0 ? (
                <button type="button" onClick={openNext} className="min-h-11 shrink-0 rounded-full bg-white px-4 text-sm font-bold text-primary-dark">Next · {waiting.length} left</button>
              ) : !makesSet ? (
                <button type="button" onClick={askMakes} className="min-h-11 shrink-0 rounded-full bg-white px-4 text-sm font-bold text-primary-dark">How many?</button>
              ) : (
                <a href="#calculator-result" className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-white px-4 text-sm font-bold text-primary-dark">Price and save</a>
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
            state={state}
            onNext={openNext}
            onMakes={askMakes}
          >
            {renderSave({
              blocker,
              extras,
              left: { ingredients: leftRows.map(draftRow), unread: notCosted.map(({ text }) => ({ text, reason: 'not_costed' })) },
              dish: {
                name: dishName,
                yieldQty: makes,
                yieldUnit,
                targetPercent: targetError ? String(defaultTarget) : target,
                sellingPrice: priceError ? '' : price,
                // A price worked out from only some of the ingredients would be too low, so then the dish is saved without one
                suggestedPrice: ready && leftRows.length === 0 ? dishNumbers.suggestedPrice : null,
                // Only ingredients with the user's own price: an estimate never becomes a Library price
                ingredients: savedRows.map(rowFields),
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
