'use client';

import { track } from '@/lib/analytics';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { openBillingPortal, startCheckout, waitForPlan } from '@/lib/billing';
import { COUNTRIES, COUNTRY_OPTIONS, countryOf } from '@/lib/country';
import { CURRENCIES, getCurrency } from '@/lib/currency';
import {
  changePassword,
  deleteAccount,
  loadSettings,
  sendFeedback,
  updateSettings,
} from '@/lib/dashboard-data';
import { foodCostPercentError, parseDecimal } from '@/lib/food-cost';
import {
  APP_NOTE,
  BUSINESS_MONTHLY_PRICE,
  HOBBYIST_FEATURES,
  PAID_PLANS,
  WEB_BILLING_ENABLED,
  PAID_FEATURE_COPY,
  STARTER_MONTHLY_PRICE,
  STARTER_SOLVES,
  planLimits,
  recipesUsed,
} from '@/lib/plans';
import { saveCountry } from '@/lib/use-country';
import { passwordError, signOut } from '@/lib/web-auth';
import { useDashboardUser } from '../DashboardGate';
import {
  Dialog,
  ErrorState,
  PageBody,
  PageHeader,
  SearchInput,
  dangerButtonClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../ui';

const UNIT_SYSTEMS = [
  { value: 'metric', label: 'Metric', hint: 'g, kg, ml, L' },
  { value: 'imperial', label: 'Imperial', hint: 'oz, lb, cups, fl oz' },
];
const planLabel = (settings) => planLimits(settings?.tier).name;
const APPLE_SUBSCRIPTIONS = 'https://apps.apple.com/account/subscriptions';
const GOOGLE_SUBSCRIPTIONS = 'https://play.google.com/store/account/subscriptions';
const FEEDBACK_MAX_LENGTH = 2000;

const inputClass =
  'w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function Section({ title, note, children }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-text-secondary">{title}</h2>
      {children}
      {note ? <p className="mt-2 px-1 text-xs leading-relaxed text-text-secondary">{note}</p> : null}
    </section>
  );
}

function Card({ children }) {
  return <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">{children}</div>;
}

function Chevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-text-secondary/70" aria-hidden>
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

const rowClass = 'flex min-h-14 w-full items-center justify-between gap-4 px-4 py-3 text-left';

/** One settings row: a button when `onClick` is set, a link when `href` is set, plain text otherwise. */
function Row({ label, description, value, onClick, href, external, danger }) {
  const body = (
    <>
      <span className="min-w-0">
        <span className={`block text-sm font-medium ${danger ? 'text-red-600' : 'text-text'}`}>{label}</span>
        {description ? <span className="mt-0.5 block text-xs text-text-secondary">{description}</span> : null}
      </span>
      <span className="flex min-w-0 shrink-0 items-center gap-2">
        {value != null ? <span className="truncate text-sm text-text-secondary">{value}</span> : null}
        {onClick || href ? <Chevron /> : null}
      </span>
    </>
  );
  const interactive = `${rowClass} transition hover:bg-surface-alt`;
  if (href) {
    return external ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className={interactive}>{body}</a>
    ) : (
      <Link href={href} className={interactive}>{body}</Link>
    );
  }
  if (onClick) return <button type="button" onClick={onClick} className={interactive}>{body}</button>;
  return <div className={rowClass}>{body}</div>;
}

