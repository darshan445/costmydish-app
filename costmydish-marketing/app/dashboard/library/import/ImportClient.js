'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SelectField } from '@/components/ToolKit';
import { track } from '@/lib/analytics';
import { DashboardError, loadAccountCurrency, loadLibrary } from '@/lib/dashboard-data';
import { downloadTextFile } from '@/lib/download';
import { findList, IMPORT_FIELDS, importTemplate, MAX_IMPORT_ROWS, readList, reviewList } from '@/lib/ingredient-import';
import { saveImport } from '@/lib/ingredient-import-store';
import { nameKey } from '@/lib/library-match';
import { planLimits, UPGRADE_HINT, UPGRADE_PATH, WEB_BILLING_ENABLED } from '@/lib/plans';
import { useDashboardUser } from '../../DashboardGate';
import { ErrorState, ListSkeleton, PageBody, PageHeader, primaryButtonClass, secondaryButtonClass } from '../../ui';
import { PriceImpact } from '../PriceImpact';
import { usePriceReport } from '../use-price-report';
import { ImportRow } from './ImportRow';

const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const ERRORS = {
  too_big: 'That file is larger than 2 MB. Save only the ingredient list in a new file and try again.',
  protected: 'That file has a password. Remove the password in Excel, save it and try again.',
  not_a_sheet: 'We couldn’t open that file. Choose an .xlsx or .csv file. In Google Sheets, use File, Download, Microsoft Excel.',
  empty: 'We found no rows in there. The list needs one ingredient on each row, with its price.',
};

/** Step 1: a file, or rows pasted from a sheet. */
function Picker({ onSheets, us, error, reading }) {
  const [text, setText] = useState('');
  const [over, setOver] = useState(false);
  return (
    <div className="mt-6 space-y-4">
      <label
        className={`flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition focus-within:ring-2 focus-within:ring-primary/40 ${over ? 'border-primary bg-primary/5' : 'border-primary/30 bg-surface hover:border-primary'}`}
        onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(event) => { event.preventDefault(); setOver(false); if (event.dataTransfer.files[0]) onSheets(event.dataTransfer.files[0]); }}
      >
        <span className="font-bold text-text">{reading ? 'Reading your list…' : 'Choose your spreadsheet'}</span>
        <span className="mt-1 text-sm text-text-secondary">Excel (.xlsx) or .csv. From Google Sheets: File, Download.</span>
        <input type="file" accept=".xlsx,.csv,.tsv,.txt" className="sr-only" disabled={reading} onChange={(event) => { if (event.target.files[0]) onSheets(event.target.files[0]); event.target.value = ''; }} />
      </label>
      {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p> : null}
      <details className="rounded-2xl border border-border bg-surface px-4">
        <summary className="flex min-h-12 cursor-pointer items-center text-sm font-bold text-text">Or paste rows from a sheet</summary>
        <div className="pb-4">
          <textarea aria-label="Rows from your sheet" value={text} onChange={(event) => setText(event.target.value)} rows={6} placeholder={'Flour\t16.50\t25 lb\nSugar\t8.25\t10 lb'} className="ph-no-capture w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 sm:text-sm" />
          <button type="button" disabled={!text.trim()} onClick={() => onSheets(text)} className={`${secondaryButtonClass} mt-2 disabled:opacity-50`}>Read these rows</button>
        </div>
      </details>
      <div className="rounded-2xl border border-border bg-surface p-4 text-sm text-text-secondary">
        <p className="font-bold text-text">Any list works</p>
        <p className="mt-1">We look for the name, what you paid and how much was in it, such as “25 lb”, “12 x 16 oz” or “1 dozen”. The columns can be in any order. You check everything before it’s saved, and your file isn’t uploaded.</p>
        <button type="button" onClick={() => { downloadTextFile(importTemplate(us), 'costmydish-ingredients-template.csv'); track('ingredient_template_downloaded'); }} className="mt-1 min-h-11 font-semibold text-primary underline">No list yet? Download an empty one</button>
      </div>
    </div>
  );
}

