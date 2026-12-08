import { formatCurrency, formatFoodCostPercent, formatQuantity, marginStatusLabel } from './format';
import { formatSellingFormatName, labelPerSellingUnit, pluralizeUnitWord } from './sellingFormat';
import { formatUnitLabel, formatUnitLabelFor } from '../constants/units';
import { roundPriceUp } from '../lib/calculations';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function money(amount, symbol) {
  return escapeHtml(formatCurrency(amount, symbol));
}

/**
 * Build a printable dish cost sheet (HTML → PDF via expo-print).
 * Mirrors the dish result screen: summary, selling analysis, ingredient breakdown.
 */
export function generateRecipePDFHTML({
  recipe,
  ingredientCosts = [],
  recipeIngredients = [],
  formatMetrics = [],
  dish = null,
  currencySymbol = '$',
  generatedAt = new Date(),
}) {
  const symbol = currencySymbol || '$';
  const name = escapeHtml(recipe?.name ?? 'Dish');
  const category = recipe?.category ? escapeHtml(String(recipe.category).replace(/_/g, ' ')) : '';
  const targetPct = recipe?.target_food_cost_percent ?? 30;
  const dateLabel = escapeHtml(
    generatedAt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }),
  );

  const yieldQty = dish?.yieldQuantity;
  const defaultUnitWord = dish?.defaultUnitWord ?? 'unit';
  const yieldLine = yieldQty != null
    ? `Makes ${escapeHtml(formatQuantity(yieldQty))} ${escapeHtml(pluralizeUnitWord(defaultUnitWord, yieldQty))}`
    : '';

  const totalCost = Number(dish?.totalCost ?? 0);
  const hasAnyCost = Boolean(dish?.hasAnyCost ?? totalCost > 0);

  const ingredientRows = (recipeIngredients ?? []).map((ri) => {
    const ing = ri.ingredient ?? {};
    const costItem = ingredientCosts.find((c) => c.ingredientId === ri.ingredient_id);
    const cost = costItem?.cost ?? 0;
    const error = costItem?.error;
    const pct = hasAnyCost && !error && totalCost > 0 ? (cost / totalCost) * 100 : null;
    const qtyLabel = `${formatQuantity(ri.quantity)} ${formatUnitLabelFor(ri.unit, ri.quantity)}`;
    const buyBits = [];
    if (ing.purchase_price != null && ing.purchase_quantity != null && ing.purchase_unit) {
      buyBits.push(
        `${money(Number(ing.purchase_price), symbol)} / ${escapeHtml(formatQuantity(ing.purchase_quantity))} ${escapeHtml(formatUnitLabel(ing.purchase_unit))}`,
      );
    }
    if (ing.waste_percent != null && Number(ing.waste_percent) > 0) {
      buyBits.push(`${escapeHtml(String(ing.waste_percent))}% waste`);
    }
    return {
      name: ing.name ?? ri.name ?? 'Unknown',
      buyLine: buyBits.join(' · '),
      qtyLabel,
      cost,
      error,
      pct,
    };
  });

  const ingredientTableRows = ingredientRows
    .map(
      (row) => `<tr>
        <td>
          ${escapeHtml(row.name)}
          ${row.buyLine ? `<div class="muted">${row.buyLine}</div>` : ''}
        </td>
        <td>${escapeHtml(row.qtyLabel)}</td>
        <td class="num">${row.error ? '—' : money(row.cost, symbol)}</td>
        <td class="num">${row.pct == null ? '—' : `${row.pct.toFixed(0)}%`}</td>
      </tr>`,
    )
    .join('');

  const formatCards = (formatMetrics ?? [])
    .map((fm) => {
      const unitLabel = fm.selling_unit_label ?? formatUnitLabel(fm.selling_unit_name ?? 'piece');
      const formatName = formatSellingFormatName(unitLabel, fm.unit_quantity, recipe?.name);
      const status = marginStatusLabel(fm.marginStatus, fm.profitPerFormat) ?? '';
      const qty = fm.quantityMade ?? (parseFloat(fm.unit_quantity) || 1);
      return `
        <div class="format">
          <div class="format-head">
            <div>
              <div class="format-name">${escapeHtml(formatName)}</div>
              <div class="muted">${escapeHtml(labelPerSellingUnit('Selling price per', unitLabel))}: <strong>${money(fm.price, symbol)}</strong></div>
            </div>
            ${status ? `<span class="badge badge-${escapeHtml(fm.marginStatus ?? 'neutral')}">${escapeHtml(status)}</span>` : ''}
          </div>
          <table class="metrics">
            <tr>
              <td>${escapeHtml(labelPerSellingUnit('Cost per', unitLabel))}</td>
              <td class="num">${money(fm.costPerUnit, symbol)}</td>
            </tr>
            <tr>
              <td>Food cost</td>
              <td class="num">${escapeHtml(formatFoodCostPercent(fm.fcp))}</td>
            </tr>
            <tr>
              <td>${escapeHtml(labelPerSellingUnit('Profit per', unitLabel))}</td>
              <td class="num">${money(fm.profitPerFormat, symbol)}</td>
            </tr>
            <tr>
              <td>Total dish profit (${escapeHtml(formatQuantity(qty))} × ${money(fm.profitPerFormat, symbol)})</td>
              <td class="num">${money(fm.batchProfit, symbol)}</td>
            </tr>
            ${fm.recommendedPrice != null ? `<tr>
              <td>Suggested min price</td>
              <td class="num primary">${money(roundPriceUp(fm.recommendedPrice), symbol)}</td>
            </tr>` : ''}
          </table>
        </div>`;
    })
    .join('');

  const noPriceBlock = !formatMetrics?.length && dish
    ? `
      <div class="format">
        <div class="format-name">No selling price set</div>
        <table class="metrics">
          <tr>
            <td>${escapeHtml(labelPerSellingUnit('Cost per', defaultUnitWord))}</td>
            <td class="num">${hasAnyCost ? money(dish.costPerUnit, symbol) : '—'}</td>
          </tr>
          <tr>
            <td>Suggested price</td>
            <td class="num primary">${hasAnyCost ? money(dish.suggestedPrice, symbol) : '—'}</td>
          </tr>
        </table>
      </div>`
    : '';

  const profits = (formatMetrics ?? []).map((fm) => fm.batchProfit).filter((v) => v != null);
  let profitHtml = '';
  if (profits.length === 1) {
    profitHtml = `<div class="summary-row"><span>Dish profit</span><span>${money(profits[0], symbol)}</span></div>`;
  } else if (profits.length > 1) {
    const min = Math.min(...profits);
    const max = Math.max(...profits);
    profitHtml = `<div class="summary-row"><span>Dish profit range</span><span>${money(min, symbol)} – ${money(max, symbol)}</span></div>`;
  }

  const fcps = (formatMetrics ?? []).map((fm) => fm.fcp).filter((v) => v != null && !Number.isNaN(v));
  let fcpHtml = '';
  if (fcps.length === 1) {
    fcpHtml = `<div class="summary-row"><span>Food cost %</span><span>${escapeHtml(formatFoodCostPercent(fcps[0]))}</span></div>`;
  } else if (fcps.length > 1) {
    const min = Math.min(...fcps);
    const max = Math.max(...fcps);
    fcpHtml = `<div class="summary-row"><span>Food cost %</span><span>${escapeHtml(formatFoodCostPercent(min))} – ${escapeHtml(formatFoodCostPercent(max))}</span></div>`;
  }

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; padding: 28px; color: #1A1A1A; font-size: 13px; }
    .brand { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2D6A4F; margin-bottom: 6px; }
    h1 { color: #1A1A1A; font-size: 22px; margin: 0 0 6px; }
    .meta { color: #6B7280; font-size: 12px; margin-bottom: 20px; line-height: 1.45; }
    h2 { font-size: 14px; margin: 22px 0 10px; color: #1A1A1A; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #F5F5F0; padding: 8px 10px; text-align: left; font-size: 11px; color: #6B7280; text-transform: uppercase; letter-spacing: 0.03em; }
    td { padding: 9px 10px; border-bottom: 1px solid #E5E7EB; vertical-align: top; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    .summary { background: #F5F5F0; border-radius: 10px; padding: 14px 16px; margin-bottom: 8px; }
    .summary-row { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 8px; font-size: 13px; }
    .summary-row:last-child { margin-bottom: 0; }
    .summary-row.total { font-weight: 800; font-size: 15px; color: #2D6A4F; }
    .format { border: 1px solid #E5E7EB; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; }
    .format-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 8px; }
    .format-name { font-weight: 700; font-size: 14px; margin-bottom: 2px; }
    .muted { color: #6B7280; font-size: 12px; }
    .metrics td { border-bottom: none; padding: 4px 0; font-size: 12px; }
    .primary { color: #2D6A4F; font-weight: 700; }
    .badge { font-size: 10px; font-weight: 700; padding: 3px 8px; border-radius: 999px; white-space: nowrap; }
    .badge-good { background: #D1FAE5; color: #065F46; }
    .badge-warning { background: #FEF3C7; color: #92400E; }
    .badge-danger { background: #FEE2E2; color: #991B1B; }
    .badge-neutral { background: #F3F4F6; color: #4B5563; }
    .footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #E5E7EB; color: #9CA3AF; font-size: 11px; }
  </style>
</head>
<body>
  <div class="brand">CostMyDish</div>
  <h1>${name}</h1>
  <p class="meta">
    ${category ? `${category} · ` : ''}${yieldLine ? `${yieldLine} · ` : ''}Target food cost ${escapeHtml(String(targetPct))}%
    <br />Cost sheet · ${dateLabel}
  </p>

  <h2>Summary</h2>
  <div class="summary">
    <div class="summary-row total"><span>Total dish cost</span><span>${hasAnyCost ? money(totalCost, symbol) : '—'}</span></div>
    ${profitHtml}
    ${fcpHtml}
  </div>

  ${(formatMetrics?.length || noPriceBlock) ? `<h2>Selling analysis</h2>${formatCards}${noPriceBlock}` : ''}

  <h2>Ingredients · ${ingredientRows.length}</h2>
  <table>
    <thead>
      <tr>
        <th>Ingredient</th>
        <th>Used</th>
        <th class="num">Cost</th>
        <th class="num">Share</th>
      </tr>
    </thead>
    <tbody>
      ${ingredientTableRows || '<tr><td colspan="4">No ingredients</td></tr>'}
      <tr>
        <td colspan="2"><strong>Total</strong></td>
        <td class="num"><strong>${hasAnyCost ? money(totalCost, symbol) : '—'}</strong></td>
        <td class="num"><strong>${hasAnyCost ? '100%' : '—'}</strong></td>
      </tr>
    </tbody>
  </table>

  <p class="footer">Generated with CostMyDish · For kitchen costing and menu pricing</p>
</body>
</html>`;
}
