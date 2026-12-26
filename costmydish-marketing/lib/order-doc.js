/** Totals and printable pages for order forms, quotes and invoices. Money is added up in cents, so columns always foot. */
import { formatMoney } from './food-cost.js';
import { esc, escLines, logoHtml, printDocument } from './print-doc.js';

/**
 * lines: [{ name, qty, price }] (numbers or null). Rates are percents.
 * deposit: { percent } or { amount }. taxFees: whether delivery, staff and service are taxed too.
 * decimals: 0 for money without cents (yen), so every amount is a whole one.
 */
export function orderTotals({ lines = [], servicePercent = 0, delivery = 0, staff = 0, discount = 0, taxPercent = 0, taxFees = false, deposit = {}, paid = 0, decimals = 2 }) {
  const unit = 10 ** decimals;
  const cents = (value) => Math.round((value ?? 0) * unit + 1e-7);
  const rows = lines.map((line) => ({ ...line, total: line.qty > 0 && line.price >= 0 && line.price != null ? cents(line.qty * line.price) : 0 }));
  const items = rows.reduce((sum, row) => sum + row.total, 0);
  const off = Math.min(cents(discount), items);
  const service = Math.round(((items - off) * (servicePercent ?? 0)) / 100);
  const fees = cents(delivery);
  const crew = cents(staff);
  const taxable = items - off + (taxFees ? service + fees + crew : 0);
  const tax = Math.round((taxable * (taxPercent ?? 0)) / 100);
  const total = items - off + service + fees + crew + tax;
  const due = deposit.amount != null ? Math.min(cents(deposit.amount), total) : Math.round((total * Math.min(deposit.percent ?? 0, 100)) / 100);
  const received = cents(paid);
  const money = (value) => value / unit;
  return {
    rows: rows.map((row) => ({ ...row, total: money(row.total) })),
    items: money(items),
    discount: money(off),
    service: money(service),
    delivery: money(fees),
    staff: money(crew),
    tax: money(tax),
    total: money(total),
    deposit: money(due),
    paid: money(received),
    // What is left after the deposit (order form, quote) and after what has been paid (invoice)
    afterDeposit: money(total - due),
    balance: money(total - received),
  };
}

// Tight enough that a usual quote, with its terms and signature, is one page
const DOC_CSS = `
body{font-size:11pt}h2{margin:4mm 0 1mm}.doc-logo{max-height:18mm}
.top{display:flex;justify-content:space-between;gap:10mm;margin-bottom:5mm}.top>div{max-width:60%}.right{text-align:right}
.box{border:1px solid #bbb;border-radius:2mm;padding:3mm;margin-bottom:4mm}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:0 8mm}.field{display:flex;gap:2mm;padding:1.2mm 0;border-bottom:1px solid #ddd;min-height:7mm}.field b{white-space:nowrap}.field span{flex:1}
.wide{grid-column:1/-1}.sum{margin:3mm 0 3mm auto;width:75mm;break-inside:avoid}.sum td{border:0;border-bottom:1px solid #ddd;padding:1.1mm 2mm}.sum .strong td{font-weight:700;font-size:12pt}
.sign{display:grid;grid-template-columns:2fr 1fr;gap:8mm;margin-top:10mm;break-inside:avoid}.sign div{border-top:1px solid #111;padding-top:1mm;font-size:9.5pt}
.terms{font-size:9.5pt;white-space:normal}td.tall{height:9mm}`;

// A blank form has every line on it, so it is set tighter to stay on one sheet
const BLANK_CSS = `
body{font-size:10.5pt}h1{margin-bottom:1mm}h2{margin:3mm 0 1mm}.top{margin-bottom:3mm}.box{padding:2mm 3mm;margin-bottom:3mm}
.field{min-height:7mm;padding:1mm 0}td.tall{height:7mm}td.tall:first-child{width:50%}.sum{margin:2mm 0 2mm auto}.sum td{padding:1mm 2mm}.terms{font-size:9pt;line-height:1.3}.sign{margin-top:9mm}`;

