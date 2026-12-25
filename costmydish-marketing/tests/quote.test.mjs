import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  changedLines, currencyDecimals, dishLine, dishNumbers, emptyQuote, fromBakeryForm, fromCateringForm, hasContent, normalizeQuote, quoteHtml, quoteMoney, quotePlan, quoteProfit, quoteText, quoteTotals, refreshLines, typedLine,
} from '../lib/quote.js';

/** Cookies: 24 pieces, $6 of ingredients, sold at `price`. */
const cookies = ({ price = 1.5, missing = 0, total = 6, extras = null } = {}) => ({
  id: 'cookies', name: 'Cookies', extras,
  cost: { missing, totalCost: total, main: { quantity: 24, unitName: 'piece', price, costPerUnit: total / 24, suggestedPrice: 0.84 } },
});
const line = (name, qty, price, more = {}) => ({ ...typedLine(name), qty, price, ...more });
const quote = (doc, more = {}) => ({ kind: 'quote', status: 'draft', number: 7, customer: 'Ann', neededOn: '2027-02-14', doc: normalizeQuote({ currency: 'USD', ...doc }), ...more });

test('a recipe on a quote: own price, or the suggested one, and its cost', () => {
  const own = dishLine(cookies(), { code: 'USD' });
  assert.deepEqual([own.qty, own.price, own.dish], ['24', '1.50', { cost: 0.25, full: false, price: 1.5, own: true }]);
  assert.equal(dishLine(cookies({ price: null }), { code: 'USD' }).price, '0.84');
  // Packaging of $0.10 each is in the full cost
  const full = dishNumbers(cookies({ extras: { packaging: [{ name: 'Bag', cost: 0.1, quantity: 1, per: 'item' }] } }));
  assert.equal(full.full, true);
  assert.ok(Math.abs(full.cost - 0.35) < 1e-9);
  // An ingredient without a cost: the total would be too low, so there is none
  assert.equal(dishNumbers(cookies({ missing: 1 })).cost, null);
});

test('guests only fill in what is sold by the serving', () => {
  const soup = { ...cookies(), cost: { ...cookies().cost, main: { ...cookies().cost.main, unitName: 'serving' } } };
  assert.equal(dishLine(soup, { code: 'USD', guests: 40 }).qty, '40');
  assert.equal(dishLine(cookies(), { code: 'USD', guests: 40 }).qty, '24');
});

test('totals: discount in percent, tax, deposit and balance add up to the cent', () => {
  const doc = normalizeQuote({ lines: [line('Cake', '1', '80'), line('Cookies', '48', '1.5')], discount: '10', discountType: 'percent', delivery: '10', staff: '25', tax: '8', deposit: '50', depositType: 'percent' });
  const totals = quoteTotals(doc);
  // 152 − 15.20 = 136.80; tax 10.94; + 10 + 25
  assert.deepEqual([totals.items, totals.discount, totals.tax, totals.total, totals.deposit, totals.afterDeposit], [152, 15.2, 10.94, 182.74, 91.37, 91.37]);
  assert.equal(quoteTotals({ ...doc, taxFees: true }).tax, 13.74);
  // A deposit or discount can't be more than there is
  assert.equal(quoteTotals({ ...doc, deposit: '900', depositType: 'amount' }).deposit, 182.74);
  assert.equal(quoteTotals({ ...doc, discount: '900', discountType: 'amount' }).items - quoteTotals({ ...doc, discount: '900', discountType: 'amount' }).discount, 0);
  // Something that isn't a number counts as nothing
  assert.equal(quoteTotals({ ...doc, discount: 'abc', tax: '-3' }).total, 187);
});

test('money without cents: whole amounts everywhere', () => {
  assert.equal(currencyDecimals('JPY'), 0);
  assert.equal(currencyDecimals('USD'), 2);
  const doc = normalizeQuote({ currency: 'JPY', lines: [line('Cake', '3', '333')], tax: '10', deposit: '50' });
  const totals = quoteTotals(doc);
  assert.deepEqual([totals.items, totals.tax, totals.total, totals.deposit], [999, 100, 1099, 550]);
  assert.ok(!quoteMoney('JPY')(1099).includes('.'));
  assert.equal(quoteMoney('USD')(1.5), '$1.50');
});

