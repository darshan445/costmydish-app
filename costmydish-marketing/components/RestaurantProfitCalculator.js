'use client';

import { useState } from 'react';
import { Choice, Field, PrintButton, Row, ToolGrid, ToolShell, useToolTracking } from '@/components/ToolKit';
import { getCurrency, localPriceText } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { esc, printDocument } from '@/lib/print-doc';
import { restaurantProfit } from '@/lib/restaurant-profit';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';

// Example month in US dollars, shown in the visitor's currency until typed over
const EXAMPLE = { sales: '60000', opening: '6000', purchases: '18500', closing: '6500', labour: '19200', rent: '4800', utilities: '2100', otherFixed: '9600', fees: '1800' };
const PERIODS = [['week', 'Week'], ['month', 'Month'], ['year', 'Year']];
const OPEN_DAYS = 6;
const WEEKS_PER_MONTH = 52 / 12;
const formatPercent = (value) => `${value.toFixed(1)}%`;
const FIELDS = {
  stock: [['opening', 'Stock at the start'], ['purchases', 'Food and drink bought'], ['closing', 'Stock at the end']],
  costs: [['labour', 'Wages, taxes and benefits', 'Include your own pay'], ['rent', 'Rent'], ['utilities', 'Power, gas, water, internet'], ['otherFixed', 'Other fixed costs', 'Insurance, marketing, repairs, loans'], ['fees', 'Card fees and delivery commission', 'Rises and falls with sales']],
};

export function RestaurantProfitCalculator() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed, event } = useToolTracking('restaurant-profit', 'Restaurant profit calculator');
  const [period, setPeriod] = useState('month');
  const [typed, setTyped] = useState({});
  const [labourVariable, setLabourVariable] = useState('0');
  const text = (key) => typed[key] ?? localPriceText(EXAMPLE[key], code);
  const optional = { optional: true };
  const shareRule = { optional: true, max: 100 };
  const values = Object.fromEntries(Object.keys(EXAMPLE).map((key) => [key, readNumber(text(key), optional) ?? 0]));
  const result = restaurantProfit({ ...values, labourVariablePercent: readNumber(labourVariable, shareRule) ?? 0 });
  const money = (value) => (value < 0 ? `−${formatMoney(-value, symbol)}` : formatMoney(value, symbol));
  const field = ([key, label, hint]) => (
    <Field key={key} label={label} prefix={symbol} value={text(key)} hint={hint} onChange={(value) => setTyped({ ...typed, [key]: value })} error={numberError(text(key), key === 'sales' ? { allowZero: false } : optional)} />
  );

  const statement = result ? [
    ['Sales', values.sales, 100],
    ['Cost of goods sold', result.cogs, result.percent.cogs],
    ['Gross profit', result.grossProfit, result.percent.gross, true],
    ['Labour', values.labour, result.percent.labour],
    ['Rent', values.rent, result.percent.rent],
    ['Utilities', values.utilities, result.percent.utilities],
    ['Other fixed costs', values.otherFixed, result.percent.otherFixed],
    ['Card fees and commission', values.fees, result.percent.fees],
    [result.profit < 0 ? 'Loss before tax' : 'Profit before tax', result.profit, result.percent.profit, true],
  ] : [];
  const printable = () => printDocument({
    title: 'Profit and loss statement',
    body: `<h1>Profit and loss statement</h1><p>Business: ______________________ &nbsp; ${esc(PERIODS.find(([id]) => id === period)[1])} ending: ____________</p>
<table><thead><tr><th>Line</th><th class="num">Amount</th><th class="num">% of sales</th></tr></thead><tbody>${statement.map(([label, value, share, strong]) => `<tr${strong ? ' style="font-weight:700"' : ''}><td>${esc(label)}</td><td class="num">${esc(money(value))}</td><td class="num">${share.toFixed(1)}%</td></tr>`).join('')}</tbody></table>
<p>Prime cost: ${esc(money(result.prime))} (${result.percent.prime.toFixed(1)}%). Break-even sales: ${result.breakEven == null ? 'none at these costs' : esc(money(result.breakEven))}.</p>`,
  });

  return (
    <ToolShell title="Your profit and loss" currency onUse={markUsed}>
      <ToolGrid
        result={result ? (
          <>
            <div className="mb-3 rounded-xl bg-primary/5 px-4 py-3" id="break-even">
              <p className="text-sm font-bold text-text">Break-even sales per {period}</p>
              <p className="text-2xl font-extrabold text-primary-dark">{result.breakEven == null ? 'None' : money(result.breakEven)}</p>
              {result.breakEven == null || period === 'year' ? null : <p className="text-xs text-text-secondary">About {money(result.breakEven / (period === 'week' ? OPEN_DAYS : OPEN_DAYS * WEEKS_PER_MONTH))} a day if you open {OPEN_DAYS} days a week.</p>}
            </div>
            <Row label={result.profit < 0 ? 'Loss before tax' : 'Profit before tax'} value={money(result.profit)} strong tone={result.profit < 0 ? 'bad' : 'good'} />
            <Row label="Profit margin" value={formatPercent(result.percent.profit)} strong tone={result.profit < 0 ? 'bad' : 'good'} />
            <Row label="Cost of goods sold" value={`${money(result.cogs)} · ${formatPercent(result.percent.cogs)}`} />
            <Row label="Labour" value={formatPercent(result.percent.labour)} />
            <Row label="Prime cost" value={`${money(result.prime)} · ${formatPercent(result.percent.prime)}`} />
            <p className="mt-3 text-xs leading-relaxed text-text-secondary">
              {result.breakEven == null
                ? 'Food and fees cost more than you sell for, so more sales won’t help. Fix prices or food cost first.'
                : result.cushion >= 0
                  ? `Sales can fall by ${result.cushion.toFixed(0)}% before you make a loss.`
                  : `Sales need to grow by ${((result.breakEven / values.sales - 1) * 100).toFixed(0)}% to break even at these costs.`}
            </p>
            <div className="mt-4"><PrintButton build={printable} title="Profit and loss statement" event={event} /></div>
          </>
        ) : <p className="text-sm text-text-secondary">Enter your sales. Stock at the end can’t be more than opening stock plus what you bought.</p>}
      >
        <div className="space-y-5">
          <Choice legend="These numbers are for one" name="profit-period" value={period} onChange={setPeriod} options={PERIODS} />
          {field(['sales', 'Sales, without sales tax or tips'])}
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-text">Food and drink used</legend>
            <div className="grid gap-3 @md/calc:grid-cols-3">{FIELDS.stock.map(field)}</div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-text">Running costs</legend>
            <div className="grid gap-3 @md/calc:grid-cols-2">
              {FIELDS.costs.map(field)}
              <Field label="Labour that changes with sales" suffix="%" value={labourVariable} onChange={setLabourVariable} error={numberError(labourVariable, shareRule)} hint="Leave at 0 if the same people work on quiet days" />
            </div>
          </fieldset>
          <p className="text-xs text-text-secondary">The numbers are an example. Type yours over them.</p>
        </div>
      </ToolGrid>
    </ToolShell>
  );
}
