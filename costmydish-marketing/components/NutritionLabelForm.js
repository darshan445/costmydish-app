'use client';

import { useState } from 'react';
import { useUsNutrition } from '@/components/NutritionParts';
import { RulesNotice, SellingCountry } from '@/components/SellingCountry';
import { CheckField, Choice, Field, PrintButton, SelectField } from '@/components/ToolKit';
import { amountWords, NUTRIENTS } from '@/lib/nutrition';
import { factRule, gramRule, readLabelForm } from '@/lib/nutrition-form';
import {
  EXEMPTION_URL, LABEL_KEYS, layoutOf, needsTwoColumns, NUTRITION_CSS, nutritionLabelHtml, nutritionSheetHtml, packageOf, PACKAGES, RULE_URL, servingGramsText, sheetsFor,
} from '@/lib/nutrition-label';
import { countryRules } from '@/lib/country';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCountry } from '@/lib/use-country';

const trimmed = (value) => String(Number(value.toFixed(value < 10 ? 2 : 1)));
const joined = (items) => [...new Set(items)].join(', ');

/** The label at its real size, or smaller when the screen is narrower than the paper. */
export function LabelPicture({ label, layout }) {
  const { width } = layoutOf(layout);
  return (
    <div className="mx-auto w-full [container-type:inline-size]" style={{ maxWidth: `${width}in` }} data-testid="nutrition-label">
      <style>{NUTRITION_CSS}</style>
      <div style={{ '--pt': `min(1pt, calc(100cqw / ${width * 72}))` }} dangerouslySetInnerHTML={{ __html: nutritionLabelHtml(label, layout) }} />
    </div>
  );
}

function OfficialLinks() {
  const link = 'font-semibold text-primary underline';
  return (
    <p className="text-xs leading-relaxed text-text-secondary">
      These are estimates from a food database, not a lab test. You are responsible for what your label says, so check which rules apply to you.
      Many small US sellers may be exempt, but the exemption ends when the pack or your advertising gives nutrition information or makes a nutrition claim, and printing this label does that.
      {' '}<a href={EXEMPTION_URL} target="_blank" rel="noopener" className={link}>FDA on the exemption</a> · <a href={RULE_URL} target="_blank" rel="noopener" className={link}>The label rule, 21 CFR 101.9</a>
    </p>
  );
}

/**
 * The Nutrition Facts part: serving size, missing values, added sugars, layout, preview and print.
 * values/onChange: see LABEL_START; typed corrections are for one serving.
 * totals, parts: from lib/nutrition.js · null when the person types every number (manual).
 * finished: weight after cooking, or null · open: names of ingredients that still aren't counted: they block printing · off: food left out on purpose.
 * user: the signed-in person, whose country is kept with the account.
 * onPrint: called when it prints · status: save state of a dish.
 */
