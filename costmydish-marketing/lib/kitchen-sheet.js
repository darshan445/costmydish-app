/** The recipe for the kitchen: amounts, steps and photo, and how it is packed. Never a price or a cost, so it can hang on the wall. */
import { batchAmounts, batchFactor, innerBatches } from './batch-plan.js';
import { normalizeExtras } from './full-cost.js';
import { packagingNames, formatSize, findSize, formatTitle } from './sizes.js';
import { esc, printDocument } from './print-doc.js';

const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);

/** [["Piece", ["bag", "sticker"]], ["Box of 6", ["window box"]]]: only what has packaging. */
export function packingList(dish) {
  if (!dish.extras) return [];
  const { main, formats } = dish.cost;
  const rows = normalizeExtras(dish.extras).packaging.filter((row) => row.per === 'item' && row.name.trim());
  const own = rows.map((row) => `${lower(row.name.trim())}${Number(row.quantity) > 1 ? ` × ${row.quantity}` : ''}`);
  return (formats.length ? formats : [main]).map((format, index) => {
    const size = index ? findSize(dish.extras.sizes, formatSize(format, main)) : null;
    return [formatTitle(format, main), index ? [...(size ? packagingNames(size).map(lower) : []), ...(size?.each === false ? [] : own)] : own];
  }).filter(([, names]) => names.length);
}

const list = (lines) => `<table><tbody>${lines.map((line) => `<tr><td class="box">☐</td><td class="amount">${esc(line.batch)}</td><td>${esc(line.name)}${line.note ? `<br><span class="muted">${esc(line.note)}</span>` : ''}</td></tr>`).join('')}</tbody></table>`;

/** makes: how many to make now · yields: "48 pieces" · steps: from stepsList · photo: a data URL or null. */
export function kitchenSheetHtml({ dish, makes, yields, steps, photo }) {
  const factor = batchFactor(dish, makes) ?? 1;
  const { lines } = batchAmounts(dish, factor);
  const first = innerBatches([{ dish, factor }]);
  const packing = packingList(dish);
  const times = Math.abs(factor - 1) < 1e-9 ? '' : ` · ${Number(factor.toFixed(2))} × the recipe`;
  return printDocument({
    title: `${dish.name}: kitchen sheet`,
    body: `<header>${photo ? `<img src="${esc(photo)}" alt="">` : ''}<div><h1>${esc(dish.name)}</h1><p class="makes">Makes ${esc(yields)}${times}</p></div></header>
${first.map((inner) => `<section><h2>First make ${esc(inner.name)}: ${esc(inner.makes)}</h2>${list(inner.lines)}</section>`).join('')}
<section><h2>Ingredients</h2>${list(lines)}</section>
${steps.length ? `<section><h2>Steps</h2><ol>${steps.map((step) => `<li>${esc(step)}</li>`).join('')}</ol></section>` : ''}
${packing.length ? `<section><h2>Packing</h2>${packing.map(([size, names]) => `<p><b>${esc(size)}:</b> ${esc(names.join(', '))}</p>`).join('')}</section>` : ''}
${times ? '<p class="muted">For a bigger or smaller batch, check baking time, pan size, baking powder, yeast and salt.</p>' : ''}`,
    css: 'header{display:flex;gap:6mm;align-items:center;margin-bottom:4mm}img{width:52mm;max-height:52mm;object-fit:cover;border-radius:2mm}h1{font-size:24pt;margin:0;overflow-wrap:anywhere}.makes{font-size:14pt;margin:2mm 0 0}h2{break-after:avoid}table{font-size:13pt}td{border-width:0 0 1px;padding:2mm 1mm}.box{width:9mm}.amount{width:34%;font-weight:700}ol{font-size:13pt;line-height:1.5;margin:0;padding-left:8mm}li{margin-bottom:2.5mm;break-inside:avoid}section p{margin:1mm 0}',
  });
}
