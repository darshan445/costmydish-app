'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DishResult } from '@/components/DishResult';
import { useSignedIn } from '@/components/HeaderAccountLink';
import { IngredientNameInput } from '@/components/IngredientNameInput';
import { IngredientRow, PriceList, RowTitles, nameInput } from '@/components/IngredientRow';
import { PublicExtraCosts } from '@/components/PublicExtraCosts';
import { PublicSaveDish, SaveLosingDish } from '@/components/PublicSaveDish';
import { RecipeIngredientRow } from '@/components/RecipeIngredientRow';
import { SizesSection } from '@/components/SizesSection';
import { Field, ResultRow, inputClass, labelClass, useExampleValue } from '@/components/calculator-parts';
import { track } from '@/lib/analytics';
import { BASE_CURRENCY, localizeRows } from '@/lib/currency';
import { rowCost, sureLibraryMatch, unitCanStay, unitsFor, usedText, usualUnitIn } from '@/lib/dish-rows';
import { saveDishDraft } from '@/lib/dish-draft';
import { canSaveEarly, isCostedRow, isFilledRow, unfinishedRowCount } from '@/lib/dish-save-rule';
import {
  NAME_MAX_LENGTH, SELLING_UNITS, cakePrice, defaultUsedUnit, dishSummary, foodCostPercentError, formatMoney, formatPercent, positiveNumberError, priceError,
  sellingUnitWord, toSellingUnit, typedError, wastePercentError, wholeNumberError,
} from '@/lib/food-cost';
import { EMPTY_EXTRAS, extrasAreValid, fullCost as countFullCost, countsWork, fullPrice, goalPrice, goalTarget, hasExtras, keepsExtras, profitError, profitGoal, withoutGoal } from '@/lib/full-cost';
import { hasFees, saleFees } from '@/lib/selling-fees';
import { libraryRowFields, nameKey, sameAsLibrary } from '@/lib/library-match';
import { recipeRow } from '@/lib/made-recipes';
import { CAKE_EXTRAS, PRESETS } from '@/lib/presets';
import { decimalQuantity, quantityError } from '@/lib/recipe-scale';
import { findLibraryMatch, hasMoreStoredSuggestions, namesLooselyMatch, resolveSuggestedIngredientNames } from '@/lib/suggest-ingredients';
import { MAX_STEPS_TEXT, stepsList } from '@/lib/steps';
import { unitSystemFor } from '@/lib/unit-system';
import { usRows } from '@/lib/us-examples';
import { useUsUnits } from '@/lib/use-us-units';
import { dropWritten, readWritten } from '@/lib/written-recipe';

// Only downloaded when they are opened, so the public pages stay light
const PasteRecipeDialog = dynamic(() => import('@/components/PasteRecipeDialog').then((mod) => mod.PasteRecipeDialog), { ssr: false });
const RecipePickerDialog = dynamic(() => import('@/components/RecipePickerDialog').then((mod) => mod.RecipePickerDialog), { ssr: false });
const SuggestIngredientsDialog = dynamic(() => import('@/components/SuggestIngredientsDialog').then((mod) => mod.SuggestIngredientsDialog), { ssr: false });

let rowId = 0;
function nextRowId() {
  rowId += 1;
  return `row-${rowId}`;
}

function makeRow([name = '', buyPrice = '', buyQty = '1', buyUnit = 'kg', useQty = '', useUnit = 'g', wastePercent = '', pasted = '', recipeId = ''] = [], id = nextRowId()) {
  // pasted: the person's own words, when the row came from a pasted recipe · recipeId: one of the person's own recipes
  return { id, name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent, pasted, recipeId };
}

function SellingUnitSelect({ value, onChange }) {
  return (
    <select aria-label="Unit" value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
      {SELLING_UNITS.map(([unitValue, unitLabel]) => (
        <option key={unitValue} value={unitValue}>{unitLabel}</option>
      ))}
    </select>
  );
}

/** Autosave state of the new-dish draft (dashboard). */
function DraftStatus({ status }) {
  if (!status) return null;
  const label = status === 'saving' ? 'Saving…' : status === 'saved' ? '✓ Draft saved' : 'Couldn’t save draft in this browser';
  return (
    <span role="status" aria-live="polite" className={`text-xs ${status === 'failed' ? 'text-amber-700' : 'text-text-secondary'}`}>
      {label}
    </span>
  );
}

function CakePricingPanel({ currency, code, totalCost, makes, word }) {
  const [packaging, setPackaging] = useExampleValue(CAKE_EXTRAS.packaging, code);
  const [hours, setHours] = useState(CAKE_EXTRAS.hours);
  const [hourlyRate, setHourlyRate] = useExampleValue(CAKE_EXTRAS.hourlyRate, code);
  const [overheadPercent, setOverheadPercent] = useState(CAKE_EXTRAS.overheadPercent);
  const [profitPercent, setProfitPercent] = useState(CAKE_EXTRAS.profitPercent);

  const result = useMemo(
    () => cakePrice({ ingredientCost: totalCost, packaging, hours, hourlyRate, overheadPercent, profitPercent, portions: makes }),
    [totalCost, packaging, hours, hourlyRate, overheadPercent, profitPercent, makes],
  );

  return (
    <>
      <div className="grid grid-cols-2 gap-3 py-3">
        <Field label="Packaging" prefix={currency} value={packaging} onChange={setPackaging} error={typedError((v) => positiveNumberError(v, 'amount', 1000000), packaging)} placeholder="0" />
        <Field label="Hours of work" value={hours} onChange={setHours} error={typedError((v) => positiveNumberError(v, 'number', 10000), hours)} placeholder="0" />
        <Field label="Your hourly rate" prefix={currency} value={hourlyRate} onChange={setHourlyRate} error={typedError((v) => positiveNumberError(v, 'rate', 1000000), hourlyRate)} placeholder="0" />
        <Field label="Overhead" suffix="%" value={overheadPercent} onChange={setOverheadPercent} error={typedError((v) => positiveNumberError(v, '%', 1000), overheadPercent)} placeholder="0" />
        <Field label="Profit" suffix="%" value={profitPercent} onChange={setProfitPercent} error={typedError((v) => positiveNumberError(v, '%', 1000), profitPercent)} placeholder="0" className="col-span-2" />
      </div>
      <ResultRow label="Your time" value={formatMoney(result.labour, currency)} />
      <ResultRow label="Overhead" value={formatMoney(result.overhead, currency)} />
      <ResultRow label="Total cost" value={formatMoney(result.totalCost, currency)} />
      <ResultRow label="Profit" value={formatMoney(result.price != null ? result.profit : null, currency)} tone="good" />
      <ResultRow label="Price to charge" value={formatMoney(result.price, currency)} strong tone="good" />
      <ResultRow label={`Price per ${word}`} value={formatMoney(result.pricePerPortion, currency)} />
      {result.ingredientShare != null ? (
        <p className="mt-2 text-xs text-text-secondary">
          Ingredients are {formatPercent(result.ingredientShare)} of this price.
        </p>
      ) : null}
    </>
  );
}

