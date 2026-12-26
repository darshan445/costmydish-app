/**
 * A customer quote or invoice (table web_quotes). doc keeps what was typed, as text, and for each dish a copy of its cost and
 * price on the day it was added. Costs and profit are for the cook only: quoteHtml and quoteText never read them.
 */
import { isCurrencyCode, getCurrency } from './currency.js';
import { countryRules } from './country.js';
import { formatMoney } from './food-cost.js';
import { labelDate } from './food-label.js';
import { countsWork, fullCost } from './full-cost.js';
import { findFormat, formatSize, formatTitle, packagingNames } from './sizes.js';
import { orderDocumentHtml, orderTotals, sumRows } from './order-doc.js';
import { readNumber } from './tool-number.js';

export const MAX_LINES = 100;
export const DEFAULT_TERMS = `Your date is booked once the deposit is paid.
The balance is due before pickup or delivery.
Please tell us about any food allergies before you order.`;

export const amountRule = { optional: true, max: 10000000 };
export const countRule = { optional: true, max: 1000000 };
export const percentRule = { optional: true, max: 100 };

const text = (value, max = 300) => (typeof value === 'string' ? value : typeof value === 'number' && Number.isFinite(value) ? String(value) : '').slice(0, max);
const numberOrNull = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const newId = () => `l${Math.random().toString(36).slice(2, 10)}`;

// ---- Money ----

/** Digits after the point: 2, or 0 for money without cents. */
export function currencyDecimals(code) {
  try {
    return Math.min(2, new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits);
  } catch {
    return 2;
  }
}
export function quoteMoney(code) {
  const { symbol } = getCurrency(code);
  return (value) => (currencyDecimals(code) === 0 ? formatMoney(value, symbol).replace(/\.\d\d$/, '') : formatMoney(value, symbol));
}
/** A price as typed text: "1.50", "40". */
export const priceText = (value, code) => (value > 0 ? Number(value).toFixed(currencyDecimals(code)).replace(/\.00$/, '') : '');

// ---- Lines ----

export const typedLine = (name = '') => ({ id: newId(), dishId: null, name, unit: '', qty: '1', price: '', ownCost: '', dish: null });

/**
 * What a dish costs and sells for now, for one piece or serving. Its own selling fees stay out: an order is paid in another way than a cookie at the market. cost is null when an ingredient has no cost.
 * full: packaging, labour or overhead is in the cost. price: the person's own, else worked out from the dish's target.
 * size: { unit, holds } for one of another size, boxed when its own box is in the cost. null when the recipe isn't sold in it any more.
 */
export function dishNumbers(dish, size = null) {
  const { main, missing, totalCost } = dish.cost;
  if (size) {
    const format = findFormat(dish, size);
    if (!format) return null;
    return { cost: !missing && totalCost > 0 ? format.fullCostPerUnit ?? format.costPerUnit : null, full: Boolean(dish.extras && countsWork(dish.extras)), boxed: Boolean(format.size && packagingNames(format.size).length), price: format.price ?? format.suggestedPrice ?? null, own: format.price != null };
  }
  const extra = dish.extras && countsWork(dish.extras);
  const each = extra ? fullCost(dish.extras, { ingredientCost: totalCost, makes: main.quantity, price: null }).perItem : main.costPerUnit;
  const known = !missing && totalCost > 0;
  return { cost: known ? each : null, full: Boolean(extra), price: main.price ?? main.suggestedPrice ?? null, own: main.price != null };
}

/** A saved dish as a line. guests: used for things sold by the serving or plate. format: another size of it, a row of dish.cost.formats. */
export function dishLine(dish, { code, guests = null, format = null } = {}) {
  const { main } = dish.cost;
  if (format && !format.isDefault) {
    const size = formatSize(format, main);
    const numbers = dishNumbers(dish, size);
    return { id: newId(), dishId: dish.id, name: `${dish.name.slice(0, 170)}, ${formatTitle(format, main).toLowerCase()}`, unit: size.unit, holds: size.holds, qty: '1', price: priceText(numbers.price, code), ownCost: '', dish: numbers };
  }
  const now = dishNumbers(dish);
  const perGuest = guests > 0 && ['serving', 'plate'].includes(main.unitName);
  return { id: newId(), dishId: dish.id, name: dish.name.slice(0, 200), unit: main.unitName ?? 'serving', qty: String(perGuest ? guests : Number(main.quantity)), price: priceText(now.price, code), ownCost: '', dish: now };
}

