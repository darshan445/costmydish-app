'use client';

import { useState } from 'react';
import { PublicSaveDish } from '@/components/PublicSaveDish';
import { addButton, Choice, CopyButton, Field, PrintButton, Row, SelectField, ToolGrid, ToolShell, useToolTracking } from '@/components/ToolKit';
import { getCurrency, localPriceText } from '@/lib/currency';
import { convertYeast, doughForSize, doughRecipe, gramsText, STYLES, THICKNESS, YEAST_TYPES } from '@/lib/dough';
import { formatMoney, ingredientLineCost } from '@/lib/food-cost';
import { esc, printDocument } from '@/lib/print-doc';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

// Example pack prices in US dollars, shown in the visitor's currency until typed over
const PACKS = {
  flour: { example: '5.50', qty: '5', unit: 'lb' },
  salt: { example: '1.50', qty: '26', unit: 'oz' },
  oil: { example: '9', qty: '16.9', unit: 'fl_oz' },
  sugar: { example: '3.60', qty: '4', unit: 'lb' },
  yeast: { example: '6', qty: '4', unit: 'oz' },
};
const PACK_UNITS = [['g', 'g'], ['kg', 'kg'], ['oz', 'oz'], ['lb', 'lb']];
const OIL_UNITS = [['fl_oz', 'fl oz'], ['ml', 'ml'], ['l', 'L']];
// Olive oil weighs about 0.91 g per ml
const OIL_DENSITY = 0.91;
const NAMES = { flour: 'Flour', water: 'Water', starter: 'Sourdough starter', salt: 'Salt', oil: 'Oil', sugar: 'Sugar', yeast: 'Yeast' };
const percent = { optional: true, max: 200 };
const positive = { allowZero: false };

