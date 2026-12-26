// Cost sheet and library downloads for the dashboard. Same content and columns as the app's
// utils/exportDish.js and utils/pdf.js, built from the data the dashboard already loads
// (lib/dashboard-data.js loadDish / loadLibrary). Pure functions, so tests can run them in Node.

import { formatTitle } from './sizes.js';
import { usedText } from './dish-rows.js';
import { localDate } from './stock.js';
import { NOT_COUNTED } from './dish-status.js';
import { costOfOne, countsWork, fullCost, hasExtras } from './full-cost.js';
import { feeText } from './selling-fees.js';
import { MARGIN_LABELS, UNIT_OPTIONS, convertQuantity, formatMoney, formatPercent } from './food-cost.js';

const UNIT_LABELS = Object.fromEntries(UNIT_OPTIONS.flatMap((group) => group.units));
const SELLING_UNIT_LABELS = {
  piece: 'piece', slice: 'slice', pack: 'pack', box: 'box', jar: 'jar', plate: 'plate',
  serving: 'serving', whole: 'whole dish', dozen: 'dozen', cup: 'cup',
};

const unitLabel = (unit) => (unit ? UNIT_LABELS[unit] ?? unit : '');

/** Same as the app: whole numbers stay whole, decimals keep up to 2 places (1.50 → 1.5). */
export function formatQuantity(value) {
  const n = Number(value);
  if (value == null || !Number.isFinite(n)) return '';
  return n % 1 === 0 ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
}