/** The size on a line, or null for the single one. holds: how many single ones are in it. */
const sizeOf = (line) => (line.holds ? { unit: line.unit, holds: line.holds } : null);
const readLine = (line) => ({ name: line.name.trim(), qty: readNumber(line.qty, countRule), price: readNumber(line.price, amountRule) });
const isUsed = (line) => Boolean(line.dishId || line.name.trim() || line.price.trim());
/** Lines that go on the quote. */
export const usedLines = (doc) => doc.lines.filter(isUsed);

// ---- The document ----

export function emptyQuote({ code = 'USD', business = {}, today = '' } = {}) {
  return normalizeQuote({ currency: code, date: today, business: business.details, payment: business.payment, terms: business.terms ?? DEFAULT_TERMS, tax: business.tax, taxFees: business.taxFees, deposit: business.deposit ?? '50', depositType: business.depositType, cardFee: business.cardFee, lines: [] });
}

const FIELDS = {
  guests: 20, discount: 20, service: 20, delivery: 20, staff: 20, tax: 20, deposit: 20, paid: 20,
  deliveryCost: 20, staffCost: 20, otherCost: 20, cardFee: 20,
  date: 10, validUntil: 10, invoiceDate: 10, dueDate: 10, contact: 200, eventName: 200, venue: 300, notes: 3000, terms: 3000, business: 600, payment: 300,
};

/** Only known fields, as text: for what comes from the database or the browser's storage. */
export function normalizeQuote(doc) {
  const from = doc && typeof doc === 'object' ? doc : {};
  return {
    v: 1,
    currency: isCurrencyCode(from.currency) ? from.currency : 'USD',
    ...Object.fromEntries(Object.entries(FIELDS).map(([key, max]) => [key, text(from[key], max)])),
    discountType: from.discountType === 'percent' ? 'percent' : 'amount',
    depositType: from.depositType === 'amount' ? 'amount' : 'percent',
    taxFees: from.taxFees === true,
    lines: (Array.isArray(from.lines) ? from.lines : []).filter((line) => line && typeof line === 'object').slice(0, MAX_LINES).map((line) => ({
      id: text(line.id, 40) || newId(), dishId: text(line.dishId, 60) || null, name: text(line.name, 200), unit: text(line.unit, 20), qty: text(line.qty, 20), price: text(line.price, 20), ownCost: text(line.ownCost, 20),
      ...(line.dishId && Number(line.holds) > 0 ? { holds: Number(line.holds) } : {}),
      dish: line.dish && typeof line.dish === 'object' ? { cost: numberOrNull(line.dish.cost), full: line.dish.full === true, ...(line.dish.boxed === true ? { boxed: true } : {}), price: numberOrNull(line.dish.price), own: line.dish.own === true } : null,
    })),
  };
}

/** What stays the same on the next quote. */
export const businessOf = (doc) => ({ details: doc.business.trim(), payment: doc.payment.trim(), terms: doc.terms, tax: doc.tax, taxFees: doc.taxFees, deposit: doc.deposit, depositType: doc.depositType, cardFee: doc.cardFee });

/** Is there something worth keeping? Business details and terms alone are not a quote. */
export const hasContent = ({ customer, doc }) => Boolean(customer.trim() || doc.contact.trim() || doc.eventName.trim() || usedLines(doc).length);

export function quoteTotals(doc) {
  const lines = usedLines(doc).map(readLine);
  const base = { lines, decimals: currencyDecimals(doc.currency) };
  const discount = readNumber(doc.discount, doc.discountType === 'percent' ? percentRule : amountRule) ?? 0;
  const deposit = readNumber(doc.deposit, doc.depositType === 'percent' ? percentRule : amountRule) ?? 0;
  return orderTotals({
    ...base,
    discount: doc.discountType === 'percent' ? (orderTotals(base).items * discount) / 100 : discount,
    servicePercent: readNumber(doc.service, percentRule) ?? 0,
    delivery: readNumber(doc.delivery, amountRule) ?? 0,
    staff: readNumber(doc.staff, amountRule) ?? 0,
    taxPercent: readNumber(doc.tax, percentRule) ?? 0,
    taxFees: doc.taxFees,
    deposit: doc.depositType === 'percent' ? { percent: deposit } : { amount: deposit },
    paid: readNumber(doc.paid, amountRule) ?? 0,
  });
}

/**
 * The deposit this invoice's quote asked for, while the invoice doesn't say yet whether it was paid; 0 when there is nothing to ask.
 * Never taken off without asking: a deposit counted by mistake is money lost. A document that started as an invoice had no quote.
 */
