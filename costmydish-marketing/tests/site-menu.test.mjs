import assert from 'node:assert/strict';
import { test } from 'node:test';
import { homeCost, recipeFromText, recipeText } from '../lib/home-recipe.js';
import { GUIDE_MENU, HOME_TOOL_GROUPS, PARTY_LINKS, TEMPLATE_LINKS, TOOL_MENU } from '../lib/site-menu.js';
import { TOOL_PAGES } from '../lib/tool-pages.js';

test('every menu link has a label, and every tool page is in the menu once', () => {
  const links = [...TOOL_MENU, ...GUIDE_MENU].flatMap((group) => group.links).concat(TEMPLATE_LINKS);
  assert.ok(links.every((link) => link.label));
  assert.equal(new Set(links.map((link) => link.href)).size, links.length);
  const missing = TOOL_PAGES.filter((page) => !links.some((link) => link.href === `/${page.slug}`));
  assert.deepEqual(missing, []);
  const home = HOME_TOOL_GROUPS.flatMap((group) => group.links).concat(PARTY_LINKS);
  assert.ok(home.every((link) => link.label));
});

test('homepage recipe: prices are asked for, and no cost per piece until all are typed', () => {
  const recipe = recipeFromText('Banana bread\nMakes 10 slices\n250 g flour\n3 bananas\na pinch of salt');
  assert.equal(recipe.name, 'Banana bread');
  assert.equal(recipe.makes, '10');
  assert.equal(recipe.rows.length, 2);
  assert.equal(recipe.unread.length, 1);
  assert.ok(recipe.rows.every((row) => row.buyPrice === ''));
  assert.deepEqual({ ...homeCost(recipe.rows, recipe.makes) }, { total: 0, priced: 0, complete: false, madeOk: true, perUnit: null, suggested: null });
  const half = [{ ...recipe.rows[0], buyPrice: '2' }, recipe.rows[1]];
  assert.equal(homeCost(half, '10').perUnit, null);
  assert.equal(homeCost(half, '10').total, 0.5);
  const all = [half[0], { ...recipe.rows[1], buyPrice: '0.5' }];
  const cost = homeCost(all, '10');
  // 0.50 of flour and 3 bananas at 0.50 = 2.00, 0.20 a slice, 0.67 at 30%
  assert.equal(cost.total, 2);
  assert.equal(cost.perUnit, 0.2);
  assert.equal(cost.suggested, 0.67);
  assert.equal(homeCost(all, '').perUnit, null);
  assert.equal(recipeText(all), '250 g Flour\n3 Bananas');
});
