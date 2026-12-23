import { gunzipSync } from 'node:zlib';
import { sessionFor } from './mock-backend.mjs';

export const MOCK = `http://127.0.0.1:${process.env.MOCK_PORT || 54999}`;

const item = (id, name, price, quantity, unit, waste = 0) => ({
  id, name, purchase_price: price, purchase_quantity: quantity, purchase_unit: unit, waste_percent: waste, notes: null,
  is_archived: false, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z',
});
export const LIBRARY = [
  item('ing-flour', 'All-purpose flour', 2.5, 1, 'kg'),
  item('ing-butter', 'Butter', 8, 1, 'kg'),
  item('ing-eggs', 'Eggs', 3.6, 1, 'dozen'),
];

/** A dish saved before extra costs existed: $4.20 of ingredients, sold at $14. */
export const OLD_DISH = {
  ingredients: [item('ing-beef', 'Beef mince', 12, 1, 'kg'), item('ing-bun', 'Burger buns', 2.4, 4, 'piece')],
  recipes: [{ id: 'old-dish', name: 'House burger', category: 'main_course', target_food_cost_percent: 30, is_archived: false, created_at: '2026-10-02T00:00:00Z', updated_at: '2026-10-02T00:00:00Z' }],
  recipe_ingredients: [
    { id: 'l1', recipe_id: 'old-dish', ingredient_id: 'ing-beef', quantity: 300, unit: 'g' },
    { id: 'l2', recipe_id: 'old-dish', ingredient_id: 'ing-bun', quantity: 1, unit: 'piece' },
  ],
  recipe_selling_formats: [{ id: 'f1', recipe_id: 'old-dish', name: '1 plate (House burger)', unit_quantity: 1, selling_price: 14, is_default: true, selling_unit_id: 'unit-plate', created_at: '2026-10-02T00:00:00Z' }],
};

export async function db(user, patch) {
  const response = await fetch(`${MOCK}/__db/${user}`, patch ? { method: 'POST', body: JSON.stringify(patch) } : undefined);
  return response.json();
}

/** What the stand-in database refused, as the real one would. Nothing should be. */
export const refusals = async (user) => (await db(user)).refused;

/** Captures PostHog events and blocks every request that isn't to this machine. */
export async function isolate(page) {
  const events = [];
  const outside = [];
  // PostHog drops events from automated browsers; these never leave this machine
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    Object.defineProperty(navigator, 'userAgentData', { get: () => undefined });
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/ingest')) {
      const buffer = route.request().postDataBuffer();
      if (buffer) {
        try {
          const json = JSON.parse(buffer[0] === 0x1f ? gunzipSync(buffer).toString() : buffer.toString());
          events.push(...[json.batch ?? json].flat());
        } catch {
          // Not an event payload
        }
      }
      return route.fulfill({ json: {} });
    }
    if (!['127.0.0.1', 'localhost'].includes(url.hostname) && url.protocol.startsWith('http')) {
      outside.push(url.href);
      return route.abort();
    }
    return route.continue();
  });
  return { events, outside };
}

/** Signs the page in as a user with this data. Every test uses its own user. */
export async function signIn(page, user, data = {}) {
  await db(user, { user_settings: [{ user_id: user, currency: 'USD', default_food_cost_percent: 30, unit_system: 'metric' }], ...data });
  await page.addInitScript((session) => {
    if (!window.localStorage.getItem('sb-127-auth-token')) window.localStorage.setItem('sb-127-auth-token', JSON.stringify(session));
  }, sessionFor(user));
}

/** A new dish without the start box: straight to the empty list. */
export const byHand = (page) => page.getByRole('button', { name: 'Type it myself' }).click();

/** Opens an ingredient's price, unless it is open already, and fills in what was paid. */
export async function setPrice(page, name, price, size, unit) {
  const field = page.getByLabel(`Price you paid for ${name}`);
  if (!(await field.isVisible())) await page.getByTestId('ingredient-row').filter({ hasText: name }).getByRole('button', { name: new RegExp(` for ${name}`) }).click();
  await field.fill(price);
  if (unit) await page.getByLabel(`Pack unit of ${name}`).selectOption(unit);
  if (size) await page.getByLabel(`Pack size of ${name}`).fill(size);
}