export const openDeposit = (doc, totals = quoteTotals(doc)) => (doc.date && !doc.paid.trim() ? totals.deposit : 0);
/** What was paid is exactly the quote's deposit, so the invoice can call it that. */
const paidDeposit = (doc, totals) => Boolean(doc.date) && totals.paid > 0 && totals.paid === totals.deposit;
export const paidName = (doc, totals) => (paidDeposit(doc, totals) ? 'Deposit paid' : 'Paid so far');

// ---- Only for the cook ----

/** Cost of one, or null when it isn't known. A line typed by hand can have one too. */
export const unitCost = (line) => readNumber(line.ownCost, amountRule) ?? line.dish?.cost ?? null;

/**
 * Cost and profit of every line, and of the job.
 * lines: Map of line id → { total, cost, profit, margin, below }, null values when the cost isn't known.
 * profit leaves out what is in `without` (names of things charged without a known cost). null when nothing has a known cost.
 * freeDelivery: what is charged for delivery while its cost isn't entered, so all of it counts as profit.
 * cardFee: what a card company takes of the whole total, with tax and delivery in it.
 * margin only when everything is known. Tax is not income, so it is in neither.
 */
export function quoteProfit(doc, totals = quoteTotals(doc)) {
  const round = (value) => Number(value.toFixed(2));
  const used = usedLines(doc);
  const lines = new Map(used.map((line, index) => {
    const { qty, total, price } = totals.rows[index];
    const each = unitCost(line);
    if (each == null || !(qty > 0)) return [line.id, { total, cost: null, profit: null, margin: null, below: false }];
    const cost = round(each * qty);
    const profit = price == null ? null : round(total - cost);
    return [line.id, { total, cost, profit, margin: profit != null && total > 0 ? (profit / total) * 100 : null, below: profit != null && profit < 0 }];
  }));
  const parts = [...used.map((line) => ({ name: line.name.trim() || 'an item', ...lines.get(line.id) }))];
  for (const [name, charged, costText] of [['delivery', totals.delivery, doc.deliveryCost], ['staff', totals.staff, doc.staffCost]]) {
    const cost = readNumber(costText, amountRule);
    // What the customer pays for delivery is income, also when she hasn't said what the drive costs her. Staff always cost money, so those wait
    const counted = cost ?? (name === 'delivery' ? 0 : null);
    if (charged > 0 || cost > 0) parts.push({ name, total: charged, cost: counted, profit: counted == null ? null : round(charged - counted) });
  }
  const known = parts.filter((part) => part.profit != null);
  const without = parts.filter((part) => part.profit == null).map((part) => part.name);
  const other = readNumber(doc.otherCost, amountRule) ?? 0;
  const cardFee = round((totals.total * (readNumber(doc.cardFee, percentRule) ?? 0)) / 100);
  const cost = round(known.reduce((sum, part) => sum + part.cost, 0) + other + cardFee);
  const income = round(known.reduce((sum, part) => sum + part.total, 0) - totals.discount + totals.service);
  const profit = known.length ? round(income - cost) : null;
  return { lines, cardFee, cost: known.length || other ? cost : null, profit, margin: profit != null && !without.length && income > 0 ? (profit / income) * 100 : null, without, freeDelivery: totals.delivery > 0 && readNumber(doc.deliveryCost, amountRule) == null ? totals.delivery : 0 };
}

/** Lines whose dish costs or sells for something else now, or is gone. dishes: Map of id → dish with extras. */
export function changedLines(doc, dishes) {
  const differs = (a, b) => (a == null || b == null ? a !== b : Math.abs(a - b) >= 0.005);
  return doc.lines.flatMap((line) => {
    const dish = line.dishId && dishes.get(line.dishId);
    if (!dish || !line.dish) return [];
    const now = dishNumbers(dish, sizeOf(line));
    return now && (differs(line.dish.cost, now.cost) || differs(line.dish.price, now.price)) ? [{ id: line.id, name: line.name, now }] : [];
  });
}

/** Takes over today's costs. A price only follows when it was the dish's own, not one typed for this customer. */
export function refreshLines(doc, dishes) {
  const changed = new Map(changedLines(doc, dishes).map((item) => [item.id, item.now]));
  return {
    ...doc,
    lines: doc.lines.map((line) => {
      const now = changed.get(line.id);
      if (!now) return line;
      return { ...line, dish: now, price: line.price === priceText(line.dish.price, doc.currency) ? priceText(now.price, doc.currency) : line.price };
    }),
  };
}