function PlanBadge({ isFree, label }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${isFree ? 'bg-surface-alt text-text-secondary' : 'bg-emerald-100 text-primary'}`}>
      {label ?? (isFree ? 'Free' : 'Paid')}
    </span>
  );
}

function UsageBar({ label, used, limit }) {
  const full = used >= limit;
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="text-text-secondary">{label}</span>
        <span className="font-semibold text-text">{used} / {limit}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-border">
        <div className={`h-full rounded-full ${full ? 'bg-red-500' : 'bg-primary'}`} style={{ width: `${Math.min((used / limit) * 100, 100)}%` }} />
      </div>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="mt-0.5 shrink-0 text-primary" aria-hidden>
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}

function ManageSubscription({ webBilled, onManage }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function manage() {
    setBusy(true);
    setError('');
    try {
      await onManage();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 border-t border-border pt-4">
      <p className="text-sm font-semibold text-text">Manage or cancel your subscription</p>
      {webBilled ? (
        <>
          <p className="mt-0.5 text-xs text-text-secondary">Update your card, download invoices or cancel.</p>
          <button type="button" onClick={manage} disabled={busy} className={`${secondaryButtonClass} mt-3`}>
            {busy ? 'Opening…' : 'Manage billing'}
          </button>
          {error ? <p className="mt-2 text-sm font-semibold text-red-600" role="alert">{error}</p> : null}
        </>
      ) : (
        <>
          <p className="mt-0.5 text-xs text-text-secondary">Use the store you subscribed with.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={APPLE_SUBSCRIPTIONS} target="_blank" rel="noopener noreferrer" className={secondaryButtonClass}>App Store</a>
            <a href={GOOGLE_SUBSCRIPTIONS} target="_blank" rel="noopener noreferrer" className={secondaryButtonClass}>Google Play</a>
          </div>
        </>
      )}
    </div>
  );
}

function SubscriptionCard({ settings, onUpgrade, onManage }) {
  const limits = planLimits(settings.tier);
  const recipes = <UsageBar label="Recipes" used={recipesUsed(settings.tier, { dishes: settings.dishCount, unpriced: settings.unpricedCount })} limit={limits.dishes} />;
  if (settings.isFree) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-base font-bold text-text">Free plan</p>
            <p className="mt-0.5 text-sm text-text-secondary">Limited features</p>
          </div>
          <PlanBadge isFree />
        </div>
        <div className="mt-5 space-y-3">
          {recipes}
          <UsageBar label="Ingredients" used={settings.ingredientCount} limit={limits.ingredients} />
        </div>
        <button type="button" onClick={onUpgrade} className={`${primaryButtonClass} mt-5 w-full`}>
          Choose a plan
        </button>
        <p className="mt-2 text-center text-xs text-text-secondary">
          {WEB_BILLING_ENABLED
            ? `From ${STARTER_MONTHLY_PRICE}/mo. One account for the website and the mobile app.`
            : `From ${STARTER_MONTHLY_PRICE}/mo (USD). Business is ${BUSINESS_MONTHLY_PRICE}/mo. Upgrades are made in the CostMyDish app through the App Store or Google Play.`}
        </p>
      </div>
    );
  }
  const paidThrough = settings.expiresAt ? formatDate(settings.expiresAt) : null;
  const features = PAID_PLANS[settings.tier]?.features ?? HOBBYIST_FEATURES;
  // Whoever pays on the web can move to Business here; store subscribers change plan in the app.
  const canUpgradeHere = !settings.isBusiness && settings.webBilled;
  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-base font-bold text-text">{planLabel(settings)} plan</p>
          <p className="mt-0.5 text-sm text-text-secondary">
            {paidThrough
              ? `${settings.webBilled ? 'Renews' : 'Paid through'} ${paidThrough}`
              : settings.isBusiness
                ? 'Unlimited recipes & ingredients'
                : `Up to ${limits.dishes} recipes`}
          </p>
        </div>
        <PlanBadge isFree={false} label="Active" />
      </div>
      {!settings.isBusiness ? (
        <div className="mt-5 space-y-3">
          {recipes}
          {Number.isFinite(limits.ingredients) ? <UsageBar label="Ingredients" used={settings.ingredientCount} limit={limits.ingredients} /> : null}
        </div>
      ) : null}
      <ul className="mt-4 space-y-1.5">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-sm text-text">
            <CheckIcon />
            {feature}
          </li>
        ))}
      </ul>
      {!settings.isBusiness ? (
        canUpgradeHere ? (
          <button type="button" onClick={onUpgrade} className={`${primaryButtonClass} mt-5 w-full`}>
            Upgrade to Business
          </button>
        ) : (
          <p className="mt-4 text-xs text-text-secondary">To move to Business, change your plan in the CostMyDish app.</p>
        )
      ) : null}
      <ManageSubscription webBilled={settings.webBilled} onManage={onManage} />
    </div>
  );
}

function PlanTab({ selected, children, onSelect }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onSelect}
      className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold transition ${selected ? 'bg-surface text-primary shadow-sm' : 'text-text-secondary hover:text-text'}`}
    >
      {children}
    </button>
  );
}

