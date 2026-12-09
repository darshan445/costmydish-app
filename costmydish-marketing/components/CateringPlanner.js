'use client';

import { usePathname } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { CurrencySelect } from '@/components/CurrencySelect';
import { track } from '@/lib/analytics';
import { getCurrency, localPriceText } from '@/lib/currency';
import { formatMoney, roundPriceUp } from '@/lib/food-cost';
import { useCurrencyCode } from '@/lib/use-currency';

/**
 * Catering calculator, quantity + price-per-person mode.
 * Quantities use common catering rules of thumb per guest (cooked weight), with a buffer on top.
 */
const PER_GUEST = {
  mainOne: 170, // g of cooked protein when there is one main (about 6 oz)
  mainEach: 115, // g each when there are two or more mains (about 4 oz)
  side: 115, // g per starch or vegetable side (about 4 oz)
  salad: 40, // g of leaves (about 1.5 oz)
  rolls: 1.5,
  dessert: 1,
  appsBeforeMeal: 5,
  appsOnly: 12,
  drinksFirstHour: 2,
  drinksPerExtraHour: 1,
};

const inputClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15';
const labelClass = 'mb-1 block text-xs font-semibold text-text-secondary';

function num(value, fallback = 0) {
  const n = Number(String(value).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function weight(grams, imperial) {
  if (imperial) {
    const lb = grams / 453.592;
    return lb >= 1 ? `${lb.toFixed(1)} lb` : `${Math.ceil(grams / 28.3495)} oz`;
  }
  return grams >= 1000 ? `${(grams / 1000).toFixed(1)} kg` : `${Math.ceil(grams)} g`;
}

function NumberField({ label, value, onChange, suffix, prefix, hint }) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <span className="flex items-center rounded-lg border border-border bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
        {prefix ? <span className="pl-3 text-sm font-medium text-text">{prefix}</span> : null}
        <input
          inputMode="decimal"
          className="w-full min-w-0 rounded-lg bg-transparent px-3 py-2.5 text-sm text-text outline-none"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {suffix ? <span className="pr-3 text-sm text-text-secondary">{suffix}</span> : null}
      </span>
      {hint ? <span className="mt-1 block text-xs text-text-secondary">{hint}</span> : null}
    </label>
  );
}

