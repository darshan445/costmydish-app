'use client';

import { useState } from 'react';
import { Field, PrintButton, Row, ToolGrid, ToolShell, useToolTracking } from '@/components/ToolKit';
import { formatMoney } from '@/lib/food-cost';
import { esc, printDocument } from '@/lib/print-doc';
import { rangeText, STARTUPS, startupPlan } from '@/lib/startup-costs';
import { numberError, readNumber } from '@/lib/tool-number';

const optional = { optional: true };
const starting = (rows) => Object.fromEntries(rows.map((row) => [row.id, String(row.start)]));
const money = (value) => formatMoney(value, '$').replace(/\.00$/, '');

/** kind: a key of STARTUPS. The cited ranges are in US dollars, so this tool has no currency picker. */
export function StartupCostCalculator({ kind }) {
  const { title, once, monthly, sale } = STARTUPS[kind];
  const { markUsed, event } = useToolTracking(`startup-${kind}`, title);
  const [onceText, setOnce] = useState(() => starting(once));
  const [monthText, setMonth] = useState(() => starting(monthly));
  const [keep, setKeep] = useState('3');
  const [price, setPrice] = useState(String(sale.price));
  const [cost, setCost] = useState(String(sale.cost));
  const [perMonth, setPerMonth] = useState(String(sale.perMonth));

  const plan = startupPlan({
    once: once.map((row) => readNumber(onceText[row.id], optional)),
    monthly: monthly.map((row) => readNumber(monthText[row.id], optional)),
    keepMonths: readNumber(keep, optional) ?? 0,
    price: readNumber(price, optional),
    cost: readNumber(cost, optional),
    perMonth: readNumber(perMonth, optional),
  });

  const list = (rows, text, setText) => (
    <div className="mt-3 grid gap-x-3 gap-y-4 @md/calc:grid-cols-2">
      {rows.map((row) => (
        <Field key={row.id} label={row.name} prefix="$" value={text[row.id]} onChange={(value) => setText((current) => ({ ...current, [row.id]: value }))} error={numberError(text[row.id], optional)} hint={rangeText(row)} />
      ))}
    </div>
  );

  function build() {
    const table = (heading, rows, text) => `<h2>${esc(heading)}</h2><table><tbody>${rows.map((row) => `<tr><td>${esc(row.name)}</td><td class="num">${esc(money(readNumber(text[row.id], optional) ?? 0))}</td></tr>`).join('')}</tbody></table>`;
    return printDocument({
      title,
      body: `<h1>${esc(title.replace(/ calculator$/, ''))}</h1>${table('Before you open', once, onceText)}${table('Every month', monthly, monthText)}<h2>Totals</h2><table><tbody>${[
        ['Before you open', money(plan.setup)], [`Running costs for ${keep || 0} months`, money(plan.reserve)], ['Money to have ready', money(plan.total)],
        [`${sale.units[0].toUpperCase()}${sale.units.slice(1)} a month to cover the running costs`, plan.breakEven ?? '—'],
      ].map(([label, value]) => `<tr><td>${esc(label)}</td><td class="num"><b>${esc(value)}</b></td></tr>`).join('')}</tbody></table><p class="muted">Estimates before tax. costmydish.com</p>`,
    });
  }

  return (
    <ToolShell title={title} onUse={markUsed}>
      <ToolGrid
        result={(
          <>
            <Row label="Before you open" value={money(plan.setup)} />
            <Row label={`Running costs, ${readNumber(keep, optional) ?? 0} months`} value={money(plan.reserve)} />
            <Row label="Money to have ready" value={money(plan.total)} strong tone="good" />
            <Row label={`${sale.units[0].toUpperCase()}${sale.units.slice(1)} a month to break even`} value={plan.breakEven == null ? '—' : plan.breakEven.toLocaleString('en-US')} strong />
            <Row label={plan.monthlyProfit < 0 ? 'Loss a month at your sales' : 'Left a month at your sales'} value={plan.monthlyProfit == null ? '—' : money(Math.abs(plan.monthlyProfit))} tone={plan.monthlyProfit < 0 ? 'bad' : undefined} />
            <Row label="Months to earn it back" value={plan.payback ?? '—'} />
            <p className="mb-4 mt-3 text-xs leading-relaxed text-text-secondary">
              {plan.left != null && plan.left <= 0 ? `Your price doesn’t cover the cost of one ${sale.unit}. Raise it or lower the cost.` : 'In US dollars, before tax. Loan payments are not included: add them to a monthly cost.'}
            </p>
            <PrintButton build={build} title={title} event={event} />
          </>
        )}
      >
        <h3 className="text-base font-bold text-text">Before you open</h3>
        {list(once, onceText, setOnce)}
        <h3 className="mt-6 text-base font-bold text-text">Every month</h3>
        {list(monthly, monthText, setMonth)}
        <h3 className="mt-6 text-base font-bold text-text">Your first sales</h3>
        <div className="mt-3 grid gap-x-3 gap-y-4 @md/calc:grid-cols-2">
          <Field label={`Price per ${sale.unit}`} prefix="$" value={price} onChange={setPrice} error={numberError(price, optional)} />
          <Field label={`Cost per ${sale.unit}`} prefix="$" value={cost} onChange={setCost} error={numberError(cost, optional)} hint={sale.costHint} />
          <Field label={`${sale.units[0].toUpperCase()}${sale.units.slice(1)} you expect to sell a month`} value={perMonth} onChange={setPerMonth} error={numberError(perMonth, optional)} />
          <Field label="Months of running costs to keep ready" value={keep} onChange={setKeep} error={numberError(keep, optional)} />
        </div>
      </ToolGrid>
    </ToolShell>
  );
}
