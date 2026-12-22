/** Cost of one drink from bottle prices, and the price it needs at a target pour cost %. */
import { ingredientLineCost, roundPriceUp } from './food-cost.js';

export const BOTTLES = [
  { id: 'spirit', label: 'Spirits', name: 'Vodka', price: '22', size: '750', unit: 'ml', pour: '1.5', pourUnit: 'fl_oz', target: '20' },
  { id: 'liter', label: '1 L bottle', name: 'House gin', price: '26', size: '1', unit: 'l', pour: '1.5', pourUnit: 'fl_oz', target: '20' },
  { id: 'wine', label: 'Wine', name: 'House red', price: '12', size: '750', unit: 'ml', pour: '5', pourUnit: 'fl_oz', target: '25' },
  { id: 'keg', label: 'Draft beer keg', name: 'Lager, half barrel', price: '180', size: '15.5', unit: 'gallon', pour: '16', pourUnit: 'fl_oz', target: '22' },
];

/** rows: [{ price, size, unit, pour, pourUnit }] as typed. waste: % lost to spills, foam and free pours. */
export function drinkCost(rows, { waste = '', garnish = 0 } = {}) {
  const costs = rows.map((row) => ingredientLineCost({ buyPrice: row.price, buyQty: row.size, buyUnit: row.unit, useQty: row.pour, useUnit: row.pourUnit, wastePercent: waste }).cost);
  const complete = costs.length > 0 && costs.every((cost) => cost != null);
  return { costs, complete, total: costs.reduce((sum, cost) => sum + (cost ?? 0), 0) + (garnish || 0) };
}

/** Whole pours in a bottle after waste. */
export function poursPerBottle(row, waste = '') {
  const { cost } = ingredientLineCost({ buyPrice: '1', buyQty: row.size, buyUnit: row.unit, useQty: row.pour, useUnit: row.pourUnit, wastePercent: waste });
  return cost ? Math.floor(1 / cost + 1e-6) : null;
}

/** { suggested, pourCost, profit } for a drink cost, a target % and an optional menu price (before sales tax). */
export function drinkPrice(cost, targetPercent, menuPrice) {
  if (!(cost > 0)) return { suggested: null, pourCost: null, profit: null };
  return {
    suggested: targetPercent > 0 ? roundPriceUp(cost / (targetPercent / 100)) : null,
    pourCost: menuPrice > 0 ? (cost / menuPrice) * 100 : null,
    profit: menuPrice > 0 ? menuPrice - cost : null,
  };
}