// Dashboard: a new dish starts with no ingredient cards; the user adds or suggests them
const BLANK_START = { dishName: '', makes: '', unitWord: 'piece', rows: [] };

/** True when every visible field is valid and at least one ingredient is complete. */
function dishIsSaveable({ rows, lines, makes, target, sellingPrice }) {
  if (wholeNumberError(makes) || foodCostPercentError(target) || (sellingPrice.trim() && priceError(sellingPrice))) return false;
  const filled = rows.filter((row) => row.name.trim() || row.buyPrice.trim() || row.useQty.trim());
  if (filled.length === 0) return false;
  return filled.every((row) => (
    row.name.trim()
    && !priceError(row.buyPrice)
    && !quantityError(row.buyQty)
    && !quantityError(row.useQty)
    && !wastePercentError(row.wastePercent)
    && lines[row.id]?.cost != null
  ));
}

/** A dish in the save shape (see renderSave) as calculator start values. */
function startFromDish(dish) {
  return {
    dishName: dish.name ?? '',
    makes: dish.yieldQty ?? '',
    unitWord: dish.yieldUnit,
    rows: dish.ingredients.map((row) => [row.name, row.buyPrice, row.buyQty, row.buyUnit, row.useQty, row.useUnit, row.wastePercent, row.pasted, row.recipeId]),
  };
}

const linkClass = 'inline-flex min-h-8 items-center font-semibold underline @lg:min-h-0';
/** "$8.00 for 1 kg", "$0.30 each" */
const packPrice = (price, size, unit, currency) => (['each', 'piece'].includes(unit) && Number(decimalQuantity(size)) === 1 ? `${formatMoney(Number(price), currency)} each` : `${formatMoney(Number(price), currency)} for ${usedText(decimalQuantity(size), unit)}`);
const priceMissing = (row) => Boolean(priceError(row.buyPrice) || quantityError(row.buyQty) || !row.buyUnit);
const isStarted = (row) => row.name.trim() || row.buyPrice.trim() || row.useQty.trim();

/** The row with a Library item's name and price. Without an amount yet, it starts in the unit a recipe usually gives it in. */
function fromLibrary(row, item, unitSystem) {
  const next = { ...row, ...libraryRowFields(item) };
  const usual = row.useQty.trim() ? null : usualUnitIn(item.name, item.purchase_unit, unitSystem);
  if (usual) next.useUnit = usual;
  else if (!unitCanStay(next, next.buyUnit)) next.useUnit = defaultUsedUnit(next.buyUnit);
  return next;
}

/** Under an ingredient's name: where its price comes from. asked: its price is in the list below. */
function PriceStatus({ row, item, asked, currency, onUseRecipe, onAsk }) {
  if (!row.name.trim()) return null;
  if (item?.made) return <span>This is one of your recipes, so its cost comes from there. <button type="button" onClick={onUseRecipe} className={linkClass}>Use my recipe</button></span>;
  if (!asked) {
    return (
      <span>
        <span className="font-semibold text-primary">✓ Saved price</span> · {packPrice(row.buyPrice, row.buyQty, row.buyUnit, currency)} ·{' '}
        <button type="button" onClick={onAsk} aria-label="Change price" className={linkClass}>Change<span className="hidden @lg:inline">&nbsp;price</span></button>
      </span>
    );
  }
  return priceMissing(row)
    ? <button type="button" onClick={onAsk} className={`${linkClass} text-amber-700`}>Add its price below</button>
    : <span>{packPrice(row.buyPrice, row.buyQty, row.buyUnit, currency)}</span>;
}

/** In the price list: the Library has this ingredient for another price. */
function OtherPrice({ item, currency, onUse }) {
  return (
    <p className="mt-0.5 text-xs text-amber-700">
      Your saved price is {packPrice(item.purchase_price, Number(item.purchase_quantity), item.purchase_unit, currency)}
      {Number(item.waste_percent) > 0 ? `, ${Number(item.waste_percent)}% waste` : ''}. You’ll be asked whether to update it when you save.{' '}
      <button type="button" onClick={onUse} className={linkClass}>Use my saved price</button>
    </p>
  );
}

const PRICE_HELP = 'No price yet? Leave it empty and we suggest one at your target food cost %. Not sure of a target? Start at 30%.';

/**
 * The recipe form: ingredients on one line each, the missing prices in one list after them, and what it costs beside it.
 * library: only for a signed-in person's own recipe. Without it (the public calculators) the list asks every price.
 */
