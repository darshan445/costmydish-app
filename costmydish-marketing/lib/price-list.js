/** The one-page wholesale price list for shops. Costs and profit are for the cook only: priceListHtml never reads them. */
import { countryRules } from './country.js';
import { labelDate } from './food-label.js';
import { quoteMoney } from './quote.js';
import { esc, escLines, logoHtml, printDocument } from './print-doc.js';

/** What is typed on the page, kept in the browser. */
export const EMPTY_LIST = { business: '', from: '', minimum: '', lead: '', notes: '', shopPrices: true, off: [] };
const LIMITS = { business: 600, from: 10, minimum: 100, lead: 100, notes: 1000 };

/** Only known fields, for what comes from the browser's storage. */
export function normalizeList(value) {
  const from = value && typeof value === 'object' ? value : {};
  return {
    ...Object.fromEntries(Object.entries(LIMITS).map(([key, max]) => [key, typeof from[key] === 'string' ? from[key].slice(0, max) : ''])),
    shopPrices: from.shopPrices !== false,
    off: Array.isArray(from.off) ? from.off.filter((id) => typeof id === 'string') : [],
  };
}

/**
 * items: [{ name, unit, price, retail }] · retail: what the cook charges customers, printed as the suggested shop price.
 * list: see EMPTY_LIST · payment: how shops pay · logo: hers, from My business.
 */
export function priceListHtml({ items, list, payment = '', currency, country = '', logo }) {
  const money = quoteMoney(currency);
  const { dates } = countryRules(country);
  const retail = list.shopPrices && items.some((item) => item.retail > item.price);
  const [name, ...contact] = list.business.trim().split('\n');
  const facts = [['Effective date', labelDate(list.from, dates)], ['Minimum order', list.minimum.trim()], ['Lead time', list.lead.trim()], ['How to pay', payment.trim()]].filter(([, value]) => value);
  return printDocument({
    title: `${name || 'Wholesale'} price list`,
    body: `${logoHtml(logo)}<h1>Wholesale price list</h1>
<div class="who"><b>${esc(name)}</b>${contact.length ? `<br>${escLines(contact.join('\n'))}` : ''}</div>
<table><thead><tr><th>Product</th><th>Sold per</th><th class="num">Wholesale price</th>${retail ? '<th class="num">Suggested retail price</th>' : ''}</tr></thead><tbody>
${items.map((item) => `<tr><td>${esc(item.name)}</td><td>${esc(item.unit)}</td><td class="num"><b>${esc(money(item.price))}</b></td>${retail ? `<td class="num">${item.retail > item.price ? esc(money(item.retail)) : ''}</td>` : ''}</tr>`).join('\n')}
</tbody></table>
${facts.length ? `<div class="facts">${facts.map(([label, value]) => `<div><b>${esc(label)}:</b> ${esc(value)}</div>`).join('')}</div>` : ''}
${list.notes.trim() ? `<p>${escLines(list.notes.trim())}</p>` : ''}`,
    css: '.who{margin-bottom:6mm}.facts{margin-top:6mm;line-height:1.7}td,th{overflow-wrap:break-word}th.num{white-space:normal}',
  });
}
