'use client';

import { useState } from 'react';
import { OrderLines, printedLines, readLines } from '@/components/OrderLines';
import { DepositQuestion } from '@/components/DepositQuestion';
import { SavedFormNote } from '@/components/SavedFormNote';
import { SaveQuote } from '@/components/SaveQuote';
import { Choice, DownloadLinks, Field, PrintButton, Row, SelectField, TextArea, ToolGrid, ToolShell, useToolTracking } from '@/components/ToolKit';
import { getCurrency } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { labelDate } from '@/lib/food-label';
import { orderDocumentHtml, orderTotals, sumRows } from '@/lib/order-doc';
import { fromBakeryForm } from '@/lib/quote';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';
import { useSavedForm } from '@/lib/use-saved-form';

const FILES = [{ href: '/templates/bakery-order-form-template.xlsx', label: 'Download the editable form (Excel)' }];
const DEFAULT_TERMS = `Your date is booked once the deposit is paid.
The balance is due before pickup or delivery.
Changes: please tell us at least 7 days before the date.
Cancellations: tell us as early as you can. The deposit covers time and ingredients already used.
Tell us about any food allergies before you order.`;
const START_ITEMS = [{ id: 'cake-1', name: 'Custom cake', qty: '1', price: '' }, { id: 'cake-2', name: 'Cupcakes', qty: '12', price: '' }];
const CAKE_FIELDS = [
  ['occasion', 'Occasion'], ['servings', 'Servings'], ['size', 'Size and tiers'], ['flavour', 'Cake flavor'], ['filling', 'Filling'], ['frosting', 'Frosting'], ['colours', 'Colors and theme'], ['message', 'Message on the cake'],
];
const optional = { optional: true };
const percentRule = { optional: true, max: 100 };

