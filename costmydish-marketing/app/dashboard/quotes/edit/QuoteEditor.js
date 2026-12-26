'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { addButton, CheckField, CopyButton, Field, inputClass, PrintButton, Row, SelectField, TextArea, ToolShell, useToolTracking } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { planParam } from '@/lib/batch-plan';
import { countryOf, countryRules } from '@/lib/country';
import { getCurrency } from '@/lib/currency';
import { formatPercent } from '@/lib/food-cost';
import { newDishHref } from '@/lib/make-features';
import { PAID_FEATURE_COPY, WEB_BILLING_ENABLED, planLimits, upgradePathFor } from '@/lib/plans';
import {
  amountRule, changedLines, countRule, dishLine, documentName, MAX_LINES, openDeposit, paidName, percentRule, priceText, quoteHtml, quoteMoney, quotePlan, quoteProfit, quoteText, quoteTotals, refreshLines, typedLine, usedLines, whatsappUrl, emailUrl, textUrl,
} from '@/lib/quote';
import { STATUS_OPTIONS } from '@/lib/quote-status';
import { deleteQuote } from '@/lib/quote-store';
import { numberError, readNumber } from '@/lib/tool-number';
import { DishPicker } from '../../make/DishPicker';
import { ConfirmDialog, UpgradePrompt, secondaryButtonClass } from '../../ui';
import { QuoteLine } from './QuoteLine';
import { useQuoteSaving } from './use-quote-saving';

const SAVED_TEXT = { '': 'It saves by itself once you add something', waiting: 'Saving…', saving: 'Saving…', saved: 'Saved', failed: '', local: 'Not saved in your account. Kept in this browser.' };
const Title = ({ children, hint }) => <div className="mb-3"><h3 className="font-bold text-text">{children}</h3>{hint ? <p className="text-xs text-text-secondary">{hint}</p> : null}</div>;

/** A number that is either an amount or a percent. */
function AmountOrPercent({ label, value, type, symbol, onValue, onType, hint }) {
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-end gap-2">
        <Field label={label} value={value} onChange={onValue} />
        <select aria-label={`${label}: amount or percent`} className={inputClass} value={type} onChange={(event) => onType(event.target.value)}><option value="amount">{symbol}</option><option value="percent">%</option></select>
      </div>
      {numberError(value, type === 'percent' ? percentRule : amountRule) ? <p className="mt-1 text-xs font-semibold text-red-600">{numberError(value, type === 'percent' ? percentRule : amountRule)}</p> : hint ? <p className="mt-1 text-xs text-text-secondary">{hint}</p> : null}
    </div>
  );
}

function Profit({ profit, money }) {
  return (
    <section className="mt-5 rounded-xl bg-surface-alt p-4" aria-label="Your profit" data-testid="quote-profit">
      <h3 className="text-sm font-bold text-text">Only you see this</h3>
      {profit.profit == null ? <p className="mt-2 text-sm text-text-secondary">Your cost and profit show here once a line has a known cost.</p> : (
        <>
          <Row label={profit.cardFee ? `Your costs, with a card fee of ${money(profit.cardFee)}` : 'Your costs'} value={money(profit.cost)} />
          <Row label={profit.without.length ? 'Profit on the rest' : 'Your profit'} value={money(profit.profit)} strong tone={profit.profit < 0 ? 'bad' : 'good'} />
          {profit.margin == null ? null : <Row label="Margin" value={formatPercent(profit.margin)} />}
          {profit.profit < 0 ? <p className="mt-1 text-xs font-semibold text-red-700">You lose money at this price.</p> : null}
        </>
      )}
      {profit.without.length && profit.profit != null ? <p className="mt-2 text-xs font-semibold text-amber-800 [overflow-wrap:anywhere]">Cost not known, so not counted: {profit.without.join(', ')}.</p> : null}
      {profit.freeDelivery ? <p className="mt-2 text-xs font-semibold text-amber-800" data-testid="free-delivery">Delivery cost not entered, so all {money(profit.freeDelivery)} counts as profit. Add your gas and time under Extras.</p> : null}
      {profit.profit != null ? <p className="mt-2 text-xs text-text-secondary">Before tax. Your own time counts only where you added it as a cost.</p> : null}
    </section>
  );
}

