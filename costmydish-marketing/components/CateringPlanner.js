'use client';

import { usePathname } from 'next/navigation';
import { useRef, useState } from 'react';
import { CurrencySelect } from '@/components/CurrencySelect';
import { track } from '@/lib/analytics';
import { MEAL_STYLES, PORTION_SOURCES, cateringPrice, formatTotal, planFood, styleItems } from '@/lib/catering';
import { getCurrency, localPriceText } from '@/lib/currency';
import { PrintButton } from '@/components/ToolKit';
import { formatMoney } from '@/lib/food-cost';
import { esc, printDocument } from '@/lib/print-doc';
import { useCurrencyCode } from '@/lib/use-currency';

const labelClass = 'mb-1 block text-xs font-semibold text-text-secondary';
const smallInput =
  'w-full min-w-0 rounded-lg border border-border bg-surface px-2 py-2 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15';

function num(value, fallback = 0) {
  const text = String(value).replace(',', '.').trim();
  const n = Number(text);
  return text !== '' && Number.isFinite(n) && n >= 0 ? n : fallback;
}

function NumberField({ label, value, onChange, suffix, prefix, hint, placeholder }) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <span className="flex items-center rounded-lg border border-border bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
        {prefix ? <span className="pl-3 text-sm font-medium text-text">{prefix}</span> : null}
        <input
          inputMode="decimal"
          className="w-full min-w-0 rounded-lg bg-transparent px-3 py-2.5 text-sm text-text outline-none"
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
        {suffix ? <span className="pr-3 text-sm text-text-secondary">{suffix}</span> : null}
      </span>
      {hint ? <span className="mt-1 block text-xs text-text-secondary">{hint}</span> : null}
    </label>
  );
}

function Result({ label, value, big = false, tone = 'text-text' }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/70 py-2 last:border-0">
      <span className="text-sm text-text-secondary">{label}</span>
      <span className={`${big ? 'text-xl font-extrabold' : 'font-bold'} ${tone}`}>{value}</span>
    </div>
  );
}

/** Portions behind each meal style, in the visitor's units. */
function portionNotes(imperial) {
  const u = (us, metric) => (imperial ? us : metric);
  return [
    ['Buffet catering calculator', `${u('6–8 oz', '170–230 g')} of protein in total (split it when you offer two), ${u('½ cup', '120 ml')} each of starch and vegetables, two salads at ${u('½ cup', '120 ml')} each, 1–1.5 rolls and two small desserts.`],
    ['Plated meal', `${u('6–8 oz', '170–230 g')} of protein, ${u('½ cup', '120 ml')} each of starch and vegetables, one salad and one dessert.`],
    ['BBQ catering calculator', `about ${u('⅓ lb', '150 g')} of cooked meat with three sides; go up to ${u('½ lb', '225 g')} for big eaters or few sides. Sides are ${u('¾ cup', '180 ml')} per person.`],
    ['Taco bar calculator', `${u('6.5 oz', '185 g')} of ground beef, two shells and one soft tortilla per person. Use ${u('5.5 oz', '155 g')} for chicken or ${u('7 oz', '200 g')} for pork.`],
    ['Appetizers only', '12–15 pieces when they replace dinner, 8–12 for a light event.'],
  ];
}