export function RecipeCalculator({ currency, code, preset, recipe, recipeCurrency = BASE_CURRENCY, defaultTarget, pricing, costLabel, fullCost, startExtras, blank = false, initial, library, recipes, packaging, savedFees, renderSave, suggest, draftMode = false, onDraftChange, draftStatus, openPart }) {
  const own = Boolean(library);
  // How it is made. Left out (undefined) on the public calculators, and when a saved recipe's steps didn't load
  const [steps, setSteps] = useState(own ? initial?.steps ?? (initial && !draftMode ? undefined : '') : undefined);
  const [stepsOpen, setStepsOpen] = useState(openPart === 'steps' || Boolean(steps?.trim()));
  // Read when it is needed, so the server and the browser agree on the first page
  const unitSystem = () => suggest?.unitSystem ?? unitSystemFor(code);
  const [initialStart] = useState(() => (initial ? startFromDish(initial) : null));
  const start = initialStart ?? (blank ? BLANK_START : recipe ?? PRESETS[preset] ?? PRESETS.cookies);
  const fixedPrices = blank || Boolean(initialStart);
  const from = recipe ? recipeCurrency : BASE_CURRENCY;
  const [dishName, setDishName] = useState(start.dishName);
  const [makes, setMakesText] = useState(String(start.makes));
  const [yieldUnit, setYieldUnit] = useState(() => toSellingUnit(start.unitWord));
  const [target, setTargetText] = useState(String(initial?.targetPercent || defaultTarget || 30));
  const [sellingPrice, setSellingPrice] = useState(initial?.sellingPrice ?? '');
  // As in the app: while a field shows an error, results keep its last valid value
  const [validMakes, setValidMakes] = useState(makes);
  const [validTarget, setValidTarget] = useState(target);
  const setMakes = (value) => {
    setMakesText(value);
    if (value.trim() !== '' && !wholeNumberError(value)) setValidMakes(value);
  };
  const setTarget = (value) => {
    setTargetText(value);
    if (value.trim() !== '' && !foodCostPercentError(value)) setValidTarget(value);
  };
  // Example rows show local prices and units until the visitor edits them; after that only the symbol changes, as in the app
  const inUsUnits = useUsUnits(code);
  const exampleRows = useMemo(() => {
    const local = fixedPrices ? start.rows : localizeRows(start.rows, code, from);
    return (!fixedPrices && inUsUnits ? usRows(local) : local).map((row, index) => makeRow(row, `example-${index}`));
  }, [fixedPrices, start, code, from, inUsUnits]);
  const [editedRows, setEditedRows] = useState(() => {
    // An unfinished recipe may wait for a price the Library got since, from a receipt
    const rows = own && initialStart ? initialStart.rows.map((row, index) => makeRow(row, `example-${index}`)) : [];
    const filled = rows.map((row) => {
      const item = row.recipeId || row.buyPrice.trim() ? null : sureLibraryMatch(row.name, library.filter((entry) => !entry.made));
      return item && unitCanStay({ ...row, name: item.name }, item.purchase_unit) ? { ...row, ...libraryRowFields(item) } : row;
    });
    return filled.some((row, index) => row !== rows[index]) ? filled : null;
  });
  const typedRows = editedRows ?? exampleRows;
  // One of her own recipes costs what it costs now, also in a draft of last week. A recipe that was deleted is an ordinary ingredient again
  const choiceById = useMemo(() => new Map((recipes ?? []).map((choice) => [choice.id, choice])), [recipes]);
  const rows = useMemo(() => (recipes && typedRows.some((row) => row.recipeId) ? typedRows.map((row) => {
    if (!row.recipeId) return row;
    const choice = choiceById.get(row.recipeId);
    return choice ? { ...row, buyPrice: String(choice.cost) } : { ...row, recipeId: '' };
  }) : typedRows), [recipes, typedRows, choiceById]);
  const setRows = (update) => setEditedRows((current) => update(current ?? exampleRows));

  // ---- Moving on without the mouse ----
  const form = useRef(null);
  const focusOn = (selector) => requestAnimationFrame(() => form.current?.querySelector(selector)?.focus());
  const amountOf = (id) => `[data-row="${id}"] input[aria-label="Amount in recipe"]`;

  // ---- Rows ----
  const libraryByKey = useMemo(() => new Map((library ?? []).map((item) => [nameKey(item.name), item])), [library]);
  // Library prices she wants to change for this recipe
  const [askedAgain, setAskedAgain] = useState([]);
  const updateRow = (id, field, value) => {
    const system = unitSystem();
    setRows((current) => current.map((row) => {
      if (row.id !== id) return row;
      const next = { ...row, [field]: value };
      // Same as the app: changing the package unit resets the used unit to a matching one
      if (field === 'buyUnit' && !unitCanStay(row, value)) next.useUnit = defaultUsedUnit(value);
      if (field === 'buyUnit' || field === 'useUnit') next.auto = false;
      if (field !== 'name') return next;
      // Another name is another ingredient, so the Library's price of the first one goes
      const before = own ? libraryByKey.get(nameKey(row.name)) : null;
      if (before && nameKey(value) !== nameKey(row.name) && sameAsLibrary(before, row)) Object.assign(next, { buyPrice: '', buyQty: '', wastePercent: '', auto: !row.useQty.trim() });
      // Until she picks a unit herself, it follows the name: milk by the gallon, eggs by the dozen, salt by the teaspoon
      return next.auto && !next.useQty.trim() && !next.buyPrice.trim() ? { ...next, ...unitsFor(value, system) } : next;
    }));
  };
  const patchRow = (id, patch) => setRows((current) => current.map((row) => {
    if (row.id !== id) return row;
    const next = { ...row, ...patch };
    if (patch.buyUnit && !unitCanStay(row, patch.buyUnit)) next.useUnit = defaultUsedUnit(patch.buyUnit);
    return next;
  }));
  const removeRow = (id) => setRows((current) => current.filter((row) => row.id !== id));
  const usedKeysExcept = (id) => new Set(rows.filter((row) => row.id !== id && row.name.trim()).map((row) => nameKey(row.name)));
  /** Same as picking from the app's Library list: purchase details come from the Library item. */
  function pickLibraryItem(id, item) {
    const system = unitSystem();
    setRows((current) => current.map((row) => (row.id === id ? fromLibrary(row, item, system) : row)));
    setAskedAgain((ids) => ids.filter((other) => other !== id));
  }
  /** She typed the name and went on: when the Library surely has it, its price comes along. */
  function settleName(id) {
    const system = unitSystem();
    setRows((current) => {
      const row = current.find((other) => other.id === id);
      if (!row || row.recipeId || row.buyPrice.trim() || !row.name.trim()) return current;
      const match = sureLibraryMatch(row.name, library.filter((item) => !item.made));
      if (!match || current.some((other) => other.id !== id && nameKey(other.name) === nameKey(match.name))) return current;
      return current.map((other) => (other.id === id ? fromLibrary(row, match, system) : other));
    });
  }
  function askPrice(id) {
    setAskedAgain((ids) => (ids.includes(id) ? ids : [...ids, id]));
    focusOn(`[data-price="${id}"] input`);
  }
  const newRow = (name = '') => ({ ...makeRow([name]), ...unitsFor(name, unitSystem()), auto: true });
  function addRow() {
    const row = newRow();
    setRows((current) => [...current, row]);
    focusOn(`[data-row="${row.id}"] input`);
  }
  /** Enter in an amount goes on to the next ingredient, or starts one. */
  function nextRow(id) {
    const next = rows[rows.findIndex((row) => row.id === id) + 1];
    if (!next) addRow();
    else focusOn(next.name.trim() ? amountOf(next.id) : `[data-row="${next.id}"] input`);
  }

  // ---- Her own recipes inside this one ----
  const [picking, setPicking] = useState(false);
  const freeRecipes = (recipes ?? []).filter((choice) => !rows.some((row) => row.recipeId === choice.id));
  /** id: the row that turns into the recipe, or null for a new one. An amount that is there already stays when its unit fits. */
  function addRecipe(choice, id = null) {
    track('recipe_ingredient_added', { from: id ? 'name' : 'list', first_use: !choice.itemId, size_known: Boolean(choice.size.quantity) });
    setPicking(false);
    const fields = recipeRow(choice);
    if (!id) {
      setRows((current) => [...current.filter(isStarted), { ...makeRow(), ...fields }]);
      return;
    }
    setRows((current) => current.map((row) => (row.id !== id ? row : { ...row, ...fields, ...(row.useQty.trim() && unitCanStay({ ...row, ...fields, useQty: row.useQty, useUnit: row.useUnit }, fields.buyUnit) ? { useQty: row.useQty, useUnit: row.useUnit } : {}) })));
  }

  // ---- AI ingredient suggestions (dashboard only): same Edge Function and stored-list rule as the app ----
  const [suggestion, setSuggestion] = useState(null);
  const existingNames = rows.map((row) => row.name).filter((name) => name.trim());
  const canSuggestMore = Boolean(suggest) && existingNames.length > 0 && typeof window !== 'undefined'
    && hasMoreStoredSuggestions({ userId: suggest.userId, dishName, existingNames });

  async function openSuggest(dish = dishName) {
    const mode = existingNames.length > 0 ? 'more' : 'fill';
    track('dish_auto_fill_tapped', { ingredient_count: existingNames.length, has_name: dish.trim().length >= 2, mode });
    if (dish.trim().length < 2) {
      setSuggestion({ mode, names: [], error: 'Enter a recipe name first so we can suggest ingredients.' });
      return;
    }
    setSuggestion({ mode, names: [], loading: true });
    const result = await resolveSuggestedIngredientNames({
      userId: suggest.userId,
      dishName: dish,
      currency: suggest.currency,
      unitSystem: suggest.unitSystem,
      existingNames,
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
    const picked = selected.filter((name) => !existingNames.some((existing) => namesLooselyMatch(existing, name)));
    const newRows = picked.map((name) => {
      const match = findLibraryMatch(name, library);
      return match ? fromLibrary(makeRow(), match, suggest.unitSystem) : newRow(name);
    });
    track('dish_auto_fill_confirmed', {
      selected_count: selected.length,
      library_matches: newRows.filter((row) => row.buyPrice).length,
      new_count: newRows.filter((row) => !row.buyPrice).length,
    });
    setSuggestion(null);
    if (newRows.length === 0) return;
    setRows((current) => [...current.filter(isStarted), ...newRows]);
    focusOn(amountOf(newRows[0].id));
  }

  // ---- A recipe she writes or pastes ----
  const signedIn = useSignedIn();
  const pathname = usePathname();
  // What she wrote on a public calculator before she had an account
  const [waiting] = useState(() => (own && draftMode && suggest && typeof window !== 'undefined' ? readWritten() : ''));
  const [pasting, setPasting] = useState(Boolean(waiting));
  function openPaste() {
    track('recipe_paste_opened', { ingredient_count: existingNames.length, page: pathname });
    setPasting(true);
  }
  function closePaste() {
    if (waiting) dropWritten();
    setPasting(false);
  }
  /** recipe: { name, yieldQty, yieldUnit, lines } as checked in the dialog. What is already filled in stays, but an example makes room. */
  async function addPasted(written) {
    const { pastedRows } = await import('@/lib/paste-recipe');
    const added = pastedRows(written.lines, library ?? [], unitSystem()).map((row) => ({ ...makeRow(), ...row }));
    track('recipe_paste_added', { row_count: added.length, library_matches: added.filter((row) => row.buyPrice).length, unread_count: written.lines.filter((line) => line.reason).length, page: pathname });
    const exampleName = !own && dishName === start.dishName;
    const exampleYield = !own && makes === String(start.makes);
    if (exampleName || (written.name && !dishName.trim())) setDishName(written.name.slice(0, NAME_MAX_LENGTH));
    if (exampleYield || (written.yieldQty && !makes.trim())) {
      setMakes(written.yieldQty);
      if (written.yieldUnit || exampleYield) setYieldUnit(toSellingUnit(written.yieldUnit ?? 'piece'));
    }
    setRows((current) => [...current.filter((row) => isStarted(row) && (own || !row.id.startsWith('example-'))), ...added]);
    if (written.steps?.length && steps !== undefined) {
      setSteps((before) => [before.trim(), ...written.steps].filter(Boolean).join('\n').slice(0, MAX_STEPS_TEXT));
      setStepsOpen(true);
    }
    closePaste();
  }
  /** Only the name of a dish was written: Suggest ingredients takes it from there. */
  function suggestFor(name) {
    closePaste();
    if (!dishName.trim()) setDishName(name.slice(0, NAME_MAX_LENGTH));
    openSuggest(name);
  }

  // ---- What it costs ----
  const { lines, totalCost } = useMemo(() => {
    const computed = rows.map((row) => ({ id: row.id, ...rowCost(row) }));
    const total = computed.reduce((sum, line) => sum + (line.cost ?? 0), 0);
    return { lines: Object.fromEntries(computed.map((line) => [line.id, line])), totalCost: total };
  }, [rows]);

  const makesError = typedError(wholeNumberError, makes);
  const targetError = typedError(foodCostPercentError, target);
  const sellingPriceError = typedError(priceError, sellingPrice);

  const ingredientSummary = dishSummary({
    totalCost,
    quantityMade: validMakes,
    targetPercent: validTarget,
    sellingPrice: sellingPriceError ? '' : sellingPrice,
  });
  const word = sellingUnitWord(yieldUnit);
  // Packaging, labor and overhead are paid from the price too, so the suggested price covers them
  const [extras, setExtras] = useState(() => initial?.extras ?? (initial && startExtras ? withoutGoal(startExtras) : startExtras) ?? EMPTY_EXTRAS);
  const withExtras = pricing !== 'cake' && fullCost;
  const counted = withExtras && countsWork(extras);
  const added = withExtras ? countFullCost(extras, { ingredientCost: totalCost, makes: ingredientSummary.qty, price: null }).total - totalCost : 0;
  // What one costs to make. What selling it takes depends on the price, so that comes further down
  const makeEach = ingredientSummary.costPerUnit + added / ingredientSummary.qty;
  const costEachLabel = added > 0 || (withExtras && hasFees(extras)) ? `Full cost per ${word}` : `Cost per ${word}`;
  const [extrasOpen, setExtrasOpen] = useState(fullCost === 'open' || hasExtras(extras));
  const [sizesOpen, setSizesOpen] = useState(openPart === 'sizes' || Boolean(extras.sizes?.length));

  // ---- What to charge: from the profit she wants, or from a food cost target ----
  const typedPrice = sellingPriceError || !sellingPrice.trim() ? null : Number(sellingPrice);
  const profitType = withExtras ? extras.profitType ?? '' : '';
  const goal = profitType ? profitGoal(extras) : null;
  const feesAt = (price) => (withExtras ? saleFees(extras, { price }) : saleFees(null));
  let suggestedPrice = ingredientSummary.suggestedPrice;
  if (profitType) suggestedPrice = goal ? goalPrice(makeEach, goal, 1, feesAt(null)) : null;
  else if (totalCost > 0 && (added > 0 || (withExtras && hasFees(extras)))) suggestedPrice = fullPrice(ingredientSummary.costPerUnit, ingredientSummary.target, added / ingredientSummary.qty, feesAt(null));
  const shownPrice = typedPrice ?? suggestedPrice;
  // One cost, as on the dish page: with packaging, labor, overhead and fees once they are filled in
  const costEach = makeEach + (totalCost > 0 ? feesAt(shownPrice).each : 0);
  const losesMoney = ingredientSummary.status === 'loss' || (typedPrice != null && totalCost > 0 && typedPrice - costEach < -0.000001);
  let status = ingredientSummary.status;
  if (losesMoney) status = 'loss';
  else if (goal && typedPrice != null && suggestedPrice) status = typedPrice >= suggestedPrice - 0.005 ? 'good' : typedPrice >= suggestedPrice * 0.95 ? 'warning' : 'danger';
  const summary = { ...ingredientSummary, suggestedPrice, status };
  /** Another way to set the price starts from the profit the price leaves now, so nothing jumps. */
  function priceBy(type) {
    track('price_by_changed', { type: type || 'food_cost' });
    if (!type) {
      setExtras(withoutGoal(extras));
      return;
    }
    const left = shownPrice > costEach && totalCost > 0 ? shownPrice - costEach : null;
    const value = left == null ? '' : type === 'percent' ? String(Math.round((left / shownPrice) * 100)) : (Math.floor(left * 100 + 1e-6) / 100).toFixed(2); // rounded down: the price is rounded up
    setExtras({ ...extras, profitType: type, profitValue: value });
  }

  const clearAll = () => {
    setDishName('');
    setSellingPrice('');
    setExtras(startExtras ?? EMPTY_EXTRAS);
    if (steps) setSteps('');
    setEditedRows(blank ? [] : [newRow()]);
  };

  // ---- Saving ----
  const filledRows = rows.filter(isFilledRow);
  const costedRows = rows.filter(isCostedRow);
  const yieldSet = makes.trim() !== '' && !makesError;
  const canSave = (!withExtras || extrasAreValid(extras)) && (dishIsSaveable({ rows, lines, makes, target, sellingPrice })
    || (draftMode && canSaveEarly({ dishName, makes, target, sellingPrice, rows })));
  const currentDish = {
    name: dishName,
    yieldQty: makes,
    yieldUnit,
    // The phone app only knows a food cost target, so it gets the one that suggests the same price
    targetPercent: goal && suggestedPrice ? String(goalTarget(ingredientSummary.costPerUnit, suggestedPrice)) : validTarget,
    sellingPrice: sellingPriceError ? '' : sellingPrice,
    suggestedPrice: summary.suggestedPrice,
    // undefined leaves saved extra costs alone, empty ones remove them
    extras: withExtras ? extras : undefined,
    steps,
    ingredients: (draftMode ? costedRows : filledRows)
      .map(({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent, recipeId }) => ({
        name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent,
        ...(recipeId ? { recipeId, batchGrams: choiceById.get(recipeId)?.grams ?? 0, batchMakes: choiceById.get(recipeId)?.makes.quantity ?? 0 } : {}),
      })),
  };
  // The Save button of the bar on a phone works the save panel, wherever that is on the page
  const [saveSignal, setSaveSignal] = useState(0);
  const [saveStep, setSaveStep] = useState('idle');
  function saveFromBar() {
    setSaveSignal((count) => count + 1);
    document.getElementById('save-dish')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // Counted once, and only when the price stays: on the way to "12" the "1" loses money too
  const losing = pricing !== 'cake' && summary.status === 'loss';
  const losingCounted = useRef(false);
  useEffect(() => {
    if (!losing || losingCounted.current) return undefined;
    const timer = setTimeout(() => {
      losingCounted.current = true;
      track('losing_price_shown', { page: window.location.pathname, with_extras: added > 0 });
    }, 1500);
    return () => clearTimeout(timer);
  }, [losing, added]);

  // Dashboard new dish: report every edit so the page can autosave the draft
  const draftKey = draftMode
    ? JSON.stringify({
      name: dishName,
      yieldQty: makes,
      yieldUnit,
      targetPercent: target,
      sellingPrice,
      ...(withExtras && keepsExtras(extras) ? { extras } : {}),
      ...(steps?.trim() ? { steps } : {}),
      ingredients: filledRows.map(({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent, pasted, recipeId }) => ({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent, ...(pasted ? { pasted } : {}), ...(recipeId ? { recipeId } : {}) })),
    })
    : '';
  const onDraftChangeRef = useRef(onDraftChange);
  const lastDraftKey = useRef(draftKey);
  useEffect(() => {
    onDraftChangeRef.current = onDraftChange;
  });
  useEffect(() => {
    if (!draftMode || draftKey === lastDraftKey.current) return;
    lastDraftKey.current = draftKey;
    onDraftChangeRef.current?.(JSON.parse(draftKey));
  }, [draftMode, draftKey]);

  useEffect(() => {
    if (openPart) document.getElementById(openPart)?.scrollIntoView({ block: 'center' });
  }, [openPart]);

  // ---- The screen ----
  const priceIsAsked = (row) => {
    const item = libraryByKey.get(nameKey(row.name));
    return askedAgain.includes(row.id) || !item || (!item.made && !sameAsLibrary(item, row));
  };
  const askedRows = rows.filter((row) => row.name.trim() && !row.recipeId && !libraryByKey.get(nameKey(row.name))?.made && priceIsAsked(row));
  // The bar on a public page offers Save once the example is hers
  const changed = own || editedRows != null || dishName !== start.dishName;
  const save = (
    // On a wide screen the panel is as high as the window, and Save stays at its foot
    <div id="save-dish" className={own ? 'bg-surface @4xl/calc:sticky @4xl/calc:bottom-0 @4xl/calc:-mx-5 @4xl/calc:-mb-5 @4xl/calc:px-5 @4xl/calc:pb-5' : undefined}>
      {(renderSave ?? ((state) => <PublicSaveDish {...state} currencyCode={code} />))({
        canSave,
        // Started rows that can't be costed yet are left out of an early save
        unfinishedCount: draftMode ? unfinishedRowCount(rows) : 0,
        dish: currentDish,
        ...(renderSave ? { saveSignal, onStep: setSaveStep } : {}),
      })}
    </div>
  );
  const extraFields = { extras, onChange: setExtras, currency, ingredientCost: totalCost, makes: validMakes, word, saved: packaging };
  const extraCosts = withExtras ? <PublicExtraCosts {...extraFields} open={extrasOpen} onOpen={setExtrasOpen} fees={{ price: shownPrice, us: code === 'USD', saved: savedFees }} /> : null;
  const barClass = 'sticky z-10 mt-4 flex items-center justify-between gap-3 rounded-2xl bg-primary-dark px-4 py-3 text-white shadow-lg @4xl/calc:hidden';

  return (
    <div ref={form} className="grid gap-6 @4xl/calc:grid-cols-[1fr_340px]">
      <div className="@container min-w-0">
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 @md:grid-cols-[1fr_120px_140px] @md:gap-4">
          <Field className="col-span-2 @md:col-span-1" label="What are you making?" numeric="text" value={dishName} onChange={setDishName} placeholder="e.g. Brownies" maxLength={NAME_MAX_LENGTH} />
          <Field label="Yield" numeric="integer" value={makes} onChange={setMakes} error={makesError} hint="How many this recipe makes" placeholder="e.g. 12" maxLength={6} />
          <label className="block">
            <span className={labelClass}>Unit</span>
            <SellingUnitSelect value={yieldUnit} onChange={setYieldUnit} />
          </label>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-text">Ingredients</h3>
          {draftMode ? <span className="ml-auto"><DraftStatus status={draftStatus} /></span> : null}
          <button type="button" onClick={clearAll} className="py-1.5 text-xs font-semibold text-text-secondary underline hover:text-primary">
            {blank ? 'Clear all' : 'Clear and start my own'}
          </button>
        </div>

        {suggest && existingNames.length === 0 ? (
          <>
            <button type="button" onClick={() => openSuggest()} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-primary-dark">
              <span aria-hidden="true">✨</span> Suggest ingredients
            </button>
            <button type="button" onClick={openPaste} className="mt-2 flex min-h-11 w-full items-center justify-center rounded-xl border-2 border-primary/40 bg-surface px-5 py-3 text-sm font-bold text-primary transition hover:border-primary hover:bg-primary/5">
              Write or paste my recipe
            </button>
          </>
        ) : null}
        {own ? null : (
          <button type="button" onClick={openPaste} className="mt-3 flex min-h-11 w-full items-center justify-center rounded-xl border-2 border-primary/40 bg-surface px-5 py-3 text-sm font-bold text-primary transition hover:border-primary hover:bg-primary/5">
            Write or paste my recipe
          </button>
        )}
        {pasting ? (
          <PasteRecipeDialog
            library={library ?? []} startText={waiting} withSteps={steps !== undefined} onAdd={addPasted} onSuggest={suggestFor} onClose={closePaste}
            visitor={own ? null : { signedIn, keep: (name) => saveDishDraft({ name, yieldQty: '', yieldUnit: 'piece', ingredients: [] }, code, pathname) }}
          />
        ) : null}
        {suggestion ? (
          <SuggestIngredientsDialog
            key={`${suggestion.loading ? 'loading' : 'ready'}-${suggestion.names.join('|')}`}
            mode={suggestion.mode}
            loading={suggestion.loading}
            error={suggestion.error}
            exhausted={suggestion.exhausted}
            names={suggestion.names}
            onConfirm={confirmSuggest}
            onRetry={() => openSuggest()}
            onClose={() => {
              track('dish_auto_fill_dismissed', { had_names: suggestion.names.length > 0, loading: Boolean(suggestion.loading), mode: suggestion.mode });
              setSuggestion(null);
            }}
          />
        ) : null}

        {rows.length === 0 ? (
          <p className="mt-3 text-sm text-text-secondary">
            {suggest ? 'No ingredients yet. Suggest a list from the recipe name, write or paste your recipe, or add one by one.' : 'No ingredients yet. Add one to start.'}
          </p>
        ) : <RowTitles />}

        <div className="mt-3 space-y-2 @lg:mt-0">
          {rows.map((row) => {
            const line = lines[row.id];
            if (row.recipeId) {
              return <RecipeIngredientRow key={row.id} row={row} line={line} choice={choiceById.get(row.recipeId) ?? null} currency={currency} onChange={(patch) => patchRow(row.id, patch)} onRemove={() => removeRow(row.id)} onEnter={() => nextRow(row.id)} />;
            }
            const item = libraryByKey.get(nameKey(row.name));
            return (
              <IngredientRow
                key={row.id}
                row={row}
                line={line}
                currency={currency}
                onAmount={(value) => updateRow(row.id, 'useQty', value)}
                onUnit={(value) => updateRow(row.id, 'useUnit', value)}
                onRemove={() => removeRow(row.id)}
                onEnter={() => nextRow(row.id)}
                name={own ? (
                  <IngredientNameInput
                    value={row.name}
                    onChange={(value) => updateRow(row.id, 'name', value)}
                    onPick={(picked) => { pickLibraryItem(row.id, picked); focusOn(amountOf(row.id)); }}
                    onPickRecipe={(choice) => addRecipe(choice, row.id)}
                    onLeave={() => settleName(row.id)}
                    library={library}
                    recipes={recipes}
                    usedKeys={usedKeysExcept(row.id)}
                    currency={currency}
                    className={nameInput}
                    maxLength={NAME_MAX_LENGTH}
                  />
                ) : (
                  <input aria-label="Name" className={nameInput} value={row.name} onChange={(event) => updateRow(row.id, 'name', event.target.value)} placeholder="e.g. Butter" maxLength={NAME_MAX_LENGTH} />
                )}
                status={(
                  <>
                    <PriceStatus row={row} item={item} asked={priceIsAsked(row)} currency={currency} onUseRecipe={() => pickLibraryItem(row.id, item)} onAsk={() => askPrice(row.id)} />
                    {row.pasted && !row.useQty.trim() ? <span className="[overflow-wrap:anywhere]" data-testid="pasted">You wrote: “{row.pasted}”</span> : null}
                  </>
                )}
              />
            );
          })}
        </div>

        <button type="button" onClick={addRow} className="mt-3 min-h-11 w-full rounded-xl border-2 border-dashed border-primary/30 py-2.5 text-sm font-bold text-primary transition hover:border-primary hover:bg-primary/5">
          + Add ingredient
        </button>
        {own ? (
          <div className="mt-1 flex flex-wrap gap-x-5">
            {existingNames.length ? <button type="button" onClick={openPaste} className="min-h-11 text-sm font-semibold text-primary underline">Write or paste a recipe</button> : null}
            {freeRecipes.length ? <button type="button" onClick={() => setPicking(true)} className="min-h-11 text-sm font-semibold text-primary underline">+ Use one of my recipes</button> : null}
            {canSuggestMore ? <button type="button" onClick={() => openSuggest()} className="min-h-11 text-sm font-semibold text-primary underline">✨ Add from suggestions</button> : null}
          </div>
        ) : null}
        {picking ? <RecipePickerDialog recipes={freeRecipes} currency={currency} onPick={(choice) => addRecipe(choice)} onClose={() => setPicking(false)} /> : null}

        <PriceList
          currency={currency}
          onChange={updateRow}
          note={own ? undefined : changed ? '' : 'Change these to what you paid.'}
          rows={askedRows.map((row) => {
            const item = libraryByKey.get(nameKey(row.name));
            return { row, missing: priceMissing(row), note: item && row.buyPrice.trim() && !sameAsLibrary(item, row) ? <OtherPrice item={item} currency={currency} onUse={() => pickLibraryItem(row.id, item)} /> : null };
          })}
        />

        {withExtras ? <SizesSection {...extraFields} unit={yieldUnit} target={ingredientSummary.target} open={sizesOpen} onOpen={setSizesOpen} /> : null}
        {steps === undefined ? null : (
          <details id="steps" open={stepsOpen} onToggle={(event) => setStepsOpen(event.currentTarget.open)} className="group mt-3 scroll-mt-24 rounded-xl border border-border bg-surface px-4" data-testid="steps">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 text-sm font-bold text-text [&::-webkit-details-marker]:hidden">
              <span>Steps <span className="font-normal text-text-secondary">{steps.trim() ? `(${stepsList(steps).length})` : '(optional)'}</span></span>
              <span className="text-primary transition group-open:rotate-45" aria-hidden="true">+</span>
            </summary>
            <div className="pb-4">
              <textarea
                aria-label="Steps, one per line" value={steps} onChange={(event) => setSteps(event.target.value)} rows={Math.min(14, Math.max(4, steps.split('\n').length + 1))} maxLength={MAX_STEPS_TEXT}
                placeholder={'Heat the oven to 350 °F\nCream the butter and sugar\nBake for 12 minutes'}
                className="ph-no-capture w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base leading-relaxed text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 sm:text-sm"
              />
              <p className="mt-1 text-xs text-text-secondary">One step per line. They go on your kitchen sheet, which has no prices.</p>
            </div>
          </details>
        )}

        {filledRows.length > 0 && ['idle', 'error', 'checking', 'saving'].includes(saveStep) ? (
          <div className={`${barClass} ${own ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-3' : 'bottom-3'}`} data-testid="save-bar">
            <a href="#calculator-result" className="flex min-w-0 flex-1 justify-between gap-3">
              <span className="min-w-0">
                <span className="block truncate text-[11px] text-white/75">{yieldSet ? costEachLabel : 'Cost so far'}</span>
                <span className="block text-lg font-extrabold">{formatMoney(yieldSet && totalCost > 0 ? costEach : totalCost, currency)}</span>
              </span>
              {pricing === 'cake' ? (
                <span className="min-w-0 text-right">
                  <span className="block truncate text-[11px] text-white/75">Ingredients total</span>
                  <span className="block text-lg font-extrabold">{formatMoney(totalCost, currency)}</span>
                </span>
              ) : yieldSet && shownPrice ? (
                <span className="min-w-0 text-right">
                  <span className="block truncate text-[11px] text-white/75">{typedPrice == null ? 'Suggested' : 'Your price'}</span>
                  <span className="block text-lg font-extrabold">{formatMoney(shownPrice, currency)}</span>
                </span>
              ) : null}
            </a>
            {changed ? (
              <button type="button" onClick={saveFromBar} disabled={saveStep === 'checking' || saveStep === 'saving'} className="min-h-11 shrink-0 rounded-full bg-white px-5 text-sm font-bold text-primary-dark disabled:opacity-70">
                {saveStep === 'checking' || saveStep === 'saving' ? 'Saving…' : 'Save'}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div id="calculator-result" className="min-w-0 scroll-mt-20 @4xl/calc:sticky @4xl/calc:top-24 @4xl/calc:self-start">
        {pricing === 'cake' ? (
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">{dishName || 'Your recipe'}</p>
            <ResultRow label="Total ingredient cost" value={formatMoney(totalCost, currency)} />
            <ResultRow label={costLabel && word !== 'serving' ? `${costLabel} (${word})` : `Cost per ${word}`} value={formatMoney(totalCost > 0 ? summary.costPerUnit : null, currency)} strong />
            <CakePricingPanel currency={currency} code={code} totalCost={totalCost} makes={validMakes} word={word} />
            {save}
          </div>
        ) : (
          <DishResult
            title={dishName}
            count={costedRows.length}
            yieldSet={yieldSet}
            word={word}
            currency={currency}
            totalCost={totalCost}
            cost={{ each: costEach, ingredients: ingredientSummary.costPerUnit, added: added / ingredientSummary.qty, fees: costEach - makeEach }}
            counted={counted}
            price={{
              type: profitType, value: extras.profitValue ?? '', onType: withExtras ? priceBy : null, onValue: (profitValue) => setExtras({ ...extras, profitValue }),
              error: profitType ? typedError((value) => profitError(profitType, value), extras.profitValue) : null, each: suggestedPrice ? suggestedPrice - makeEach - feesAt(suggestedPrice).each : null,
              target, targetValue: summary.target, onTarget: setTarget, targetError,
            }}
            selling={{ text: sellingPrice, onChange: setSellingPrice, error: sellingPriceError, price: typedPrice }}
            result={{ suggested: suggestedPrice, profit: shownPrice ? shownPrice - costEach : null, foodCost: summary.foodCostPercent, status: typedPrice == null ? null : summary.status }}
            onAddExtras={() => setExtrasOpen(true)}
            extras={extraCosts}
            page={own ? null : { costLabel: costLabel && word !== 'serving' ? `${costLabel} (${word})` : undefined, help: PRICE_HELP, losing: <SaveLosingDish dish={currentDish} currencyCode={code} /> }}
          >
            {save}
          </DishResult>
        )}
      </div>
    </div>
  );
}
