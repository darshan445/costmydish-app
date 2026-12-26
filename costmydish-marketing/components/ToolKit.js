'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { CurrencySelect } from '@/components/CurrencySelect';
import { track } from '@/lib/analytics';
import { BASE_CURRENCY, localPriceText } from '@/lib/currency';
import { downloadPdf, printHtml } from '@/lib/download';

export const inputClass =
  'min-h-[2.625rem] w-full min-w-0 rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15';
export const labelClass = 'mb-1 block text-xs font-semibold text-text-secondary';
export const primaryButton =
  'min-h-11 rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50';
export const quietButton =
  'min-h-11 rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-bold text-text transition hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-50';
export const addButton =
  'min-h-11 rounded-full border-2 border-dashed border-primary/30 px-5 py-2 text-sm font-bold text-primary transition hover:border-primary hover:bg-primary/5';

let rowId = 0;
export function nextId(prefix = 'row') {
  rowId += 1;
  return `${prefix}-${rowId}`;
}

/** An example price that follows the visitor's currency until they type over it. */
export function useExamplePrice(example, code, from = BASE_CURRENCY) {
  const [typed, setTyped] = useState(null);
  return [typed ?? localPriceText(example, code, from), setTyped];
}

/** One calculator_used per tool per page view, on the first edit; `event` sends print and download actions. */
export function useToolTracking(calculator, title) {
  const page = usePathname();
  const used = useRef(false);
  const markUsed = useCallback(() => {
    if (used.current) return;
    used.current = true;
    track('calculator_used', { calculator, title, page });
  }, [calculator, title, page]);
  const event = useCallback((name, properties = {}) => track(name, { calculator, page, ...properties }), [calculator, page]);
  return { markUsed, event };
}

export function ToolShell({ id = 'calculator', title, currency = false, onUse, children }) {
  return (
    <section id={id} onChangeCapture={onUse} className="@container/calc scroll-mt-20 rounded-3xl border border-border bg-surface-alt p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-text">{title}</h2>
        {currency ? <CurrencySelect /> : null}
      </div>
      {children}
    </section>
  );
}

/** Inputs on the left, results on the right; stacked on phones. */
export function ToolGrid({ children, result }) {
  return (
    <div className="grid gap-6 @4xl/calc:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">{children}</div>
      <div className="self-start rounded-2xl border border-border bg-surface p-5 shadow-sm" aria-live="polite">{result}</div>
    </div>
  );
}

export function Field({ label, value, onChange, prefix, suffix, hint, error, placeholder, type = 'decimal', className = '', maxLength }) {
  const numeric = type === 'decimal' || type === 'numeric';
  return (
    <label className={`block ${className}`}>
      <span className={labelClass}>{label}</span>
      <span className={`flex items-center rounded-lg border bg-surface transition focus-within:ring-2 ${error ? 'border-red-500 focus-within:ring-red-500/15' : 'border-border focus-within:border-primary focus-within:ring-primary/15'}`}>
        {prefix ? <span className="pl-3 text-sm font-medium text-text">{prefix}</span> : null}
        <input
          type={numeric ? 'text' : type}
          inputMode={numeric ? type : undefined}
          aria-invalid={error ? true : undefined}
          className="w-full min-w-0 rounded-lg bg-transparent px-3 py-2.5 text-sm text-text outline-none"
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          onChange={(event) => onChange(event.target.value)}
        />
        {suffix ? <span className="shrink-0 pr-3 text-sm text-text-secondary">{suffix}</span> : null}
      </span>
      {error ? <span className="mt-1 block text-xs font-semibold text-red-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-text-secondary">{hint}</span> : null}
    </label>
  );
}

export function TextArea({ label, value, onChange, rows = 4, hint, placeholder, className = '', maxLength }) {
  return (
    <label className={`block ${className}`}>
      <span className={labelClass}>{label}</span>
      <textarea rows={rows} className={inputClass} value={value} placeholder={placeholder} maxLength={maxLength} onChange={(event) => onChange(event.target.value)} />
      {hint ? <span className="mt-1 block text-xs text-text-secondary">{hint}</span> : null}
    </label>
  );
}