function UpgradeDialog({ currentTier, initialPlan, reason, trigger, onChanged, onClose }) {
  // Opens on Business, which website buyers choose; "Get Starter" on the pricing cards opens on Starter.
  const [plan, setPlan] = useState(initialPlan ?? 'business');
  const [period, setPeriod] = useState('monthly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const details = PAID_PLANS[plan];
  const isAnnual = period === 'annual';
  const isCurrent = plan === currentTier;
  const offerStarter = plan === 'business' && currentTier === 'free' && !initialPlan && (!trigger || STARTER_SOLVES.includes(trigger));

  async function checkout() {
    setBusy(true);
    setError('');
    track('checkout_started', { plan, period, current_plan: currentTier ?? 'free', trigger: trigger ?? 'settings' });
    try {
      const result = await startCheckout(plan, period);
      if (result === 'changed') onChanged(plan);
      // 'redirecting': the browser is on its way to the Dodo checkout page
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Choose a plan"
      onClose={onClose}
      busy={busy}
      footer={(
        <>
          <button type="button" onClick={onClose} disabled={busy} className={secondaryButtonClass}>Maybe later</button>
          <button type="button" onClick={checkout} disabled={busy || isCurrent} className={primaryButtonClass}>
            {busy ? 'Opening checkout…' : isCurrent ? 'Your current plan' : `Continue with ${details.name}`}
          </button>
        </>
      )}
    >
      {reason ? <p className="mb-4 text-sm text-text-secondary">{reason}</p> : null}

      <div role="tablist" aria-label="Plan" className="flex gap-1 rounded-xl bg-surface-alt p-1">
        <PlanTab selected={plan === 'starter'} onSelect={() => setPlan('starter')}>Starter</PlanTab>
        <PlanTab selected={plan === 'business'} onSelect={() => setPlan('business')}>Business</PlanTab>
      </div>

      {offerStarter ? (
        <p className="mt-2 px-1 text-sm text-text-secondary">
          Only need food costing? <button type="button" onClick={() => setPlan('starter')} className="min-h-11 font-semibold text-primary underline">Starter is {STARTER_MONTHLY_PRICE} a month</button>
        </p>
      ) : null}

      <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 px-1">
        <span className="text-sm font-semibold text-text">
          Pay yearly
          {details.savingsPercent ? <span className="font-medium text-primary"> · Save {details.savingsPercent}%</span> : null}
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={isAnnual}
          onChange={(event) => setPeriod(event.target.checked ? 'annual' : 'monthly')}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className={`relative h-6 w-11 shrink-0 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40 ${isAnnual ? 'bg-primary' : 'bg-border'}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${isAnnual ? 'left-[22px]' : 'left-0.5'}`} />
        </span>
      </label>

      <div className="mt-4 rounded-2xl border-2 border-primary bg-emerald-50/60 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-base font-extrabold text-text">{details.name}</p>
            <p className="mt-0.5 text-xs font-semibold text-primary">
              {details.badge}
            </p>
          </div>
          <p className="shrink-0 text-right">
            <span className="text-2xl font-extrabold text-text">{isAnnual ? details.annual : details.monthly}</span>
            <span className="text-sm text-text-secondary">{isAnnual ? '/yr' : '/mo'}</span>
          </p>
        </div>
        <p className="mt-2 text-xs text-text-secondary">{isAnnual ? `That’s ${details.annualPerMonth} a month.` : `Or ${details.annualPerMonth} a month when you pay ${details.annual} a year.`}</p>
        <ul className="mt-4 space-y-1.5">
          {details.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-sm text-text">
              <CheckIcon />
              {feature}
            </li>
          ))}
        </ul>
        <p className="mt-4 border-t border-primary/20 pt-3 text-xs leading-relaxed text-text-secondary" data-testid="app-note">{APP_NOTE[plan]}</p>
      </div>

      {error ? <p className="mt-3 text-sm font-semibold text-red-600" role="alert">{error}</p> : null}

      <p className="mt-4 text-xs leading-relaxed text-text-secondary">
        Prices in USD. Renews automatically until you cancel — cancel anytime. Payments are handled by Dodo Payments,
        our Merchant of Record; tax may be added at checkout. See our <Link href="/terms" className="underline">Terms</Link> and{' '}
        <Link href="/refund-policy" className="underline">Refund Policy</Link>.
      </p>
    </Dialog>
  );
}