/** Which column is what. Open when we need the person to say it. */
function Columns({ list, onChange }) {
  const { columns, head } = list;
  const ready = columns?.name != null && columns?.price != null;
  const sample = (index) => list.rows.map(({ cells }) => cells[index]).find(Boolean) ?? '';
  const options = [['', 'Not in my list'], ...head.map((name, index) => [String(index), `${name}${sample(index) ? ` (${String(sample(index)).slice(0, 18)})` : ''}`])];
  const set = (field) => (value) => {
    const next = { ...columns };
    if (value === '') delete next[field]; else next[field] = Number(value);
    // What the title of the old column said no longer holds
    if (field === 'price') delete next.perUnit;
    if (field === 'waste') delete next.isYield;
    if (field === 'size' || field === 'price' || field === 'unit') delete next.headUnit;
    onChange(next);
  };
  return (
    <details open={!ready || list.guessed || undefined} className="mt-4 rounded-2xl border border-border bg-surface px-4" data-testid="import-columns">
      <summary className="flex min-h-12 cursor-pointer flex-wrap items-center gap-x-2 py-3 text-sm"><span className="font-bold text-text">{ready ? 'Columns' : 'Which column is what?'}</span>{ready ? <span className="text-text-secondary">{IMPORT_FIELDS.filter(([key]) => columns[key] != null).map(([key, name]) => `${name}: ${head[columns[key]]}`).join(' · ')}</span> : null}</summary>
      <div className="grid gap-3 pb-4 sm:grid-cols-3">
        {IMPORT_FIELDS.map(([key, name]) => <SelectField key={key} label={`${name}${key === 'name' || key === 'price' ? '' : ' (optional)'}`} value={columns?.[key] == null ? '' : String(columns[key])} onChange={set(key)} options={options} />)}
      </div>
      {columns?.perUnit ? <p className="pb-4 text-xs text-text-secondary">“{head[columns.price]}” is a price for one unit, so every pack counts as 1.</p> : null}
    </details>
  );
}

