import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  WIZARD_DRAFT_MAX_AGE_MS,
  isEmptyWizardDish,
  normalizeWizardDish,
  parseWizardDraft,
  serializeWizardDraft,
} from '../lib/wizard-draft.js';

const butter = { name: 'Butter', buyPrice: '4.50', buyQty: '1', buyUnit: 'kg', useQty: '200', useUnit: 'g', wastePercent: '' };
const dish = { name: 'Brownies', yieldQty: '12', yieldUnit: 'piece', targetPercent: '30', sellingPrice: '', ingredients: [butter] };

test('round-trips a dish', () => {
  const now = 1_000_000;
  assert.deepEqual(parseWizardDraft(serializeWizardDraft(dish, now), now), { dish, savedAt: now });
});

test('keeps unfinished ingredient cards', () => {
  const half = { ...butter, name: 'Sugar', buyPrice: '', useQty: '' };
  const parsed = parseWizardDraft(serializeWizardDraft({ ...dish, ingredients: [butter, half] }));
  assert.equal(parsed.dish.ingredients.length, 2);
  assert.equal(parsed.dish.ingredients[1].name, 'Sugar');
});

test('drops unknown fields and coerces bad values to strings', () => {
  const messy = { ...dish, extra: 'x', yieldQty: 12, ingredients: [{ ...butter, id: 'row-1', buyPrice: null }, null, 'oops'] };
  const normalized = normalizeWizardDish(messy);
  assert.equal(normalized.yieldQty, '12');
  assert.equal('extra' in normalized, false);
  assert.equal(normalized.ingredients.length, 1);
  assert.equal(normalized.ingredients[0].buyPrice, '');
  assert.equal('id' in normalized.ingredients[0], false);
});

test('rejects old, empty, unreadable or other-version drafts', () => {
  const now = 5 * WIZARD_DRAFT_MAX_AGE_MS;
  assert.equal(parseWizardDraft(serializeWizardDraft(dish, now - WIZARD_DRAFT_MAX_AGE_MS - 1), now), null);
  assert.equal(parseWizardDraft(serializeWizardDraft({ name: ' ', ingredients: [] }, now), now), null);
  assert.equal(parseWizardDraft('{not json', now), null);
  assert.equal(parseWizardDraft(null, now), null);
  assert.equal(parseWizardDraft(JSON.stringify({ v: 2, savedAt: now, dish }), now), null);
});

test('isEmptyWizardDish', () => {
  assert.equal(isEmptyWizardDish({ name: '', ingredients: [{ ...butter, name: '', buyPrice: '', useQty: '' }] }), true);
  assert.equal(isEmptyWizardDish({ name: 'Soup', ingredients: [] }), false);
  assert.equal(isEmptyWizardDish({ name: '', ingredients: [{ ...butter, name: '', useQty: '' }] }), false);
});

test('keeps pasted lines still to check, the recipe wording and extra costs', () => {
  const extras = { packaging: [{ name: 'Box', cost: '0.60', quantity: '1', per: 'item' }], labourMinutes: '20', labourRate: '15', overheadType: 'percent', overheadValue: '5' };
  const full = { ...dish, ingredients: [{ ...butter, said: '1 cup butter, softened' }], unread: [{ text: 'Salt to taste', reason: 'no_amount' }], extras };
  assert.deepEqual(parseWizardDraft(serializeWizardDraft(full)).dish, full);
  assert.equal(isEmptyWizardDish({ ingredients: [], unread: full.unread }), false);
  assert.equal(isEmptyWizardDish({ ingredients: [], extras: { labourRate: '15' } }), true);
});