/** options: [[value, label]] or [{ group, units: [[value, label]] }]. hideLabel keeps the label for screen readers only. */
export function SelectField({ label, value, onChange, options, hint, className = '', hideLabel = false }) {
  const item = ([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>;
  return (
    <label className={`block ${className}`}>
      <span className={hideLabel ? 'sr-only' : labelClass}>{label}</span>
      <select className={inputClass} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (Array.isArray(option) ? item(option) : <optgroup key={option.group} label={option.group}>{option.units.map(item)}</optgroup>))}
      </select>
      {hint ? <span className="mt-1 block text-xs text-text-secondary">{hint}</span> : null}
    </label>
  );
}

/** Pill radio buttons. */
export function Choice({ legend, name, options, value, onChange }) {
  return (
    <fieldset>
      <legend className={labelClass}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([id, label]) => (
          <label
            key={id}
            className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-bold transition focus-within:ring-2 focus-within:ring-primary/40 ${value === id ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text hover:border-primary/30'}`}
          >
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function CheckField({ label, checked, onChange, hint }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-2 text-sm text-text">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary)]" />
      <span>{label}{hint ? <span className="block text-xs text-text-secondary">{hint}</span> : null}</span>
    </label>
  );
}

export function Row({ label, value, strong = false, tone }) {
  const color = tone === 'bad' ? 'text-red-600' : tone === 'good' ? 'text-emerald-700' : 'text-text';
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/70 py-2.5 last:border-0">
      <span className="text-sm text-text-secondary">{label}</span>
      <span className={`text-right ${strong ? 'text-xl font-extrabold' : 'text-base font-bold'} ${color}`}>{value}</span>
    </div>
  );
}

export function RemoveButton({ label, onClick, className = '' }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-lg text-text-secondary transition hover:bg-red-50 hover:text-red-600 ${className}`}>
      ×
    </button>
  );
}

/**
 * A document built by lib/print-doc.js as a PDF file, or on paper through the browser's print window.
 * quiet: a second document next to the main one, so its PDF is a small link.
 */
export function PrintButton({ build, title, event, children = 'Print', disabled = false, quiet = false, onPrint }) {
  const [state, setState] = useState('');
  async function run(kind) {
    setState(kind);
    event?.(kind === 'pdf' ? 'tool_pdf_saved' : 'tool_printed', { title });
    onPrint?.();
    try {
      await (kind === 'pdf' ? downloadPdf : printHtml)(build(), title);
      setState('');
    } catch {
      setState(`${kind}-failed`);
    }
  }
  const save = (className, text) => <button type="button" onClick={() => run('pdf')} disabled={disabled || state === 'pdf'} aria-label={quiet ? `Download PDF: ${title}` : undefined} className={className}>{state === 'pdf' ? 'Making the PDF…' : text}</button>;
  return (
    <span className="inline-block">
      <span className="flex flex-wrap items-center gap-2">
        {quiet ? null : save(primaryButton, 'Download PDF')}
        <button type="button" onClick={() => run('print')} disabled={disabled} className={quietButton}>{children}</button>
        {quiet ? save('min-h-11 px-2 text-sm font-semibold text-primary underline underline-offset-2 transition hover:text-primary-dark disabled:cursor-not-allowed disabled:opacity-50', 'PDF') : null}
      </span>
      {state === 'print-failed' ? <span role="alert" className="mt-1 block text-xs text-red-600">The print window didn’t open. Try again, or download the PDF and print that.</span> : null}
      {state === 'pdf-failed' ? <span role="alert" className="mt-1 block text-xs text-red-600">Couldn’t make the PDF. Try again, or use Print and choose “Save as PDF” there.</span> : null}
    </span>
  );
}

export function CopyButton({ text, event, children = 'Copy' }) {
  const [state, setState] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text());
      setState('Copied');
      event?.('tool_copied');
    } catch {
      setState('Couldn’t copy. Select the text and copy it instead.');
    }
    setTimeout(() => setState(''), 3000);
  }
  return (
    <span>
      <button type="button" onClick={copy} className={quietButton}>{children}</button>
      <span role="status" className="ml-2 text-xs text-text-secondary">{state}</span>
    </span>
  );
}

/** Download links for ready-made files. AnalyticsProvider sends template_download for every link with `download`. */
export function DownloadLinks({ files, note }) {
  return (
    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:p-6">
      <div className="flex flex-wrap gap-3">
        {files.map((file, index) => (
          <a key={file.href} href={file.href} download className={index === 0 ? `inline-flex items-center ${primaryButton}` : `inline-flex items-center ${quietButton}`}>{file.label}</a>
        ))}
      </div>
      {note ? <p className="mt-3 text-sm leading-relaxed text-text-secondary">{note}</p> : null}
    </div>
  );
}