export function BakeryOrderForm() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed, event } = useToolTracking('bakery-order-form', 'Bakery order form');
  const [type, setType] = useState('order');
  const [info, setInfo] = useState({ business: '', number: '', orderDate: '', dueDate: '', time: '', customer: '', contact: '', handover: 'Pickup', address: '', allergies: '', occasion: '', servings: '', size: '', flavour: '', filling: '', frosting: '', colours: '', message: '' });
  const [items, setItems] = useState(START_ITEMS);
  const [delivery, setDelivery] = useState('');
  const [tax, setTax] = useState('');
  const [deposit, setDeposit] = useState('50');
  const [paid, setPaid] = useState('');
  const [terms, setTerms] = useState(DEFAULT_TERMS);
  const [quoted, setQuoted] = useState(false);
  const { kept, clear } = useSavedForm('cmd-bakery-order:v1', { type, info, items, delivery, tax, deposit, paid, terms }, (stored) => {
    setType(stored.type);
    setInfo((current) => ({ ...current, ...stored.info }));
    setItems(stored.items);
    setDelivery(stored.delivery);
    setTax(stored.tax);
    setDeposit(stored.deposit);
    setPaid(stored.paid);
    setTerms(stored.terms);
  });
  const set = (field) => (value) => setInfo((current) => ({ ...current, [field]: value }));

  const invoice = type === 'invoice';
  const taxPercent = readNumber(tax, percentRule) ?? 0;
  const depositPercent = readNumber(deposit, percentRule) ?? 0;
  const totals = orderTotals({
    lines: readLines(items),
    delivery: readNumber(delivery, optional) ?? 0,
    taxPercent,
    deposit: { percent: depositPercent },
    paid: readNumber(paid, optional) ?? 0,
  });
  // Only when this order or quote had one: an invoice that was opened as an invoice may have had none
  const askDeposit = invoice && quoted && !paid.trim() && totals.deposit > 0 && totals.total > 0;
  const heading = invoice ? 'Bakery invoice' : 'Cake and bakery order form';
  const build = (blank) => orderDocumentHtml({
    heading,
    business: info.business,
    meta: [[invoice ? 'Invoice no.' : 'Order no.', info.number], [invoice ? 'Invoice date' : 'Order date', labelDate(info.orderDate)]],
    fieldsTitle: '',
    fields: [
      ['Customer', info.customer], ['Phone or email', info.contact], ['Date needed', labelDate(info.dueDate)], ['Time', info.time],
      ['Pickup or delivery', blank ? '' : info.handover], ['Address', info.address, true],
      ...(invoice ? [] : CAKE_FIELDS.map(([key, label]) => [label, info[key]])),
      ...(invoice ? [] : [['Allergies', info.allergies, true]]),
    ],
    columns: ['Item', 'Quantity', 'Price each', 'Total'],
    lines: printedLines(totals, symbol),
    sums: sumRows(totals, symbol, { stage: invoice ? 'invoice' : 'before', taxPercent: blank ? null : taxPercent, all: blank }),
    notesTitle: 'Order terms',
    notes: terms,
    sign: !invoice,
  }, { blank });

  return (
    <div className="space-y-6">
      <ToolShell title="Fill in and print" currency onUse={markUsed}>
        <ToolGrid
          result={(
            <>
              <h3 className="text-lg font-bold text-text">{heading}</h3>
              <Row label="Items" value={formatMoney(totals.items, symbol)} />
              <Row label="Delivery" value={formatMoney(totals.delivery, symbol)} />
              <Row label="Tax" value={formatMoney(totals.tax, symbol)} />
              <Row label="Total" value={formatMoney(totals.total, symbol)} strong />
              {invoice ? (
                <Row label={totals.balance < 0 ? 'Overpaid' : 'Balance due'} value={formatMoney(Math.abs(totals.balance), symbol)} strong tone={totals.balance < 0 ? 'bad' : 'good'} />
              ) : (
                <>
                  <Row label="Deposit" value={formatMoney(totals.deposit, symbol)} tone="good" />
                  <Row label="Balance after deposit" value={formatMoney(totals.afterDeposit, symbol)} />
                </>
              )}
              <div className="mt-5 flex flex-col items-start gap-2">
                <PrintButton build={() => build(false)} title={heading} event={event} />
                <PrintButton quiet build={() => build(true)} title={`${heading} (blank)`} event={event}>Print a blank form</PrintButton>
              </div>
              <SavedFormNote kept={kept} onClear={clear} />
              <SaveQuote build={() => fromBakeryForm({ type, info, items, delivery, tax, deposit, paid, terms }, CAKE_FIELDS.map(([key, label]) => [label, info[key]]), code)} />
            </>
          )}
        >
          <div className="space-y-5">
            {askDeposit ? <DepositQuestion deposit={formatMoney(totals.deposit, symbol)} total={formatMoney(totals.total, symbol)} onYes={() => setPaid(totals.deposit.toFixed(2))} onNo={() => setPaid('0')} /> : null}
            <Choice legend="Document" name="bakery-document" value={type} onChange={(next) => { setType(next); setQuoted(next === 'invoice'); }} options={[['order', 'Order form'], ['invoice', 'Invoice']]} />
            <TextArea label="Your bakery name and contact details" rows={3} value={info.business} onChange={set('business')} placeholder={'Bakery name\nPhone, email, address'} />
            <div className="grid gap-3 @md/calc:grid-cols-2">
              <Field label={invoice ? 'Invoice number' : 'Order number'} type="text" value={info.number} onChange={set('number')} />
              <Field label={invoice ? 'Invoice date' : 'Order date'} type="date" value={info.orderDate} onChange={set('orderDate')} />
              <Field label="Customer name" type="text" value={info.customer} onChange={set('customer')} />
              <Field label="Phone or email" type="text" value={info.contact} onChange={set('contact')} />
              <Field label="Date needed" type="date" value={info.dueDate} onChange={set('dueDate')} />
              <Field label="Time" type="time" value={info.time} onChange={set('time')} />
              <SelectField label="Pickup or delivery" value={info.handover} onChange={set('handover')} options={[['Pickup', 'Pickup'], ['Delivery', 'Delivery']]} />
              <Field label="Address" type="text" value={info.address} onChange={set('address')} />
            </div>
            {invoice ? null : (
              <fieldset>
                <legend className="mb-2 text-sm font-bold text-text">Cake details</legend>
                <div className="grid gap-3 @md/calc:grid-cols-2">
                  {CAKE_FIELDS.map(([key, label]) => <Field key={key} label={label} type="text" value={info[key]} onChange={set(key)} />)}
                </div>
                <TextArea className="mt-3" label="Allergies and dietary needs" rows={2} value={info.allergies} onChange={set('allergies')} />
              </fieldset>
            )}
            <OrderLines rows={items} onChange={setItems} symbol={symbol} />
            <div className="grid gap-3 @md/calc:grid-cols-3">
              <Field label="Delivery and setup" prefix={symbol} value={delivery} onChange={setDelivery} error={numberError(delivery, optional)} />
              <Field label="Tax" suffix="%" value={tax} onChange={setTax} error={numberError(tax, percentRule)} hint="On items. Rules vary by state" />
              {invoice
                ? <Field label="Paid so far" prefix={symbol} value={paid} onChange={setPaid} error={numberError(paid, optional)} />
                : <Field label="Deposit" suffix="%" value={deposit} onChange={setDeposit} error={numberError(deposit, percentRule)} />}
            </div>
            <TextArea label="Order terms (edit to match how you work)" rows={6} value={terms} onChange={setTerms} hint="A starting point, not legal advice." />
          </div>
        </ToolGrid>
      </ToolShell>
      <DownloadLinks files={FILES} note="Prefer a file? The Excel version has an order form and an invoice that add up on their own. No sign-up." />
    </div>
  );
}
