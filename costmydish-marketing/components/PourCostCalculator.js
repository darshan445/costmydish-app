'use client';

import { useState } from 'react';
import { addButton, Choice, Field, RemoveButton, Row, SelectField, ToolGrid, ToolShell, nextId, useToolTracking } from '@/components/ToolKit';
import { getCurrency, localPriceText } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { BOTTLES, drinkCost, drinkPrice, poursPerBottle } from '@/lib/pour-cost';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

const BUY_UNITS = [['ml', 'ml'], ['l', 'L'], ['fl_oz', 'fl oz'], ['gallon', 'gallon']];
const POUR_UNITS = [['fl_oz', 'fl oz'], ['ml', 'ml'], ['tsp', 'tsp']];
// Example prices are US dollars and follow the visitor's currency until typed over
const MARGARITA = [
  { id: 'mix-1', name: 'Tequila', example: '28', price: null, size: '750', unit: 'ml', pour: '2', pourUnit: 'fl_oz' },
  { id: 'mix-2', name: 'Orange liqueur', example: '24', price: null, size: '750', unit: 'ml', pour: '1', pourUnit: 'fl_oz' },
  { id: 'mix-3', name: 'Lime juice', example: '7', price: null, size: '32', unit: 'fl_oz', pour: '1', pourUnit: 'fl_oz' },
];
const single = (bottle) => [{ id: `bottle-${bottle.id}`, name: bottle.name, example: bottle.price, price: null, size: bottle.size, unit: bottle.unit, pour: bottle.pour, pourUnit: bottle.pourUnit }];
const positive = { allowZero: false };
const wasteRule = { optional: true, below: 100 };

export function PourCostCalculator() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed } = useToolTracking('pour-cost', 'Pour cost calculator');
  const [mode, setMode] = useState('single');
  const [bottleId, setBottleId] = useState('spirit');
  const [pour, setPour] = useState(() => single(BOTTLES[0]));
  const [mix, setMix] = useState(MARGARITA);
  const [waste, setWaste] = useState('5');
  const [garnish, setGarnish] = useState(null);
  const [target, setTarget] = useState('20');
  const [menuPrice, setMenuPrice] = useState('');

  const cocktail = mode === 'cocktail';
  const stored = cocktail ? mix : pour;
  const setRows = cocktail ? setMix : setPour;
  const rows = stored.map((row) => ({ ...row, price: row.price ?? (row.example ? localPriceText(row.example, code) : '') }));
  const wasteText = numberError(waste, wasteRule) ? '' : waste;
  const garnishText = garnish ?? localPriceText('0.15', code);
  const extra = cocktail ? readNumber(garnishText, { optional: true }) ?? 0 : 0;
  const cost = drinkCost(rows, { waste: wasteText, garnish: extra });
  const targetValue = readNumber(target, { allowZero: false, max: 100 });
  const result = drinkPrice(cost.complete ? cost.total : 0, targetValue, readNumber(menuPrice, { optional: true, allowZero: false }));
  const pours = cocktail ? null : poursPerBottle(rows[0], wasteText);

  function pickBottle(id) {
    const bottle = BOTTLES.find((item) => item.id === id);
    setBottleId(id);
    setPour(single(bottle));
    setTarget(bottle.target);
  }

  return (
    <ToolShell title="Cost of a drink" currency onUse={markUsed}>
      <ToolGrid
        result={(
          <>
            <Row label="Cost per drink" value={cost.complete ? formatMoney(cost.total, symbol) : '—'} strong />
            {cocktail ? null : <Row label="Full pours per bottle or keg" value={pours ?? '—'} />}
            <Row label={targetValue ? `Price at ${targetValue}% pour cost` : 'Price at target'} value={result.suggested == null ? '—' : formatMoney(result.suggested, symbol)} strong tone="good" />
            {result.pourCost != null ? (
              <>
                <Row label="Pour cost at your price" value={`${result.pourCost.toFixed(1)}%`} strong tone={targetValue && result.pourCost > targetValue + 0.05 ? 'bad' : 'good'} />
                <Row label={result.profit < 0 ? 'Loss per drink' : 'Left after the pour'} value={formatMoney(Math.abs(result.profit), symbol)} tone={result.profit < 0 ? 'bad' : undefined} />
              </>
            ) : null}
            <p className="mt-3 text-xs leading-relaxed text-text-secondary">{cost.complete ? 'Prices are before sales tax. Staff, rent and glassware come out of what is left.' : 'Fill in the price, size and pour of every bottle.'}</p>
          </>
        )}
      >
        <div className="space-y-5">
          <Choice legend="What are you pouring?" name="pour-mode" value={mode} onChange={setMode} options={[['single', 'One bottle or keg'], ['cocktail', 'Cocktail']]} />
          {cocktail ? null : <Choice legend="Start from" name="pour-bottle" value={bottleId} onChange={pickBottle} options={BOTTLES.map((item) => [item.id, item.label])} />}
          <div className="space-y-3">
            {rows.map((row, index) => {
              const update = (field) => (value) => setRows(stored.map((item) => (item.id === row.id ? { ...item, [field]: value } : item)));
              return (
                <div key={row.id} className="rounded-xl border border-border bg-surface p-3">
                  <div className="flex items-end gap-2">
                    <Field className="min-w-0 flex-1" label={cocktail ? 'Ingredient' : 'Bottle'} type="text" value={row.name} onChange={update('name')} />
                    {cocktail ? <span className="pb-3 text-sm font-bold text-text">{cost.costs[index] == null ? '—' : formatMoney(cost.costs[index], symbol)}</span> : null}
                    {cocktail ? <RemoveButton label={`Remove ${row.name || `ingredient ${index + 1}`}`} onClick={() => setMix(mix.filter((item) => item.id !== row.id))} /> : null}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 @lg/calc:grid-cols-[1fr_1fr_1fr_1fr_1fr]">
                    <Field className="col-span-2 @lg/calc:col-span-1" label="Price paid" prefix={symbol} value={row.price} onChange={update('price')} error={row.price === '' ? null : numberError(row.price, positive)} />
                    <Field label="Size" value={row.size} onChange={update('size')} error={numberError(row.size, positive)} />
                    <SelectField label="Size unit" value={row.unit} onChange={update('unit')} options={BUY_UNITS} />
                    <Field label="Pour" value={row.pour} onChange={update('pour')} error={numberError(row.pour, positive)} />
                    <SelectField label="Pour unit" value={row.pourUnit} onChange={update('pourUnit')} options={POUR_UNITS} />
                  </div>
                </div>
              );
            })}
            {cocktail ? <button type="button" className={addButton} onClick={() => setMix([...mix, { id: nextId('mix'), name: '', example: null, price: '', size: '750', unit: 'ml', pour: '1', pourUnit: 'fl_oz' }])}>+ Add ingredient</button> : null}
          </div>
          <div className="grid gap-3 @md/calc:grid-cols-2">
            <Field label="Waste: spills, foam, over-pouring" suffix="%" value={waste} onChange={setWaste} error={numberError(waste, wasteRule)} />
            {cocktail ? <Field label="Garnish, ice and straw" prefix={symbol} value={garnishText} onChange={setGarnish} error={numberError(garnishText, { optional: true })} /> : null}
            <Field label="Target pour cost" suffix="%" value={target} onChange={setTarget} error={numberError(target, { allowZero: false, max: 100 })} />
            <Field label="Your menu price (optional)" prefix={symbol} value={menuPrice} onChange={setMenuPrice} error={numberError(menuPrice, { optional: true, allowZero: false })} />
          </div>
        </div>
      </ToolGrid>
    </ToolShell>
  );
}
