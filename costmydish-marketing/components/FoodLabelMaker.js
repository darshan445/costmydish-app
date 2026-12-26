'use client';

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import { RulesNotice, SellingCountry } from '@/components/SellingCountry';
import { WriteRecipeButton } from '@/components/WriteRecipeButton';
import { addButton, CheckField, Field, PrintButton, RemoveButton, SelectField, TextArea, ToolShell, nextId, useToolTracking } from '@/components/ToolKit';
import {
  allergenSources, allergensFor, containsLine, frontLabel, getSheet, GRAMS, HOME_KITCHEN_EXAMPLE, ingredientList, labelDate, labelFontSize, labelSheetHtml, labelSheets, logoFits, netWeightText, panelFits, panelHtml, perSheet, ROUND_CORNERS, sheetName, sortByWeight,
} from '@/lib/food-label';
import { chosenState, getState, STATES } from '@/lib/cottage-food';
import { countryRules, outsideUS } from '@/lib/country';
import { NUTRITION_CSS, packMismatch, servingGramsText } from '@/lib/nutrition-label';
import { usedText, usedWeight } from '@/lib/dish-rows';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCountry } from '@/lib/use-country';

const WEIGHT_UNITS = [['g', 'g'], ['kg', 'kg'], ['oz', 'oz'], ['lb', 'lb']];
const DATE_LABELS = [['Best by', 'Best by'], ['Best before', 'Best before'], ['Use by', 'Use by'], ['Expires', 'Expires'], ['Made on', 'Made on']];
const EXAMPLE_ROWS = [
  { id: 'label-1', name: 'All-purpose flour', weight: '240', unit: 'g', sub: 'wheat flour, malted barley flour' },
  { id: 'label-2', name: 'Butter', weight: '226', unit: 'g', sub: 'cream, salt' },
  { id: 'label-3', name: 'Brown sugar', weight: '200', unit: 'g', sub: '' },
  { id: 'label-4', name: 'Eggs', weight: '100', unit: 'g', sub: '' },
  { id: 'label-5', name: 'Baking soda', weight: '5', unit: 'g', sub: '' },
];

/** Under a dish's ingredient: the amount in the recipe, and where the weight comes from. */
function usedNote({ used, weight, unit, estimated }) {
  if (!weight.trim()) return `In the recipe: ${used}. Weigh that amount and type it here.`;
  if (estimated) return `In the recipe: ${used}. This is the usual weight. Change it if yours differs.`;
  return used === `${weight} ${unit}` ? '' : `In the recipe: ${used}.`;
}