/**
 * One quote or invoice. start: { quote, id, number, stored, full, business, shared, logo, note } · dishes: with their extra costs · wholesale: Map of dish id → price for shops · onId(id): it is in the database now.
 */
export function QuoteEditor({ user, start, dishes, wholesale, tier, accountCurrency, onId }) {
  const router = useRouter();
  const { markUsed, event } = useToolTracking('quote', 'Quote');
  const [quote, setQuote] = useState(start.quote);
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState('');
  const [handed, setHanded] = useState(false);
  const { saved, full, status, flush, forget } = useQuoteSaving({ userId: user.id, quote, start, onId });
  const { doc, kind } = quote;
  const invoice = kind === 'invoice';

  const change = (patch) => setQuote((before) => ({ ...before, ...patch }));
  const changeDoc = (patch) => setQuote((before) => ({ ...before, doc: { ...before.doc, ...patch } }));
  const set = (field) => (value) => changeDoc({ [field]: value });
  const setLine = (id) => (patch) => setQuote((before) => ({ ...before, doc: { ...before.doc, lines: before.doc.lines.map((line) => (line.id === id ? { ...line, ...patch } : line)) } }));

  const country = countryOf(user);
  const { tax: taxName } = countryRules(country);
  const { symbol } = getCurrency(doc.currency);
  const money = quoteMoney(doc.currency);
  const totals = quoteTotals(doc);
  const profit = quoteProfit(doc, totals);
  const guests = readNumber(doc.guests, countRule);
  const byId = useMemo(() => new Map(dishes.map((dish) => [dish.id, dish])), [dishes]);
  const changed = changedLines(doc, byId);
  const plan = quotePlan(doc).filter(({ id }) => byId.has(id));
  const paper = { ...quote, number: saved.number };
  const ready = usedLines(doc).length > 0;
  // The number comes with the first save, a moment after the first words
  const waiting = ready && !saved.number && !full && ['waiting', 'saving'].includes(status);
  const name = documentName(paper);

  function addDish(dish, format = null) {
    changeDoc({ lines: [...doc.lines, dishLine(dish, { code: doc.currency, guests, format })] });
    setPicking(false);
    track('quote_dish_added', { line_count: doc.lines.length + 1, size: Boolean(format && !format.isDefault) });
  }
  async function newDish() {
    // The quote is waiting when the dish is saved: in the account, or in this browser
    await flush();
    router.push(newDishHref('quote', { quoteId: saved.id ?? new URLSearchParams(window.location.search).get('id') ?? undefined }));
  }
  async function openBusiness() {
    await flush();
    router.push(`/dashboard/business?back=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }
  function setStatusTo(next) {
    change({ status: next });
    track('quote_status_changed', { kind, status: next });
  }
  function toInvoice() {
    const today = new Date();
    const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    setQuote((before) => ({ ...before, kind: 'invoice', doc: { ...before.doc, invoiceDate: before.doc.invoiceDate || day } }));
    track('quote_turned_into_invoice');
  }
  function answerDeposit(paid) {
    changeDoc({ paid: paid ? priceText(totals.deposit, doc.currency) : '0' });
    track('invoice_deposit_answered', { paid });
  }
  async function remove() {
    setDeleting('busy');
    try {
      await flush();
      await deleteQuote(saved.id);
      forget();
      router.replace('/dashboard/quotes');
    } catch {
      setDeleting('Couldn’t delete it. Please try again.');
    }
  }
  const given = (toolEvent, properties) => {
    event(toolEvent, properties);
    if (quote.status === 'draft') setHanded(true);
  };

  return (
    <>
      <h1 className="mt-1 text-2xl font-extrabold text-text sm:text-3xl">{saved.number ? name : `New ${invoice ? 'invoice' : 'quote'}`}</h1>
      <p className="mt-1 text-sm text-text-secondary">You see your cost and profit. Your customer only gets the items, prices and total.</p>
      <div className="mt-6 space-y-4">
        {full && !saved.id ? (
          <div data-testid="quote-limit"><UpgradePrompt title={`You’ve used your ${planLimits(tier).quotes} quotes`} message={`You can still make this one and print it, but it isn’t saved in your account. ${PAID_FEATURE_COPY.quotes}`} upgradeHref={upgradePathFor('quotes')} billingEnabled={WEB_BILLING_ENABLED} reason="quotes" source="quote_editor" /></div>
        ) : null}
        {start.note ? <p role="status" className="rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary-dark">{start.note}</p> : null}
        {doc.currency !== accountCurrency ? <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">This {invoice ? 'invoice' : 'quote'} is in {doc.currency}, but your account uses {accountCurrency}. Costs of your dishes aren’t converted.</p> : null}
        {changed.length ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="quote-changed">
            <p className="font-bold">Prices changed since this quote</p>
            <p className="mt-1">{changed.map((line) => line.name).join(', ')}: the cost or price is different now. This quote still has the old numbers.</p>
            <button type="button" className="inline-flex min-h-11 items-center font-semibold underline" onClick={() => changeDoc(refreshLines(doc, byId))}>Use today’s numbers</button>
          </div>
        ) : null}

        {invoice && ready && openDeposit(doc, totals) > 0 ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="deposit-question">
            <p className="font-bold">Did they pay the {money(totals.deposit)} deposit?</p>
            <p className="mt-1">Your quote asked for it. Until you answer, this invoice asks for the full {money(totals.total)}.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={secondaryButtonClass} onClick={() => answerDeposit(true)}>Yes, take it off</button>
              <button type="button" className={secondaryButtonClass} onClick={() => answerDeposit(false)}>No, not paid</button>
            </div>
          </div>
        ) : null}

        <ToolShell title={invoice ? 'Invoice' : 'Quote'} onUse={markUsed}>
          <div className="grid gap-6 @4xl/calc:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-7">
              <section aria-label="Items">
                <Title>Items</Title>
                {doc.lines.length ? (
                  <ul className="mb-3 space-y-3">
                    {doc.lines.map((line, index) => (
                      <QuoteLine key={line.id} line={line} index={index} result={profit.lines.get(line.id)} money={money} symbol={symbol} guests={guests} wholesale={doc.currency === accountCurrency && !line.holds ? wholesale.get(line.dishId) : undefined} unpriced={(byId.get(line.dishId)?.cost.lines ?? []).filter((item) => item.cost == null).map((item) => item.name)} onChange={setLine(line.id)} onRemove={() => changeDoc({ lines: doc.lines.filter((item) => item.id !== line.id) })} />
                    ))}
                  </ul>
                ) : null}
                {picking ? (
                  <div className="rounded-xl border border-primary/30 bg-primary/5 p-3" data-testid="dish-picker">
                    <DishPicker dishes={dishes} tier={tier} money={money} onPick={addDish} onNew={newDish} />
                    <button type="button" onClick={() => setPicking(false)} className="mt-2 min-h-11 text-sm font-semibold text-text-secondary underline">Cancel</button>
                  </div>
                ) : doc.lines.length < MAX_LINES ? (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={addButton} onClick={() => setPicking(true)}>+ Add a recipe</button>
                    <button type="button" className={addButton} onClick={() => changeDoc({ lines: [...doc.lines, typedLine()] })}>+ Add a custom item</button>
                  </div>
                ) : null}
                {ready ? (
                  // On a phone the totals are far below: the two that matter while adding items
                  <div className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 rounded-xl bg-surface px-4 py-3 text-sm @4xl/calc:hidden" data-testid="quote-short">
                    <span className="text-text-secondary">Total <strong className="text-text">{money(totals.total)}</strong></span>
                    {profit.profit == null ? null : <span className="text-text-secondary">{profit.without.length ? 'Profit on the rest' : 'Your profit'} <strong className={profit.profit < 0 ? 'text-red-700' : 'text-emerald-700'}>{money(profit.profit)}</strong></span>}
                  </div>
                ) : null}
              </section>

              <section aria-label="Extras">
                <Title hint="Leave out what you don’t need. Empty ones aren’t on the quote.">Extras</Title>
                <div className="grid gap-3 @md/calc:grid-cols-2">
                  <Field label="Delivery and setup" prefix={symbol} value={doc.delivery} onChange={set('delivery')} error={numberError(doc.delivery, amountRule)} />
                  <Field label="Staff" prefix={symbol} value={doc.staff} onChange={set('staff')} error={numberError(doc.staff, amountRule)} />
                  <Field label="Service charge" suffix="%" value={doc.service} onChange={set('service')} error={numberError(doc.service, percentRule)} />
                  <AmountOrPercent label="Discount" value={doc.discount} type={doc.discountType} symbol={symbol} onValue={set('discount')} onType={set('discountType')} />
                  <Field label={taxName} suffix="%" value={doc.tax} onChange={set('tax')} error={numberError(doc.tax, percentRule)} hint="On items. Rules differ by place" />
                  {invoice ? <Field label="Paid so far" prefix={symbol} value={doc.paid} onChange={set('paid')} error={numberError(doc.paid, amountRule)} />
                    : <AmountOrPercent label="Deposit" value={doc.deposit} type={doc.depositType} symbol={symbol} onValue={set('deposit')} onType={set('depositType')} hint="What the customer pays to book" />}
                </div>
                <CheckField label="Charge tax on delivery, staff and service too" checked={doc.taxFees} onChange={set('taxFees')} />
                <details className="rounded-xl bg-surface px-3">
                  <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary">What delivery, staff, card fees and other things cost you (only you see this)</summary>
                  <div className="grid gap-3 pb-3 @md/calc:grid-cols-3">
                    <Field label="Delivery costs you" prefix={symbol} value={doc.deliveryCost} onChange={set('deliveryCost')} error={numberError(doc.deliveryCost, amountRule)} />
                    <Field label="Staff cost you" prefix={symbol} value={doc.staffCost} onChange={set('staffCost')} error={numberError(doc.staffCost, amountRule)} />
                    <Field label="Other costs of this job" prefix={symbol} value={doc.otherCost} onChange={set('otherCost')} error={numberError(doc.otherCost, amountRule)} />
                    <Field className="@md/calc:col-span-3 @md/calc:w-1/2" label="Card fee you pay" suffix="%" value={doc.cardFee} onChange={set('cardFee')} error={numberError(doc.cardFee, percentRule)} placeholder="e.g. 2.9" hint="When the customer pays by card. Counted on the whole total" />
                  </div>
                </details>
              </section>

              <section aria-label="Customer">
                <Title>Customer</Title>
                <div className="grid gap-3 @md/calc:grid-cols-2">
                  <Field label="Customer name" type="text" value={quote.customer} onChange={(customer) => change({ customer })} maxLength={200} />
                  <Field label="Phone or email" type="text" value={doc.contact} onChange={set('contact')} maxLength={200} />
                  <Field label="Date needed" type="date" value={quote.neededOn} onChange={(neededOn) => change({ neededOn })} />
                  <Field label="Guests (optional)" value={doc.guests} onChange={set('guests')} error={numberError(doc.guests, countRule)} />
                  <Field label="What it’s for" type="text" value={doc.eventName} onChange={set('eventName')} placeholder="e.g. Birthday, office lunch" maxLength={200} />
                  <Field label="Place or address" type="text" value={doc.venue} onChange={set('venue')} maxLength={300} />
                  {invoice ? (
                    <>
                      <Field label="Invoice date" type="date" value={doc.invoiceDate} onChange={set('invoiceDate')} />
                      <Field label="Payment due" type="date" value={doc.dueDate} onChange={set('dueDate')} />
                    </>
                  ) : (
                    <>
                      <Field label="Quote date" type="date" value={doc.date} onChange={set('date')} />
                      <Field label="Valid until" type="date" value={doc.validUntil} onChange={set('validUntil')} />
                    </>
                  )}
                </div>
                <TextArea className="mt-3" label="Notes for the customer" rows={3} value={doc.notes} onChange={set('notes')} placeholder="Flavors, colors, message on the cake" maxLength={3000} />
              </section>

              <section aria-label="Your business">
                <Title hint={start.shared ? 'From My business. What you change here is only for this one.' : 'Kept for your next quote.'}>Your business</Title>
                <TextArea label="Name and contact details" rows={4} value={doc.business} onChange={set('business')} placeholder={'Business name\nPhone, email, address'} maxLength={600} />
                <Field className="mt-3" label="How to pay (optional)" type="text" value={doc.payment} onChange={set('payment')} placeholder="e.g. Venmo @yourname, or Zelle to your phone number" maxLength={300} hint="Shown on the quote, the invoice and in the message." />
                <TextArea className="mt-3" label="Terms (change them to match how you work)" rows={4} value={doc.terms} onChange={set('terms')} maxLength={3000} />
                <button type="button" onClick={openBusiness} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">{start.shared ? 'Open My business' : 'Add your logo, tax and deposit once, in My business'}</button>
              </section>
            </div>

            <div className="min-w-0 self-start rounded-2xl border border-border bg-surface p-5 shadow-sm @4xl/calc:sticky @4xl/calc:top-20">
              <h3 className="text-lg font-bold text-text">{invoice ? 'Invoice total' : 'Quote total'}</h3>
              <div aria-live="polite" data-testid="quote-totals">
                <Row label="Items" value={money(totals.items)} />
                {totals.discount ? <Row label="Discount" value={`−${money(totals.discount)}`} /> : null}
                {totals.service ? <Row label="Service charge" value={money(totals.service)} /> : null}
                {totals.delivery ? <Row label="Delivery and setup" value={money(totals.delivery)} /> : null}
                {totals.staff ? <Row label="Staff" value={money(totals.staff)} /> : null}
                {totals.tax ? <Row label={taxName} value={money(totals.tax)} /> : null}
                <Row label="Total" value={money(totals.total)} strong />
                {guests > 0 ? <Row label="For each guest" value={money(totals.total / guests)} /> : null}
                {invoice && totals.paid ? <Row label={paidName(doc, totals)} value={`−${money(totals.paid)}`} /> : null}
                {invoice ? <Row label={totals.balance < 0 ? 'Overpaid' : 'Balance due'} value={money(Math.abs(totals.balance))} strong tone={totals.balance < 0 ? 'bad' : 'good'} />
                  : totals.deposit ? <><Row label="Deposit" value={money(totals.deposit)} /><Row label="Balance after deposit" value={money(totals.afterDeposit)} /></> : null}
              </div>
              <Profit profit={profit} money={money} />
              <div className="mt-5 flex flex-wrap items-start gap-2">
                <PrintButton build={() => quoteHtml(paper, country, { logo: start.logo })} title={name} event={given} disabled={!ready || waiting} />
                {ready ? <CopyButton text={() => quoteText(paper, country)} event={given}>Copy as message</CopyButton> : null}
                {ready ? (
                  <>
                    <a href={waiting ? undefined : emailUrl(quoteText(paper, country), name, doc.contact)} aria-disabled={waiting || undefined} onClick={() => given('tool_shared', { method: 'email' })} className={secondaryButtonClass}>Email it</a>
                    {/* A computer often has nothing that opens a text */}
                    <a href={waiting ? undefined : textUrl(quoteText(paper, country), doc.contact)} aria-disabled={waiting || undefined} onClick={() => given('tool_shared', { method: 'text' })} className={`${secondaryButtonClass} pointer-fine:hidden`}>Text it</a>
                    <a href={waiting ? undefined : whatsappUrl(quoteText(paper, country), doc.contact)} aria-disabled={waiting || undefined} target="_blank" rel="noopener noreferrer" onClick={() => given('tool_shared', { method: 'whatsapp' })} className={secondaryButtonClass}>WhatsApp</a>
                  </>
                ) : null}
              </div>
              <p className="mt-2 text-xs text-text-secondary">We don’t send anything. You send the PDF or the message yourself: these buttons open your own email, texts or WhatsApp with the message ready.</p>
              {handed && quote.status === 'draft' ? <button type="button" onClick={() => setStatusTo('sent')} className={`mt-2 ${secondaryButtonClass}`}>I sent it: mark as sent</button> : null}
              <div className="mt-4 border-t border-border pt-4">
                <SelectField label="Status" value={quote.status} onChange={setStatusTo} options={STATUS_OPTIONS[kind]} />
                <p role="status" className="mt-2 text-xs text-text-secondary">{SAVED_TEXT[status]}</p>
                {status === 'failed' ? <p role="alert" className="mt-2 text-xs font-semibold text-red-600">Not saved. What you typed is still here. <button type="button" onClick={flush} className="inline-flex min-h-11 items-center underline">Try again</button></p> : null}
                <div className="mt-2 flex flex-col items-stretch gap-2">
                  {!invoice && quote.status === 'accepted' ? <button type="button" onClick={toInvoice} className={secondaryButtonClass}>Turn into invoice</button> : null}
                  {plan.length ? <Link href={`/dashboard/dishes/batch?dishes=${planParam(plan)}`} onClick={() => track('quote_shopping_opened', { dish_count: plan.length })} className={secondaryButtonClass}>Shopping list for this order</Link> : null}
                  {saved.id ? <button type="button" onClick={async () => { await flush(); router.push(`/dashboard/quotes/edit?copy=${saved.id}`); }} className={secondaryButtonClass}>Copy to a new quote</button> : null}
                  {invoice ? <button type="button" onClick={() => change({ kind: 'quote', status: quote.status === 'paid' ? 'accepted' : quote.status })} className="min-h-11 text-sm font-semibold text-text-secondary underline">Change back to a quote</button> : null}
                  {saved.id ? <button type="button" onClick={() => setDeleting('ask')} className="min-h-11 text-sm font-semibold text-text-secondary underline hover:text-red-600">Delete</button> : null}
                </div>
              </div>
            </div>
          </div>
          {ready ? (
            <details className="mt-6 rounded-2xl border border-border bg-surface px-4" data-testid="quote-preview">
              <summary className="flex min-h-12 cursor-pointer items-center font-bold text-primary">See what your customer gets</summary>
              <iframe title="What your customer gets" sandbox="" srcDoc={quoteHtml(paper, country, { logo: start.logo }).replace('<body>', '<body style="padding:16px;zoom:.8">')} className="mb-4 h-[36rem] w-full rounded-lg border border-border bg-white" />
            </details>
          ) : null}
        </ToolShell>
      </div>
      {deleting ? <ConfirmDialog title={`Delete ${name}?`} message="It’s removed from your account. This can’t be undone." confirmLabel="Delete" busy={deleting === 'busy'} error={['ask', 'busy'].includes(deleting) ? '' : deleting} onConfirm={remove} onClose={() => setDeleting('')} /> : null}
    </>
  );
}
