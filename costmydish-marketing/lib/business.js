/** "My business": one place for the name, address, logo, tax and deposit that quotes, invoices and labels use. */
import { chosenState } from './cottage-food.js';
import { DEFAULT_TERMS } from './quote.js';

const TEXTS = { name: 120, address: 300, phone: 60, email: 120, website: 120, registration: 100, state: 3, statement: 1000, payment: 300, terms: 3000, tax: 20, deposit: 20, cardFee: 20 };
export const LABEL_BUSINESS_MAX = 500;
const text = (value, max) => (typeof value === 'string' ? value : typeof value === 'number' && Number.isFinite(value) ? String(value) : '').slice(0, max);

/** Only known fields, as text. What a new profile starts with where nothing is given. */
export function normalizeBusiness(from) {
  const given = from && typeof from === 'object' ? from : {};
  return {
    ...Object.fromEntries(Object.entries(TEXTS).map(([key, max]) => [key, text(given[key], max)])),
    terms: given.terms == null ? DEFAULT_TERMS : text(given.terms, TEXTS.terms),
    deposit: given.deposit == null ? '50' : text(given.deposit, TEXTS.deposit),
    depositType: given.depositType === 'amount' ? 'amount' : 'percent',
    taxFees: given.taxFees === true,
    homeKitchen: given.homeKitchen === true,
    phoneOnLabel: given.phoneOnLabel === true,
  };
}
export const businessLimit = (key) => TEXTS[key];

const lines = (...parts) => parts.map((part) => String(part || '').trim()).filter(Boolean).join('\n');
/** What a label says about who made it. */
export const labelBusiness = (business) => lines(business.name, business.address, business.phoneOnLabel && business.phone, business.registration).slice(0, LABEL_BUSINESS_MAX);
/** The top of a quote, invoice or price list. */
export const quoteDetails = (business) => lines(business.name, business.address, business.phone, business.email, business.website).slice(0, 600);
/** The same as lib/quote-store.js loadQuoteBusiness gives. */
export const quoteBusiness = (business) => ({ details: quoteDetails(business), payment: business.payment.trim(), terms: business.terms, tax: business.tax.trim(), taxFees: business.taxFees, deposit: business.deposit.trim(), depositType: business.depositType, cardFee: business.cardFee.trim() });

const EMAIL = /[^\s,;<>()]+@[^\s,;<>()]+\.[a-z]{2,}/i;
const PHONE = /^(?:(?:phone|tel|call|cell|mobile)\b[.:]?\s*)?(\+?[\d(][\d\s().-]{6,20}\d)$/i;
const WEBSITE = /^(?:https?:\/\/|www\.)\S+$|^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|shop|store|co|us|uk|in|ca|au|nz|ie)(?:\/\S*)?$/i;

/** Name, address, phone, email and website out of a block of text she typed on a quote or label before. */
export function readDetails(block) {
  const found = { name: '', address: '', phone: '', email: '', website: '' };
  const address = [];
  for (const line of String(block ?? '').split('\n').map((part) => part.trim()).filter(Boolean)) {
    if (!found.name) { found.name = line; continue; }
    // "555-0134 · sarah@mail.com" is two things on one line; an address with commas stays together
    const parts = EMAIL.test(line) || /[·|]/.test(line) ? line.split(/\s*[·|,]\s*/) : [line];
    const rest = parts.filter((part) => {
      const email = part.match(EMAIL)?.[0];
      const phone = part.match(PHONE)?.[1];
      if (email && !found.email) { found.email = email; return false; }
      if (phone && !found.phone) { found.phone = phone.trim(); return false; }
      if (WEBSITE.test(part) && !found.website) { found.website = part; return false; }
      return Boolean(part);
    });
    if (rest.length) address.push(rest.join(', '));
  }
  return { ...found, address: address.join('\n') };
}

/** The first My business of someone who already typed her details on a quote or label. label: web_label_settings · quote: from web_quote_settings, both may be null. */
export function businessFromBefore({ label, quote }) {
  const [onLabel, onQuote] = [readDetails(label?.business), readDetails(quote?.details)];
  const merged = Object.fromEntries(Object.keys(onQuote).map((key) => [key, onLabel[key] || onQuote[key]]));
  return normalizeBusiness({
    ...merged,
    ...(quote ? { payment: quote.payment, terms: quote.terms, tax: quote.tax, taxFees: quote.taxFees, deposit: quote.deposit, depositType: quote.depositType, cardFee: quote.cardFee } : {}),
    homeKitchen: Boolean(label?.home_kitchen), statement: label?.statement ?? '', state: chosenState(label?.state, label?.statement)?.id ?? '',
    phoneOnLabel: Boolean(onLabel.phone),
  });
}
