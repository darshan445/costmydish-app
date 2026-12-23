'use client';

import { useState } from 'react';
import { CheckField, Choice, Field, PrintButton, Row, ToolGrid, ToolShell, useExamplePrice, useToolTracking } from '@/components/ToolKit';
import { getCurrency } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { BARS, drinkPlan, wineText } from '@/lib/party-drinks';
import { esc, printDocument } from '@/lib/print-doc';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

const optional = { optional: true };
const positive = { allowZero: false };
const share = { optional: true, max: 100 };

export function PartyDrinksCalculator() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed, event } = useToolTracking('wedding-alcohol', 'Wedding alcohol calculator');
  const [guests, setGuests] = useState('100');
  const [drinkers, setDrinkers] = useState('80');
  const [hours, setHours] = useState('5');
  const [bar, setBar] = useState('full');
  const [split, setSplit] = useState({ wine: '50', beer: '20', spirits: '30' });
  const [toast, setToast] = useState(true);
  const [spare, setSpare] = useState(false);
  const [wine, setWine] = useExamplePrice('14', code);
  const [beer, setBeer] = useExamplePrice('19', code);
  const [spirits, setSpirits] = useExamplePrice('22', code);
  const [bubbly, setBubbly] = useExamplePrice('15', code);
  const [soft, setSoft] = useExamplePrice('0.75', code);

  const shares = { wine: readNumber(split.wine, share) ?? 0, beer: readNumber(split.beer, share) ?? 0, spirits: bar === 'full' ? readNumber(split.spirits, share) ?? 0 : 0 };
  const shareTotal = shares.wine + shares.beer + shares.spirits;
  const all = readNumber(guests, positive);
  const drinking = readNumber(drinkers, optional) ?? 0;
  const plan = drinkPlan({
    guests: all, drinkers: drinking, hours: readNumber(hours, positive), spare, split: shares, toast,
    prices: { wine: readNumber(wine, optional), beerCase: readNumber(beer, optional), spirits: readNumber(spirits, optional), toast: readNumber(bubbly, optional), soft: readNumber(soft, optional) },
  });

  function pickBar(id) {
    setBar(id);
    const { wine: w, beer: b, spirits: s } = BARS[id];
    setSplit({ wine: String(w), beer: String(b), spirits: String(s) });
  }

  const lines = plan ? [
    ['Drinks to plan for', String(plan.drinks)],
    ['Wine', wineText(plan.wineCases, plan.wine)],
    ['Beer', `${plan.beer} bottles (${plan.beerCases} ${plan.beerCases === 1 ? 'case' : 'cases'})`],
    bar === 'full' && ['Spirits', `${plan.spirits} ${plan.spirits === 1 ? 'bottle' : 'bottles'}`],
    toast && ['Sparkling wine for the toast', `${plan.bubbly} ${plan.bubbly === 1 ? 'bottle' : 'bottles'}`],
    toast && plan.zeroBubbly > 0 && ['Alcohol-free bubbly', `${plan.zeroBubbly} ${plan.zeroBubbly === 1 ? 'bottle' : 'bottles'}`],
    ['Soft drinks', `${plan.soft} glasses or cans`],
    ['Water', `${plan.waterLitres} liters (${Math.ceil(plan.waterLitres / 3.785)} gal)`],
    ['Cost', formatMoney(plan.cost, symbol)],
    ['Cost per guest', formatMoney(plan.cost / all, symbol)],
  ].filter(Boolean) : [];

  function build() {
    return printDocument({
      title: 'Drinks shopping list',
      body: `<h1>Drinks shopping list</h1><p>${esc(guests)} guests, ${esc(drinkers)} drinking alcohol, ${esc(hours)} hours.</p><table><tbody>${lines.map(([label, value]) => `<tr><td>${esc(label)}</td><td class="num"><b>${esc(value)}</b></td></tr>`).join('')}</tbody></table><p class="muted">Wine and spirits in 750 ml bottles, beer in 12 oz bottles. Not included: mixers, ice, garnish, glasses, bartender. costmydish.com</p>`,
    });
  }

  return (
    <ToolShell title="Drinks for your guests" currency onUse={markUsed}>
      <ToolGrid
        result={plan ? (
          <>
            {lines.map(([label, value]) => <Row key={label} label={label} value={value} strong={label === 'Cost'} tone={label === 'Cost' ? 'good' : undefined} />)}
            <p className="mb-4 mt-3 text-xs leading-relaxed text-text-secondary">Mixers, ice, garnish and the bartender are not included. This is an amount to buy, not a target to drink: keep water and food out all evening and plan rides home.</p>
            <PrintButton build={build} title="Drinks shopping list" event={event}>Print the shopping list</PrintButton>
          </>
        ) : (
          <p className="text-sm text-text-secondary">
            {all != null && drinking > all ? 'More people drinking than guests. Check the two numbers.' : Math.abs(shareTotal - 100) > 0.01 ? `Wine, beer and spirits add up to ${shareTotal}%. Make them 100%.` : 'Enter the guests and hours.'}
          </p>
        )}
      >
        <div className="space-y-5">
          <div className="grid gap-3 @md/calc:grid-cols-3">
            <Field label="All guests" type="numeric" value={guests} onChange={setGuests} error={numberError(guests, positive)} />
            <Field label="Guests who drink alcohol" type="numeric" value={drinkers} onChange={setDrinkers} error={numberError(drinkers, optional)} hint="Leave out children and drivers" />
            <Field label="Hours of service" value={hours} onChange={setHours} error={numberError(hours, positive)} />
          </div>
          <Choice legend="Bar" name="bar-type" value={bar} onChange={pickBar} options={Object.entries(BARS).map(([id, item]) => [id, item.label])} />
          <div className="grid grid-cols-3 gap-3">
            <Field label="Wine" suffix="%" value={split.wine} onChange={(value) => setSplit({ ...split, wine: value })} error={numberError(split.wine, share)} />
            <Field label="Beer" suffix="%" value={split.beer} onChange={(value) => setSplit({ ...split, beer: value })} error={numberError(split.beer, share)} />
            {bar === 'full' ? <Field label="Spirits" suffix="%" value={split.spirits} onChange={(value) => setSplit({ ...split, spirits: value })} error={numberError(split.spirits, share)} /> : null}
          </div>
          <div>
            <CheckField label="A glass of bubbly for the toast" checked={toast} onChange={setToast} />
            <CheckField label="Add one spare drink per guest" checked={spare} onChange={setSpare} hint="America’s Test Kitchen adds this so you don’t run out" />
          </div>
          <details className="group rounded-xl border border-border bg-surface p-3">
            <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between text-sm font-bold text-text [&::-webkit-details-marker]:hidden">Change the prices<span aria-hidden="true" className="text-primary transition group-open:rotate-45">+</span></summary>
            <div className="mt-3 grid gap-3 @md/calc:grid-cols-2">
              <Field label="Wine, 750 ml" prefix={symbol} value={wine} onChange={setWine} error={numberError(wine, optional)} />
              <Field label="Beer, case of 24" prefix={symbol} value={beer} onChange={setBeer} error={numberError(beer, optional)} />
              <Field label="Spirits, 750 ml" prefix={symbol} value={spirits} onChange={setSpirits} error={numberError(spirits, optional)} />
              <Field label="Bubbly, 750 ml" prefix={symbol} value={bubbly} onChange={setBubbly} error={numberError(bubbly, optional)} />
              <Field label="Soft drink, each" prefix={symbol} value={soft} onChange={setSoft} error={numberError(soft, optional)} />
            </div>
          </details>
        </div>
      </ToolGrid>
    </ToolShell>
  );
}
