'use client';

import { useState } from 'react';
import { OrderLines, printedLines, readLines } from '@/components/OrderLines';
import { DepositQuestion } from '@/components/DepositQuestion';
import { SavedFormNote } from '@/components/SavedFormNote';
import { SaveQuote } from '@/components/SaveQuote';
import { CheckField, Choice, DownloadLinks, Field, PrintButton, Row, TextArea, ToolGrid, ToolShell, useToolTracking } from '@/components/ToolKit';
import { getCurrency } from '@/lib/currency';
import { formatMoney } from '@/lib/food-cost';
import { labelDate } from '@/lib/food-label';
import { orderDocumentHtml, orderTotals, sumRows } from '@/lib/order-doc';
import { fromCateringForm } from '@/lib/quote';
import { numberError, readNumber } from '@/lib/tool-number';
import { useCurrencyCode } from '@/lib/use-currency';
import { useSavedForm } from '@/lib/use-saved-form';

const FILES = [{ href: '/templates/catering-invoice-template.xlsx', label: 'Download the Excel template' }];
const NOTES = {
  quote: `Price is per person for the menu above.
We need the final guest number 7 days before the event.
The date is booked once the deposit is paid.`,
  invoice: `Please pay by the due date.
How to pay: `,
};
const optional = { optional: true };
const percentRule = { optional: true, max: 100 };

