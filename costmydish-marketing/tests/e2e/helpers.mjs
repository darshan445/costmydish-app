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

// ---- The dish form ----

/** The ingredient cards of the dish form and the public calculators. */
export const cards = (page) => page.locator('div.rounded-xl:has(> div > button[aria-label^="Remove "])');

/** Fills in an ingredient card. row: { name, price, size, unit, use, useUnit, waste }, only what should change. */
export async function fillCard(card, { name, price, size, unit, use, useUnit, waste }) {
  if (name != null) { await card.getByLabel('Name', { exact: true }).fill(name); await card.getByLabel('Name', { exact: true }).press('Escape'); await card.getByLabel('Amount in recipe').focus(); }
  if ([price, size, unit, waste].some((value) => value != null)) {
    const paid = await priceOf(card);
    if (unit) await paid.getByLabel('Package unit').selectOption(unit);
    if (price != null) await paid.getByLabel('Price paid').fill(price);
    if (size != null) await paid.getByLabel('Package size').fill(size);
    if (waste != null) {
      const more = paid.getByRole('button', { name: '+ Waste %' });
      if (await more.count()) await more.click();
      await paid.getByLabel('Waste %').fill(waste);
    }
  }
  if (useUnit) await card.getByLabel('Amount unit').selectOption(useUnit);
  if (use != null) await card.getByLabel('Amount in recipe').fill(use);
}
/** Where an ingredient's price is typed: in the list under the recipe, or on the card itself on the public calculators. Opens it for a Library price. */
export async function priceOf(card) {
  await card.getByLabel('Amount in recipe').waitFor();
  if (await card.getByLabel('Price paid').count()) return card;
  const change = card.getByRole('button', { name: 'Change price' });
  if (await change.count()) await change.click();
  return card.page().locator(`[data-price="${await card.getAttribute('data-row')}"]`);
}
export async function addIngredient(page, row) {
  await page.getByRole('button', { name: '+ Add ingredient' }).click();
  await fillCard(cards(page).last(), row);
}
export async function dishBasics(page, name, makes, unit) {
  await page.getByLabel('What are you making?').fill(name);
  await page.getByLabel('Yield', { exact: false }).first().fill(makes);
  if (unit) await page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption(unit);
}

/** The message after a save, and on to the saved dish. */
export const savedNote = (page) => page.locator('#calculator-result').getByRole('status').filter({ hasText: 'Saved' });
export const viewSaved = (page) => savedNote(page).getByRole('link', { name: 'View dish' }).click();

/** Packaging and time on the saved dish page. */
export async function saveExtras(page, { what = 'Bag', cost = '0.10', minutes, rate } = {}) {
  await page.getByRole('button', { name: /Add these costs|Change them/ }).click();
  const form = page.getByTestId('extra-costs-form');
  if (what) { await form.getByLabel('What').fill(what); await form.getByLabel('Cost each').fill(cost); }
  if (minutes) await form.getByLabel('Minutes per batch').fill(minutes);
  if (rate) await form.getByLabel('Pay per hour').fill(rate);
  await form.getByRole('button', { name: 'Save these costs' }).click();
}