/**
 * doc: { heading, business, logo, meta: [[label, value]], fieldsTitle, fields: [[label, value, wide?]], columns, lines, sums: [[label, value, strong?]],
 *        notesTitle, notes, sign }
 * `blank` keeps every field as an empty line to write on.
 */
export function orderDocumentHtml(doc, { blank = false } = {}) {
  const shown = (rows) => rows.filter(([, value]) => blank || String(value ?? '').trim() !== '');
  const field = ([label, value, wide]) => `<div class="field${wide ? ' wide' : ''}"><b>${esc(label)}:</b><span>${blank ? '' : escLines(value)}</span></div>`;
  const lines = blank ? Array.from({ length: doc.blankLines ?? 6 }, () => doc.columns.map(() => '')) : doc.lines;
  const cell = (value, index) => `<td class="${index ? 'num' : ''}${blank ? ' tall' : ''}">${esc(value)}</td>`;
  const fields = shown(doc.fields ?? []);
  return printDocument({
    title: doc.heading,
    fit: 0.85,
    css: blank ? DOC_CSS + BLANK_CSS : DOC_CSS,
    page: blank ? 'size:auto;margin:11mm' : undefined,
    body: `<div class="top"><div>${blank ? '' : logoHtml(doc.logo)}<h1>${esc(doc.heading)}</h1><div>${blank ? '<br><br>' : escLines(doc.business)}</div></div>
<div class="right">${shown(doc.meta).map(([label, value]) => `<div><b>${esc(label)}:</b> ${blank ? '____________________' : esc(value)}</div>`).join('')}</div></div>
${fields.length ? `<div class="box">${doc.fieldsTitle ? `<b>${esc(doc.fieldsTitle)}</b>` : ''}<div class="grid">${fields.map(field).join('')}</div></div>` : ''}
<table><thead><tr>${doc.columns.map((label, index) => `<th class="${index ? 'num' : ''}">${esc(label)}</th>`).join('')}</tr></thead><tbody>${lines.map((line) => `<tr>${line.map(cell).join('')}</tr>`).join('')}</tbody></table>
<table class="sum"><tbody>${doc.sums.map(([label, value, strong]) => `<tr${strong ? ' class="strong"' : ''}><td>${esc(label)}</td><td class="num">${blank ? '__________' : esc(value)}</td></tr>`).join('')}</tbody></table>
${String(doc.notes ?? '').trim() ? `<h2>${esc(doc.notesTitle)}</h2><div class="terms">${escLines(doc.notes)}</div>` : ''}
${doc.sign ? '<div class="sign"><div>Customer signature</div><div>Date</div></div>' : ''}`,
  });
}

/** Total rows for a document. Zero rows are left out, except in blank documents. stage: 'before' (deposit due) or 'invoice' (paid so far). */
export function sumRows(totals, symbol, { stage, servicePercent, taxPercent, all = false, taxName = 'Tax', paidLabel = 'Paid so far', money = (value) => formatMoney(value, symbol) }) {
  const percent = (value) => (value ? ` (${value}%)` : '');
  return [
    ['Items', money(totals.items)],
    (all || totals.discount) && ['Discount', `−${money(totals.discount)}`],
    servicePercent != null && (all || totals.service) && [`Service charge${percent(servicePercent)}`, money(totals.service)],
    (all || totals.delivery) && ['Delivery and setup', money(totals.delivery)],
    totals.staff > 0 && ['Staff', money(totals.staff)],
    (all || totals.tax) && [`${taxName}${percent(taxPercent)}`, money(totals.tax)],
    ['Total', money(totals.total), true],
    ...(stage === 'invoice'
      ? [(all || totals.paid) && [paidLabel, `−${money(totals.paid)}`], ['Balance due', money(totals.balance), true]]
      : [(all || totals.deposit) && ['Deposit to confirm', money(totals.deposit)], (all || totals.deposit) && ['Balance after deposit', money(totals.afterDeposit)]]),
  ].filter(Boolean);
}
