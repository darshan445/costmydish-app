'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { StateStatement } from '@/components/FoodLabelMaker';
import { CheckField, Field, SelectField, TextArea } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { businessFromBefore, businessLimit, LABEL_BUSINESS_MAX, labelBusiness, quoteDetails } from '@/lib/business';
import { loadBusiness, saveBusiness } from '@/lib/business-store';
import { countryOf, countryRules, outsideUS } from '@/lib/country';
import { getCurrency } from '@/lib/currency';
import { loadAccountCurrency } from '@/lib/dashboard-data';
import { loadOldLabelSettings } from '@/lib/dish-label-store';
import { HOME_KITCHEN_EXAMPLE } from '@/lib/food-label';
import { amountRule, percentRule } from '@/lib/quote';
import { loadOldQuoteBusiness } from '@/lib/quote-store';
import { PhotoError, smallLogo } from '@/lib/recipe-photo';
import { numberError } from '@/lib/tool-number';
import { useDashboardUser } from '../DashboardGate';
import { ErrorState, ListSkeleton, PageBody, PageHeader, primaryButtonClass, secondaryButtonClass } from '../ui';

function Card({ title, text, children }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <h2 className="font-extrabold text-text">{title}</h2>
      {text ? <p className="mt-0.5 text-xs text-text-secondary">{text}</p> : null}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Logo({ logo, onChange }) {
  const [problem, setProblem] = useState('');
  async function pick(event) {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    setProblem('');
    try {
      onChange(await smallLogo(file));
    } catch (error) {
      setProblem(error instanceof PhotoError ? error.message : 'That picture didn’t work. Try another one.');
    }
  }
  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex h-24 w-40 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- her own picture, kept as text with her account */}
          {logo ? <img src={logo} alt="Your logo" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-text-secondary">No logo yet</span>}
        </span>
        <span className="flex flex-wrap gap-2">
          <label className={`${secondaryButtonClass} cursor-pointer focus-within:ring-2 focus-within:ring-primary/30`}>
            {logo ? 'Change logo' : 'Add your logo'}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={pick} className="sr-only" />
          </label>
          {logo ? <button type="button" onClick={() => onChange(null)} className="min-h-11 px-2 text-sm font-semibold text-text-secondary underline hover:text-red-600">Remove</button> : null}
        </span>
      </div>
      {problem ? <p role="alert" className="mt-2 text-xs font-semibold text-red-600">{problem}</p> : <p className="mt-2 text-xs text-text-secondary">A PNG or JPG. It prints on quotes, invoices and price lists, and on a label when you want it there.</p>}
    </div>
  );
}

/** What her customers see: the top of an invoice and the maker on a label. */
function Preview({ business, logo }) {
  const [name, ...rest] = quoteDetails(business).split('\n');
  return (
    <div className="space-y-4 lg:sticky lg:top-6">
      <section className="rounded-2xl border border-border bg-surface p-4" data-testid="business-on-invoice">
        <h2 className="text-xs font-bold text-text-secondary">On quotes and invoices</h2>
        <div className="mt-2 rounded-lg border border-border bg-white p-4 text-black">
          {/* eslint-disable-next-line @next/next/no-img-element -- her own picture, kept as text with her account */}
          {logo ? <img src={logo} alt="" className="mb-2 max-h-16 max-w-[70%]" /> : null}
          <p className="text-lg font-bold">Invoice</p>
          <p className="whitespace-pre-line text-xs leading-relaxed [overflow-wrap:anywhere]">{name ? [name, ...rest].join('\n') : 'Your business name'}</p>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-surface p-4" data-testid="business-on-label">
        <h2 className="text-xs font-bold text-text-secondary">On food labels</h2>
        <p className="mt-2 whitespace-pre-line rounded-lg border border-border bg-white p-4 text-xs leading-relaxed text-black [overflow-wrap:anywhere]">{labelBusiness(business) || 'Your business name and address'}</p>
      </section>
    </div>
  );
}

/** back: only a page of the dashboard, never an address from outside. */
const safeBack = (value) => (/^\/dashboard\/[\w/?=&%.-]*$/.test(value ?? '') ? value : null);