/** [{ id, makes, packs }] for the batch page: every dish once, with all it needs. packs: how many of each other size, so the right boxes are bought. */
export function quotePlan(doc) {
  const plan = new Map();
  for (const line of doc.lines) {
    const qty = readNumber(line.qty, countRule);
    if (!line.dishId || !(qty > 0)) continue;
    const entry = plan.get(line.dishId) ?? { makes: 0, packs: [] };
    entry.makes += qty * (line.holds ?? 1);
    if (line.holds) entry.packs.push({ ...sizeOf(line), count: qty });
    plan.set(line.dishId, entry);
  }
  return [...plan].map(([id, { makes, packs }]) => ({ id, makes: String(Number(makes.toFixed(3))), ...(packs.length ? { packs } : {}) }));
}

// ---- For the customer ----

export const documentName = ({ kind, number }) => `${kind === 'invoice' ? 'Invoice' : 'Quote'}${number ? ` ${number}` : ''}`;

/** The printed page. quote: { kind, number, customer, neededOn, doc } · country: where the cook sells, for the dates and the name of the tax · logo: hers, from My business. */
export function quoteHtml({ kind, number, customer, neededOn, doc }, country = '', { logo } = {}) {
  const { tax: taxName, dates } = countryRules(country);
  const day = (value) => labelDate(value, dates);
  const invoice = kind === 'invoice';
  const money = quoteMoney(doc.currency);
  const totals = quoteTotals(doc);
  const guests = readNumber(doc.guests, countRule);
  const sums = sumRows(totals, '', { stage: invoice ? 'invoice' : 'before', servicePercent: readNumber(doc.service, percentRule) ?? 0, taxPercent: readNumber(doc.tax, percentRule), taxName, money, paidLabel: paidName(doc, totals) });
  if (guests > 0) sums.splice(sums.findIndex(([label]) => label === 'Total') + 1, 0, ['Total per guest', money(totals.total / guests)]);
  return orderDocumentHtml({
    logo,
    heading: invoice ? 'Invoice' : 'Quote',
    business: doc.business.trim(),
    meta: invoice
      ? [['Invoice no.', number], ['Date', day(doc.invoiceDate)], ['Payment due', day(doc.dueDate)]]
      : [['Quote no.', number], ['Date', day(doc.date)], ['Valid until', day(doc.validUntil)]],
    fields: [['Customer', customer.trim()], ['Phone or email', doc.contact], ['For', doc.eventName], ['Date needed', day(neededOn)], ['Place', doc.venue], ['Guests', guests > 0 ? String(guests) : '']],
    columns: ['Item', 'Quantity', 'Price each', 'Total'],
    lines: totals.rows.map((row) => [row.name || 'Item', row.qty ?? '', row.price == null ? '' : money(row.price), money(row.total)]),
    sums,
    notesTitle: 'Notes and terms',
    notes: [doc.notes.trim(), doc.payment.trim() && `How to pay: ${doc.payment.trim()}`, doc.terms.trim()].filter(Boolean).join('\n\n'),
    sign: !invoice,
  });
}

