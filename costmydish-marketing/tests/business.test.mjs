// My business: reading what she typed before, and what quotes and labels get from it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { getState, stateOf } from '../lib/cottage-food.js';
import { businessFromBefore, labelBusiness, normalizeBusiness, quoteBusiness, quoteDetails, readDetails } from '../lib/business.js';
import { labelRecord, labelStart } from '../lib/dish-label.js';
import { emptyQuote, quoteHtml } from '../lib/quote.js';

test('a block of text becomes name, address, phone, email and website', () => {
  assert.deepEqual(readDetails('Sarah’s Sweet Kitchen\n412 Maple St, Austin, TX 78701\n(512) 555-0134\nsarah@mail.com\nwww.sarahs.com'),
    { name: 'Sarah’s Sweet Kitchen', address: '412 Maple St, Austin, TX 78701', phone: '(512) 555-0134', email: 'sarah@mail.com', website: 'www.sarahs.com' });
  assert.deepEqual(readDetails('Oak Bakery\nPhone: 512-555-0134 · oak@mail.com\n1 Oak Rd\nAustin, TX'),
    { name: 'Oak Bakery', address: '1 Oak Rd\nAustin, TX', phone: '512-555-0134', email: 'oak@mail.com', website: '' });
  assert.deepEqual(readDetails(''), { name: '', address: '', phone: '', email: '', website: '' });
});

test('what was typed on a label and a quote comes together, and nothing is made up', () => {
  const business = businessFromBefore({
    label: { business: 'Oak Bakery\n1 Oak Rd, Austin, TX 78701', home_kitchen: true, statement: 'Words', state: 'TX' },
    quote: { details: 'Oak Bakery\noak@mail.com', payment: 'Venmo @oak', terms: 'Mine', tax: '8.25', taxFees: true, deposit: '30', depositType: 'amount' },
  });
  assert.equal(business.email, 'oak@mail.com');
  assert.equal(business.address, '1 Oak Rd, Austin, TX 78701');
  assert.equal(business.phoneOnLabel, false);
  assert.deepEqual([business.tax, business.deposit, business.depositType, business.taxFees, business.state], ['8.25', '30', 'amount', true, 'TX']);
  // Before the state was kept, only its words were
  assert.equal(businessFromBefore({ label: { statement: stateOf(getState('TX').text).text, home_kitchen: true }, quote: null }).state, 'TX');
  const fresh = businessFromBefore({ label: null, quote: null });
  assert.deepEqual([fresh.name, fresh.deposit, fresh.depositType, fresh.homeKitchen], ['', '50', 'percent', false]);
  assert.ok(fresh.terms.length > 10);
  // She may want no terms and no deposit
  assert.deepEqual([normalizeBusiness({ terms: '', deposit: '' }).terms, normalizeBusiness({ terms: '', deposit: '' }).deposit], ['', '']);
});

test('labels get the address, quotes the contact details too', () => {
  const business = normalizeBusiness({ name: 'Oak Bakery', address: '1 Oak Rd\nAustin, TX 78701', phone: '512-555-0134', email: 'oak@mail.com', registration: 'Reg. no. 77' });
  assert.equal(labelBusiness(business), 'Oak Bakery\n1 Oak Rd\nAustin, TX 78701\nReg. no. 77');
  assert.equal(labelBusiness({ ...business, phoneOnLabel: true }).split('\n')[3], '512-555-0134');
  assert.equal(quoteDetails(business), 'Oak Bakery\n1 Oak Rd\nAustin, TX 78701\n512-555-0134\noak@mail.com');
  const doc = emptyQuote({ code: 'USD', business: quoteBusiness({ ...business, tax: '8.25', deposit: '', terms: '' }) });
  assert.deepEqual([doc.tax, doc.deposit, doc.terms], ['8.25', '', '']);
  assert.match(quoteHtml({ kind: 'invoice', number: 3, customer: 'Emily', neededOn: '', doc }, 'US', { logo: 'data:image/png;base64,AAAA' }), /<img class="doc-logo" alt="" src="data:image\/png;base64,AAAA">/);
  assert.doesNotMatch(quoteHtml({ kind: 'invoice', number: 3, customer: 'Emily', neededOn: '', doc }, 'US'), /<img/);
});

test('a label uses My business, and other words stay on that one label', () => {
  const dish = { id: 'd', name: 'Cookies', recipe_ingredients: [] };
  const settings = { shared: true, business: 'Oak Bakery\nAustin', home_kitchen: true, statement: '', state: 'PA', logo: null };
  const { values } = labelStart(dish, { settings });
  assert.equal(values.business, 'Oak Bakery\nAustin');
  // Pennsylvania asks for no sentence
  assert.deepEqual([values.homeState, values.statement], ['PA', '']);
  assert.equal(labelRecord(dish, values).label.business, undefined);
  assert.deepEqual(labelRecord(dish, values).settings, { shared: true, home_kitchen: true, statement: '', state: 'PA' });
  const own = labelRecord(dish, { ...values, business: 'Oak at the market' });
  assert.equal(own.label.business, 'Oak at the market');
  assert.equal(labelStart(dish, { settings, record: { label: own.label } }).values.business, 'Oak at the market');
  // Before My business: the words of the state still say which one it is
  const before = labelStart(dish, { settings: { business: 'Me', home_kitchen: true, statement: 'This product is home produced.' } });
  assert.deepEqual([before.values.homeState, before.values.shared], ['OH', null]);
  assert.equal(labelRecord(dish, before.values).settings.business, 'Me');
});