/** The label at its real proportions: text size follows the width, so what fits here fits on paper. */
function LabelPreview({ label, sheet, size, top, panel, onOverflow }) {
  const watch = useCallback((box) => {
    if (!box) return undefined;
    const observer = new ResizeObserver(() => onOverflow(box.firstElementChild.scrollHeight > box.clientHeight + 1));
    observer.observe(box);
    observer.observe(box.firstElementChild);
    return () => observer.disconnect();
  }, [onOverflow]);
  const unit = (inches) => `${(inches / sheet.width) * 100}cqw`;
  return (
    <div data-testid="label-preview" className="mx-auto w-full [container-type:inline-size]" style={{ maxWidth: `${sheet.width}in` }}>
      <div className={`overflow-hidden border border-dashed border-text-secondary/50 bg-white text-black ${sheet.round ? 'rounded-full' : 'rounded'}`} style={{ aspectRatio: `${sheet.width} / ${sheet.height}`, padding: sheet.round ? 0 : `${unit(0.08)} ${unit(0.1)}` }}>
        <div ref={watch} className={`h-full overflow-hidden ${sheet.round ? 'text-center' : ''}`} style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontSize: unit(size / 72), lineHeight: 1.2, '--pt': unit(1 / 72) }}>
          {/* The floats have to be next to the text, so what is measured is what holds both */}
          <div className={sheet.round ? 'h-full' : 'flow-root'}>
            {sheet.round ? <><i className="float-left h-full w-1/2" style={{ shapeOutside: ROUND_CORNERS.left }} /><i className="float-right h-full w-1/2" style={{ shapeOutside: ROUND_CORNERS.right }} /><div style={{ height: unit(top) }} /></> : null}
            {/* eslint-disable @next/next/no-img-element -- her own picture, kept as text with her account */}
            {label.logo ? (sheet.round
              // In a line of its own: a block next to the floats would go below them
              ? <p style={{ margin: `0 0 ${unit(0.04)}`, fontSize: 0, lineHeight: 0 }}><img src={label.logo} alt="" className="inline" style={{ maxHeight: unit(0.45), maxWidth: unit(0.9) }} /></p>
              : <img src={label.logo} alt="" style={{ float: 'right', margin: `0 0 ${unit(0.04)} ${unit(0.08)}`, maxHeight: unit(0.5), maxWidth: unit(1.1) }} />) : null}
            {/* eslint-enable @next/next/no-img-element */}
            {label.name ? <p style={{ fontWeight: 700, fontSize: '1.35em', marginBottom: '.2em' }}>{label.name}</p> : null}
            {panel ? <><style>{NUTRITION_CSS}</style><div className="contents" dangerouslySetInnerHTML={{ __html: panelHtml(panel) }} /></> : null}
            {label.ingredients ? <p style={{ marginBottom: '.25em' }}><b>Ingredients:</b> {label.ingredients}</p> : null}
            {label.contains ? <p style={{ fontWeight: 700, marginBottom: '.25em' }}>{label.contains}</p> : null}
            {label.statement ? <p style={{ whiteSpace: 'pre-line', marginBottom: '.25em', fontSize: label.statementPoints ? `max(1em, ${unit(label.statementPoints / 72)})` : undefined }}>{label.statement}</p> : null}
            {sheet.round ? <p>{[label.netWeight ? <b key="net">{label.netWeight}</b> : null, label.bestBy, label.lot, label.price].filter(Boolean).map((part, index) => <span key={index} style={{ display: 'inline-block', margin: '0 .35em' }}>{part}</span>)}</p>
              : <p style={{ display: 'flex', flexWrap: 'wrap', columnGap: '1em' }}>{label.netWeight ? <b>{label.netWeight}</b> : null}{[label.bestBy, label.lot, label.price].filter(Boolean).map((part, index) => <span key={index}>{part}</span>)}</p>}
            {label.business ? <p style={{ whiteSpace: 'pre-line' }}>{label.business}</p> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

const ignore = () => {};

const EXAMPLE = {
  name: 'Brown sugar cookies', rows: EXAMPLE_ROWS, off: [], overrides: {}, details: {}, confirmed: false, weight: '12', weightUnit: 'oz',
  business: '', dateLabel: 'Best by', price: '', homeKitchen: false, homeState: '', statement: HOME_KITCHEN_EXAMPLE, sheetId: '4x3.33', front: false, logo: false, shared: null,
};

/** An ingredient that needs nothing: one line, until the person wants to change it. */
function ShortRow({ row, onOpen, onRemove }) {
  return (
    <div className="flex items-start gap-1 rounded-xl border border-border bg-surface py-1 pl-3 pr-1" data-testid="label-row-short">
      <div className="min-w-0 flex-1 py-2 text-sm">
        <p className="flex flex-wrap justify-between gap-x-3 font-bold text-text"><span className="[overflow-wrap:anywhere]">{row.name}</span><span>{row.weight} {row.unit}</span></p>
        {row.sub.trim() ? <p className="text-xs text-text-secondary [overflow-wrap:anywhere]">Made of {row.sub}</p> : null}
        {row.estimated ? <p className="text-xs text-text-secondary">{usedNote(row)}</p> : null}
      </div>
      <button type="button" className="min-h-11 shrink-0 px-2 text-sm font-semibold text-primary underline" aria-label={`Change ${row.name}`} onClick={onOpen}>Change</button>
      <RemoveButton label={`Remove ${row.name}`} onClick={onRemove} />
    </div>
  );
}

/** The home-kitchen sentence of her state: its exact words, our words where the law gives none, or no sentence at all. onChange({ homeState, statement }) */
export function StateStatement({ homeState, statement, onChange, maxLength }) {
  const state = chosenState(homeState, statement);
  function pick(id) {
    const next = getState(id);
    onChange({ homeState: id, statement: next ? next.text : HOME_KITCHEN_EXAMPLE });
  }
  const words = state?.own ? `${state.name} says what this has to say, not in which words. These are ours, so change them if you like` : 'Statement: replace this example with the words your state asks for';
  return (
    <div className="space-y-3">
      <SelectField label="Your state" value={state?.id ?? ''} onChange={pick} options={[['', 'Pick your state'], ...STATES.map((item) => [item.id, item.name])]} />
      {!state || state.own ? <TextArea label={words} rows={3} maxLength={maxLength} value={statement} onChange={(text) => onChange({ homeState: state?.id ?? '', statement: text })} /> : null}
      {state ? (
        <div className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text-secondary" data-testid="state-source">
          {state.text && !state.own ? <p className="text-sm text-text">“{state.text}”</p> : null}
          {state.text ? null : <p className="text-sm font-semibold text-text">No sentence needed</p>}
          <p className="mt-1 empty:hidden">{[state.note, state.points && `Printed at ${state.points} pt or bigger, as the law asks.`, state.also && `This state also wants ${state.also}.`].filter(Boolean).join(' ')}</p>
          <p><a href={state.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-primary underline">{state.source}</a></p>
          <p>We read it on {state.checked}. Laws change, so check it before you sell.</p>
        </div>
      ) : null}
    </div>
  );
}

/** A sheet with some labels gone: she taps the first one that is still there. */
function StartPosition({ sheet, start, onChange }) {
  const count = perSheet(sheet);
  return (
    <details className="mt-1" data-testid="start-position">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary">{start > 1 ? `Starts at label ${start}` : 'Some labels on the sheet already used?'}</summary>
      <p className="text-xs text-text-secondary">Tap the first label that is still there. We skip the ones before it on the first sheet.</p>
      <div className="mt-2 grid w-44 gap-1 rounded-lg border border-border bg-surface-alt p-2" style={{ gridTemplateColumns: `repeat(${sheet.cols}, minmax(0, 1fr))` }} role="group" aria-label="First label to print on">
        {Array.from({ length: count }, (_, index) => index + 1).map((position) => (
          <button
            key={position} type="button" aria-label={`Start at label ${position}`} aria-pressed={position === start} onClick={() => onChange(position)}
            className={`flex min-h-6 items-center justify-center border text-[11px] font-bold ${sheet.round ? 'aspect-square rounded-full' : 'rounded'} ${position < start ? 'border-dashed border-border bg-transparent text-text-secondary/60' : position === start ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text-secondary hover:border-primary/50'}`}
          >{position}</button>
        ))}
      </div>
    </details>
  );
}

/** The public tool: starts with an example and keeps everything in the browser. */
export function FoodLabelMaker() {
  const { markUsed, event } = useToolTracking('food-label-maker', 'Food label maker');
  return <LabelForm start={EXAMPLE} markUsed={markUsed} event={event} />;
}

/**
 * start: the form's values (see EXAMPLE).
 * user: the signed-in person, whose country is kept with the account; without one it stays in the browser.
 * dish: only for a saved dish, { light, onChange(values), onPrint(values), status, nutrition: { label, href, text } }. Its rows carry `ingredientId`, `used` (the amount in
 * the recipe) and `estimated`; removing one moves it to `off`, so nothing of the recipe disappears without a trace. Also `logo` (a data URL) and `onBusiness()`, which opens My business.
 */
export function LabelForm({ start, markUsed, event, dish, user }) {
  const { country, choose, failed } = useCountry(user);
  const rules = countryRules(country);
  const outside = outsideUS(country);
  const allergens = allergensFor(outside);
  const sheets = labelSheets(rules.paper);
  const [values, setValues] = useState(start);
  const [date, setDate] = useState('');
  const [lotNumber, setLot] = useState('');
  const [typedCopies, setCopies] = useState(null);
  const [from, setStart] = useState(1);
  const [overflow, setOverflow] = useState(false);
  const { name, rows, off, overrides, details, confirmed, weight, weightUnit, business, dateLabel, price, statement, homeState } = values;
  // Sheets of the other paper size don't fit the printer; the state sentences are only for the US
  const sheetId = sheets.some((item) => item.id === values.sheetId) ? values.sheetId : sheets[0].id;
  const homeKitchen = values.homeKitchen && !outside;
  const state = homeKitchen ? chosenState(homeState, statement) : null;
  const sheet = getSheet(sheetId);
  const startAt = Math.min(from, perSheet(sheet));
  const copies = typedCopies ?? String(perSheet(sheet) - startAt + 1);
  // The name on a lid: the rest of the label then goes on a second sticker
  const front = Boolean(values.front && sheet.round);

  // Of a saved dish, only the rows that need something start open
  const [openRows, setOpenRows] = useState(() => start.rows.filter((row) => !row.ingredientId || !row.weight.trim()).map((row) => row.id));
  const [allergensOpen] = useState(() => {
    const found = allergenSources(start.rows, allergens);
    return !Object.keys(found).length || allergens.some((item) => start.overrides[item.id] && !found[item.id]);
  });
  const preview = useRef(null);

  const change = (patch) => {
    const next = { ...values, ...patch };
    setValues(next);
    dish?.onChange(next);
  };
  const set = (field) => (value) => change({ [field]: value });
  function chooseCountry(code) {
    const next = countryRules(code);
    // Only what still stands as we filled it in follows the country; other allergens to look for means checking again
    change({
      ...(!weight.trim() && weightUnit === rules.weightUnit ? { weightUnit: next.weightUnit } : {}),
      ...(dateLabel === rules.dateLabel ? { dateLabel: next.dateLabel } : {}),
      ...(outsideUS(code) && !outside ? { confirmed: false } : {}),
    });
    setCopies(null);
    setStart(1);
    choose(code);
  }
  const weightRule = { optional: true, allowZero: false };
  // Changing an ingredient means the allergens need checking again
  const changeRows = (next, patch) => change({ rows: next, confirmed: false, ...patch });
  /** A recipe in her own words: cups become their usual weight, which she can correct. What has no known weight is asked. */
  function addWritten(recipe) {
    const mine = rows.filter((row) => (row.name.trim() || row.weight.trim()) && !EXAMPLE_ROWS.some(({ id }) => id === row.id));
    const added = recipe.lines.map((line) => {
      const known = line.reason ? null : usedWeight(line.name, line.quantity, line.unit);
      return { id: nextId('label'), name: line.name, weight: known?.weight ?? '', unit: known?.unit ?? 'g', sub: '', ...(line.reason ? {} : { used: usedText(line.quantity, line.unit), estimated: Boolean(known?.estimated) }) };
    });
    // The net weight and the ticks belonged to the example
    changeRows([...mine, ...added], mine.length ? undefined : { name: recipe.name.slice(0, 80), weight: '', overrides: {}, details: {} });
  }
  const removeRow = (row) => changeRows(rows.filter((item) => item.id !== row.id), row.ingredientId ? { off: [...off, row] } : undefined);
  const sorted = sortByWeight(rows.map((row) => ({ ...row, weight: readNumber(row.weight, weightRule) })));
  const unweighed = sorted.filter((row) => row.grams == null).length;
  const sources = allergenSources(rows, allergens);
  const suggested = Object.keys(sources);
  const selected = allergens.map((item) => item.id).filter((id) => overrides[id] ?? suggested.includes(id));
  const needsDetail = allergens.filter((item) => item.specific && selected.includes(item.id));

  const full = {
    name: name.trim(),
    ingredients: ingredientList(sorted),
    contains: containsLine(selected, details, allergens),
    netWeight: netWeightText(readNumber(weight, weightRule), weightUnit, outside),
    business: business.trim(),
    bestBy: labelDate(date) ? `${dateLabel} ${labelDate(date, rules.dates)}` : '',
    lot: lotNumber.trim() ? `Lot ${lotNumber.trim()}` : '',
    price: price.trim(),
    statement: homeKitchen ? statement.trim() : '',
    statementPoints: state?.points,
  };
  const label = { ...(front ? frontLabel(full) : full), logo: values.logo && dish?.logo && logoFits(sheet) ? dish.logo : null };
  // The nutrition panel of the dish, when it is wanted, up to date and the sheet has room for it
  const panel = values.nutrition && panelFits(dish?.nutrition?.label, sheet) ? dish.nutrition.label : null;
  const mismatch = panel ? packMismatch(panel, (readNumber(weight, weightRule) ?? 0) * GRAMS[weightUnit]) : null;
  const { size, top } = labelFontSize(label, sheet, panel);
  const missing = front ? [!label.name && 'product name'].filter(Boolean) : [
    !label.name && 'product name',
    !label.ingredients && 'ingredients',
    !label.netWeight && 'net weight',
    !label.business && 'business name and address',
    homeKitchen && !state && statement.trim() === HOME_KITCHEN_EXAMPLE && 'your state',
    ...needsDetail.filter((item) => !String(details[item.id] ?? '').trim()).map((item) => `which ${item.label.toLowerCase()}`),
  ].filter(Boolean);
  const allergenField = (item) => (
    <CheckField key={item.id} label={item.label} checked={selected.includes(item.id)} onChange={(checked) => change({ overrides: { ...overrides, [item.id]: checked }, confirmed: false })} hint={sources[item.id] ? `in ${sources[item.id].join(', ')}` : undefined} />
  );
  const copyRule = { allowZero: false, max: 300 };
  const count = readNumber(copies, copyRule);

  return (
    <ToolShell title={dish ? 'Your label' : 'Make your label'} onUse={markUsed}>
      <div className="grid gap-6 @3xl/calc:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
        <div className="min-w-0 space-y-5">
          <SellingCountry country={country} onChoose={chooseCountry} failed={failed} ask={Boolean(user)} />
          <Field label="Product name" type="text" value={name} onChange={set('name')} maxLength={80} />
          <fieldset className="space-y-3">
            <legend className="mb-1 text-sm font-bold text-text">Ingredients and weights in the recipe</legend>
            <p className="text-xs text-text-secondary">Type them in any order. The label lists the heaviest first.{dish ? ' For something bought ready-made, like chocolate, tap Change and copy what it is made of.' : ''}</p>
            {dish ? null : <WriteRecipeButton onRecipe={addWritten} />}
            {rows.map((row, index) => {
              const update = (field) => (value) => changeRows(rows.map((item) => (item.id === row.id ? { ...item, [field]: value } : item)));
              if (dish && row.ingredientId && row.weight.trim() && !openRows.includes(row.id)) return <ShortRow key={row.id} row={row} onOpen={() => setOpenRows([...openRows, row.id])} onRemove={() => removeRow(row)} />;
              return (
                <div key={row.id} className="rounded-xl border border-border bg-surface p-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 @md/calc:grid-cols-[minmax(0,1fr)_5rem_4.75rem_auto]">
                    <Field className="col-span-3 @md/calc:col-span-1" label="Ingredient" type="text" value={row.name} onChange={update('name')} maxLength={dish ? 120 : undefined} />
                    <Field label="Weight" value={row.weight} onChange={update('weight')} />
                    <SelectField label="Unit" value={row.unit} onChange={update('unit')} options={WEIGHT_UNITS} />
                    <RemoveButton label={`Remove ${row.name || `ingredient ${index + 1}`}`} onClick={() => removeRow(row)} />
                  </div>
                  {numberError(row.weight, weightRule) ? <p className="mt-1 text-xs font-semibold text-red-600">{numberError(row.weight, weightRule)}</p> : null}
                  {row.used && usedNote(row) ? <p className={`mt-1 text-xs ${row.weight.trim() ? 'text-text-secondary' : 'font-semibold text-amber-700'}`}>{usedNote(row)}</p> : null}
                  <Field className="mt-2" label="Made of (copy the sub-ingredients from the package)" type="text" value={row.sub} onChange={update('sub')} maxLength={dish ? 2000 : undefined} hint={row.ingredientId && index === 0 && !dish?.light ? 'Saved with the ingredient and used on every label.' : undefined} />
                </div>
              );
            })}
            <button type="button" className={addButton} onClick={() => changeRows([...rows, { id: nextId('label'), name: '', weight: '', unit: 'g', sub: '' }])}>+ Add ingredient</button>
            {off.length ? (
              <ul className="space-y-1 rounded-lg bg-surface px-3 py-1 text-xs text-text-secondary">
                {off.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3">
                    <span className="[overflow-wrap:anywhere]">Not on the label: <strong className="text-text">{row.name}</strong></span>
                    <button type="button" className="min-h-11 shrink-0 font-semibold text-primary underline" onClick={() => changeRows([...rows, row], { off: off.filter((item) => item.id !== row.id) })}>Put back</button>
                  </li>
                ))}
              </ul>
            ) : null}
            {unweighed && dish ? <p className="text-xs font-semibold text-amber-700">Add the weight of {sorted.filter((row) => row.grams == null).map((row) => row.name.trim()).join(', ')} before you print. The list has to go from heaviest to lightest.</p> : null}
            {unweighed && !dish ? <p className="text-xs font-semibold text-amber-700">{unweighed} {unweighed === 1 ? 'ingredient has' : 'ingredients have'} no weight, so we put {unweighed === 1 ? 'it' : 'them'} last. Add the weight to get the order right.</p> : null}
          </fieldset>

          <fieldset>
            <legend className="text-sm font-bold text-text">Allergens</legend>
            <p className="mt-1 text-xs text-text-secondary">{suggested.length ? 'We found these in your ingredients.' : 'None of the allergens we look for are in your ingredient names. That doesn’t mean there are none.'} Check every package.</p>
            <p className="mt-1 text-xs text-text-secondary" data-testid="allergens-checked">
              {outside ? 'We look for the 9 US allergens, plus celery, mustard, sulphites, barley, rye, oats, lupin and molluscs. Your country may ask for others.' : 'We look for the 9 US allergens: milk, egg, fish, shellfish, tree nuts, wheat, peanut, soy and sesame. Others, like mustard or sulfites, aren’t checked.'}
            </p>
            <div className="mt-1 grid grid-cols-2 gap-x-3" data-testid="allergens-found">{allergens.filter((item) => sources[item.id]).map(allergenField)}</div>
            <details open={allergensOpen}>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary">Add another allergen</summary>
              <div className="grid grid-cols-2 gap-x-3 @xl/calc:grid-cols-3">{allergens.filter((item) => !sources[item.id]).map(allergenField)}</div>
            </details>
            {needsDetail.map((item) => (
              <Field key={item.id} className="mt-2" label={`Which ${item.label.toLowerCase()}? Name the type`} type="text" value={details[item.id] ?? ''} onChange={(value) => change({ details: { ...details, [item.id]: value } })} placeholder={item.id === 'tree-nuts' ? 'almonds, pecans' : item.id === 'fish' ? 'cod' : 'shrimp'} />
            ))}
            <CheckField label="I checked the allergens against every ingredient’s packaging" checked={confirmed} onChange={set('confirmed')} />
          </fieldset>

          <div className="grid grid-cols-2 items-end gap-3">
            <Field label="Net weight (food only)" value={weight} onChange={set('weight')} error={numberError(weight, weightRule)} />
            <SelectField label="Unit" value={weightUnit} onChange={set('weightUnit')} options={WEIGHT_UNITS} />
            <SelectField label="Date wording" value={dateLabel} onChange={set('dateLabel')} options={DATE_LABELS} />
            <Field label="Date (optional)" type="date" value={date} onChange={setDate} />
            <Field label="Lot number (optional)" type="text" value={lotNumber} onChange={setLot} placeholder="e.g. 1226-A" maxLength={30} />
            <Field label="Price (optional)" type="text" value={price} onChange={set('price')} placeholder={rules.price} maxLength={20} />
          </div>
          <div>
            <TextArea label="Business name and address" rows={3} maxLength={dish ? 500 : undefined} value={business} onChange={set('business')} placeholder={`Business name\n${rules.address}`} hint={values.shared != null ? 'From My business. What you change here is only for this label.' : undefined} />
            {dish?.onBusiness ? <button type="button" onClick={dish.onBusiness} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">{values.shared != null ? 'Open My business' : 'Add your logo and details once, in My business'}</button> : null}
            {dish?.logo ? <CheckField label="Add my logo" checked={Boolean(values.logo)} onChange={set('logo')} hint={values.logo && !logoFits(sheet) ? 'This label is too low for it. Pick a bigger one.' : undefined} /> : null}
          </div>
          {outside ? null : <div>
            <CheckField label="Add a home-kitchen (cottage food) statement" checked={homeKitchen} onChange={set('homeKitchen')} />
            {homeKitchen ? <StateStatement homeState={homeState} statement={statement} onChange={change} maxLength={dish ? 1000 : undefined} /> : null}
          </div>}
          {/* On small screens the label stays in sight while the form is filled in */}
          <button type="button" onClick={() => preview.current.scrollIntoView({ behavior: 'smooth' })} className={`sticky ${dish ? 'bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-4' : 'bottom-2'} z-10 flex w-full items-center gap-3 rounded-2xl border border-border bg-surface p-2 text-left shadow-lg @3xl/calc:hidden`} data-testid="label-mini">
            <span className="block w-20 shrink-0" aria-hidden="true"><LabelPreview label={label} sheet={sheet} size={size} top={top} panel={panel} onOverflow={ignore} /></span>
            <span className="min-w-0 text-sm"><span className="block font-bold text-primary">See your label</span><span className="block text-xs text-text-secondary">{overflow ? 'The text doesn’t fit yet' : missing.length ? `Still missing: ${missing.join(', ')}` : mismatch ? 'Net weight and servings don’t match' : confirmed ? 'Ready to print' : 'Check the allergens, then print'}</span></span>
          </button>
        </div>

        <div ref={preview} className="min-w-0 scroll-mt-20 self-start rounded-2xl border border-border bg-surface p-4 shadow-sm @3xl/calc:sticky @3xl/calc:top-20">
          <h3 className="text-lg font-bold text-text">Label preview</h3>
          <p className="mb-3 text-xs text-text-secondary">Shown at {sheet.label.split(',')[0]}, or smaller on a narrow screen.</p>
          <LabelPreview label={label} sheet={sheet} size={size} top={top} panel={panel} onOverflow={setOverflow} />
          <div className="mt-3 space-y-2 text-xs" aria-live="polite">
            {overflow ? <p className="rounded-lg bg-red-50 px-3 py-2 font-semibold text-red-700">This text doesn’t fit, so part of the label would be cut off. Pick a bigger label or shorten the text.</p> : null}
            {missing.length ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">Still missing: {missing.join(', ')}.</p> : null}
            {mismatch ? (
              <div className="rounded-lg bg-red-50 px-3 py-2 text-red-800" data-testid="weight-mismatch">
                <p className="font-bold">The weights on this label don’t match</p>
                <p className="mt-1">Nutrition Facts say {mismatch.servings === 1 ? 'one serving' : `${mismatch.servings} servings`} of {servingGramsText(panel.grams)}, so {servingGramsText(mismatch.grams)} in the pack. Your net weight is {label.netWeight.replace(/^Net (Wt|weight) /, '')}. Fix the net weight here, or the servings on the nutrition label.</p>
                <button type="button" onClick={() => change({ weight: String(Number(mismatch.grams.toFixed(1))), weightUnit: 'g' })} className="inline-flex min-h-11 items-center font-semibold underline">Change net weight to {servingGramsText(mismatch.grams)}</button>
              </div>
            ) : null}
          </div>
          <div className="mt-4 space-y-3">
            <SelectField label="Label sheet" value={sheetId} onChange={(id) => { change({ sheetId: id }); setCopies(null); setStart(1); }} options={sheets.map((item) => [item.id, sheetName(item)])} />
            <Field className="w-32" label="Labels" type="numeric" value={copies} onChange={setCopies} error={numberError(copies, copyRule)} />
          </div>
          {sheet.single ? null : <StartPosition sheet={sheet} start={startAt} onChange={(position) => { setStart(position); setCopies(null); }} />}
          {sheet.round ? <CheckField label="Front sticker: only the name, date, price and business" checked={front} onChange={set('front')} hint={front ? 'Put a second label with the ingredients, allergens and net weight on the pack.' : undefined} /> : null}
          {dish ? (
            <div className="mt-3 rounded-xl border border-border px-3 py-2 text-xs text-text-secondary" data-testid="label-nutrition">
              {dish.nutrition?.label ? (
                <>
                  <CheckField label="Add the Nutrition Facts panel" checked={Boolean(values.nutrition)} onChange={set('nutrition')} />
                  {values.nutrition && !panel ? (
                    <p className="pb-1 font-semibold text-amber-800" role="status">
                      {dish.nutrition.label.layout === 'tabular' ? 'The side-by-side layout is too wide for these sheets. Choose another layout on the nutrition page, or print the panel on its own there.' : 'The panel may not be made smaller, so it only fits on the 4 × 6 in label. Choose that sheet, or print the panel on its own from the nutrition page.'}
                    </p>
                  ) : null}
                  {values.nutrition && panel && overflow ? <p className="pb-1 font-semibold text-amber-800">With the panel there is less room for text.</p> : null}
                </>
              ) : <p className="py-1">{dish.nutrition?.text ?? 'This label has no Nutrition Facts panel.'}</p>}
              {dish.nutrition ? <Link href={dish.nutrition.href} className="inline-flex min-h-11 items-center font-semibold text-primary underline">{dish.nutrition.label ? 'Open the nutrition label' : dish.nutrition.action}</Link> : null}
            </div>
          ) : null}
          <RulesNotice country={country} />
          <div className="mt-4 flex flex-wrap gap-2">
            <PrintButton build={() => labelSheetHtml(label, sheetId, count, panel, { start: startAt })} title={`${label.name || 'Food'} label`} event={event} onPrint={dish ? () => dish.onPrint(values) : undefined} disabled={overflow || !count || !label.name || (!front && (!confirmed || !label.ingredients || Boolean(dish && unweighed)))} />
            {dish ? null : <PrintButton quiet build={() => labelSheetHtml(null, sheetId)} title="Blank food labels" event={event}>Print blank labels</PrintButton>}
          </div>
          {dish?.status}
          <p className="mt-3 text-xs leading-relaxed text-text-secondary">
            {confirmed || front ? 'Easiest: download the PDF and print it at 100% or “Actual size”. Try plain paper first and hold it against your label sheet.' : 'Check the “I checked the allergens” box to print.'} {dish ? (outside ? '' : 'Rules differ by state, so check yours before you sell.') : 'Everything you type stays in your browser.'}
          </p>
        </div>
      </div>
    </ToolShell>
  );
}