function BusinessForm({ user, start, back }) {
  const [business, setBusiness] = useState(start.business);
  const [logo, setLogo] = useState(start.logo);
  const [stored, setStored] = useState(start.isNew ? null : JSON.stringify([start.business, start.logo]));
  const [state, setState] = useState('');
  const country = countryOf(user);
  const rules = countryRules(country);
  const outside = outsideUS(country);
  const { symbol } = getCurrency(start.currency);
  const dirty = JSON.stringify([business, logo]) !== stored;

  useEffect(() => {
    if (!dirty || stored === null) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, stored]);

  const change = (patch) => { setBusiness((before) => ({ ...before, ...patch })); setState(''); };
  const set = (key) => (value) => change({ [key]: value });
  const text = (key, label, props = {}) => <Field label={label} type="text" value={business[key]} onChange={set(key)} maxLength={businessLimit(key)} {...props} />;
  const taxError = numberError(business.tax, percentRule);
  const cardFeeError = numberError(business.cardFee, percentRule);
  const depositError = numberError(business.deposit, business.depositType === 'percent' ? percentRule : amountRule);
  const tooLong = labelBusiness({ ...business, phoneOnLabel: true }).length >= LABEL_BUSINESS_MAX;
  const problem = !business.name.trim() ? 'Add your business name first.' : taxError || depositError || cardFeeError ? 'Fix the number marked in red.' : '';

  async function save(event) {
    event.preventDefault();
    if (problem) { setState('problem'); return; }
    setState('saving');
    try {
      await saveBusiness(user.id, { profile: business, logo });
      setStored(JSON.stringify([business, logo]));
      setState('saved');
      track('business_saved', { logo: Boolean(logo), state: business.state || null, tax: Boolean(business.tax.trim()), first: stored === null });
    } catch {
      setState('failed');
    }
  }

  return (
    <form onSubmit={save} className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" noValidate>
      <div className="min-w-0 space-y-4">
        {start.filled && stored === null ? <p role="status" className="rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary-dark">We filled this in from your quotes and labels. Check it and save.</p> : null}
        <Card title="Name and contact">
          {text('name', 'Business name')}
          <TextArea label="Address" rows={2} value={business.address} onChange={set('address')} maxLength={businessLimit('address')} placeholder={rules.address} hint={outside ? undefined : 'Most states want it on every label, with the ZIP code.'} />
          <div className="grid gap-3 sm:grid-cols-2">
            {text('phone', 'Phone (optional)')}
            {text('email', 'Email (optional)')}
            {text('website', 'Website (optional)')}
            {text('registration', 'Registration or permit number (optional)', { placeholder: 'e.g. Reg. no. 12345', hint: 'Prints on your labels as you type it.' })}
          </div>
          <CheckField label="Put my phone number on labels too" checked={business.phoneOnLabel} onChange={set('phoneOnLabel')} />
          {tooLong ? <p className="text-xs font-semibold text-amber-800">This is a lot of text for a label. Shorten it so it fits.</p> : null}
        </Card>
        <Card title="Logo"><Logo logo={logo} onChange={(next) => { setLogo(next); setState(''); }} /></Card>
        <Card title="Tax, deposit and payment" text="Every new quote and invoice starts with these. You can still change them on one of them.">
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <Field label={`${rules.tax} rate (optional)`} suffix="%" value={business.tax} onChange={set('tax')} error={taxError} hint="Rules differ by place" />
            <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] items-start gap-2">
              <Field label="Deposit to book" value={business.deposit} onChange={set('deposit')} error={depositError} />
              <SelectField label="Deposit as" value={business.depositType} onChange={set('depositType')} options={[['percent', '% of total'], ['amount', `${symbol} amount`]]} />
            </div>
          </div>
          <CheckField label="Charge tax on delivery, staff and service too" checked={business.taxFees} onChange={set('taxFees')} />
          <Field className="sm:w-1/2 sm:pr-1.5" label="Card fee you pay (optional)" suffix="%" value={business.cardFee} onChange={set('cardFee')} error={cardFeeError} placeholder="e.g. 2.9" hint="Taken off the profit only you see. Never on the quote" />
          {text('payment', 'How to pay (optional)', { placeholder: 'e.g. Venmo @yourname, or Zelle to your phone number' })}
          <TextArea label="Terms" rows={4} value={business.terms} onChange={set('terms')} maxLength={businessLimit('terms')} />
        </Card>
        {outside ? null : (
          <Card title="Home kitchen" text="Many states want a set sentence on food made at home. Pick yours once and every label has it.">
            <CheckField label="I sell food made in my home kitchen" checked={business.homeKitchen} onChange={set('homeKitchen')} />
            {business.homeKitchen ? <StateStatement homeState={business.state} statement={business.statement || (business.state ? '' : HOME_KITCHEN_EXAMPLE)} onChange={({ homeState, statement }) => change({ state: homeState, statement })} maxLength={businessLimit('statement')} /> : null}
          </Card>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={state === 'saving' || !dirty} className={primaryButtonClass}>{state === 'saving' ? 'Saving…' : 'Save'}</button>
          {back && state === 'saved' ? <Link href={back} className={secondaryButtonClass}>Back to where you were</Link> : null}
          <p role="status" className="text-sm font-semibold text-emerald-700">{state === 'saved' ? 'Saved. New quotes and all your labels use this.' : ''}</p>
        </div>
        {state === 'problem' && problem ? <p role="alert" className="text-sm font-semibold text-red-600">{problem}</p> : null}
        {state === 'failed' ? <p role="alert" className="text-sm font-semibold text-red-600">Not saved. What you typed is still here. Please try again.</p> : null}
      </div>
      <Preview business={business} logo={logo} />
    </form>
  );
}

export function BusinessClient() {
  const user = useDashboardUser();
  const back = safeBack(useSearchParams().get('back'));
  const [start, setStart] = useState(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      const [mine, currency] = await Promise.all([loadBusiness(user.id), loadAccountCurrency(user.id)]);
      if (mine) { setStart({ business: mine.profile, logo: mine.logo, currency: currency.code, isNew: false }); return; }
      const [label, quote] = await Promise.all([loadOldLabelSettings(user.id), loadOldQuoteBusiness(user.id)]);
      setStart({ business: businessFromBefore({ label, quote }), logo: null, currency: currency.code, isNew: true, filled: Boolean(label?.business || quote?.details) });
    } catch {
      setFailed(true);
    }
  }, [user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  return (
    <PageBody>
      <div className="ph-no-capture">
        {back ? <Link href={back} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-text-secondary hover:text-primary">← Back</Link> : null}
        <PageHeader title="My business" subtitle="Type it once. Your quotes, invoices, price lists and food labels use it." />
        {failed ? <div className="mt-6"><ErrorState message="Couldn’t load your business details." onRetry={refresh} /></div>
          : start ? <BusinessForm user={user} start={start} back={back} /> : <div className="mt-6"><ListSkeleton rows={4} /></div>}
      </div>
    </PageBody>
  );
}