export function NutritionLabelForm({ values, onChange, totals, parts, finished = null, manual = false, open = [], off = [], name = '', event, onPrint, status, blank = false, user }) {
  const us = useUsNutrition();
  const { country, choose, failed } = useCountry(user);
  const { paper } = countryRules(country);
  const [copies, setCopies] = useState('');
  const { typed } = values;
  const set = (patch) => onChange({ ...values, confirmed: false, ...patch });
  const setTyped = (key) => (text) => {
    const next = { ...typed, [key]: text };
    if (text.trim() === '') delete next[key];
    set({ typed: next, ...(key === 'addedSugars' ? { addedConfirmed: false } : {}) });
  };
  const { label, perServing, missing, without, wrong, weight, container, problems, pack, layout } = readLabelForm(values, { parts, manual, open });

  const sheets = sheetsFor(layout, paper);
  const sheet = sheets.find((item) => item.id === values.sheetId) ?? sheets[0];
  const count = copies.trim() === '' ? sheet.perPage[layout] : readNumber(copies, { allowZero: false, max: 300 });

  const addedNames = totals ? joined(totals.addedFrom) : '';
  const addedCheck = totals ? joined(totals.addedCheck) : '';
  const field = (key, hint) => (
    <Field key={key} label={key === 'calories' && us ? 'Calories per serving' : `${NUTRIENTS[key].label} per serving (${NUTRIENTS[key].unit})`} value={typed[key] ?? ''} onChange={setTyped(key)} error={numberError(typed[key], factRule)} hint={hint} placeholder={!manual && perServing && !missing.includes(key) ? trimmed(perServing[key].value) : undefined} />
  );

  const todo = [
    open.length && `finish these ingredients first: ${joined(open)}`,
    !manual && !perServing && 'type how many servings the recipe makes',
    manual && !weight && 'type the weight of one serving',
    without.length && `type ${without.map((key) => NUTRIENTS[key].label.toLowerCase()).join(', ')}`,
    wrong && 'fix the numbers marked in red',
    !values.addedConfirmed && 'check the added sugars',
    !values.confirmed && 'check the box that says you checked the label',
  ].filter(Boolean);
  const ready = label && values.confirmed && values.addedConfirmed && count;

  return (
    <div className="grid gap-6 @3xl/calc:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
      <div className="min-w-0 space-y-5">
        <SellingCountry country={country} onChoose={choose} failed={failed} ask={Boolean(user)} />
        <fieldset className="space-y-3">
          <legend className="text-sm font-bold text-text">Serving</legend>
          <Field className="mt-2" label="Serving size, such as 1 cookie" type="text" maxLength={40} value={values.size} onChange={(size) => set({ size })} placeholder="1 cookie" hint={manual ? undefined : weight ? `The weight goes behind it: ${servingGramsText(weight)}.` : undefined} />
          {manual ? <Field label="Weight of one serving" suffix="g" value={values.servingGrams} onChange={(servingGrams) => set({ servingGrams })} error={values.servingGrams ? numberError(values.servingGrams, gramRule) : null} /> : null}
          <Field label="Servings in one pack" value={values.container} onChange={(next) => set({ container: next })} error={numberError(values.container, { ...gramRule, optional: true })} hint="Leave empty only for a single-serving pack." />
          <p className="text-xs leading-relaxed text-text-secondary">US serving sizes come from FDA’s table of usual amounts, not from what you would like to serve. <a href="https://www.ecfr.gov/current/title-21/section-101.12" target="_blank" rel="noopener" className="font-semibold text-primary underline">See the table, 21 CFR 101.12</a>.</p>
          {needsTwoColumns(container) && layout !== 'dual' ? (
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="two-columns">
              <p>A pack of two to three servings has to show the whole pack in a second column.{pack.layouts.includes('dual') ? '' : ' We only make that for most packages, not for wide or small ones.'}</p>
              {pack.layouts.includes('dual') ? <button type="button" onClick={() => set({ layout: 'dual' })} className="inline-flex min-h-11 items-center font-semibold underline">Add the second column</button> : null}
            </div>
          ) : null}
        </fieldset>

        {manual ? (
          <fieldset>
            <legend className="text-sm font-bold text-text">Numbers for one serving</legend>
            <p className="mt-1 text-xs text-text-secondary">Type them as measured. We round them the way the label rule asks.</p>
            <div className="mt-3 grid grid-cols-1 gap-3 @sm/calc:grid-cols-2">{LABEL_KEYS.map((key) => field(key))}</div>
          </fieldset>
        ) : null}

        {missing.length ? (
          <fieldset className="rounded-xl border border-amber-300 bg-amber-50/60 p-3" data-testid="missing-values">
            <legend className="px-1 text-sm font-bold text-amber-900">Numbers we don’t have</legend>
            <p className="text-xs text-amber-900">USDA has no figure for these. Look on the packages and type the amount for one serving. We never print a missing number as 0.</p>
            <div className="mt-3 grid gap-3">
              {missing.map((key) => {
                const { value, extra, missing: from } = perServing[key];
                return field(key, `Missing for ${joined(from)}. The rest adds up to ${amountWords(value, NUTRIENTS[key].unit)}${extra == null ? '' : `, and it can’t be more than ${amountWords(value + extra, NUTRIENTS[key].unit)}`}.`);
              })}
            </div>
          </fieldset>
        ) : null}

        <fieldset>
          <legend className="text-sm font-bold text-text">Added sugars</legend>
          {manual ? null : (
            <>
              <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                {addedNames ? `Counted in full: ${addedNames}. ` : ''}
                {addedCheck ? `Only partly added sugar, or we can’t tell: ${addedCheck}. We counted all of their sugar, so look at the package and type a lower number if it is less. ` : ''}
                {!addedNames && !addedCheck ? 'We found no sugar, honey or syrup in this recipe. ' : ''}
                Sugar that is naturally in milk and whole fruit doesn’t count.
              </p>
              <div className="mt-2">{field('addedSugars', perServing ? `Leave empty to use ${amountWords(perServing.addedSugars.value, 'g')}.` : undefined)}</div>
            </>
          )}
          <CheckField label="I checked the added sugars" checked={values.addedConfirmed} onChange={(addedConfirmed) => onChange({ ...values, addedConfirmed })} />
        </fieldset>

        {manual ? null : (
          <details className="rounded-xl border border-border bg-surface px-3 py-1">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold text-text">Change a number by hand</summary>
            <p className="text-xs text-text-secondary">For a lab result or a better source. The faint numbers are ours, before rounding.</p>
            <div className="my-3 grid grid-cols-1 gap-3 @sm/calc:grid-cols-2">{LABEL_KEYS.filter((key) => key !== 'addedSugars' && !missing.includes(key)).map((key) => field(key))}</div>
          </details>
        )}

        <div className="space-y-3">
          <Choice legend="Your package" name="nutrition-package" value={pack.id} onChange={(id) => set({ package: id, layout: packageOf(id).layouts[0] })} options={PACKAGES.map((item) => [item.id, item.label])} />
          <p className="text-xs text-text-secondary">{pack.hint}</p>
          {pack.layouts.length > 1 && (container > 1 || !pack.layouts.includes('dual')) ? <SelectField label="Layout" value={layout} onChange={(next) => set({ layout: next })} options={pack.layouts.map((id) => [id, layoutOf(id).name])} /> : null}
        </div>
      </div>

      <div className="min-w-0 self-start rounded-2xl border border-border bg-surface p-4 shadow-sm @3xl/calc:sticky @3xl/calc:top-20">
        <h3 className="mb-3 text-lg font-bold text-text">Label preview</h3>
        <LabelPicture label={label} layout={layout} />
        <div className="mt-3 space-y-2 text-xs" aria-live="polite">
          {!label ? <p className="rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-900 [overflow-wrap:anywhere]" data-testid="label-todo">Your numbers show here when nothing is missing. Still to do: {todo.slice(0, 4).join('; ')}.</p> : null}
          {problems.map((text) => <p key={text} className="rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-900">{text}</p>)}
          {label && !manual && !finished ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">{servingGramsText(weight)} is the weight before cooking. If you bake or cook this, type the finished weight above so the label shows what is in the pack.</p> : null}
          {label && !container ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">No servings per container on the label. That is only right for a single-serving pack.</p> : null}
          {label && !values.size.trim() ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Add the serving size, such as “1 cookie” or “2/3 cup”.</p> : null}
          {Object.keys(typed).length && !manual ? <p className="rounded-lg bg-surface px-3 py-2 text-text-secondary">Typed by you: {Object.keys(typed).map((key) => NUTRIENTS[key].label.toLowerCase()).join(', ')}.</p> : null}
          {off.length ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900 [overflow-wrap:anywhere]">Left out of these numbers: {joined(off)}.</p> : null}
        </div>
        <CheckField label="I checked the foods, the weights and the serving size" checked={values.confirmed} onChange={(confirmed) => onChange({ ...values, confirmed })} />
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_5.5rem] gap-3">
              <SelectField label="Print on" value={sheet.id} onChange={(sheetId) => { onChange({ ...values, sheetId }); setCopies(''); }} options={sheets.map((item) => [item.id, item.label])} />
              <Field label="Labels" type="numeric" value={copies} placeholder={String(sheet.perPage[layout])} onChange={setCopies} error={numberError(copies, { optional: true, allowZero: false, max: 300 })} />
            </div>
            <RulesNotice country={country} nutrition />
            <div className="mt-4 flex flex-wrap gap-2">
              <PrintButton build={() => nutritionSheetHtml(label, { layout, sheetId: sheet.id, copies: count, name, paper })} title={`${name || 'Recipe'} nutrition label`} event={event} onPrint={onPrint} disabled={!ready}>Print or save as PDF</PrintButton>
              {blank ? <PrintButton quiet build={() => nutritionSheetHtml(null, { layout, sheetId: sheet.id, paper })} title="Blank nutrition labels" event={event}>Print blank template</PrintButton> : null}
            </div>
        {label && !ready ? <p className="mt-2 text-xs font-semibold text-text-secondary">To print: {todo.join('; ')}.</p> : null}
        {status}
        <p className="mt-3 text-xs leading-relaxed text-text-secondary">In the print window set the scale to 100%, or the type can end up smaller than the rule allows.</p>
        <div className="mt-3 border-t border-border pt-3"><OfficialLinks /></div>
      </div>
    </div>
  );
}