export function PizzaDoughCalculator() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed, event } = useToolTracking('pizza-dough', 'Pizza dough calculator');
  const [styleId, setStyleId] = useState('newYork');
  const [dough, setDough] = useState(STYLES.newYork);
  const [balls, setBalls] = useState('4');
  const [sizeBy, setSizeBy] = useState('weight');
  const [thickness, setThickness] = useState('1.87');
  const [starterHydration, setStarterHydration] = useState('100');
  const [extra, setExtra] = useState('0');
  const [showCosts, setShowCosts] = useState(false);
  const [packs, setPacks] = useState({});
  const set = (field) => (value) => setDough((current) => ({ ...current, [field]: value }));
  const sourdough = styleId.startsWith('sourdough');

  const inches = readNumber(dough.size, positive);
  const ballWeight = sizeBy === 'weight' ? readNumber(dough.ball, positive) : inches && doughForSize(inches, Number(thickness));
  const count = readNumber(balls, { allowZero: false, max: 10000 });
  const read = (field) => readNumber(dough[field], percent) ?? 0;
  const invalid = ['hydration', 'salt', 'oil', 'sugar', 'yeast', 'starter'].some((field) => numberError(dough[field], percent));
  const recipe = invalid ? null : doughRecipe({
    balls: count,
    ballWeight,
    hydration: readNumber(dough.hydration, percent),
    salt: read('salt'),
    oil: read('oil'),
    sugar: read('sugar'),
    yeast: read('yeast'),
    starter: read('starter'),
    starterHydration: readNumber(starterHydration, positive),
    extra: readNumber(extra, percent) ?? 0,
  });

  const yeastName = `Yeast (${YEAST_TYPES.find(([id]) => id === dough.yeastType)[1].toLowerCase()})`;
  const label = (key) => (key === 'yeast' ? yeastName : NAMES[key]);
  const lines = recipe ? Object.keys(NAMES).filter((key) => recipe[key] > 0).map((key) => ({ key, name: label(key), grams: recipe[key], percent: (recipe[key] / recipe.flourTotal) * 100 })) : [];

  const packOf = (key) => ({ ...PACKS[key], price: localPriceText(PACKS[key].example, code), ...packs[key] });
  const setPack = (key, field, value) => setPacks({ ...packs, [key]: { ...packs[key], [field]: value } });
  // The starter costs the flour in it; water is counted as free
  const gramsUsed = (key) => (key === 'flour' ? recipe.flourTotal : recipe[key]);
  const ingredients = recipe
    ? Object.keys(PACKS).filter((key) => gramsUsed(key) > 0).map((key) => {
      const pack = packOf(key);
      return {
        key,
        name: label(key),
        buyPrice: pack.price,
        buyQty: pack.qty,
        buyUnit: pack.unit,
        useQty: String(Number((key === 'oil' ? gramsUsed(key) / OIL_DENSITY : gramsUsed(key)).toFixed(2))),
        useUnit: key === 'oil' ? 'ml' : 'g',
        wastePercent: '',
      };
    })
    : [];
  const costs = ingredients.map((row) => ingredientLineCost(row).cost);
  const priced = costs.filter((cost) => cost != null).length;
  const total = costs.reduce((sum, cost) => sum + (cost ?? 0), 0);

  const heading = `${STYLES[styleId]?.label ?? 'Dough'}: ${count ?? ''} × ${ballWeight ? gramsText(ballWeight) : ''}`;
  const text = () => [heading, '', ...lines.map((line) => `${line.name}: ${gramsText(line.grams)} (${Number(line.percent.toFixed(2))}%)`)].join('\n');
  const printable = () => printDocument({
    title: heading,
    body: `<h1>${esc(heading)}</h1><table><thead><tr><th>Ingredient</th><th class="num">Weight</th><th class="num">% of flour</th></tr></thead><tbody>${lines.map((line) => `<tr><td>${esc(line.name)}</td><td class="num">${esc(gramsText(line.grams))}</td><td class="num">${Number(line.percent.toFixed(2))}%</td></tr>`).join('')}</tbody></table>${showCosts && priced ? `<p>Ingredient cost per piece: <b>${esc(formatMoney(total / count, symbol))}</b></p>` : ''}`,
  });

  return (
    <ToolShell title="Dough recipe by weight" currency={showCosts} onUse={markUsed}>
      <ToolGrid
        result={(
          <>
            <h3 className="text-lg font-bold text-text">{heading}</h3>
            {recipe ? (
              <>
                <div className="mt-2">
                  {lines.map((line) => <Row key={line.key} label={`${line.name} · ${Number(line.percent.toFixed(2))}%`} value={gramsText(line.grams)} />)}
                  <Row label="Total dough" value={gramsText(recipe.total)} strong />
                </div>
                {recipe.starter > 0 ? <p className="mt-2 text-xs text-text-secondary">The starter adds {gramsText(recipe.starterFlour)} flour and {gramsText(recipe.starterWater)} water, already taken off above. Total flour {gramsText(recipe.flourTotal)}.</p> : null}
                {recipe.yeast > 0 && recipe.yeast < 1 ? <p className="mt-2 text-xs text-text-secondary">Less than 1 g of yeast needs a pocket scale. Or make a bigger batch.</p> : null}
                {showCosts ? <Row label="Cost per piece" value={priced ? formatMoney(total / count, symbol) : '—'} strong tone="good" /> : null}
                {showCosts ? <Row label="Cost of the batch" value={priced ? formatMoney(total, symbol) : '—'} /> : null}
                {showCosts && priced < ingredients.length ? <p className="text-xs text-text-secondary">{priced} of {ingredients.length} ingredients priced. The rest are not in this cost.</p> : null}
                <div className="mt-4 flex flex-wrap items-start gap-2">
                  <CopyButton text={text} event={event}>Copy</CopyButton>
                  <PrintButton build={printable} title={heading} event={event} />
                </div>
              </>
            ) : <p className="mt-2 text-sm text-text-secondary">Check the numbers: enter pieces, weight and hydration. A starter can’t hold more flour or water than the whole dough.</p>}
            {showCosts && recipe ? (
              <PublicSaveDish
                canSave={priced === ingredients.length && Number.isInteger(count)}
                currencyCode={code}
                dish={{
                  name: `${STYLES[styleId]?.label ?? ''} dough`.trim(),
                  yieldQty: Number.isInteger(count) ? String(count) : '',
                  yieldUnit: 'piece',
                  targetPercent: '30',
                  sellingPrice: '',
                  ingredients: ingredients.map(({ key, ...row }) => ({ ...row, name: row.name || key })),
                }}
              />
            ) : null}
          </>
        )}
      >
        <div className="space-y-5">
          <Choice legend="Start from a style" name="dough-style" value={styleId} onChange={(id) => { setStyleId(id); setDough(STYLES[id]); }} options={Object.entries(STYLES).map(([id, style]) => [id, style.label])} />
          <Choice legend="Set the size by" name="dough-size" value={sizeBy} onChange={setSizeBy} options={[['weight', 'Dough weight'], ['size', 'Round pizza size']]} />
          <div className="grid gap-4 @md/calc:grid-cols-2">
            <Field label="Dough balls or loaves" value={balls} onChange={setBalls} error={numberError(balls, { allowZero: false, max: 10000 })} />
            {sizeBy === 'weight' ? (
              <Field label="Weight of each" suffix="g" value={dough.ball} onChange={set('ball')} error={numberError(dough.ball, positive)} />
            ) : (
              <>
                <Field label="Pizza size" suffix="in" value={dough.size} onChange={set('size')} error={numberError(dough.size, positive)} />
                <SelectField label="Crust" value={thickness} onChange={setThickness} options={THICKNESS} hint={ballWeight ? `${gramsText(ballWeight)} of dough each` : undefined} />
              </>
            )}
          </div>
          {sourdough ? (
            <fieldset className="rounded-xl border border-primary/20 bg-primary/5 p-3">
              <legend className="px-1 text-sm font-bold text-text">Your sourdough starter</legend>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Starter, % of flour" suffix="%" value={dough.starter} onChange={set('starter')} error={numberError(dough.starter, percent)} hint={recipe ? `${gramsText(recipe.starter)} of starter` : undefined} />
                <Field label="Starter hydration" suffix="%" value={starterHydration} onChange={setStarterHydration} error={numberError(starterHydration, positive)} hint="100 = equal flour and water" />
              </div>
            </fieldset>
          ) : null}
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-text">Baker’s percentages (% of flour)</legend>
            <div className="grid grid-cols-2 gap-3 @md/calc:grid-cols-3">
              <Field label="Water (hydration)" suffix="%" value={dough.hydration} onChange={set('hydration')} error={numberError(dough.hydration, { max: 200 })} />
              <Field label="Salt" suffix="%" value={dough.salt} onChange={set('salt')} error={numberError(dough.salt, percent)} />
              <Field label="Oil" suffix="%" value={dough.oil} onChange={set('oil')} error={numberError(dough.oil, percent)} />
              <Field label="Sugar" suffix="%" value={dough.sugar} onChange={set('sugar')} error={numberError(dough.sugar, percent)} />
              <Field label="Yeast" suffix="%" value={dough.yeast} onChange={set('yeast')} error={numberError(dough.yeast, percent)} />
              <SelectField
                label="Yeast type"
                value={dough.yeastType}
                options={YEAST_TYPES}
                onChange={(type) => setDough((current) => {
                  const amount = readNumber(current.yeast, percent);
                  return { ...current, yeastType: type, yeast: amount == null ? current.yeast : String(Number(convertYeast(amount, current.yeastType, type).toFixed(3))) };
                })}
              />
              {sourdough ? null : <Field label="Sourdough starter" suffix="%" value={dough.starter} onChange={set('starter')} error={numberError(dough.starter, percent)} />}
              {sourdough ? null : <Field label="Starter hydration" suffix="%" value={starterHydration} onChange={setStarterHydration} error={numberError(starterHydration, positive)} hint="100 = equal flour and water" />}
              <Field label="Extra for the bowl" suffix="%" value={extra} onChange={setExtra} error={numberError(extra, percent)} />
            </div>
          </fieldset>
          {showCosts ? (
            <fieldset className="space-y-3">
              <legend className="text-sm font-bold text-text">What you paid (example prices: type yours)</legend>
              {ingredients.map((row, index) => (
                <div key={row.key} className="rounded-xl border border-border bg-surface p-3">
                  <p className="mb-2 flex justify-between text-sm font-semibold text-text"><span>{row.name}</span><span>{costs[index] == null ? '—' : formatMoney(costs[index], symbol)}</span></p>
                  <div className="grid grid-cols-3 gap-2">
                    <Field label="Price paid" prefix={symbol} value={row.buyPrice} onChange={(value) => setPack(row.key, 'price', value)} error={numberError(row.buyPrice, { optional: true })} />
                    <Field label="Pack size" value={row.buyQty} onChange={(value) => setPack(row.key, 'qty', value)} error={numberError(row.buyQty, positive)} />
                    <SelectField label="Unit" value={row.buyUnit} onChange={(value) => setPack(row.key, 'unit', value)} options={row.key === 'oil' ? OIL_UNITS : PACK_UNITS} />
                  </div>
                </div>
              ))}
            </fieldset>
          ) : <button type="button" className={addButton} onClick={() => { markUsed(); setShowCosts(true); }}>+ Add prices for the cost per dough ball</button>}
        </div>
      </ToolGrid>
    </ToolShell>
  );
}