export function CateringInvoice() {
  const code = useCurrencyCode();
  const symbol = getCurrency(code).symbol;
  const { markUsed, event } = useToolTracking('catering-invoice', 'Catering invoice and quote');
  const [type, setType] = useState('invoice');
  const [info, setInfo] = useState({ business: '', number: '', date: '', dueDate: '', customer: '', contact: '', eventName: '', eventDate: '', venue: '' });
  const [guests, setGuests] = useState('50');
  const [perPerson, setPerPerson] = useState('24');
  const [menu, setMenu] = useState('Buffet menu, per person');
  const [items, setItems] = useState([]);
  const [discount, setDiscount] = useState('');
  const [service, setService] = useState('');
  const [delivery, setDelivery] = useState('');
  const [tax, setTax] = useState('');
  const [taxFees, setTaxFees] = useState(false);
  const [deposit, setDeposit] = useState('50');
  const [paid, setPaid] = useState('');
  const [notes, setNotes] = useState(NOTES);
  const [quoted, setQuoted] = useState(false);
  const { kept, clear } = useSavedForm('cmd-catering-invoice:v1', { type, info, guests, perPerson, menu, items, discount, service, delivery, tax, taxFees, deposit, paid, notes }, (stored) => {
    setType(stored.type);
    setInfo((current) => ({ ...current, ...stored.info }));
    setGuests(stored.guests);
    setPerPerson(stored.perPerson);
    setMenu(stored.menu);
    setItems(stored.items);
    setDiscount(stored.discount);
    setService(stored.service);
    setDelivery(stored.delivery);
    setTax(stored.tax);
    setTaxFees(stored.taxFees);
    setDeposit(stored.deposit);
    setPaid(stored.paid);
    setNotes(stored.notes);
  });
  const set = (field) => (value) => setInfo((current) => ({ ...current, [field]: value }));

  const invoice = type === 'invoice';
  const servicePercent = readNumber(service, percentRule) ?? 0;
  const taxPercent = readNumber(tax, percentRule) ?? 0;
  const guestCount = readNumber(guests, optional);
  const totals = orderTotals({
    lines: [{ name: menu.trim() || 'Menu, per person', qty: guestCount, price: readNumber(perPerson, optional) }, ...readLines(items)],
    discount: readNumber(discount, optional) ?? 0,
    servicePercent,
    delivery: readNumber(delivery, optional) ?? 0,
    taxPercent,
    taxFees,
    deposit: { percent: readNumber(deposit, percentRule) ?? 0 },
    paid: readNumber(paid, optional) ?? 0,
  });
  // Only when this order or quote had one: an invoice that was opened as an invoice may have had none
  const askDeposit = invoice && quoted && !paid.trim() && totals.deposit > 0 && totals.total > 0;
  const heading = invoice ? 'Catering invoice' : 'Catering quote';
  const build = (blank) => orderDocumentHtml({
    heading,
    business: info.business,
    meta: [
      [invoice ? 'Invoice no.' : 'Quote no.', info.number],
      [invoice ? 'Invoice date' : 'Quote date', labelDate(info.date)],
      [invoice ? 'Payment due' : 'Valid until', labelDate(info.dueDate)],
    ],
    fields: [['Customer', info.customer], ['Phone or email', info.contact], ['Event', info.eventName], ['Event date', labelDate(info.eventDate)], ['Venue', info.venue], ['Guests', guests]],
    columns: ['Item', 'Guests or quantity', 'Price each', 'Total'],
    lines: printedLines(totals, symbol),
    sums: sumRows(totals, symbol, { stage: invoice ? 'invoice' : 'before', servicePercent: blank ? 0 : servicePercent, taxPercent: blank ? null : taxPercent, all: blank }),
    notesTitle: 'Notes',
    notes: notes[type],
    sign: !invoice,
  }, { blank });

  return (
    <div className="space-y-6">
      <ToolShell title="Make an invoice or quote" currency onUse={markUsed}>
        <ToolGrid
          result={(
            <>
              <h3 className="text-lg font-bold text-text">{heading}</h3>
              <Row label="Menu and items" value={formatMoney(totals.items, symbol)} />
              {totals.discount ? <Row label="Discount" value={`−${formatMoney(totals.discount, symbol)}`} /> : null}
              <Row label="Service charge" value={formatMoney(totals.service, symbol)} />
              <Row label="Delivery and setup" value={formatMoney(totals.delivery, symbol)} />
              <Row label="Tax" value={formatMoney(totals.tax, symbol)} />
              <Row label="Total" value={formatMoney(totals.total, symbol)} strong />
              {guestCount ? <Row label="Total per guest" value={formatMoney(totals.total / guestCount, symbol)} /> : null}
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
                <PrintButton quiet build={() => build(true)} title={`${heading} (blank)`} event={event}>Print it blank</PrintButton>
              </div>
              <SavedFormNote kept={kept} onClear={clear} />
              <SaveQuote build={() => fromCateringForm({ type, info, guests, perPerson, menu, items, discount, service, delivery, tax, taxFees, deposit, paid, notes }, code)} />
            </>
          )}
        >
          <div className="space-y-5">
            {askDeposit ? <DepositQuestion deposit={formatMoney(totals.deposit, symbol)} total={formatMoney(totals.total, symbol)} onYes={() => setPaid(totals.deposit.toFixed(2))} onNo={() => setPaid('0')} /> : null}
            <Choice legend="Document" name="catering-document" value={type} onChange={(next) => { setType(next); setQuoted(next === 'invoice'); }} options={[['invoice', 'Invoice'], ['quote', 'Quote']]} />
            <div className="grid gap-3 @md/calc:grid-cols-2">
              <Field className="@md/calc:col-span-2" label="Menu" type="text" value={menu} onChange={setMenu} />
              <Field label="Guests" value={guests} onChange={setGuests} error={numberError(guests, optional)} />
              <Field label="Price per person" prefix={symbol} value={perPerson} onChange={setPerPerson} error={numberError(perPerson, optional)} />
            </div>
            <OrderLines rows={items} onChange={setItems} symbol={symbol} addLabel="+ Add staff, rentals or another item" />
            <div className="grid gap-3 @md/calc:grid-cols-3">
              <Field label="Service charge" suffix="%" value={service} onChange={setService} error={numberError(service, percentRule)} />
              <Field label="Delivery and setup" prefix={symbol} value={delivery} onChange={setDelivery} error={numberError(delivery, optional)} />
              <Field label="Discount" prefix={symbol} value={discount} onChange={setDiscount} error={numberError(discount, optional)} />
              <Field label="Tax" suffix="%" value={tax} onChange={setTax} error={numberError(tax, percentRule)} />
              {invoice
                ? <Field label="Paid so far" prefix={symbol} value={paid} onChange={setPaid} error={numberError(paid, optional)} />
                : <Field label="Deposit" suffix="%" value={deposit} onChange={setDeposit} error={numberError(deposit, percentRule)} />}
            </div>
            <CheckField label="Charge tax on service and delivery too" checked={taxFees} onChange={setTaxFees} hint="The rule differs by state, so check with your tax office" />
            <TextArea label="Your business name and contact details" rows={3} value={info.business} onChange={set('business')} placeholder={'Business name\nPhone, email, address'} />
            <div className="grid gap-3 @md/calc:grid-cols-2">
              <Field label={invoice ? 'Invoice number' : 'Quote number'} type="text" value={info.number} onChange={set('number')} />
              <Field label={invoice ? 'Invoice date' : 'Quote date'} type="date" value={info.date} onChange={set('date')} />
              <Field label={invoice ? 'Payment due' : 'Valid until'} type="date" value={info.dueDate} onChange={set('dueDate')} />
              <Field label="Customer name" type="text" value={info.customer} onChange={set('customer')} />
              <Field label="Phone or email" type="text" value={info.contact} onChange={set('contact')} />
              <Field label="Event" type="text" value={info.eventName} onChange={set('eventName')} />
              <Field label="Event date" type="date" value={info.eventDate} onChange={set('eventDate')} />
              <Field label="Venue" type="text" value={info.venue} onChange={set('venue')} />
            </div>
            <TextArea label="Notes" rows={4} value={notes[type]} onChange={(value) => setNotes({ ...notes, [type]: value })} />
          </div>
        </ToolGrid>
      </ToolShell>
      <DownloadLinks files={FILES} note="A quote and an invoice in one workbook, with working totals. Opens in Excel and Google Sheets. No sign-up." />
    </div>
  );
}