export function ImportClient() {
  const user = useDashboardUser();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState('');
  // { name, list: from findList, rows, first: what each row was when the list was read, off: ids left out }
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(null);
  const [errors, setErrors] = useState({});
  // { added, updated } after saving
  const [done, setDone] = useState(null);
  const report = usePriceReport(user.id);
  const top = useRef(null);

  const refresh = useCallback(async () => {
    setFailed(false);
    try {
      const [library, currency] = await Promise.all([loadLibrary(user.id), loadAccountCurrency(user.id)]);
      setData({ items: library.items, tier: library.tier, currency });
    } catch {
      setFailed(true);
    }
  }, [user.id]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data once the user is known
    refresh();
  }, [refresh]);

  const states = useMemo(() => (file && data ? reviewList(file.rows, data.items) : []), [file, data]);

  const header = (subtitle) => (
    <>
      <Link href="/dashboard/library" className="inline-flex min-h-11 items-center text-sm font-semibold text-text-secondary hover:text-primary">← Back to ingredients</Link>
      <PageHeader title="Import ingredients" subtitle={subtitle} />
    </>
  );
  if (!data) {
    return <PageBody>{header('Bring your price list in from a spreadsheet')}<div className="mt-6">{failed ? <ErrorState message="Couldn’t load your ingredients." onRetry={refresh} /> : <ListSkeleton rows={3} />}</div></PageBody>;
  }
  const { items, tier, currency } = data;
  const { symbol } = currency;

  /** A row stays where it was on the page while the person changes it, so nothing jumps under the keyboard. */
  const firstOf = (rows) => Object.fromEntries(reviewList(rows, items).map(({ row, status }) => [row.id, status]));

  /** source: a File, or pasted text. */
  async function read(source) {
    setReading(true);
    setProblem('');
    try {
      const { MAX_SHEET_FILE_BYTES, readPastedRows, readSheetFile } = await import('@/lib/xlsx-read');
      if (source.size > MAX_SHEET_FILE_BYTES) throw Object.assign(new Error('too_big'), { code: 'too_big' });
      const sheets = typeof source === 'string' ? [{ name: 'Pasted rows', rows: readPastedRows(source) }] : await readSheetFile(new Uint8Array(await source.arrayBuffer()), source.name);
      const list = findList(sheets);
      if (!list) throw Object.assign(new Error('empty'), { code: 'empty' });
      const rows = readList(list);
      track('ingredient_list_read', { row_count: rows.length, headed: list.headed, guessed: list.guessed, pasted: typeof source === 'string' });
      setFile({ name: typeof source === 'string' ? 'Pasted rows' : source.name, list, rows, first: firstOf(rows), off: [] });
      setDone(null);
      setErrors({});
      window.scrollTo({ top: 0 });
    } catch (error) {
      const code = ERRORS[error.code] ? error.code : 'not_a_sheet';
      setProblem(ERRORS[code]);
      track('ingredient_list_failed', { reason: code });
    } finally {
      setReading(false);
    }
  }

  if (!file) {
    return (
      <PageBody>
        <div className="mx-auto max-w-2xl">{header('Bring your price list in from a spreadsheet')}<Picker onSheets={read} us={currency.unitSystem === 'imperial'} error={problem} reading={reading} /></div>
      </PageBody>
    );
  }

  const of = (...kinds) => states.filter(({ status }) => kinds.includes(status));
  const off = new Set(file.off);
  const picked = of('new', 'update').filter(({ row }) => !off.has(row.id));
  const limit = planLimits(tier).ingredients;
  const room = Math.max(0, limit - items.length);
  const fresh = picked.filter(({ status }) => status === 'new').length;
  const tooMany = fresh > room;
  const toFix = of('fix');
  const change = (row) => {
    setErrors((current) => ({ ...current, [row.id]: undefined }));
    setFile((current) => ({ ...current, rows: current.rows.map((item) => (item.id === row.id ? row : item)) }));
  };
  const toggle = (id) => setFile((current) => ({ ...current, off: current.off.includes(id) ? current.off.filter((item) => item !== id) : [...current.off, id] }));
  /** Leaves out the new ones that don't fit the plan, from the end of the list. */
  const keepWhatFits = () => {
    const extra = picked.filter(({ status }) => status === 'new').slice(room).map(({ row }) => row.id);
    setFile((current) => ({ ...current, off: [...current.off, ...extra] }));
  };

  async function save() {
    setSaving({ done: 0 });
    setErrors({});
    try {
      const { saved, errors: problems } = await saveImport(user.id, picked, (count) => setSaving({ done: count }));
      const kept = picked.filter(({ row }) => saved.has(row.id));
      const changed = kept.filter(({ item }) => item).map(({ item }) => item);
      track('ingredients_imported', { new_count: kept.length - changed.length, updated_count: changed.length, failed_count: Object.keys(problems).length, open_count: toFix.length });
      setDone((before) => ({ added: (before?.added ?? 0) + kept.length - changed.length, updated: (before?.updated ?? 0) + changed.length }));
      setErrors(problems);
      // The second row with the same name goes too: only the first one counts
      const names = new Set(kept.map(({ row }) => nameKey(row.name)));
      setFile((current) => ({ ...current, rows: current.rows.filter((row) => !names.has(nameKey(row.name))) }));
      const used = changed.filter((item) => item.dishCount > 0);
      await Promise.all([refresh(), used.length ? report.add(used, { fresh: true }) : null]);
      top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      setErrors({ all: error instanceof DashboardError ? error.message : 'Couldn’t reach your account, so nothing was saved. Check your connection and try again.' });
    } finally {
      setSaving(null);
    }
  }

  const row = (state) => <ImportRow key={state.row.id} state={state} symbol={symbol} on={!off.has(state.row.id)} onToggle={() => toggle(state.row.id)} onChange={change} error={errors[state.row.id]} disabled={Boolean(saving)} />;
  const placed = (...kinds) => states.filter((state) => kinds.includes(file.first[state.row.id]));
  const sections = [
    { key: 'fix', title: toFix.length ? `Fix ${toFix.length === 1 ? 'this one' : `these ${toFix.length}`} first` : 'These are done', text: toFix.length ? 'Something is missing. The others can be saved without them.' : 'You can save now.', states: placed('fix') },
    { key: 'update', title: `Changes for ${plural(placed('update').length, 'ingredient')}`, text: 'You have these already. Recipes that use them follow.', states: placed('update') },
    { key: 'new', title: `${plural(placed('new').length, 'new ingredient')}`, text: 'Untick what you don’t want.', states: placed('new') },
    { key: 'rest', title: `Nothing to save: ${placed('same', 'twice', 'made').length}`, states: placed('same', 'twice', 'made'), folded: true },
  ];
  const left = of('new', 'update', 'fix').length;
  const list = (
    <>
      {done ? null : <Columns key={file.name} list={file.list} onChange={(columns) => setFile((current) => { const next = { ...current.list, columns }; const rows = readList(next); return { ...current, list: next, rows, first: firstOf(rows), off: [] }; })} />}
      {file.list.tooLong ? <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">Only the first {MAX_IMPORT_ROWS} rows are here. Put the rest in a second file.</p> : null}
      {states.length ? null : <p className="mt-4 rounded-2xl border border-border bg-surface p-4 text-sm text-text-secondary">Pick the column with the names and the one with the prices to see your list.</p>}
      <div className="ph-no-capture">
        {sections.map(({ key, title, text, states: rows, folded }) => (!rows.length ? null : folded ? (
          <details key={key} className="mt-5 rounded-2xl border border-border bg-surface" data-testid={`import-${key}`}><summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold text-text">{title}</summary><ul className="border-t border-border">{rows.map(row)}</ul></details>
        ) : (
          <section key={key} className="mt-5 rounded-2xl border border-border bg-surface" data-testid={`import-${key}`}>
            <div className="border-b border-border px-4 py-3"><h2 className="font-bold text-text">{title}</h2><p className="text-xs text-text-secondary">{text}</p></div>
            <ul>{rows.map(row)}</ul>
          </section>
        )))}
      </div>
    </>
  );

  return (
    <PageBody>
      <div ref={top} className="mx-auto max-w-3xl scroll-mt-20">
        {header(`${file.name} · ${plural(states.length, 'ingredient')}`)}
        {done ? (
          <div className="mt-5 space-y-4" data-testid="import-result">
            <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{[done.added ? `${done.added} added` : '', done.updated ? `${done.updated} updated` : ''].filter(Boolean).join(', ') || 'Nothing saved'}.{left ? ' The rest is below.' : ''}</p>
            {report.shown?.dishes ? <PriceImpact key={report.shown.at} report={report.shown.report} dishes={report.shown.dishes} library={items} symbol={symbol} onDismiss={report.close} /> : null}
            <div className="flex flex-wrap gap-2">
              <Link href="/dashboard/library" className={primaryButtonClass}>See my ingredients</Link>
              <button type="button" onClick={() => { setFile(null); setDone(null); setErrors({}); }} className={secondaryButtonClass}>Import another list</button>
            </div>
          </div>
        ) : null}
        {done && !left ? null : list}
        {done && !left ? null : <button type="button" onClick={() => { setFile(null); setErrors({}); }} disabled={Boolean(saving)} className="mt-3 min-h-11 px-1 text-sm font-semibold text-text-secondary underline">Choose another file</button>}

        {of('new', 'update').length && (picked.length || !done) ? (
          <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 mt-2 rounded-2xl border border-border bg-surface/95 p-3 pl-4 shadow-lg backdrop-blur lg:bottom-4" data-testid="save-bar">
            {tooMany ? (
              <p role="alert" className="mb-2 text-xs font-semibold text-red-700">
                Your plan includes {limit} ingredients, so {room === 0 ? 'no new ones fit' : `${room} new ${room === 1 ? 'one fits' : 'ones fit'}`}. <button type="button" onClick={keepWhatFits} className="underline">{room ? `Keep the first ${room}` : 'Only update my prices'}</button>{WEB_BILLING_ENABLED ? <> or <Link href={UPGRADE_PATH} className="underline">choose a plan</Link></> : ` ${UPGRADE_HINT}`}
              </p>
            ) : null}
            {errors.all ? <p role="alert" className="mb-2 text-xs font-semibold text-red-700">{errors.all}</p> : Object.values(errors).some(Boolean) ? <p role="alert" className="mb-2 text-xs font-semibold text-red-700">Some weren’t saved. The others are safe.</p> : null}
            <div className="flex items-center justify-between gap-3">
              <p role="status" className="min-w-0 text-xs leading-snug text-text-secondary">
                <span className="block text-sm font-bold text-text">{fresh} new · {picked.length - fresh} to update</span>
                {saving ? `Saving ${saving.done} of ${picked.length}…` : toFix.length ? `${plural(toFix.length, 'row needs', 'rows need')} you, or leave ${toFix.length === 1 ? 'it' : 'them'} out` : 'Nothing is saved until you tap Save'}
              </p>
              <button type="button" className={`${primaryButtonClass} shrink-0`} disabled={Boolean(saving) || tooMany || !picked.length} onClick={save}>{saving ? 'Saving…' : `Save ${plural(picked.length, 'ingredient')}`}</button>
            </div>
          </div>
        ) : null}
      </div>
    </PageBody>
  );
}
