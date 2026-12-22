// A small bakery with two dishes, shared by the label, batch and nutrition tests.
import { LIBRARY } from './helpers.mjs';

const ing = (id, name, price, size, unit, waste = 0) => ({ ...LIBRARY[0], id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit, waste_percent: waste });
const recipe = (id, name) => ({ id, name, category: 'dessert', target_food_cost_percent: 30, is_archived: false, created_at: '2026-10-02T00:00:00Z', updated_at: '2026-10-02T00:00:00Z' });
const line = (id, recipeId, ingredientId, quantity, unit) => ({ id, recipe_id: recipeId, ingredient_id: ingredientId, quantity, unit });
const format = (id, recipeId, quantity, price, unit) => ({ id, recipe_id: recipeId, name: 'main', unit_quantity: quantity, selling_price: price, is_default: true, selling_unit_id: `unit-${unit}`, created_at: '2026-10-02T00:00:00Z' });
export const BAKERY = {
  ingredients: [ing('flour', 'All-purpose flour', 2.5, 1, 'kg'), ing('butter', 'Butter', 4, 250, 'g'), ing('eggs', 'Eggs', 3.6, 1, 'dozen'), ing('chips', 'Chocolate chips', 5, 300, 'g'), ing('salt', 'Salt', 1, 500, 'g')],
  recipes: [recipe('cookies', 'Chocolate chip cookies'), recipe('cake', 'Butter cake')],
  recipe_ingredients: [
    line('c1', 'cookies', 'flour', 280, 'g'), line('c2', 'cookies', 'butter', 220, 'g'), line('c3', 'cookies', 'eggs', 2, 'piece'), line('c4', 'cookies', 'chips', 340, 'g'), line('c5', 'cookies', 'salt', 1, 'tsp'),
    line('k1', 'cake', 'flour', 400, 'g'), line('k2', 'cake', 'butter', 300, 'g'), line('k3', 'cake', 'eggs', 5, 'piece'),
  ],
  recipe_selling_formats: [format('f1', 'cookies', 24, 1.5, 'piece'), format('f2', 'cake', 1, 40, 'whole')],
  recipe_extra_costs: [{ recipe_id: 'cookies', packaging: [{ name: 'Cookie bag', cost: 0.1, quantity: 1, per: 'item' }], labour_minutes: null, labour_hourly_rate: null, overhead_type: 'amount', overhead_value: null }],
};