function ActivatingDialog() {
  return (
    <Dialog title="Activating your plan…" onClose={() => {}} busy>
      <div className="flex items-center gap-3">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden />
        <p className="text-sm text-text-secondary">Payment received. Unlocking your account — this takes a few seconds.</p>
      </div>
    </Dialog>
  );
}

function CurrencyDialog({ current, dishCount, onSave, onClose }) {
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const results = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return CURRENCIES;
    return CURRENCIES.filter((c) => c.code.toLowerCase().includes(query) || c.label.toLowerCase().includes(query));
  }, [search]);

  async function apply(code) {
    setSaving(true);
    setError('');
    try {
      await onSave(code);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  function choose(code) {
    if (code === current) return onClose();
    if (dishCount > 0) return setPending(code);
    return apply(code);
  }

  if (pending) {
    const next = getCurrency(pending);
    return (
      <Dialog
        title="Change currency?"
        onClose={onClose}
        busy={saving}
        footer={(
          <>
            <button type="button" onClick={() => setPending(null)} disabled={saving} className={secondaryButtonClass}>Cancel</button>
            <button type="button" onClick={() => apply(pending)} disabled={saving} className={dangerButtonClass}>
              {saving ? 'Saving…' : `Change to ${next.code}`}
            </button>
          </>
        )}
      >
        <p className="text-sm leading-relaxed text-text-secondary">
          Changing currency won’t convert your existing recipe prices. You’ll need to update them manually.
        </p>
        {error ? <p className="mt-3 text-sm font-semibold text-red-600" role="alert">{error}</p> : null}
      </Dialog>
    );
  }

  return (
    <Dialog title="Select currency" onClose={onClose} busy={saving}>
      <SearchInput value={search} onChange={setSearch} placeholder="Search currency or country" />
      {error ? <p className="mt-3 text-sm font-semibold text-red-600" role="alert">{error}</p> : null}
      <ul className="mt-3 max-h-80 overflow-y-auto rounded-xl border border-border" role="listbox" aria-label="Currencies">
        {results.map((c) => {
          const selected = c.code === current;
          return (
            <li key={c.code} role="option" aria-selected={selected}>
              <button
                type="button"
                onClick={() => choose(c.code)}
                disabled={saving}
                className={`flex min-h-12 w-full items-center gap-3 border-b border-border px-4 text-left text-sm last:border-b-0 hover:bg-surface-alt ${selected ? 'bg-emerald-50' : ''}`}
              >
                <span className="w-10 text-center font-bold text-primary">{c.symbol}</span>
                <span className="flex-1 text-text">{c.label} ({c.code})</span>
                {selected ? <span className="font-bold text-primary" aria-hidden>✓</span> : null}
              </button>
            </li>
          );
        })}
        {results.length === 0 ? (
          <li className="px-4 py-6 text-center text-sm text-text-secondary">No currency matches “{search.trim()}”</li>
        ) : null}
      </ul>
    </Dialog>
  );
}

function CountryDialog({ current, onSave, onClose }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function choose(value) {
    if (value === current) return onClose();
    setSaving(true);
    setError('');
    try {
      await onSave(value);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Dialog title="Country you sell in" onClose={onClose} busy={saving}>
      <p className="text-sm text-text-secondary">Sets dates, the name of the tax, paper size and the first choices on labels. Our label rules are the US ones, so sellers elsewhere see a reminder to check their own.</p>
      <div className="mt-4 space-y-2">
        {COUNTRY_OPTIONS.map(([code, name]) => (
          <button key={code} type="button" onClick={() => choose(code)} disabled={saving} aria-pressed={code === current} className={`flex min-h-11 w-full items-center justify-between rounded-xl border px-4 text-left text-sm font-semibold text-text transition ${code === current ? 'border-primary bg-emerald-50' : 'border-border hover:bg-surface-alt'}`}>
            {name}
            {code === current ? <span className="font-bold text-primary" aria-hidden>✓</span> : null}
          </button>
        ))}
      </div>
      {error ? <p className="mt-3 text-sm font-semibold text-red-600" role="alert">{error}</p> : null}
    </Dialog>
  );
}

function UnitSystemDialog({ current, onSave, onClose }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function choose(value) {
    if (value === current) return onClose();
    setSaving(true);
    setError('');
    try {
      await onSave(value);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Dialog title="Select unit system" onClose={onClose} busy={saving}>
      <p className="text-sm text-text-secondary">New ingredients start in these units, here and in the app. You can still pick any unit for each one.</p>
      <div className="mt-4 space-y-2">
        {UNIT_SYSTEMS.map((system) => {
          const selected = system.value === current;
          return (
            <button
              key={system.value}
              type="button"
              onClick={() => choose(system.value)}
              disabled={saving}
              aria-pressed={selected}
              className={`flex min-h-14 w-full items-center justify-between rounded-xl border px-4 text-left transition ${selected ? 'border-primary bg-emerald-50' : 'border-border hover:bg-surface-alt'}`}
            >
              <span>
                <span className="block text-sm font-semibold text-text">{system.label}</span>
                <span className="block text-xs text-text-secondary">{system.hint}</span>
              </span>
              {selected ? <span className="font-bold text-primary" aria-hidden>✓</span> : null}
            </button>
          );
        })}
      </div>
      {error ? <p className="mt-3 text-sm font-semibold text-red-600" role="alert">{error}</p> : null}
    </Dialog>
  );
}

function FoodCostDialog({ current, onSave, onClose }) {
  const [value, setValue] = useState(String(current));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const problem = foodCostPercentError(value);
    if (problem) return setError(problem);
    setSaving(true);
    try {
      await onSave(parseDecimal(value));
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Dialog title="Default food cost %" onClose={onClose} busy={saving}>
      <form onSubmit={handleSubmit} noValidate>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-text-secondary">Target food cost percentage</span>
          <span className="flex items-center rounded-lg border border-border bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
            <input
              value={value}
              onChange={(event) => { setValue(event.target.value); setError(''); }}
              inputMode="decimal"
              autoFocus
              className="w-full rounded-lg bg-transparent px-3 py-2.5 text-sm text-text outline-none"
            />
            <span className="pr-3 text-sm font-medium text-text-secondary">%</span>
          </span>
          {error ? (
            <span className="mt-1 block text-xs font-semibold text-red-600" role="alert">{error}</span>
          ) : (
            <span className="mt-1 block text-xs text-text-secondary">Typical range: 25–35%. Used for new recipes.</span>
          )}
        </label>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={saving} className={secondaryButtonClass}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButtonClass}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Dialog>
  );
}

function PasswordDialog({ email, onDone, onClose }) {
  const [values, setValues] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key) => (event) => {
    setValues((prev) => ({ ...prev, [key]: event.target.value }));
    setErrors((prev) => ({ ...prev, [key]: null }));
    setFormError('');
  };

  async function handleSubmit(event) {
    event.preventDefault();
    const next = {
      current: values.current ? null : 'Current password is required',
      next: passwordError(values.next),
      confirm: !values.confirm ? 'Confirm your new password' : values.confirm !== values.next ? 'Passwords do not match' : null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setSaving(true);
    try {
      await changePassword(email, values.current, values.next);
      onDone();
    } catch (err) {
      if (err.code === 'wrong_password') setErrors({ current: err.message });
      else setFormError(err.message);
      setSaving(false);
    }
  }

  const fields = [
    ['current', 'Current password', 'current-password', 'Your current password'],
    ['next', 'New password', 'new-password', 'Min. 6 characters'],
    ['confirm', 'Confirm new password', 'new-password', 'Repeat new password'],
  ];

  return (
    <Dialog title="Change password" onClose={onClose} busy={saving}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="text-sm text-text-secondary">Enter your current password, then choose a new one. It changes in the app too.</p>
        {fields.map(([key, label, autoComplete, placeholder]) => (
          <label key={key} className="block">
            <span className="mb-1 block text-xs font-semibold text-text-secondary">{label}</span>
            <input
              type="password"
              value={values[key]}
              onChange={set(key)}
              autoComplete={autoComplete}
              placeholder={placeholder}
              className={`${inputClass} ${errors[key] ? 'border-red-500' : ''}`}
            />
            {errors[key] ? <span className="mt-1 block text-xs font-semibold text-red-600">{errors[key]}</span> : null}
          </label>
        ))}
        {formError ? <p className="text-sm font-semibold text-red-600" role="alert">{formError}</p> : null}
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={saving} className={secondaryButtonClass}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButtonClass}>{saving ? 'Updating…' : 'Update password'}</button>
        </div>
      </form>
    </Dialog>
  );
}

function FeedbackDialog({ userId, onDone, onClose }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!message.trim()) return setError('Please write a short message.');
    setSending(true);
    try {
      await sendFeedback(userId, message);
      onDone();
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  }

  return (
    <Dialog title="Send feedback" onClose={onClose} busy={sending}>
      <form onSubmit={handleSubmit} noValidate>
        <label className="block">
          <span className="mb-1 block text-sm text-text-secondary">Questions, bugs or ideas — we read every message.</span>
          <textarea
            value={message}
            onChange={(event) => { setMessage(event.target.value); setError(''); }}
            rows={5}
            maxLength={FEEDBACK_MAX_LENGTH}
            autoFocus
            placeholder="Tell us what’s on your mind…"
            className={`${inputClass} mt-2 resize-y`}
          />
        </label>
        {error ? <p className="mt-2 text-sm font-semibold text-red-600" role="alert">{error}</p> : null}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={sending} className={secondaryButtonClass}>Cancel</button>
          <button type="submit" disabled={sending} className={primaryButtonClass}>{sending ? 'Sending…' : 'Send'}</button>
        </div>
      </form>
    </Dialog>
  );
}