export function CateringPlanner() {
  const code = useCurrencyCode();
  const { symbol } = getCurrency(code);
  const imperial = code === 'USD';
  const pathname = usePathname();
  const used = useRef(false);

  const [guests, setGuests] = useState('50');
  const [service, setService] = useState('meal');
  const [mains, setMains] = useState('2');
  const [sides, setSides] = useState('2');
  const [salad, setSalad] = useState(true);
  const [bread, setBread] = useState(true);
  const [dessert, setDessert] = useState(true);
  const [hours, setHours] = useState('3');
  const [buffer, setBuffer] = useState('10');

  const [foodCost, setFoodCost] = useState(null);
  const [target, setTarget] = useState('30');
  const [staff, setStaff] = useState('3');
  const [staffHours, setStaffHours] = useState('6');
  const [staffRate, setStaffRate] = useState(null);
  const [extras, setExtras] = useState(null);
  const foodCostText = foodCost ?? localPriceText('4.50', code);
  const staffRateText = staffRate ?? localPriceText('20', code);
  const extrasText = extras ?? localPriceText('150', code);

  function markUsed() {
    if (used.current) return;
    used.current = true;
    track('calculator_used', { calculator: 'catering-planner', title: 'Catering calculator', page: pathname });
  }

  const plan = useMemo(() => {
    const g = Math.round(num(guests));
    const extra = 1 + num(buffer) / 100;
    const mainCount = Math.min(Math.round(num(mains)), 4);
    const sideCount = Math.min(Math.round(num(sides)), 5);
    const rows = [];
    if (service !== 'apps') {
      if (mainCount > 0) {
        const each = mainCount === 1 ? PER_GUEST.mainOne : PER_GUEST.mainEach;
        rows.push({ item: mainCount === 1 ? 'Main (protein, cooked)' : `Mains (protein, cooked) ×${mainCount}`, per: weight(each, imperial), total: `${weight(each * g * extra, imperial)}${mainCount > 1 ? ' of each' : ''}` });
      }
      if (sideCount > 0) rows.push({ item: `Sides (starch or vegetables) ×${sideCount}`, per: weight(PER_GUEST.side, imperial), total: `${weight(PER_GUEST.side * g * extra, imperial)} of each` });
      if (salad) rows.push({ item: 'Salad leaves', per: weight(PER_GUEST.salad, imperial), total: weight(PER_GUEST.salad * g * extra, imperial) });
      if (bread) rows.push({ item: 'Bread rolls', per: '1–2', total: `${Math.ceil(PER_GUEST.rolls * g * extra)} rolls` });
      if (dessert) rows.push({ item: 'Dessert portions', per: '1', total: `${Math.ceil(PER_GUEST.dessert * g * extra)} portions` });
    }
    const apps = service === 'apps' ? PER_GUEST.appsOnly : service === 'apps-meal' ? PER_GUEST.appsBeforeMeal : 0;
    if (apps) rows.push({ item: 'Appetizer pieces', per: `${apps}`, total: `${Math.ceil(apps * g * extra)} pieces` });
    const h = Math.max(1, num(hours, 1));
    const drinks = PER_GUEST.drinksFirstHour + PER_GUEST.drinksPerExtraHour * (h - 1);
    rows.push({ item: 'Drinks (non-alcoholic)', per: `${drinks}`, total: `${Math.ceil(drinks * g * extra)} servings` });

    const perGuestFood = num(foodCostText);
    const targetPct = num(target, 30);
    const foodPrice = targetPct > 0 ? perGuestFood / (targetPct / 100) : null;
    const labour = num(staff) * num(staffHours) * num(staffRateText);
    const other = num(extrasText);
    const perGuestExtras = g > 0 ? (labour + other) / g : 0;
    const perPerson = foodPrice != null && g > 0 ? roundPriceUp(foodPrice + perGuestExtras) : null;
    return {
      guests: g,
      rows,
      foodPrice,
      labour,
      perGuestExtras,
      perPerson,
      quote: perPerson != null ? perPerson * g : null,
      foodTotal: perGuestFood * g,
    };
  }, [guests, buffer, mains, sides, service, salad, bread, dessert, hours, foodCostText, target, staff, staffHours, staffRateText, extrasText, imperial]);

  const check = (label, value, setValue) => (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm text-text">
      <input type="checkbox" checked={value} onChange={(event) => setValue(event.target.checked)} className="h-4 w-4 accent-[var(--color-primary)]" />
      {label}
    </label>
  );

  return (
    <section id="catering-planner" onChangeCapture={markUsed} className="@container/plan scroll-mt-20 rounded-3xl border border-border bg-surface-alt p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-text">Catering calculator: how much food and what to charge</h2>
        <CurrencySelect />
      </div>

      <div className="grid gap-6 @3xl/plan:grid-cols-2">
        <div className="rounded-2xl border border-border bg-surface p-5">
          <h3 className="text-base font-bold text-text">1. Food quantities</h3>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <NumberField label="Guests" value={guests} onChange={setGuests} />
            <label className="block">
              <span className={labelClass}>Service</span>
              <select value={service} onChange={(event) => setService(event.target.value)} className={inputClass}>
                <option value="meal">Meal</option>
                <option value="apps-meal">Appetizers + meal</option>
                <option value="apps">Appetizers only</option>
              </select>
            </label>
            {service !== 'apps' ? (
              <>
                <NumberField label="Mains (proteins)" value={mains} onChange={setMains} />
                <NumberField label="Sides" value={sides} onChange={setSides} />
              </>
            ) : null}
            <NumberField label="Event length" value={hours} onChange={setHours} suffix="hours" />
            <NumberField label="Extra for safety" value={buffer} onChange={setBuffer} suffix="%" />
          </div>
          {service !== 'apps' ? (
            <div className="mt-3 grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
              {check('Salad', salad, setSalad)}
              {check('Bread rolls', bread, setBread)}
              {check('Dessert', dessert, setDessert)}
            </div>
          ) : null}

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-text-secondary">
                  <th className="py-2 pr-3 font-bold">Item</th>
                  <th className="py-2 pr-3 font-bold">Per guest</th>
                  <th className="py-2 font-bold">For {plan.guests || 0} guests</th>
                </tr>
              </thead>
              <tbody>
                {plan.rows.map((row) => (
                  <tr key={row.item} className="border-t border-border/70">
                    <td className="py-2 pr-3 text-text">{row.item}</td>
                    <td className="py-2 pr-3 text-text-secondary">{row.per}</td>
                    <td className="py-2 font-bold text-text">{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-text-secondary">
            Common catering rules of thumb, cooked weight: about {imperial ? '6 oz' : '170 g'} of protein per guest with one main
            ({imperial ? '4 oz' : '115 g'} each with two or more), {imperial ? '4 oz' : '115 g'} per side. Hungry crowds, buffets and
            long events need more; kids and lunch events less.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-5">
          <h3 className="text-base font-bold text-text">2. Price per person</h3>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <NumberField
              label="Food + disposables per guest"
              prefix={symbol}
              value={foodCostText}
              onChange={setFoodCost}
              hint="Cost your menu below to get this"
            />
            <NumberField label="Target food cost" value={target} onChange={setTarget} suffix="%" hint="Caterers often use 25–35%" />
            <NumberField label="Staff" value={staff} onChange={setStaff} />
            <NumberField label="Hours each" value={staffHours} onChange={setStaffHours} />
            <NumberField label="Hourly rate" prefix={symbol} value={staffRateText} onChange={setStaffRate} />
            <NumberField label="Delivery, rentals, travel" prefix={symbol} value={extrasText} onChange={setExtras} />
          </div>
          <div className="mt-5 rounded-xl bg-primary/5 p-4">
            <div className="flex items-baseline justify-between gap-4 border-b border-border/70 py-2">
              <span className="text-sm text-text-secondary">Food price per person</span>
              <span className="font-bold text-text">{formatMoney(plan.foodPrice, symbol)}</span>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-border/70 py-2">
              <span className="text-sm text-text-secondary">Staff and extras per person</span>
              <span className="font-bold text-text">{formatMoney(plan.perGuestExtras, symbol)}</span>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-border/70 py-2">
              <span className="text-sm text-text-secondary">Price per person</span>
              <span className="text-xl font-extrabold text-emerald-700">{formatMoney(plan.perPerson, symbol)}</span>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-2">
              <span className="text-sm text-text-secondary">Quote for {plan.guests || 0} guests</span>
              <span className="text-lg font-extrabold text-text">{formatMoney(plan.quote, symbol)}</span>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-text-secondary">
            Price per person = food cost per guest ÷ target food cost %, plus staff, delivery and rentals shared across guests,
            rounded up.
          </p>
        </div>
      </div>
    </section>
  );
}
