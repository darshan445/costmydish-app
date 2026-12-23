import assert from 'node:assert/strict';
import { test } from 'node:test';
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
