'use client';

import Link from 'next/link';
import { useState } from 'react';
import { PublicSaveDish } from '@/components/PublicSaveDish';
import { WriteRecipeButton } from '@/components/WriteRecipeButton';
import {
  addButton, Choice, CopyButton, Field, PrintButton, RemoveButton, Row, SelectField, TextArea, ToolShell, nextId, useToolTracking,
} from '@/components/ToolKit';
import { getCurrency } from '@/lib/currency';
import { usedOfLine, usedText } from '@/lib/dish-rows';
import { formatMoney, ingredientLineCost } from '@/lib/food-cost';
import { esc, printDocument } from '@/lib/print-doc';
import { handOffRecipe } from '@/lib/recipe-handoff';
import { buyUnitOptions, convertLines, costingRow, parseRecipe, scaleRecipe, scaledLineCost, servingsFactor } from '@/lib/recipe-scale';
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

const SCALES = [['0.5', '½×'], ['1', '1×'], ['2', '2×'], ['3', '3×'], ['servings', 'By servings'], ['custom', 'Other ×']];
const SYSTEMS = [['', 'As written'], ['metric', 'Grams and ml'], ['us', 'Cups and spoons']];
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
  const [scale, setScale] = useState('servings');
  const [system, setSystem] = useState('');
  const [from, setFrom] = useState('24');
  const [to, setTo] = useState('60');
  const [custom, setCustom] = useState('1.5');
  const [showCosts, setShowCosts] = useState(false);
  const [prices, setPrices] = useState({});

  const amountRule = { allowZero: false, max: 100000 };
  const makes = readNumber(from, amountRule);
  const wanted = readNumber(to, amountRule);
  const factor = scale === 'servings' ? servingsFactor(makes, wanted) : readNumber(scale === 'custom' ? custom : scale, { allowZero: false, max: 1000 });
  const source = entry === 'paste' ? text : rows.filter((row) => row.name.trim() || row.amount.trim()).map((row) => `${row.amount} ${row.unit} ${row.name}`.trim()).join('\n');
  const parsed = parseRecipe(source);
  const scaled = factor ? scaleRecipe(parsed, factor) : [];
  // What is shown can be in other units; costs always come from the amounts as written
  const lines = factor && system ? scaleRecipe(convertLines(parsed, system), factor) : scaled;
  const flagged = lines.filter((line) => FLAGS[line.status]);
  const servings = scale === 'servings' ? wanted : makes && factor ? makes * factor : null;
  const title = name.trim() || 'Scaled recipe';

  /** Notes or a paragraph, as the list this tool scales */
  function fromWritten(recipe) {
    setEntry('paste');
    setText(recipe.lines.map((line) => (line.reason ? line.words : `${usedText(line.quantity, line.unit).replace(/ each$/, '')} ${line.name}`)).join('\n'));
    setName(recipe.name);
    setFrom(recipe.yieldQty);
  }

  const priceKey = (line) => `${line.name.toLowerCase()}|${line.unit ?? 'each'}`;
  const priceOf = (line) => prices[priceKey(line)] ?? { buyPrice: '', buyQty: '1', buyUnit: buyUnitOptions(line)[0].units.at(-1)[0] };
  const setPrice = (line, field, value) => setPrices({ ...prices, [priceKey(line)]: { ...priceOf(line), [field]: value } });
  const costable = scaled.filter((line) => line.qty != null && line.name);
  const costs = costable.map((line) => scaledLineCost(line, factor, priceOf(line)).cost);
  const costIndex = new Map(costable.map((line, index) => [scaled.indexOf(line), index]));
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
<p class="muted">Baking time, pan size, baking powder, yeast and seasoning may need adjusting.</p>`,
    css: 'ul{padding-left:6mm}li{margin:1.5mm 0}',
  });

  // Whole packs for the priced ingredients, plain amounts for the rest
  const toBuy = () => costable.map((line, index) => {
    const price = priceOf(line);
    const packs = costs[index] == null ? null : ingredientLineCost({ ...costingRow(line, factor, price), buyPrice: '1' }).cost;
    const unit = buyUnitOptions(line).flatMap((group) => group.units).find(([value]) => value === price.buyUnit)?.[1] ?? price.buyUnit;
    return { name: line.name, need: lines[scaled.indexOf(line)].amount, buy: packs == null ? '' : `${Math.max(1, Math.ceil(packs - 1e-6))} × ${price.buyQty} ${unit}` };
  });
  const shoppingPrint = () => {
    const items = toBuy();
    const packs = items.some((item) => item.buy);
    return printDocument({
      title: `Shopping list: ${title}`,
      body: `<h1>Shopping list</h1><p class="muted">${esc(heading)}</p><table><thead><tr><th class="box"></th><th>Item</th><th>Need</th>${packs ? '<th>Packs to buy</th>' : ''}</tr></thead><tbody>${items.map((item) => `<tr><td>☐</td><td>${esc(item.name)}</td><td>${esc(item.need)}</td>${packs ? `<td>${esc(item.buy || 'Check the pack')}</td>` : ''}</tr>`).join('')}</tbody></table>`,
      css: '.box{width:9mm}',
    });
  };

  // The scaled amounts as rows for the nutrition calculator. A line without an amount goes along and asks for one there.
  const nutritionRows = () => parsed.filter((line) => line.name && line.status !== 'heading').map((line) => {
    if (line.qty == null) return { name: line.name, amount: '', unit: 'g' };
    const used = usedOfLine(line);
    // "2 cups (240 g) flour" says what it weighs
    const weight = line.also.find((entry) => ['g', 'kg', 'oz', 'lb'].includes(entry.unit));
    const { quantity, unit } = weight ? { quantity: weight.qtyMax ?? weight.qty, unit: weight.unit } : used;
    return { name: used.name, amount: String(Number((quantity * factor).toFixed(3))), unit };
  });

  return (
    <ToolShell title="Scale your recipe" currency={showCosts} onUse={markUsed}>
      <div className="grid gap-6 @3xl/calc:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <Field label="Recipe name (optional)" type="text" value={name} onChange={setName} />
          <Choice legend="Ingredients" name="recipe-entry" value={entry} onChange={setEntry} options={[['paste', 'Paste a recipe'], ['rows', 'Type them in']]} />
          {entry === 'paste' ? (
            <div>
              <TextArea label="Ingredient list, one per line" rows={9} value={text} onChange={setText} hint="Fractions, ranges and US or metric units all work: 1½ cups, 2-3 cloves, 250 g." />
              <WriteRecipeButton onRecipe={fromWritten} className="mt-3">Not a list? Write it any way you like</WriteRecipeButton>
            </div>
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
          <Choice legend="How much do you want to make?" name="recipe-scale" value={scale} onChange={setScale} options={SCALES} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Recipe makes" value={from} onChange={setFrom} error={scale === 'servings' ? numberError(from, amountRule) : numberError(from, { ...amountRule, optional: true })} />
            {scale === 'servings' ? <Field label="I want" value={to} onChange={setTo} error={numberError(to, amountRule)} /> : null}
            {scale === 'custom' ? <Field label="Multiply by" value={custom} onChange={setCustom} error={numberError(custom, { allowZero: false, max: 1000 })} /> : null}
          </div>
          <Choice legend="Show amounts in" name="recipe-units" value={system} onChange={setSystem} options={SYSTEMS} />
        </div>

        <div className="min-w-0 self-start rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <div aria-live="polite">
            <h3 className="text-lg font-bold text-text">{title}</h3>
            <p className="text-sm text-text-secondary">{factor ? [servingsText, `every amount ${factorText}`].filter(Boolean).join(' · ') : 'Enter the servings to see the new amounts.'}</p>
          </div>
          <ul className="mt-3 divide-y divide-border/70">
            {lines.map((line, index) => {
              const at = costIndex.get(index);
              const cost = showCosts && at !== undefined ? costs[at] : null;
              const source = at === undefined ? null : costable[at];
              return (
                <li key={`${index}-${line.raw}`} className={`py-2.5 text-sm ${line.status === 'heading' ? 'font-bold text-text' : 'text-text'}`}>
                  <span className="flex justify-between gap-3">
                    <span>{line.amount ? <strong>{line.about ? 'about ' : ''}{line.amount}</strong> : null} {line.name}</span>
                    {showCosts && source ? <strong className="shrink-0">{cost == null ? '—' : formatMoney(cost, symbol)}</strong> : null}
                  </span>
                  {FLAGS[line.status] ? <span className="mt-0.5 block text-xs font-semibold text-amber-700">⚠ {FLAGS[line.status]}</span> : null}
                  {line.note ? <span className="mt-0.5 block text-xs text-text-secondary">{line.note}</span> : null}
                  {showCosts && source ? (
                    <span className="mt-2 grid grid-cols-3 gap-2">
                      <Field label="Price paid" prefix={symbol} value={priceOf(source).buyPrice} onChange={(value) => setPrice(source, 'buyPrice', value)} error={numberError(priceOf(source).buyPrice, { optional: true })} />
                      <Field label="Pack size" value={priceOf(source).buyQty} onChange={(value) => setPrice(source, 'buyQty', value)} error={numberError(priceOf(source).buyQty, { allowZero: false })} />
                      <SelectField label="Pack unit" value={priceOf(source).buyUnit} onChange={(value) => setPrice(source, 'buyUnit', value)} options={buyUnitOptions(source)} />
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {factor && lines.length === 0 ? <p className="mt-3 text-sm text-text-secondary">Add at least one ingredient.</p> : null}
          {flagged.length ? <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{flagged.length === 1 ? '1 line needs' : `${flagged.length} lines need`} a quick look. Nothing was left out.</p> : null}
          {costable.length ? (
            showCosts ? (
              <div className="mt-3 rounded-xl bg-surface-alt px-4 py-2" aria-live="polite">
                <Row label="Cost of this batch" value={priced ? formatMoney(total, symbol) : '—'} strong />
                <Row label="Cost per serving" value={priced && servings ? formatMoney(total / servings, symbol) : '—'} strong />
                <Row label="Original recipe" value={priced && factor ? formatMoney(total / factor, symbol) : '—'} />
                <p className="py-2 text-xs text-text-secondary">{priced} of {costable.length} ingredients priced.{priced && priced < costable.length ? ' The rest are not in this total.' : ''}</p>
              </div>
            ) : (
              <button type="button" className={`mt-4 w-full ${addButton}`} onClick={() => { markUsed(); setShowCosts(true); }}>+ Add prices to see the cost</button>
            )
          ) : null}
          {lines.length ? (
            <>
              <div className="mt-5 flex flex-wrap items-start gap-2">
                <CopyButton text={plainText} event={event}>Copy recipe</CopyButton>
                <PrintButton quiet build={printable} title={heading} event={event}>Print recipe</PrintButton>
                {costable.length ? <PrintButton quiet build={shoppingPrint} title={`Shopping list: ${title}`} event={event}>Print shopping list</PrintButton> : null}
              </div>
              {costable.length ? (
                <p className="mt-3">
                  <Link
                    href="/recipe-nutrition-calculator"
                    onClick={() => { handOffRecipe({ name: title, rows: nutritionRows(), servings: servings ? String(Number(servings.toFixed(1))) : '' }); event('recipe_to_nutrition'); }}
                    className="text-sm font-semibold text-primary underline"
                  >
                    See calories and macros for this batch
                  </Link>
                </p>
              ) : null}
              {costable.length ? (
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
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </ToolShell>
  );
}
