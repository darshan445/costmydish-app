'use client';

import { useState } from 'react';
import { PublicSaveDish } from '@/components/PublicSaveDish';
import {
  addButton, Choice, CopyButton, Field, PrintButton, RemoveButton, Row, SelectField, TextArea, ToolShell, nextId, useToolTracking,
} from '@/components/ToolKit';
import { getCurrency } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { esc, printDocument } from '@/lib/print-doc';
import { buyUnitOptions, costingRow, parseRecipe, scaleRecipe, scaledLineCost, servingsFactor } from '@/lib/recipe-scale';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

const EXAMPLE = `2 1/4 cups all-purpose flour
1 tsp baking soda
1/2 tsp salt
1 cup butter, softened
3/4 cup granulated sugar
3/4 cup brown sugar
2 large eggs
2 cups chocolate chips`;

const MULTIPLIERS = [['0.5', '½×'], ['1', '1×'], ['2', '2×'], ['3', '3×'], ['custom', 'Custom']];
const ROW_UNITS = [['', 'no unit'], ['g', 'g'], ['kg', 'kg'], ['oz', 'oz'], ['lb', 'lb'], ['tsp', 'tsp'], ['tbsp', 'tbsp'], ['cup', 'cup'], ['fl oz', 'fl oz'], ['ml', 'ml'], ['l', 'L'], ['pint', 'pint'], ['quart', 'quart'], ['gallon', 'gallon']];
const emptyRow = () => ({ id: nextId('ingredient'), amount: '', unit: '', name: '' });
const STARTER_ROWS = [{ id: 'start-1', amount: '', unit: '', name: '' }, { id: 'start-2', amount: '', unit: '', name: '' }, { id: 'start-3', amount: '', unit: '', name: '' }];

const FLAGS = {
  none: 'No amount found, so this line is unchanged',
  check: 'Check this line: a number in it was not scaled',
};

