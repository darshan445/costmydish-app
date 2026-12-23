import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatMoney } from '../lib/food-cost.js';
import { orderDocumentHtml, orderTotals, sumRows } from '../lib/order-doc.js';

test('cake order: items, delivery, tax, deposit and balance', () => {
  const totals = orderTotals({ lines: [{ name: 'Cake', qty: 1, price: 180 }, { name: 'Cupcakes', qty: 24, price: 3.5 }], delivery: 25, taxPercent: 8, deposit: { percent: 50 } });
  assert.equal(totals.items, 264);
  assert.equal(totals.tax, 21.12);
  assert.equal(totals.total, 310.12);
  assert.equal(totals.deposit, 155.06);
  assert.equal(totals.afterDeposit, 155.06);
});

test('catering invoice: service charge, taxed fees and paid so far', () => {
  const totals = orderTotals({ lines: [{ qty: 80, price: 24 }], servicePercent: 18, delivery: 75, discount: 100, taxPercent: 7, taxFees: true, paid: 1000 });
  // 1920 − 100 = 1820; service 327.60; + 75 = 2222.60; tax 155.58
  assert.equal(totals.service, 327.6);
  assert.equal(totals.tax, 155.58);
  assert.equal(totals.total, 2378.18);
  assert.equal(totals.balance, 1378.18);
});

test('columns foot to the cent and odd input is safe', () => {
  const totals = orderTotals({ lines: [{ qty: 3, price: 1.115 }, { qty: 3, price: 0.333 }, { qty: null, price: 5 }], deposit: { amount: 999 } });
  assert.equal(totals.items, totals.rows.reduce((sum, row) => Math.round((sum + row.total) * 100) / 100, 0));
  assert.equal(totals.deposit, totals.total);
  assert.equal(orderTotals({ lines: [{ qty: 1, price: 10 }], discount: 50 }).total, 0);
});

test('documents escape typed text; blank ones have no values', () => {
  const totals = orderTotals({ lines: [{ qty: 1, price: 10 }], deposit: { percent: 50 } });
  const doc = { heading: 'Invoice', business: '<b>Bakery</b>', meta: [['Date', '2026-12-22']], fields: [['Name', 'A & B'], ['Phone', '']], columns: ['Item', 'Total'], lines: [['Cake <1>', '$10.00']], sums: sumRows(totals, '$', { stage: 'before' }), notesTitle: 'Terms', notes: 'Pay' };
  const html = orderDocumentHtml(doc);
  assert.ok(html.includes('&lt;b&gt;Bakery') && html.includes('A &amp; B') && html.includes('Cake &lt;1&gt;'));
  assert.ok(!html.includes('Phone:'));
  const blank = orderDocumentHtml(doc, { blank: true });
  assert.ok(blank.includes('Phone:') && !blank.includes('$10.00') && !blank.includes('A &amp; B'));
});

test('money has thousands separators, two decimals and one minus sign', () => {
  assert.deepEqual([0, 999.5, 1000, 53283.58, 1234567.891, -2378.18, -0.001].map((value) => formatMoney(value, '$')), ['$0.00', '$999.50', '$1,000.00', '$53,283.58', '$1,234,567.89', '−$2,378.18', '$0.00']);
  assert.equal(formatMoney(null, '$'), '—');
});

test('staff is a line of its own, and money without cents stays whole', () => {
  const totals = orderTotals({ lines: [{ qty: 3, price: 333 }], staff: 100, taxPercent: 10, taxFees: true, decimals: 0 });
  assert.deepEqual([totals.staff, totals.tax, totals.total], [100, 110, 1209]);
  assert.ok(sumRows(totals, '¥', { stage: 'before' }).some(([label]) => label === 'Staff'));
  assert.ok(!sumRows(orderTotals({ lines: [] }), '$', { stage: 'before' }).some(([label]) => label === 'Staff'));
});