test('profit: known costs only, never a guess', () => {
  const doc = normalizeQuote({ lines: [dishLine(cookies(), { code: 'USD' })], delivery: '10', deliveryCost: '4', tax: '8' });
  const all = quoteProfit(doc);
  // 24 × 1.50 = 36 − 6 = 30, and 10 − 4 for the delivery. Tax isn't income
  assert.deepEqual([all.profit, all.cost, all.without], [36, 10, []]);
  assert.ok(Math.abs(all.margin - (36 / 46) * 100) < 1e-9);

  const cake = line('Custom cake', '1', '80');
  const some = quoteProfit({ ...doc, lines: [...doc.lines, cake] });
  assert.deepEqual([some.profit, some.margin, some.without], [36, null, ['Custom cake']]);
  assert.equal(some.lines.get(cake.id).profit, null);
  assert.equal(quoteProfit(normalizeQuote({ lines: [cake] })).profit, null);
  // The cost of a typed line can be typed too
  assert.equal(quoteProfit(normalizeQuote({ lines: [{ ...cake, ownCost: '30' }] })).profit, 50);
  // A discount comes out of the profit
  assert.equal(quoteProfit({ ...doc, discount: '6' }).profit, 30);
  // Delivery is income also when its cost isn't entered: all of what is charged counts, and it says so
  const drive = quoteProfit({ ...doc, deliveryCost: '' });
  assert.deepEqual([drive.without, drive.freeDelivery], [[], quoteTotals(doc).delivery]);
  assert.equal(drive.profit, all.profit + Number(doc.deliveryCost));
  assert.equal(all.freeDelivery, 0);
});

test('below cost is said, equal to cost is not', () => {
  const at = (price) => { const item = { ...dishLine(cookies(), { code: 'USD' }), price }; return quoteProfit(normalizeQuote({ lines: [item] })).lines.get(item.id); };
  assert.deepEqual([at('0.20').below, at('0.20').profit], [true, -1.2]);
  assert.equal(at('0.25').below, false);
  assert.equal(at('0').below, true);
  // No price typed yet is not a loss
  assert.deepEqual([at('').below, at('').profit], [false, null]);
});

test('the customer never gets cost, profit or margin', () => {
  const item = { ...dishLine(cookies(), { code: 'USD' }), dish: { cost: 0.7777, full: true, price: 9.8765, own: true }, ownCost: '123.45' };
  const paper = quote({ lines: [item, line('<b>Cake</b>', '1', '80', { ownCost: '31.31' })], deliveryCost: '17.17', staffCost: '18.18', otherCost: '19.19', delivery: '10', guests: '20', terms: 'Pay first', deposit: '50' });
  for (const out of [quoteHtml(paper), quoteText(paper), quoteHtml({ ...paper, kind: 'invoice' }), quoteText({ ...paper, kind: 'invoice' })]) {
    for (const secret of ['0.77', '0.78', '9.87', '9.88', '123.45', '31.31', '17.17', '18.18', '19.19', '18.66']) assert.ok(!out.includes(secret), secret);
    // The page's own CSS says “margin”
    assert.doesNotMatch(out.replace(/<style>[\s\S]*?<\/style>/g, ''), /profit|margin|costs? you|your cost/i);
    assert.match(out, /Cookies/);
    assert.match(out, /126\.00/);
  }
  assert.ok(!quoteHtml(paper).includes('<b>Cake</b>'));
  assert.match(quoteText(paper), /Hi Ann,\nHere is your quote \(no\. 7\)/);
  assert.match(quoteText(paper), /\$6\.30 per guest/);
});

test('prices that changed: shown, and taken over without touching a price typed for the customer', () => {
  const kept = dishLine(cookies(), { code: 'USD' });
  const special = { ...dishLine(cookies(), { code: 'USD' }), price: '1.20' };
  const doc = normalizeQuote({ lines: [kept, special, line('Cake', '1', '80')] });
  assert.equal(changedLines(doc, new Map([['cookies', cookies()]])).length, 0);
  const now = new Map([['cookies', cookies({ price: 2, total: 12 })]]);
  assert.equal(changedLines(doc, now).length, 2);
  const next = refreshLines(doc, now);
  assert.deepEqual(next.lines.map((item) => item.price), ['2', '1.20', '80']);
  assert.equal(next.lines[1].dish.cost, 0.5);
  assert.equal(changedLines(next, now).length, 0);
  // A deleted dish keeps what the quote has
  assert.equal(changedLines(doc, new Map()).length, 0);
});