function ConfirmAction({ title, message, confirmLabel, busyLabel, cancelLabel = 'Cancel', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleConfirm() {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={title}
      onClose={onClose}
      busy={busy}
      footer={(
        <>
          <button type="button" onClick={onClose} disabled={busy} className={secondaryButtonClass}>{cancelLabel}</button>
          <button type="button" onClick={handleConfirm} disabled={busy} className={dangerButtonClass}>{busy ? busyLabel : confirmLabel}</button>
        </>
      )}
    >
      <p className="whitespace-pre-line text-sm leading-relaxed text-text-secondary">{message}</p>
      {error ? <p className="mt-3 text-sm font-semibold text-red-600" role="alert">{error}</p> : null}
    </Dialog>
  );
}

export function SettingsClient() {
  const user = useDashboardUser();
  const country = countryOf(user);
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState('');
  const [upgradeReason, setUpgradeReason] = useState('');
  const [upgradePlan, setUpgradePlan] = useState(null);
  const [upgradeTrigger, setUpgradeTrigger] = useState(null);

  const refresh = useCallback(async () => {
    setLoadError(false);
    try {
      setSettings(await loadSettings(user.id));
    } catch {
      setLoadError(true);
    }
  }, [user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  const openUpgrade = useCallback(() => {
    if (WEB_BILLING_ENABLED) setDialog('upgrade');
    else window.location.assign('/get?c=dashboard-upgrade');
  }, []);

  const tier = settings?.tier;

  // ?upgrade=limit comes from the "Choose a plan" links shown when a dish or library limit is hit, ?upgrade=starter|business from the pricing section (hobbyist in older links);
  // ?checkout=done is where Dodo sends the browser back after payment.
  useEffect(() => {
    if (tier === undefined) return;
    const params = new URLSearchParams(window.location.search);
    const upgrade = params.get('upgrade');
    const checkoutDone = params.get('checkout') === 'done';
    if (upgrade === null && !checkoutDone) return;
    params.delete('upgrade');
    params.delete('checkout');
    const query = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
    if (checkoutDone) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- shows progress while the webhook unlocks the plan
      setDialog('activating');
      waitForPlan(user.id).then((active) => handlePaid(active));
      return;
    }
    if (tier !== 'business') {
      if (upgrade === 'limit') {
        setUpgradeReason(`You’ve reached a limit on the ${planLimits(tier).name} plan.`);
      }
      // ?upgrade=export|priceHistory comes from a locked download or price history button
      if (Object.hasOwn(PAID_FEATURE_COPY, upgrade)) setUpgradeReason(PAID_FEATURE_COPY[upgrade]);
      if (upgrade === 'starter' || upgrade === 'hobbyist' || upgrade === 'business') setUpgradePlan(upgrade === 'business' ? 'business' : 'starter');
      setUpgradeTrigger(upgrade);
      openUpgrade();
    }
    // handlePaid only reads stable setters and refresh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier, openUpgrade, user.id]);

  function handlePaid(active) {
    setDialog(null);
    setToast(active ? 'Welcome — your paid plan is active' : 'Payment received — your plan switches on within a minute');
    refresh();
  }

  async function handlePlanChanged(plan) {
    setDialog('activating');
    handlePaid(await waitForPlan(user.id, plan));
  }

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const closeDialog = useCallback(() => {
    setDialog(null);
    setUpgradeReason('');
    setUpgradePlan(null);
    setUpgradeTrigger(null);
  }, []);

  function done(message) {
    setDialog(null);
    setToast(message);
  }

  async function save(updates, local, message) {
    await updateSettings(user.id, updates);
    setSettings((prev) => ({ ...prev, ...local }));
    done(message);
  }

  async function handleSignOut() {
    await signOut();
    window.location.replace('/login');
  }

  async function handleDelete() {
    await deleteAccount();
    window.location.replace('/');
  }

  const currency = settings ? getCurrency(settings.currency) : null;

  return (
    <PageBody>
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Settings" subtitle="Your account, plan and preferences. Changes apply in the app too." />

        {loadError && !settings ? (
          <div className="mt-8">
            <ErrorState message="Couldn’t load your settings." onRetry={refresh} />
          </div>
        ) : !settings ? (
          <div className="mt-8 space-y-6" aria-busy="true" aria-label="Loading">
            {[0, 1, 2].map((n) => <div key={n} className="h-40 animate-pulse rounded-2xl border border-border bg-surface" />)}
          </div>
        ) : (
          <>
            <Section title="Account">
              <Card>
                <Row label="Email" value={user.email} />
                <Row label="Plan" value={<PlanBadge isFree={settings.isFree} label={planLabel(settings)} />} />
                <Row label="Change password" onClick={() => setDialog('password')} />
              </Card>
            </Section>

            <Section title="Subscription">
              <SubscriptionCard settings={settings} onUpgrade={openUpgrade} onManage={openBillingPortal} />
            </Section>

            <Section title="Preferences">
              <Card>
                <Row label="My business" description="Name, address, logo, tax and deposit" href="/dashboard/business" />
                <Row label="Currency" value={`${currency.code} (${currency.symbol})`} onClick={() => setDialog('currency')} />
                <Row label="Country you sell in" description="Dates, tax name, paper size and labels" value={country ? COUNTRIES[country].name : 'Not chosen'} onClick={() => setDialog('country')} />
                <Row
                  label="Unit system"
                  value={UNIT_SYSTEMS.find((s) => s.value === settings.unitSystem)?.label}
                  onClick={() => setDialog('units')}
                />
                <Row label="Default food cost %" value={`${settings.target}%`} onClick={() => setDialog('foodCost')} />
              </Card>
            </Section>

            <Section title="Help & support" note="We read every message — thanks for helping us improve.">
              <Card>
                <Row label="Send feedback" description="Questions, bugs or ideas" onClick={() => setDialog('feedback')} />
                <Row label="Help & FAQs" description="Answers to common questions" href="/contact" />
              </Card>
            </Section>

            <Section title="Account actions" note="Deleting your account permanently removes all your recipes, ingredients and data.">
              <Card>
                <Row label="Sign out" onClick={() => setDialog('signOut')} />
                <Row label="Delete account" onClick={() => setDialog('delete')} danger />
              </Card>
            </Section>

            <Section title="Legal">
              <Card>
                <Row label="Privacy Policy" href="/privacy" />
                <Row label="Terms of Service" href="/terms" />
                <Row label="Refund Policy" href="/refund-policy" />
              </Card>
            </Section>
          </>
        )}
      </div>

      {dialog === 'upgrade' ? (
        <UpgradeDialog currentTier={settings?.tier} initialPlan={upgradePlan} reason={upgradeReason} trigger={upgradeTrigger} onChanged={handlePlanChanged} onClose={closeDialog} />
      ) : null}
      {dialog === 'activating' ? <ActivatingDialog /> : null}
      {dialog === 'password' ? (
        <PasswordDialog email={user.email} onDone={() => done('Password updated')} onClose={closeDialog} />
      ) : null}
      {dialog === 'country' ? <CountryDialog current={country} onSave={async (next) => { await saveCountry(next); done('Country updated'); }} onClose={closeDialog} /> : null}
      {dialog === 'currency' ? (
        <CurrencyDialog
          current={settings.currency}
          dishCount={settings.dishCount}
          onSave={(code) => save({ currency: code }, { currency: code }, `Currency set to ${code}`)}
          onClose={closeDialog}
        />
      ) : null}
      {dialog === 'units' ? (
        <UnitSystemDialog
          current={settings.unitSystem}
          onSave={(value) => save({ unit_system: value }, { unitSystem: value }, 'Unit system updated')}
          onClose={closeDialog}
        />
      ) : null}
      {dialog === 'foodCost' ? (
        <FoodCostDialog
          current={settings.target}
          onSave={(value) => save({ default_food_cost_percent: value }, { target: value }, `Default food cost set to ${value}%`)}
          onClose={closeDialog}
        />
      ) : null}
      {dialog === 'feedback' ? (
        <FeedbackDialog userId={user.id} onDone={() => done('Thanks — we got your feedback')} onClose={closeDialog} />
      ) : null}
      {dialog === 'signOut' ? (
        <ConfirmAction
          title="Sign out"
          message="You’ll need to sign in again to see your recipes and ingredients."
          confirmLabel="Sign out"
          busyLabel="Signing out…"
          cancelLabel="Stay signed in"
          onConfirm={handleSignOut}
          onClose={closeDialog}
        />
      ) : null}
      {dialog === 'delete' ? (
        <ConfirmAction
          title="Delete account"
          message={'This will permanently delete all your recipes, ingredients and account data — on the web and in the app.\n\nThis cannot be undone. Deleting your account doesn’t cancel a subscription — if you have one, cancel it first under Manage subscription.'}
          confirmLabel="Yes, delete everything"
          busyLabel="Deleting…"
          cancelLabel="Keep my account"
          onConfirm={handleDelete}
          onClose={closeDialog}
        />
      ) : null}

      {toast ? (
        <div
          role="status"
          className="fixed inset-x-4 bottom-24 z-[70] mx-auto max-w-sm rounded-xl bg-text px-4 py-3 text-center text-sm font-semibold text-white shadow-lg lg:bottom-8"
        >
          {toast}
        </div>
      ) : null}
    </PageBody>
  );
}