/** Catering calculator: food quantities for a guest list, what they cost, then the price per person. */
export function CateringPlanner() {
  const code = useCurrencyCode();
  const { symbol } = getCurrency(code);
  const imperial = code === 'USD';
  const pathname = usePathname();
  const used = useRef(false);

  const [adults, setAdults] = useState('50');
  const [children, setChildren] = useState('0');
  const [childPercent, setChildPercent] = useState('50');
  const [style, setStyle] = useState('buffet');
  const [starters, setStarters] = useState(false);
  const [extraPercent, setExtraPercent] = useState('10');
  // Typed portions and prices, kept per style, unit system and currency so switching never mixes oz with g
  const [portions, setPortions] = useState({});
  const [prices, setPrices] = useState({});

  const [typedFoodCost, setTypedFoodCost] = useState('');
  const [disposables, setDisposables] = useState(null);
  const [target, setTarget] = useState('30');
  const [staff, setStaff] = useState('3');
  const [staffHours, setStaffHours] = useState('6');
  const [staffRate, setStaffRate] = useState(null);
  const [extras, setExtras] = useState(null);
  const disposablesText = disposables ?? localPriceText('0.60', code);
  const staffRateText = staffRate ?? localPriceText('20', code);
  const extrasText = extras ?? localPriceText('150', code);

  function event(name, properties = {}) {
    track(name, { calculator: 'catering-planner', page: pathname, ...properties });
  }

  function markUsed() {
    if (used.current) return;
    used.current = true;
    track('calculator_used', { calculator: 'catering-planner', title: 'Catering calculator', page: pathname });
  }

  const portionKey = (id) => `${style}|${imperial ? 'us' : 'metric'}|${id}`;
  const priceKey = (id) => `${code}|${id}`;
  const items = styleItems(style, imperial, { starters }).map((item) => {
    const portionText = portions[portionKey(item.id)] ?? String(item.perAdult);
    const priceText = prices[priceKey(item.id)] ?? localPriceText(item.usd.toFixed(2), code);
    return { ...item, portionText, priceText, perAdult: num(portionText), price: num(priceText) };
  });
  const guests = Math.round(num(adults)) + Math.round(num(children));
  const plan = planFood({
    items,
    adults: Math.round(num(adults)),
    children: Math.round(num(children)),
    childPercent: num(childPercent, 50),
    extraPercent: num(extraPercent),
  });

  const shopping = plan.lines.filter((line) => line.total > 0);
  const shoppingList = () => printDocument({
    title: `Shopping list for ${guests} guests`,
    body: `<h1>Shopping list</h1><p class="muted">${esc(MEAL_STYLES[style].label)} for ${guests} guests${num(extraPercent) ? `, ${num(extraPercent)}% extra included` : ''}</p>
<table><thead><tr><th class="box"></th><th>Item</th><th>Need</th><th class="num">About</th></tr></thead><tbody>${shopping.map((line) => `<tr><td>☐</td><td>${esc(line.name)}</td><td>${esc(formatTotal(line))}</td><td class="num">${esc(formatMoney(line.cost, symbol))}</td></tr>`).join('')}</tbody></table>
<p><strong>Food total: ${esc(formatMoney(plan.foodCost, symbol))}</strong></p>
<p class="muted">Amounts marked “cooked” are the weight you serve. Meat shrinks in the oven or smoker, so buy more raw weight.</p>`,
    css: '.box{width:9mm}',
  });

  const plannedPerGuest = guests > 0 ? plan.foodCost / guests : 0;
  const foodPerGuest = typedFoodCost.trim() !== '' ? num(typedFoodCost) : plannedPerGuest;
  const labour = num(staff) * num(staffHours) * num(staffRateText);
  const price = cateringPrice({
    guests,
    foodCostPerGuest: foodPerGuest + num(disposablesText),
    targetPercent: num(target, 30),
    labour,
    extras: num(extrasText),
  });

  return (
    <section id="catering-planner" onChangeCapture={markUsed} className="@container/plan scroll-mt-20 rounded-3xl border border-border bg-surface-alt p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-text">How much food for my guests, and what to charge</h2>
        <CurrencySelect />
      </div>

      <div className="grid gap-6 @4xl/plan:grid-cols-[3fr_2fr]">
        <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <h3 className="text-base font-bold text-text">1. Catering food calculator</h3>
          <div className="mt-4 grid grid-cols-2 gap-3 @xl/plan:grid-cols-4">
            <NumberField label="Adults" value={adults} onChange={setAdults} />
            <NumberField label="Children" value={children} onChange={setChildren} />
            <NumberField label="A child eats" value={childPercent} onChange={setChildPercent} suffix="%" hint="of an adult portion" />
            <NumberField label="Extra for safety" value={extraPercent} onChange={setExtraPercent} suffix="%" />
          </div>

          <fieldset className="mt-4">
            <legend className={labelClass}>Meal style</legend>
            <div className="grid grid-cols-2 gap-2 @xl/plan:grid-cols-5">
              {Object.entries(MEAL_STYLES).map(([value, { label }]) => (
                <label
                  key={value}
                  className={`flex min-h-11 cursor-pointer items-center justify-center rounded-full border px-3 text-center text-sm font-bold transition focus-within:ring-2 focus-within:ring-primary/40 ${style === value ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text hover:border-primary/30'}`}
                >
                  <input type="radio" name="meal-style" value={value} checked={style === value} onChange={() => setStyle(value)} className="sr-only" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          {style !== 'appetizers' ? (
            <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2 text-sm text-text">
              <input type="checkbox" checked={starters} onChange={(event) => setStarters(event.target.checked)} className="h-4 w-4 accent-[var(--color-primary)]" />
              Serve appetizers before the meal
            </label>
          ) : null}

          <div className="mt-4 hidden grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,1.3fr)] gap-3 border-b border-border pb-2 text-xs font-bold text-text-secondary @xl/plan:grid" aria-hidden="true">
            <span>Item</span><span>Per adult</span><span>Total to make</span><span>Your cost</span>
          </div>
          <ul className="divide-y divide-border/70">
            {plan.lines.map((line) => (
              <li key={line.id} className="grid grid-cols-2 items-center gap-x-3 gap-y-2 py-3 @xl/plan:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_minmax(0,1.3fr)]">
                <span className="text-sm font-semibold text-text">{line.name}</span>
                <span className="text-right text-sm font-bold text-text @xl/plan:order-3 @xl/plan:text-left">{formatTotal(line)}</span>
                <label className="flex items-center gap-1.5 text-xs text-text-secondary @xl/plan:order-2">
                  <input
                    aria-label={`${line.name}: ${line.perUnit} per adult`}
                    inputMode="decimal"
                    className={smallInput}
                    value={line.portionText}
                    onChange={(event) => setPortions((current) => ({ ...current, [portionKey(line.id)]: event.target.value }))}
                  />
                  <span className="w-9 shrink-0">{line.perUnit}</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs text-text-secondary @xl/plan:order-4">
                  <span className="shrink-0">{symbol}</span>
                  <input
                    aria-label={`${line.name}: cost per ${line.kind === 'count' ? 'piece' : line.totalUnit.replace(/s$/, '')}`}
                    inputMode="decimal"
                    className={smallInput}
                    value={line.priceText}
                    onChange={(event) => setPrices((current) => ({ ...current, [priceKey(line.id)]: event.target.value }))}
                  />
                  <span className="w-12 shrink-0">/ {line.kind === 'count' ? 'piece' : line.totalUnit.replace(/s$/, '')}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-2 rounded-xl bg-primary/5 px-4 py-2" aria-live="polite">
            <Result label={`Food cost for ${guests} guests`} value={formatMoney(plan.foodCost, symbol)} />
            <Result label="Food cost per guest" value={formatMoney(guests > 0 ? plannedPerGuest : null, symbol)} />
          </div>
          <div className="mt-4"><PrintButton build={shoppingList} title={`Shopping list for ${guests} guests`} event={event} disabled={!(guests > 0) || shopping.length === 0}>Print the shopping list</PrintButton></div>
          <p className="mt-3 text-xs leading-relaxed text-text-secondary">
            Every portion is a starting point you can edit; type 0 to leave an item out. The costs are example prices, so put in
            your own. Meat is weighed cooked: it shrinks, so buy more raw weight and enter what a cooked {imperial ? 'pound' : 'kilo'} costs you.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <h3 className="text-base font-bold text-text">2. Catering pricing calculator</h3>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <NumberField
              label="Food cost per guest"
              prefix={symbol}
              value={typedFoodCost}
              onChange={setTypedFoodCost}
              placeholder={plannedPerGuest.toFixed(2)}
              hint="Empty = from step 1"
            />
            <NumberField label="Disposables per guest" prefix={symbol} value={disposablesText} onChange={setDisposables} hint="Plates, cutlery, trays" />
            <NumberField label="Target food cost" value={target} onChange={setTarget} suffix="%" />
            <NumberField label="Delivery and rentals" prefix={symbol} value={extrasText} onChange={setExtras} hint="For the event" />
            <NumberField label="Staff" value={staff} onChange={setStaff} />
            <NumberField label="Hours each" value={staffHours} onChange={setStaffHours} />
            <NumberField label="Hourly rate" prefix={symbol} value={staffRateText} onChange={setStaffRate} />
          </div>
          <div className="mt-5 rounded-xl bg-primary/5 p-4" aria-live="polite">
            <Result label="Food price per person" value={formatMoney(price.foodPrice, symbol)} />
            <Result label="Staff and extras per person" value={formatMoney(price.extrasPerGuest, symbol)} />
            <Result label="Price per person" value={formatMoney(price.perPerson, symbol)} big tone="text-emerald-700" />
            <Result label={`Quote for ${guests} guests`} value={formatMoney(price.quote, symbol)} />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-text-secondary">
            Price per person = (food + disposables per guest) ÷ target food cost %, plus staff, delivery and rentals shared
            across guests, rounded up.
          </p>
        </div>
      </div>

      <div className="mt-6 text-sm leading-relaxed text-text-secondary">
        <h3 className="text-base font-bold text-text">Where the portions come from</h3>
        <ul className="mt-2 space-y-1.5">
          {portionNotes(imperial).map(([title, text]) => (
            <li key={title}><strong className="text-text">{title}:</strong> {text}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs">
          Sources:{' '}
          {PORTION_SOURCES.map((source, index) => (
            <span key={source.href}>
              {index > 0 ? '; ' : ''}
              <a href={source.href} target="_blank" rel="noopener" className="text-primary underline">{source.label}</a>
            </span>
          ))}
          . Rounded, and per adult.
        </p>
      </div>
    </section>
  );
}