/** "Brownies & Co!" → "brownies-co" (same rule as the app's file names). */
export function slugifyFilename(name, fallback = 'dish') {
  const base = String(name ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || fallback;
}

export function dishSheetFilename(dish, extension) {
  return `${slugifyFilename(dish?.name)}-cost-sheet${extension ? `.${extension}` : ''}`;
}

export function libraryFilename(date = new Date()) {
  return `costmydish-library-${date.toISOString().slice(0, 10)}.csv`;
}

export const stockFilename = (date = new Date()) => `costmydish-inventory-${localDate(date)}.csv`;

/**
 * Quotes a cell when it holds a comma, quote or line break. A cell that starts with = + - @
 * gets a leading ' so a spreadsheet shows it as text instead of running it as a formula.
 */
export function csvEscape(value) {
  let s = String(value ?? '');
  // A loss is a number too
  if (/^[=+\-@\t\r]/.test(s) && !/^-\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function csvRow(cells) {
  return cells.map(csvEscape).join(',');
}

/** Byte-order mark so Excel opens the file as UTF-8 (currency symbols, accents). */
const BOM = '﻿';

/** Money as a plain number for a spreadsheet, so it can be added up: 14.80, and 0.0036 for a gram of flour. The column title says which money it is. */
export function plainMoney(amount) {
  const value = Number(amount);
  if (amount == null || amount === '' || !Number.isFinite(value)) return '';
  return value !== 0 && Math.abs(value) < 0.1 ? String(Number(value.toFixed(4))) : value.toFixed(2);
}
const plainPercent = (value) => (value == null || !Number.isFinite(Number(value)) ? '' : String(Number(Number(value).toFixed(1))));

function money(amount, symbol) {
  return amount == null || !Number.isFinite(Number(amount)) ? '' : formatMoney(Number(amount), symbol);
}

function pluralWord(word) {
  if (['dozen', 'each', 'other'].includes(word)) return word;
  if (/(s|x|z|ch|sh)$/i.test(word)) return `${word}es`;
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
}

/** Lower-case word for a selling format's unit: "slice", "whole dish". */
export function sellingUnitWord(unitName, unitLabelText) {
  const label = String(unitLabelText ?? SELLING_UNIT_LABELS[unitName] ?? 'serving').trim().toLowerCase();
  if (!label) return 'serving';
  return label === 'whole' ? 'whole dish' : label;
}

/** "24 pieces (Brownies)" — same naming as the app's cost sheet. */
export function sellingFormatName(format, dishName) {
  const q = Number(format?.quantity) || 1;
  const word = sellingUnitWord(format?.unitName, format?.unitLabel);
  const base = `${formatQuantity(q)} ${q === 1 ? word : word.replace(/(\S+)$/, pluralWord)}`;
  const dish = String(dishName ?? '').replace(/\s+/g, ' ').trim();
  if (!dish) return base;
  return `${base} (${dish.length > 48 ? `${dish.slice(0, 45).trimEnd()}…` : dish})`;
}

/** As on the dish page: "On target" only when every ingredient has a cost, and labor and packaging are counted. */
const statusText = (format, dish) => (!format.status ? '' : dish?.cost?.missing && format.status !== 'loss' ? `${dish.cost.missing} without a cost` : format.status === 'good' && !countsWork(dish?.extras) ? NOT_COUNTED : MARGIN_LABELS[format.status] ?? format.status);

function categoryText(category) {
  // Every recipe saved on the website gets 'main_course', so it says nothing about a cookie
  if (!category || category === 'main_course') return '';
  const s = String(category).replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Ingredient lines with the buy price of each Library item, in dish order. */
function sheetLines(dish) {
  const rows = new Map((dish?.recipe_ingredients ?? []).map((row) => [row.id, row.ingredient ?? null]));
  const totalCost = Number(dish?.cost?.totalCost ?? 0);
  return (dish?.cost?.lines ?? []).map((line) => {
    const ingredient = rows.get(line.id) ?? null;
    const costed = line.cost != null && !line.error;
    return {
      name: line.name ?? 'Unknown',
      // As the baker typed it. weighs: the same in grams, when the cost was worked out from that
      quantity: line.typed?.quantity ?? line.quantity,
      unit: line.typed?.unit ?? line.unit,
      weighs: line.typed ? usedText(line.quantity, line.unit) : '',
      cost: costed ? line.cost : null,
      share: costed && totalCost > 0 ? (line.cost / totalCost) * 100 : null,
      buyPrice: ingredient?.purchase_price ?? null,
      buyQuantity: ingredient?.purchase_quantity ?? null,
      buyUnit: ingredient?.purchase_unit ?? null,
      waste: ingredient?.waste_percent ?? null,
    };
  });
}

/** With packaging, labor, overhead or selling fees on the dish, its cost and profit count them, as on the dish page. Food cost % stays ingredients only. */
function countedInFull(format) {
  if (format?.fullCostPerUnit == null) return format;
  const profit = format.realProfit ?? null;
  return { ...format, costPerUnit: costOfOne(format), profit, batchProfit: profit == null ? null : profit * format.quantity };
}

/** "Box of 6: 4 from one batch" for another size, else the name the app gives it. */
const sheetName = (format, dish) => (format.isDefault || !format.unitName || (dish?.cost?.formats ?? []).length < 2 ? sellingFormatName(format, dish?.name) : `${formatTitle(format, dish.cost.main)}: ${formatQuantity(format.quantity)} from one batch`);

/** Formats to show on the sheet: every saved way to sell, or the cost-only fallback when there are none. */
function sheetFormats(dish) {
  return (dish?.cost?.formats ?? []).map(countedInFull);
}

/** Packaging, labour, overhead and selling fees for the sheet's main selling format, or null when the dish has none. */
function sheetFullCost(dish) {
  if (!hasExtras(dish?.extras)) return null;
  const main = dish.cost?.main ?? {};
  const makes = Number(main.quantity) || 1;
  const full = fullCost(dish.extras, { ingredientCost: Number(dish.cost?.totalCost ?? 0), makes, price: main.price ?? main.suggestedPrice });
  const rows = [
    ['Ingredients', Number(dish.cost?.totalCost ?? 0)],
    ...full.packagingRows.map((row) => [`${row.name} (${formatQuantity(row.quantity)} per ${row.per === 'item' ? sellingUnitWord(main.unitName, main.unitLabel) : 'batch'})`, row.cost]),
    ...(full.labour > 0 ? [[`Labor (${formatQuantity(full.minutes)} min)`, full.labour]] : []),
    ...(full.overhead > 0 ? [[full.overheadType === 'percent' ? `Overhead (${formatQuantity(full.overheadValue)}% of ingredients)` : 'Overhead', full.overhead]] : []),
    ...full.fees.rows.filter((row) => row.each > 0).map((row) => [`${row.name} (${feeText(row, (amount) => amount.toFixed(2))})`, row.each * makes]),
  ].map(([label, amount]) => ({ label, amount, each: amount / makes }));
  return { ...full, total: full.total + full.fees.each * makes, perItem: full.perItem + full.fees.each, rows, word: sellingUnitWord(main.unitName, main.unitLabel), profitLabel: main.price != null ? 'at your price' : 'at the suggested price' };
}

/** Spreadsheet cost sheet: summary, selling formats, ingredient lines. Money and percents are plain numbers; the titles say which money it is. */
export function generateDishCsv({ dish, symbol = '$', generatedAt = new Date() }) {
  const cost = dish?.cost ?? {};
  const totalCost = Number(cost.totalCost ?? 0);
  const hasAnyCost = totalCost > 0;
  const main = cost.main ?? {};
  const formats = sheetFormats(dish);
  const full = sheetFullCost(dish);
  const lines = [];

  lines.push(csvRow(['CostMyDish cost sheet']));
  lines.push(csvRow(['Recipe', dish?.name ?? '']));
  if (categoryText(dish?.category)) lines.push(csvRow(['Category', categoryText(dish?.category)]));
  lines.push(csvRow(['Target food cost %', cost.target ?? dish?.target_food_cost_percent ?? '']));
  if (main.quantity != null) lines.push(csvRow(['Yield quantity', formatQuantity(main.quantity)]));
  lines.push(csvRow([`Total recipe cost (${symbol})`, hasAnyCost ? plainMoney(full?.total ?? totalCost) : '']));
  if (full) lines.push(csvRow([`Ingredients only (${symbol})`, hasAnyCost ? plainMoney(totalCost) : '']));
  lines.push(csvRow(['Downloaded', generatedAt.toISOString().slice(0, 10)]));
  lines.push('');

  lines.push(csvRow([
    'Selling format',
    `Selling price (${symbol})`,
    `Cost per unit (${symbol})`,
    'Food cost %',
    `Profit per unit (${symbol})`,
    `Recipe profit (${symbol})`,
    `Suggested min price (${symbol})`,
    'Margin status',
  ]));
  if (formats.length) {
    for (const format of formats) {
      lines.push(csvRow([
        sheetName(format, dish),
        plainMoney(format.price),
        hasAnyCost ? plainMoney(format.costPerUnit) : '',
        plainPercent(format.foodCostPercent),
        plainMoney(format.profit),
        plainMoney(format.batchProfit),
        plainMoney(format.suggestedPrice),
        statusText(format, dish),
      ]));
    }
  } else {
    lines.push(csvRow([
      `Price per ${sellingUnitWord(main.unitName, main.unitLabel)}`,
      '',
      hasAnyCost ? plainMoney(main.costPerUnit) : '',
      '',
      '',
      '',
      plainMoney(main.suggestedPrice),
      '',
    ]));
  }
  lines.push('');

  lines.push(csvRow([
    'Ingredient',
    'Used qty',
    'Used unit',
    `Cost in recipe (${symbol})`,
    '% of recipe cost',
    `Buy price (${symbol})`,
    'Buy qty',
    'Buy unit',
    'Waste %',
  ]));
  for (const line of sheetLines(dish)) {
    lines.push(csvRow([
      line.name,
      formatQuantity(line.quantity),
      unitLabel(line.unit),
      plainMoney(line.cost),
      plainPercent(line.share),
      plainMoney(line.buyPrice),
      formatQuantity(line.buyQuantity),
      unitLabel(line.buyUnit),
      line.waste != null ? String(Number(line.waste)) : '',
    ]));
  }
  lines.push(csvRow(['TOTAL', '', '', hasAnyCost ? plainMoney(totalCost) : '', hasAnyCost ? '100' : '', '', '', '', '']));

  if (full) {
    lines.push('');
    lines.push(csvRow(['Full cost', `Per batch (${symbol})`, `Per ${full.word} (${symbol})`]));
    for (const row of full.rows) lines.push(csvRow([row.label, plainMoney(row.amount), plainMoney(row.each)]));
    lines.push(csvRow(['FULL COST', plainMoney(full.total), plainMoney(full.perItem)]));
    lines.push(csvRow([`Real profit per ${full.word} (${full.profitLabel})`, '', plainMoney(full.realProfit)]));
    lines.push(csvRow(['Price that covers everything', '', plainMoney(full.breakEvenPrice)]));
  }

  return `${BOM}${lines.join('\n')}`;
}

/** Every ingredient with its price. The titles are the ones the import page knows, so the file can be changed in a spreadsheet and brought back. */
export function generateLibraryCsv({ items = [], symbol = '$', generatedAt = new Date() }) {
  const lines = [];
  lines.push(csvRow(['CostMyDish ingredients']));
  lines.push(csvRow(['Downloaded', generatedAt.toISOString().slice(0, 10)]));
  lines.push(csvRow(['Items', items.length]));
  lines.push('');
  lines.push(csvRow(['Ingredient', `Price paid (${symbol})`, 'Pack size', 'Unit', 'Waste %', 'Notes', 'Updated']));

  const sorted = [...items].sort((a, b) =>
    String(a.name ?? '').localeCompare(String(b.name ?? ''), undefined, { sensitivity: 'base' }),
  );
  for (const item of sorted) {
    lines.push(csvRow([
      item.name ?? '',
      plainMoney(item.purchase_price),
      formatQuantity(item.purchase_quantity),
      unitLabel(item.purchase_unit),
      item.waste_percent != null ? String(Number(item.waste_percent)) : '',
      item.notes ?? '',
      item.updated_at ? String(item.updated_at).slice(0, 10) : '',
    ]));
  }
  return `${BOM}${lines.join('\n')}`;
}

/** What is in the kitchen, as a sheet. rows: from stockRow, in the order to write them. An item that was never counted has empty cells, not 0. */
export function generateStockCsv({ rows = [], symbol = '$', generatedAt = new Date() }) {
  const total = rows.reduce((sum, row) => sum + (row.value ?? 0), 0);
  const lines = [
    csvRow(['CostMyDish inventory']),
    csvRow(['Downloaded', localDate(generatedAt)]),
    csvRow([`Worth (${symbol})`, plainMoney(total)]),
    '',
    csvRow(['Ingredient', 'In stock', 'Unit', `Worth (${symbol})`, `Pack price (${symbol})`, 'Pack size', 'Pack unit', 'Counted on', 'Buy more below', 'Low']),
  ];
  for (const row of rows) {
    lines.push(csvRow([
      row.name,
      row.quantity == null ? '' : formatQuantity(row.quantity),
      unitLabel(row.unit),
      plainMoney(row.value),
      plainMoney(row.item.purchase_price),
      formatQuantity(row.item.purchase_quantity),
      unitLabel(row.item.purchase_unit),
      row.countedAt ? localDate(new Date(row.countedAt)) : '',
      row.lowLevel == null ? '' : formatQuantity(row.lowLevel),
      row.out ? 'Out' : row.low ? 'Low' : '',
    ]));
  }
  return `${BOM}${lines.join('\n')}`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SHEET_CSS = `
    @page { size: auto; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; margin: 0; padding: 28px; color: #1A1A1A; font-size: 12px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    @media print { body { padding: 0; } }
    .sheet { max-width: 760px; margin: 0 auto; }
    .brand { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2D6A4F; margin-bottom: 6px; }
    h1 { color: #1A1A1A; font-size: 22px; margin: 0 0 6px; }
    .meta { color: #6B7280; font-size: 11.5px; margin: 0 0 12px; line-height: 1.45; }
    .warning { background: #FEF3C7; color: #92400E; border-radius: 8px; padding: 7px 12px; margin: 8px 0 0; font-weight: 600; }
    h2 { font-size: 13.5px; margin: 16px 0 7px; color: #1A1A1A; break-after: avoid; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #F5F5F0; padding: 6px 10px; text-align: left; font-size: 11px; color: #6B7280; text-transform: uppercase; letter-spacing: 0.03em; }
    td { padding: 5.5px 10px; border-bottom: 1px solid #E5E7EB; vertical-align: top; }
    tr { break-inside: avoid; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    td.used { white-space: nowrap; }
    .summary { background: #F5F5F0; border-radius: 10px; padding: 10px 14px; }
    .summary-row { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 5px; font-size: 12px; }
    .summary-row:last-child { margin-bottom: 0; }
    .summary-row.total { font-weight: 800; font-size: 15px; color: #2D6A4F; }
    .format { border: 1px solid #E5E7EB; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; break-inside: avoid; }
    .format-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 8px; }
    .format-name { font-weight: 700; font-size: 14px; margin-bottom: 2px; }
    .muted { color: #6B7280; font-size: 12px; font-weight: 400; }
    .metrics td { border-bottom: none; padding: 3px 0; font-size: 12px; }
    .primary { color: #2D6A4F; font-weight: 700; }
    .badge { font-size: 10px; font-weight: 700; padding: 3px 8px; border-radius: 999px; white-space: nowrap; }
    .badge-good { background: #D1FAE5; color: #065F46; }
    .badge-warning { background: #FEF3C7; color: #92400E; }
    .badge-danger { background: #FEE2E2; color: #991B1B; }
    .badge-neutral { background: #F3F4F6; color: #4B5563; }
    .footer { margin-top: 18px; padding-top: 8px; border-top: 1px solid #E5E7EB; color: #9CA3AF; font-size: 11px; }
    .sheet + .sheet { break-before: page; }
  `;

const BADGE = { good: 'good', warning: 'warning', danger: 'danger', loss: 'danger' };

/**
 * Printable cost sheet, also the page the PDF is made from. dishes: several, each on a page of its own.
 * Same sections as the app's PDF: summary, selling analysis, ingredient breakdown.
 */
export function generateDishSheetHtml({ dish, dishes = [dish], symbol = '$', generatedAt = new Date() }) {
  return `<!DOCTYPE html>
<html lang="en" data-fit="0.8">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(dishes.length === 1 ? dishSheetFilename(dishes[0]) : 'Cost sheets')}</title>
  <style>${SHEET_CSS}</style>
</head>
<body>${dishes.map((item) => sheetBody({ dish: item, symbol, generatedAt })).join('')}
</body>
</html>`;
}

function sheetBody({ dish, symbol, generatedAt }) {
  const cost = dish?.cost ?? {};
  const totalCost = Number(cost.totalCost ?? 0);
  const hasAnyCost = totalCost > 0;
  const main = cost.main ?? {};
  const formats = sheetFormats(dish);
  const m = (amount) => escapeHtml(money(amount, symbol) || '—');
  const name = escapeHtml(dish?.name ?? 'Recipe');
  const category = escapeHtml(categoryText(dish?.category));
  const dateLabel = escapeHtml(generatedAt.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }));
  const word = sellingUnitWord(main.unitName, main.unitLabel);
  const yieldLine = main.quantity != null
    ? `Makes ${escapeHtml(sellingFormatName(main, ''))}`
    : '';

  const lines = sheetLines(dish);
  const ingredientRows = lines.map((line) => {
    const buyBits = [];
    if (line.buyPrice != null && line.buyQuantity != null && line.buyUnit) {
      buyBits.push(`${m(line.buyPrice)} / ${escapeHtml(formatQuantity(line.buyQuantity))} ${escapeHtml(unitLabel(line.buyUnit))}`);
    }
    if (Number(line.waste) > 0) buyBits.push(`${escapeHtml(String(Number(line.waste)))}% waste`);
    return `<tr>
        <td>${escapeHtml(line.name)}${buyBits.length ? `<div class="muted">${buyBits.join(' · ')}</div>` : ''}</td>
        <td class="used">${escapeHtml(usedText(line.quantity, line.unit))}${line.weighs ? `<div class="muted">${escapeHtml(line.weighs)}</div>` : ''}</td>
        <td class="num">${line.cost == null ? '—' : m(line.cost)}</td>
        <td class="num">${line.share == null ? '—' : `${line.share.toFixed(0)}%`}</td>
      </tr>`;
  }).join('');

  const formatCards = formats.map((format) => {
    const unit = sellingUnitWord(format.unitName, format.unitLabel);
    const status = statusText(format, dish);
    const rows = [
      [`Cost per ${unit}`, m(format.costPerUnit)],
      ['Food cost', escapeHtml(format.foodCostPercent != null ? formatPercent(format.foodCostPercent) : '—')],
      [`Profit per ${unit}`, m(format.profit)],
      [`Total recipe profit (${escapeHtml(formatQuantity(format.quantity))} × ${m(format.profit)})`, m(format.batchProfit)],
    ];
    return `
      <div class="format">
        <div class="format-head">
          <div>
            <div class="format-name">${escapeHtml(sheetName(format, dish))}${format.isDefault && formats.length > 1 ? ' <span class="muted">(main)</span>' : ''}</div>
            <div class="muted">Selling price per ${escapeHtml(unit)}: <strong>${format.price != null ? m(format.price) : 'not set'}</strong></div>
          </div>
          ${status ? `<span class="badge badge-${dish?.cost?.missing || status === NOT_COUNTED ? (format.status === 'loss' ? 'danger' : 'neutral') : BADGE[format.status] ?? 'neutral'}">${escapeHtml(status)}</span>` : ''}
        </div>
        <table class="metrics">
          ${format.price != null ? rows.map(([label, value]) => `<tr><td>${label}</td><td class="num">${value}</td></tr>`).join('') : `<tr><td>Cost per ${escapeHtml(unit)}</td><td class="num">${hasAnyCost ? m(format.costPerUnit) : '—'}</td></tr>`}
          ${format.suggestedPrice != null ? `<tr><td>Suggested min price</td><td class="num primary">${m(format.suggestedPrice)}</td></tr>` : ''}
        </table>
      </div>`;
  }).join('');

  const noFormatBlock = formats.length ? '' : `
      <div class="format">
        <div class="format-name">No selling price set</div>
        <table class="metrics">
          <tr><td>Cost per ${escapeHtml(word)}</td><td class="num">${hasAnyCost ? m(main.costPerUnit) : '—'}</td></tr>
          <tr><td>Suggested price</td><td class="num primary">${hasAnyCost ? m(main.suggestedPrice) : '—'}</td></tr>
        </table>
      </div>`;

  const range = (values, format) => {
    if (values.length === 0) return null;
    const min = Math.min(...values);
    const max = Math.max(...values);
    return min === max ? format(min) : `${format(min)} – ${format(max)}`;
  };
  const profits = formats.map((f) => f.batchProfit).filter((v) => v != null);
  const fcps = formats.map((f) => f.foodCostPercent).filter((v) => v != null && Number.isFinite(v));
  const profitText = range(profits, (v) => money(v, symbol));
  const fcpText = range(fcps, formatPercent);

  const full = sheetFullCost(dish);
  const fullBlock = full ? `
    <h2>Full cost and real profit</h2>
    <table>
      <thead><tr><th>Cost</th><th class="num">Batch</th><th class="num">Per ${escapeHtml(full.word)}</th></tr></thead>
      <tbody>
        ${full.rows.map((row) => `<tr><td>${escapeHtml(row.label)}</td><td class="num">${m(row.amount)}</td><td class="num">${m(row.each)}</td></tr>`).join('')}
        <tr><td><strong>Full cost</strong></td><td class="num"><strong>${m(full.total)}</strong></td><td class="num"><strong>${m(full.perItem)}</strong></td></tr>
        <tr><td>Real profit ${escapeHtml(full.profitLabel)}</td><td></td><td class="num primary">${m(full.realProfit)}</td></tr>
        <tr><td>Price that covers everything</td><td></td><td class="num">${m(full.breakEvenPrice)}</td></tr>
      </tbody>
    </table>` : '';

  return `
  <div class="sheet">
    <div class="brand">CostMyDish</div>
    <h1>${name}</h1>
    <p class="meta">
      ${category ? `${category} · ` : ''}${yieldLine ? `${yieldLine} · ` : ''}Target food cost ${escapeHtml(formatPercent(Number(cost.target ?? 30)))}
      <br />Cost sheet · ${dateLabel}
    </p>

    <h2>Summary</h2>
    <div class="summary">
      <div class="summary-row total"><span>Total recipe cost</span><span>${hasAnyCost ? m(full?.total ?? totalCost) : '—'}</span></div>
      ${full ? `<div class="summary-row"><span>Ingredients only</span><span>${m(totalCost)}</span></div>` : ''}
      ${profitText ? `<div class="summary-row"><span>${profits.length > 1 ? 'Recipe profit range' : 'Recipe profit'}</span><span>${escapeHtml(profitText)}</span></div>` : ''}
      ${fcpText ? `<div class="summary-row"><span>Food cost %</span><span>${escapeHtml(fcpText)}</span></div>` : ''}
    </div>
    ${cost.missing ? `<p class="warning">${cost.missing === 1 ? '1 ingredient has' : `${cost.missing} ingredients have`} no cost yet, so this recipe really costs more.</p>` : ''}

    <h2>Selling analysis</h2>
    ${formatCards}${noFormatBlock}

    <h2>Ingredients · ${lines.length}</h2>
    <table>
      <thead>
        <tr><th>Ingredient</th><th>Used</th><th class="num">Cost</th><th class="num">Share</th></tr>
      </thead>
      <tbody>
        ${ingredientRows || '<tr><td colspan="4">No ingredients</td></tr>'}
        <tr>
          <td colspan="2"><strong>Total</strong></td>
          <td class="num"><strong>${hasAnyCost ? m(totalCost) : '—'}</strong></td>
          <td class="num"><strong>${hasAnyCost ? '100%' : '—'}</strong></td>
        </tr>
      </tbody>
    </table>
${fullBlock}
    <p class="footer">Generated with CostMyDish · costmydish.com · For kitchen costing and menu pricing</p>
  </div>
`;
}

// Per 100 g or ml, or a gram of flour would cost $0.00
const PER = { g: 100, ml: 100 };
const pack = (quantity, unit) => (Number(quantity) > 0 && unit ? { quantity: Number(quantity), unit } : null);

/**
 * Price history rows, newest first. Prices are compared for the same amount: $14.80 for 4 lb → $4.37 for 1 lb is a rise.
 * per: { old, new, label } the price of one lb, 100 g or piece, or null with why:
 * 'unknown' (recorded before pack sizes were) · 'units' (bought by weight, then by count). percent and direction come from per.
 */
export function priceChanges(history = []) {
  return [...history]
    .sort((a, b) => String(b.changed_at ?? '').localeCompare(String(a.changed_at ?? '')))
    .map((row) => {
      const oldPrice = Number(row.old_price);
      const newPrice = Number(row.new_price);
      const oldPack = pack(row.old_quantity, row.old_unit);
      const newPack = pack(row.new_quantity, row.new_unit);
      const change = { id: row.id, changedAt: row.changed_at, oldPrice, newPrice, oldPack, newPack, per: null, why: null, direction: 'same', percent: null };
      if (!oldPack || !newPack) return { ...change, why: 'unknown' };
      const oldSize = convertQuantity(oldPack.quantity, oldPack.unit, newPack.unit);
      if (oldSize == null) return { ...change, why: 'units' };
      const amount = PER[newPack.unit] ?? 1;
      const per = { old: (oldPrice / oldSize) * amount, new: (newPrice / newPack.quantity) * amount, label: `${amount === 1 ? '' : `${amount} `}${unitLabel(newPack.unit)}` };
      const percent = oldPrice > 0 ? ((per.new - per.old) / per.old) * 100 : null;
      const same = percent != null && Math.abs(percent) < 0.05;
      return { ...change, per, percent: same ? 0 : percent, direction: same ? 'same' : per.new > per.old ? 'up' : 'down' };
    });
}
