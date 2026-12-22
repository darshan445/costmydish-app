'use client';

import { useState } from 'react';
import { PublicSaveDish } from '@/components/PublicSaveDish';
import { Choice, Field, PrintButton, Row, SelectField, ToolGrid, ToolShell, useToolTracking } from '@/components/ToolKit';
import { getCurrency, localPriceText } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { buyPounds, cupsText, kilosText, PORTION_FOODS, portionKind, portionPlan, portionRole, poundsText } from '@/lib/portions';
import { esc, printDocument } from '@/lib/print-doc';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

const LB_KG = 0.45359237;
const optional = { optional: true };
const positive = { allowZero: false };

/** One calculator for rice, pasta, meat, brisket and pulled pork. food: a key of PORTION_FOODS. */
export function PortionCalculator({ food, title }) {
  const set = PORTION_FOODS[food];
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed, event } = useToolTracking(`portion-${food}`, title);
  const [adults, setAdults] = useState('25');
  const [children, setChildren] = useState('');
  const [roleId, setRoleId] = useState(set.roles[1].id);
  const [amount, setAmount] = useState(String(set.roles[1].amount));
  const [kindId, setKindId] = useState(set.kinds[0].id);
  const [extra, setExtra] = useState('');
  const [metric, setMetric] = useState('lb');
  const [pack, setPack] = useState(set.pack ? String(set.pack.size) : '');
  const [typedPrice, setTypedPrice] = useState(null);

  const kind = portionKind(food, kindId);
  const role = portionRole(food, roleId);
  // Example prices are per pound; in kilo mode the same price is shown per kg until it is typed over
  const usd = Number(kind.price ?? set.price) / (metric === 'kg' ? LB_KG : 1);
  const priceText = typedPrice ?? localPriceText(usd.toFixed(2), code);
  const price = readNumber(priceText, optional);
  const plan = portionPlan({
    food, kindId,
    amount: readNumber(amount, positive),
    adults: numberError(adults, optional) ? null : readNumber(adults, optional) ?? 0,
    children: numberError(children, optional) ? null : readNumber(children, optional) ?? 0,
    extra: readNumber(extra, optional) ?? 0,
    packSize: set.pack ? readNumber(pack, positive) : null,
  });
  const weight = (pounds) => (metric === 'kg' ? kilosText(pounds) : poundsText(pounds));
  const bought = plan ? (metric === 'kg' ? Math.ceil(plan.kilos * 10 - 1e-6) / 10 : buyPounds(plan.pounds)) : null;
  const cost = plan && price != null ? bought * price : null;
  const people = (readNumber(adults, optional) ?? 0) + (readNumber(children, optional) ?? 0);
  const raw = set.measure === 'cookedOz';
  const buns = role.buns && plan ? Math.ceil(plan.eaters * (1 + (readNumber(extra, optional) ?? 0) / 100) - 1e-9) : null;

  const lines = plan ? [
    [raw ? `Raw ${set.rawNoun ?? set.noun} to buy` : `Dry ${set.noun} to buy`, weight(plan.pounds)],
    plan.dryCups != null && ['In dry cups', cupsText(plan.dryCups)],
    plan.cookedCups != null && [`Cooked ${set.noun}`, `about ${cupsText(plan.cookedCups)}`],
    plan.cookedPounds != null && ['Cooked and ready to serve', weight(plan.cookedPounds)],
    plan.packs != null && [`${set.pack.name[0].toUpperCase()}${set.pack.name.slice(1)} of ${pack} lb`, String(plan.packs)],
    buns != null && ['Buns, one each', String(buns)],
    cost != null && ['Cost', formatMoney(cost, symbol)],
    cost != null && people > 0 && ['Cost per person', formatMoney(cost / people, symbol)],
  ].filter(Boolean) : [];

  function build() {
    return printDocument({
      title,
      body: `<h1>${esc(set.noun[0].toUpperCase() + set.noun.slice(1))} for ${esc(people)} people</h1><p>${esc(kind.label)}. ${esc(amount)} ${esc(set.unitLabel)} per adult${children ? ', children count as half' : ''}.</p><table><tbody>${lines.map(([label, value]) => `<tr><td>${esc(label)}</td><td class="num"><b>${esc(value)}</b></td></tr>`).join('')}</tbody></table><p class="muted">costmydish.com</p>`,
    });
  }

  function pickRole(id) {
    setRoleId(id);
    setAmount(String(portionRole(food, id).amount));
  }

  return (
    <ToolShell title={title} currency onUse={markUsed}>
      <ToolGrid
        result={plan ? (
          <>
            {lines.map(([label, value], index) => <Row key={label} label={label} value={value} strong={index === 0} tone={index === 0 ? 'good' : undefined} />)}
            <p className="mb-4 mt-3 text-xs leading-relaxed text-text-secondary">
              {raw ? 'Weights are rounded up to what a shop sells. Cooked weight has no bone and no lost fat or water.' : 'Rounded up a little, so the pot is never short.'}
            </p>
            <PrintButton quiet build={build} title={title} event={event}>Print this list</PrintButton>
            <PublicSaveDish
              canSave={cost != null && cost > 0 && Number.isInteger(people)}
              currencyCode={code}
              dish={{
                name: `${food === 'meat' ? kind.short : set.noun[0].toUpperCase() + set.noun.slice(1)} for ${people}`,
                yieldQty: Number.isInteger(people) ? String(people) : '',
                yieldUnit: 'serving',
                targetPercent: '30',
                sellingPrice: '',
                ingredients: [{ name: kind.item ?? kind.short, buyPrice: price == null ? '' : String(price), buyQty: '1', buyUnit: metric, useQty: String(bought), useUnit: metric, wastePercent: '' }],
              }}
            />
          </>
        ) : <p className="text-sm text-text-secondary">Enter how many people are eating and a portion above 0.</p>}
      >
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Adults" type="numeric" value={adults} onChange={setAdults} error={numberError(adults, optional)} />
            <Field label="Children" type="numeric" value={children} onChange={setChildren} placeholder="0" error={numberError(children, optional)} hint="Counted as half" />
          </div>
          <Choice legend="How is it served?" name={`portion-role-${food}`} value={roleId} onChange={pickRole} options={set.roles.map((item) => [item.id, item.label])} />
          <SelectField label={raw ? 'Cut' : 'Type'} value={kindId} onChange={(id) => { setKindId(id); if (kind.price) setTypedPrice(null); }} options={set.kinds.map((item) => [item.id, item.label])} />
          <Choice legend="Weights in" name={`portion-unit-${food}`} value={metric} onChange={(value) => { setMetric(value); setTypedPrice(null); }} options={[['lb', 'Pounds'], ['kg', 'Kilograms']]} />
          <div className="grid gap-3 @md/calc:grid-cols-2">
            <Field label="Portion per adult" suffix={set.unitLabel} value={amount} onChange={setAmount} error={numberError(amount, positive)} />
            <Field label="Extra for second helpings" suffix="%" value={extra} onChange={setExtra} placeholder="0" error={numberError(extra, optional)} />
            <Field label={`Price per ${metric}`} prefix={symbol} value={priceText} onChange={setTypedPrice} error={numberError(priceText, optional)} />
            {set.pack ? <Field label={set.pack.label} suffix="lb" value={pack} onChange={setPack} error={numberError(pack, positive)} /> : null}
          </div>
        </div>
      </ToolGrid>
    </ToolShell>
  );
}