test('shopping list: the same recipe twice is one entry', () => {
  const doc = normalizeQuote({ lines: [{ ...dishLine(cookies(), { code: 'USD' }), qty: '24' }, { ...dishLine(cookies(), { code: 'USD' }), qty: '12' }, line('Cake', '1', '80')] });
  assert.deepEqual(quotePlan(doc), [{ id: 'cookies', makes: '36' }]);
});

test('stored data is cleaned, and business details alone are not a quote', () => {
  assert.equal(normalizeQuote(null).currency, 'USD');
  assert.deepEqual(normalizeQuote({ lines: 'x', tax: {}, currency: 'nope', extra: 1 }).lines, []);
  assert.equal('extra' in normalizeQuote({ extra: 1 }), false);
  const empty = emptyQuote({ business: { details: 'Bake Co', tax: '8' }, today: '2026-12-23' });
  assert.deepEqual([empty.business, empty.tax, empty.date], ['Bake Co', '8', '2026-12-23']);
  assert.equal(hasContent({ customer: '', doc: empty }), false);
  assert.equal(hasContent({ customer: '', doc: { ...empty, lines: [typedLine()] } }), false);
  assert.equal(hasContent({ customer: 'Ann', doc: empty }), true);
});

test('the public forms come over with the same total', () => {
  const catering = fromCateringForm({ type: 'invoice', info: { customer: 'Ann', eventDate: '2027-02-14', business: 'Bake Co', contact: 'a', eventName: 'Party', venue: 'Hall', date: '2027-01-01', dueDate: '2027-01-15' }, guests: '80', perPerson: '24', menu: 'Buffet', items: [{ name: '', qty: '1', price: '' }, { name: 'Bar', qty: '2', price: '50' }], discount: '100', service: '18', delivery: '75', tax: '7', taxFees: true, deposit: '50', paid: '1000', notes: { invoice: 'Thanks', quote: '' } }, 'USD');
  assert.deepEqual([catering.kind, catering.customer, catering.neededOn, catering.doc.lines.length, catering.doc.dueDate], ['invoice', 'Ann', '2027-02-14', 2, '2027-01-15']);
  // 2020 − 100 = 1920; service 345.60; + 75; tax 163.84
  assert.equal(quoteTotals(catering.doc).total, 2504.44);
  const bakery = fromBakeryForm({ type: 'order', info: { customer: 'Bo', dueDate: '2027-03-01', orderDate: '2027-02-01', business: '', contact: '', address: '', allergies: 'Nuts', handover: 'Pickup', time: '3 pm' }, items: [{ name: 'Cake', qty: '1', price: '180' }], delivery: '25', tax: '8', deposit: '50', paid: '', terms: 'T' }, [['Flavor', 'Vanilla'], ['Filling', '']], 'USD');
  assert.equal(bakery.kind, 'quote');
  assert.equal(bakery.doc.notes, 'Flavor: Vanilla\nAllergies: Nuts\nPickup: 3 pm');
  assert.equal(quoteTotals(bakery.doc).total, 219.4);
});

test('the deposit of a quote is asked about on its invoice, and taken off only when it was paid', async () => {
  const { openDeposit, paidName } = await import('../lib/quote.js');
  // Two cakes at $80.57 and half to book: $80.57 of $161.14
  const doc = normalizeQuote({ date: '2026-12-01', deposit: '50', lines: [{ id: '1', name: 'Cake', qty: '2', price: '80.57' }] });
  assert.equal(openDeposit(doc), 80.57);
  const paid = { ...doc, paid: '80.57' };
  assert.equal(openDeposit(paid), 0);
  assert.equal(quoteTotals(paid).balance, 80.57);
  const html = quoteHtml({ kind: 'invoice', number: 1, customer: 'Ann', neededOn: '', doc: paid });
  assert.match(html, /Deposit paid/);
  assert.match(quoteText({ kind: 'invoice', number: 1, customer: 'Ann', neededOn: '', doc: paid }), /Deposit paid: −\$80\.57\nBalance due: \$80\.57/);
  // Another amount is not called the deposit, "no" stops the question, and a document that began as an invoice is never asked
  assert.equal(paidName({ ...doc, paid: '20' }, quoteTotals({ ...doc, paid: '20' })), 'Paid so far');
  assert.equal(openDeposit({ ...doc, paid: '0' }), 0);
  assert.equal(openDeposit({ ...doc, date: '' }), 0);
});