export function RecipeConverter() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed, event } = useToolTracking('recipe-converter', 'Recipe converter');
  const [name, setName] = useState('Chocolate chip cookies');
  const [entry, setEntry] = useState('paste');
  const [text, setText] = useState(EXAMPLE);
  const [rows, setRows] = useState(STARTER_ROWS);
  const [mode, setMode] = useState('servings');
  const [from, setFrom] = useState('24');
  const [to, setTo] = useState('60');
  const [multiplier, setMultiplier] = useState('2');
  const [custom, setCustom] = useState('1.5');
  const [showCosts, setShowCosts] = useState(false);
  const [prices, setPrices] = useState({});

  const amountRule = { allowZero: false, max: 100000 };
  const makes = readNumber(from, amountRule);
  const wanted = readNumber(to, amountRule);
  const factor = mode === 'servings' ? servingsFactor(makes, wanted) : readNumber(multiplier === 'custom' ? custom : multiplier, { allowZero: false, max: 1000 });
  const source = entry === 'paste' ? text : rows.filter((row) => row.name.trim() || row.amount.trim()).map((row) => `${row.amount} ${row.unit} ${row.name}`.trim()).join('\n');
  const parsed = parseRecipe(source);
  const lines = factor ? scaleRecipe(parsed, factor) : [];
  const flagged = lines.filter((line) => FLAGS[line.status]);
  const servings = mode === 'servings' ? wanted : makes && factor ? makes * factor : null;
  const title = name.trim() || 'Scaled recipe';

  const priceKey = (line) => `${line.name.toLowerCase()}|${line.unit ?? 'each'}`;
  const priceOf = (line) => prices[priceKey(line)] ?? { buyPrice: '', buyQty: '1', buyUnit: buyUnitOptions(line)[0].units.at(-1)[0] };
  const setPrice = (line, field, value) => setPrices({ ...prices, [priceKey(line)]: { ...priceOf(line), [field]: value } });
  const costable = lines.filter((line) => line.qty != null && line.name);
  const costs = costable.map((line) => scaledLineCost(line, factor, priceOf(line)).cost);
  const priced = costs.filter((cost) => cost != null).length;
  const total = costs.reduce((sum, cost) => sum + (cost ?? 0), 0);

  const factorText = factor ? `×${Number(factor.toFixed(2))}` : '';
  const servingsText = servings ? `makes ${Number(servings.toFixed(1))}` : '';
  const heading = [title, [servingsText, factorText].filter(Boolean).join(', ')].filter(Boolean).join(' – ');
  const plainText = () => [heading, '', ...lines.map((line) => line.text)].join('\n');
  const printable = () => printDocument({
    title: heading,
    body: `<h1>${esc(title)}</h1><p class="muted">${esc([servingsText, factorText && `original recipe ${factorText}`].filter(Boolean).join(' · '))}</p>
<ul>${lines.map((line) => (line.status === 'heading' ? `</ul><h2>${esc(line.name)}</h2><ul>` : `<li>${esc(line.text)}${line.note ? `<br><span class="muted">${esc(line.note)}</span>` : ''}</li>`)).join('')}</ul>
${priced ? `<p><strong>Ingredient cost: ${esc(formatMoney(total, symbol))}</strong>${servings ? ` · ${esc(formatMoney(total / servings, symbol))} per serving` : ''}${priced < costable.length ? ` (${priced} of ${costable.length} ingredients priced)` : ''}</p>` : ''}
<p class="muted">Baking time, pan size, raising agents and seasoning may need adjusting.</p>`,
    css: 'ul{padding-left:6mm}li{margin:1.5mm 0}',
  });

  return (
    <ToolShell title="Scale your recipe" currency={showCosts} onUse={markUsed}>
      <div className="grid gap-6 @3xl/calc:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <Field label="Recipe name (optional)" type="text" value={name} onChange={setName} />
          <Choice legend="Ingredients" name="recipe-entry" value={entry} onChange={setEntry} options={[['paste', 'Paste a recipe'], ['rows', 'Type them in']]} />
          {entry === 'paste' ? (
            <TextArea label="Ingredient list, one per line" rows={9} value={text} onChange={setText} hint="Fractions, ranges and US or metric units all work: 1½ cups, 2-3 cloves, 250 g." />
          ) : (
            <div className="space-y-3">
              {rows.map((row, index) => {
                const update = (field) => (value) => setRows(rows.map((item) => (item.id === row.id ? { ...item, [field]: value } : item)));
                return (
                  <div key={row.id} className="grid grid-cols-[4.5rem_5.5rem_minmax(0,1fr)_auto] items-end gap-2">
                    <Field label="Amount" type="text" value={row.amount} onChange={update('amount')} placeholder="1 1/2" />
                    <SelectField label="Unit" value={row.unit} onChange={update('unit')} options={ROW_UNITS} />
                    <Field label="Ingredient" type="text" value={row.name} onChange={update('name')} placeholder="flour" />
                    <RemoveButton label={`Remove ingredient ${index + 1}`} onClick={() => setRows(rows.length > 1 ? rows.filter((item) => item.id !== row.id) : [emptyRow()])} />
                  </div>
                );
              })}
              <button type="button" className={addButton} onClick={() => setRows([...rows, emptyRow()])}>+ Add ingredient</button>
            </div>
          )}
          <Choice legend="Scale by" name="recipe-scale" value={mode} onChange={setMode} options={[['servings', 'Servings'], ['multiplier', 'Multiplier']]} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Recipe makes" value={from} onChange={setFrom} error={mode === 'servings' ? numberError(from, amountRule) : numberError(from, { ...amountRule, optional: true })} />
            {mode === 'servings' ? <Field label="I want" value={to} onChange={setTo} error={numberError(to, amountRule)} /> : null}
          </div>
          {mode === 'multiplier' ? (
            <>
              <Choice legend="Multiply every amount by" name="recipe-multiplier" value={multiplier} onChange={setMultiplier} options={MULTIPLIERS} />
              {multiplier === 'custom' ? <Field label="Custom multiplier" value={custom} onChange={setCustom} error={numberError(custom, { allowZero: false, max: 1000 })} /> : null}
            </>
          ) : null}
        </div>

        <div className="min-w-0 self-start rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div aria-live="polite">
            <h3 className="text-lg font-bold text-text">{title}</h3>
            <p className="text-sm text-text-secondary">{factor ? [servingsText, `every amount ${factorText}`].filter(Boolean).join(' · ') : 'Enter the servings to see the new amounts.'}</p>
            <ul className="mt-3 divide-y divide-border/70">
              {lines.map((line, index) => (
                <li key={`${index}-${line.raw}`} className={`py-2.5 text-sm ${line.status === 'heading' ? 'font-bold text-text' : 'text-text'}`}>
                  {line.amount ? <strong>{line.about ? 'about ' : ''}{line.amount}</strong> : null} {line.name}
                  {FLAGS[line.status] ? <span className="mt-0.5 block text-xs font-semibold text-amber-700">⚠ {FLAGS[line.status]}</span> : null}
                  {line.note ? <span className="mt-0.5 block text-xs text-text-secondary">{line.note}</span> : null}
                </li>
              ))}
            </ul>
            {factor && lines.length === 0 ? <p className="mt-3 text-sm text-text-secondary">Add at least one ingredient.</p> : null}
            {flagged.length ? <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{flagged.length === 1 ? '1 line needs' : `${flagged.length} lines need`} a quick look. Nothing was left out.</p> : null}
          </div>
          {lines.length ? (
            <div className="mt-5 flex flex-wrap items-start gap-2">
              <CopyButton text={plainText} event={event}>Copy recipe</CopyButton>
              <PrintButton build={printable} title={heading} event={event} />
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-6 border-t border-border pt-5">
        {showCosts ? (
          <div className="grid gap-6 @4xl/calc:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-text">What did you pay?</h3>
              <p className="mt-1 text-sm text-text-secondary">Enter the pack price and size. Leave out anything you don’t want to cost.</p>
              <ul className="mt-4 space-y-4">
                {costable.map((line, index) => {
                  const price = priceOf(line);
                  return (
                    <li key={`${index}-${priceKey(line)}`} className="rounded-xl border border-border bg-surface p-3">
                      <p className="mb-2 flex justify-between gap-3 text-sm font-semibold text-text"><span>{line.text}</span><span>{costs[index] == null ? '—' : formatMoney(costs[index], symbol)}</span></p>
                      <div className="grid grid-cols-3 gap-2">
                        <Field label="Price paid" prefix={symbol} value={price.buyPrice} onChange={(value) => setPrice(line, 'buyPrice', value)} error={numberError(price.buyPrice, { optional: true })} />
                        <Field label="Pack size" value={price.buyQty} onChange={(value) => setPrice(line, 'buyQty', value)} error={numberError(price.buyQty, { allowZero: false })} />
                        <SelectField label="Pack unit" value={price.buyUnit} onChange={(value) => setPrice(line, 'buyUnit', value)} options={buyUnitOptions(line)} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="self-start rounded-2xl border border-border bg-surface p-5 shadow-sm">
              <div aria-live="polite">
                <Row label="Cost of this batch" value={priced ? formatMoney(total, symbol) : '—'} strong />
                <Row label="Cost per serving" value={priced && servings ? formatMoney(total / servings, symbol) : '—'} strong />
                <Row label="Original recipe" value={priced && factor ? formatMoney(total / factor, symbol) : '—'} />
                <p className="mt-3 text-xs text-text-secondary">{priced} of {costable.length} ingredients priced.{priced && priced < costable.length ? ' The rest are not in this total.' : ''}</p>
              </div>
              <PublicSaveDish
                canSave={Boolean(name.trim() && priced === costable.length && priced > 0 && servings >= 1 && Number.isInteger(servings))}
                currencyCode={code}
                dish={{
                  name,
                  yieldQty: servings && Number.isInteger(servings) ? String(servings) : '',
                  yieldUnit: 'serving',
                  targetPercent: '30',
                  sellingPrice: '',
                  ingredients: costable.map((line) => costingRow(line, factor, priceOf(line))),
                }}
              />
            </div>
          </div>
        ) : (
          <button type="button" className={addButton} onClick={() => { markUsed(); setShowCosts(true); }}>+ Add prices to see the new batch cost</button>
        )}
      </div>
    </ToolShell>
  );
}