// "The Corner Cafe" and "Smith & Sons" keep their whole name
const NOT_A_PERSON = /[&\d]|\b(the|and|cafe|café|coffee|bakery|catering|kitchen|restaurant|bar|grill|market|shop|store|church|school|club|team|events?|weddings?|hotel|inn|farm|foods?|inc|llc|ltd|co|corp|company|group|studio|office|mr|mrs|ms|mx|dr|prof)\b/i;
/** "Hi Emily," for Emily Carter: a message uses the first name. */
export function greeting(customer) {
  const name = String(customer ?? '').trim().replace(/\s+/g, ' ');
  const words = name.split(' ');
  const person = words.length >= 2 && words.length <= 3 && !NOT_A_PERSON.test(name) && words.every((word) => /^\p{Lu}[\p{L}'’.-]*$/u.test(word));
  return name ? `Hi ${person ? words[0] : name},` : 'Hi,';
}

/** The same as a message for email, text or WhatsApp. */
export function quoteText({ kind, number, customer, neededOn, doc }, country = '') {
  const { tax: taxName, dates } = countryRules(country);
  const day = (value) => labelDate(value, dates);
  const invoice = kind === 'invoice';
  const money = quoteMoney(doc.currency);
  const totals = quoteTotals(doc);
  const guests = readNumber(doc.guests, countRule);
  const [from, ...contact] = doc.business.trim().split('\n');
  const sums = sumRows(totals, '', { stage: invoice ? 'invoice' : 'before', servicePercent: readNumber(doc.service, percentRule) ?? 0, taxPercent: readNumber(doc.tax, percentRule), taxName, money, paidLabel: paidName(doc, totals) }).filter(([label]) => label !== 'Items' || totals.items !== totals.total);
  return [
    greeting(customer),
    `Here is your ${invoice ? 'invoice' : 'quote'}${number ? ` (no. ${number})` : ''}${from ? ` from ${from}` : ''}${day(neededOn) ? ` for ${day(neededOn)}` : ''}.`,
    '',
    ...totals.rows.map((row) => `- ${row.qty ?? 1} × ${row.name || 'Item'}: ${money(row.total)}`),
    '',
    ...sums.map(([label, value]) => `${label}: ${value}`),
    ...(guests > 0 ? [`That is ${money(totals.total / guests)} per guest.`] : []),
    ...(!invoice && day(doc.validUntil) ? ['', `This price is valid until ${day(doc.validUntil)}.`] : []),
    ...(invoice && day(doc.dueDate) ? ['', `Please pay by ${day(doc.dueDate)}.`] : []),
    ...(doc.payment.trim() ? ['', `How to pay: ${doc.payment.trim()}`] : []),
    ...(doc.notes.trim() ? ['', doc.notes.trim()] : []),
    ...(doc.terms.trim() ? ['', doc.terms.trim()] : []),
    ...(contact.join('').trim() ? ['', [from, ...contact].join('\n')] : []),
  ].join('\n');
}

/** Opens WhatsApp with the message ready. The customer's chat opens when their number starts with a country code, else WhatsApp asks who it is for. */
export function whatsappUrl(message, contact = '') {
  const number = contact.match(/\+[\d\s().-]{7,20}/)?.[0].replace(/\D/g, '') ?? '';
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** Opens her own email with the message ready. */
export function emailUrl(message, subject, contact = '') {
  const to = contact.match(/[^\s,;<>()]+@[^\s,;<>()]+\.[a-z]{2,}/i)?.[0] ?? '';
  return `mailto:${encodeURIComponent(to).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
}

/** Opens her own texts with the message ready. "?&body" works on both iPhone and Android. */
export function textUrl(message, contact = '') {
  const number = contact.replace(/\S+@\S+/g, '').match(/\+?[\d][\d\s().-]{6,20}/)?.[0].replace(/[^\d+]/g, '') ?? '';
  return `sms:${number}?&body=${encodeURIComponent(message)}`;
}

// ---- From the public forms ----

const publicLines = (items) => (Array.isArray(items) ? items : []).filter((row) => row?.name?.trim() || row?.price?.trim()).map((row) => ({ ...typedLine(text(row.name, 200)), qty: text(row.qty, 20), price: text(row.price, 20) }));

/** values: what components/CateringInvoice.js holds → { kind, customer, neededOn, doc }. */
export function fromCateringForm({ type, info, guests, perPerson, menu, items, discount, service, delivery, tax, taxFees, deposit, paid, notes }, code) {
  const invoice = type === 'invoice';
  return {
    kind: invoice ? 'invoice' : 'quote', customer: text(info.customer, 200), neededOn: text(info.eventDate, 10),
    doc: normalizeQuote({
      currency: code, business: info.business, contact: info.contact, eventName: info.eventName, venue: info.venue, guests, discount, service, delivery, tax, taxFees, deposit, paid, terms: notes[type],
      ...(invoice ? { invoiceDate: info.date, dueDate: info.dueDate } : { date: info.date, validUntil: info.dueDate }),
      lines: [...(perPerson.trim() ? [{ ...typedLine(menu.trim() || 'Menu, per person'), qty: guests, price: perPerson }] : []), ...publicLines(items)],
    }),
  };
}

/** values: what components/BakeryOrderForm.js holds. details: [label, value] of the cake, kept as notes. */
export function fromBakeryForm({ type, info, items, delivery, tax, deposit, paid, terms }, details, code) {
  const invoice = type === 'invoice';
  const notes = [...details, ['Allergies', info.allergies], [info.handover, info.time]].filter(([, value]) => String(value ?? '').trim()).map(([label, value]) => `${label}: ${value.trim()}`).join('\n');
  return {
    kind: invoice ? 'invoice' : 'quote', customer: text(info.customer, 200), neededOn: text(info.dueDate, 10),
    doc: normalizeQuote({ currency: code, business: info.business, contact: info.contact, venue: info.address, delivery, tax, deposit, paid, terms, notes, ...(invoice ? { invoiceDate: info.orderDate } : { date: info.orderDate }), lines: publicLines(items) }),
  };
}
