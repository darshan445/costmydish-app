import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { addressChecker } from '../../supabase/functions/lifecycle-emails/address.ts';
import { EXAMPLES, firstName, PRICES, writeEmail } from '../../supabase/functions/lifecycle-emails/emails.ts';
import { renderEmail } from '../../supabase/functions/lifecycle-emails/render.ts';
import { readEvent, signatureOk } from '../../supabase/functions/resend-webhook/verify.ts';
import { PAID_PLANS, FREE_DISH_LIMIT, STARTER_DISH_LIMIT } from '../lib/plans.js';

const TOKEN = '11111111-2222-3333-4444-555555555555';
const render = (example, more = {}) => renderEmail({ ...example, token: TOKEN, ...more });

test('prices and limits in the emails are the ones on the website', () => {
  assert.deepEqual(PRICES, { starter: [PAID_PLANS.starter.monthly, PAID_PLANS.starter.annual], business: [PAID_PLANS.business.monthly, PAID_PLANS.business.annual] });
  assert.equal(FREE_DISH_LIMIT, 3);
  assert.match(render(EXAMPLES[5]).text, new RegExp(`Starter: ${STARTER_DISH_LIMIT} recipes`));
});

test('every email has a subject, one button at most, and links to our own site', () => {
  for (const example of EXAMPLES) {
    const mail = render(example);
    assert.ok(mail.subject.length > 5 && mail.subject.length < 70, mail.subject);
    assert.doesNotMatch(mail.subject + mail.text, /undefined|null|\[object|\*\*|—/, example.about);
    assert.ok(writeEmail(example.kind, example.variant, example.data).blocks.filter((block) => 'button' in block).length <= 1);
    for (const [, url] of mail.html.matchAll(/href="([^"]+)"/g)) assert.match(url, /^https:\/\/www\.costmydish\.com\//);
  }
});

test('marketing emails come from hello. and can be stopped, account emails come from support', () => {
  for (const example of EXAMPLES) {
    const mail = render(example);
    if (example.marketing) {
      assert.match(mail.from, /<darsh@hello\.costmydish\.com>$/);
      assert.match(mail.html, new RegExp(`/unsubscribe\\?t=${TOKEN}`));
      assert.equal(mail.headers['List-Unsubscribe'], `<https://www.costmydish.com/api/unsubscribe?t=${TOKEN}>`);
      assert.equal(mail.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
    } else {
      assert.match(mail.from, /<support@costmydish\.com>$/);
      assert.doesNotMatch(mail.html, /unsubscribe/i);
      assert.deepEqual(mail.headers, {});
    }
  }
});

test('people from the phone app see no website prices, and hear it when something is only on the website', () => {
  const app = EXAMPLES.filter((example) => example.app);
  assert.equal(app.length, EXAMPLES.length / 2);
  for (const example of app) {
    const { html, text } = render(example);
    assert.doesNotMatch(html, /\$\d/, example.about);
    // Every link into the website's own pages comes with a word about the website
    if (/costmydish\.com\/dashboard/.test(text)) assert.match(text, /our website/, example.about);
    else assert.match(text, /costmydish\.com\/get\?/, example.about);
  }
  for (const example of EXAMPLES.filter((one) => !one.app)) assert.doesNotMatch(render(example).text, /the app|our website/, example.about);
});

test('what people typed as a name or a recipe is safe to print', () => {
  assert.deepEqual(['sarah miller', 'KRIZZA', 'José', "O'Brien", 'Hiyas:Bowl&Blend', '<b>x</b>', 'A', '', null, 'Jean-Luc P'].map(firstName), ['Sarah', 'Krizza', 'José', "O'Brien", '', '', '', '', '', 'Jean-Luc']);
  const mail = render({ kind: 'welcome', variant: 'recipe', marketing: true, data: { name: '<script>', dish: '<img src=x>\r\nBcc: a@b.c', dish_id: 'abc' } });
  assert.doesNotMatch(mail.html, /<img|<script/);
  assert.doesNotMatch(mail.subject, /[\r\n]/);
  assert.match(mail.text, /^Hi,/);
  assert.match(mail.html, /dishes\/view\?id=abc&amp;utm_source=email/);
  assert.equal(render({ kind: 'welcome', variant: 'recipe', marketing: true, data: { dish: 'Mom’s cookie recipe' } }).subject, 'Your Mom’s cookie recipe is saved. Is the price right?');
});

test('a postal address is printed under marketing emails once it is filled in', () => {
  assert.match(render(EXAMPLES[0], { postalAddress: '1 Main St' }).html, /1 Main St<br>/);
  assert.doesNotMatch(render(EXAMPLES[0]).html, /<br><br>/);
});

test('what’s new only lists what came after someone left', () => {
  assert.equal(writeEmail('winback', '', { ended_at: '2027-01-14T00:00:00Z' }).subject, 'Your recipes are still here');
  assert.equal(writeEmail('winback', '', { ended_at: '2026-12-01T00:00:00Z' }).subject, 'What’s new since you left');
});

test('addresses that cannot get mail are caught', async () => {
  const asked = [];
  const zone = { 'gmail.com': { MX: { Status: 0, Answer: [{ type: 15, data: '5 mx.google.com.' }] } }, 'gmail.con': { MX: { Status: 3 } }, 'nomail.com': { MX: { Status: 0, Answer: [{ type: 15, data: '0 .' }] } }, 'web.com': { MX: { Status: 0 }, A: { Status: 0, Answer: [{ type: 1, data: '1.2.3.4' }] } }, 'empty.com': { MX: { Status: 0 }, A: { Status: 0 } } };
  const check = addressChecker(async (domain, type) => { asked.push(domain); if (!zone[domain]) throw new Error('down'); return zone[domain][type]; });
  const bad = async (email) => Boolean(await check(email));
  assert.deepEqual(await Promise.all(['a@gmail.com', 'b@gmail.com', 'a@gmail.con', 'a@nomail.com', 'a@web.com', 'a@empty.com', 'a@down.com', 'a@gmai.com', 'nonsense', 'a b@gmail.com'].map(bad)), [false, false, true, true, false, true, false, true, true, true]);
  assert.equal(asked.filter((domain) => domain === 'gmail.com').length, 1);
});

test('only Resend can report a bounce, and only for our own emails', async () => {
  const secret = `whsec_${Buffer.from('a very secret key of some length').toString('base64')}`;
  const body = '{"type":"email.bounced"}';
  const now = 1_800_000_000_000;
  const sign = (text, at = now / 1000) => ({ 'svix-id': 'msg_1', 'svix-timestamp': String(at), 'svix-signature': `v1,AAAA v1,${createHmac('sha256', Buffer.from(secret.slice(6), 'base64')).update(`msg_1.${at}.${text}`).digest('base64')}` });
  assert.equal(await signatureOk(secret, new Headers(sign(body)), body, now), true);
  assert.equal(await signatureOk(secret, new Headers(sign(body)), `${body} `, now), false);
  assert.equal(await signatureOk(secret, new Headers(sign(body, now / 1000 - 900)), body, now), false);
  assert.equal(await signatureOk(secret, new Headers(), body, now), false);

  const event = (type, data = {}) => readEvent({ type, data: { email_id: 'e1', from: 'Darsh from CostMyDish <darsh@hello.costmydish.com>', to: ['x@y.com'], ...data } }, 'costmydish.com');
  assert.deepEqual(event('email.bounced', { bounce: { type: 'Permanent' } }), { type: 'bounced', id: 'e1', to: ['x@y.com'] });
  assert.equal(event('email.bounced', { bounce: { type: 'Temporary' } }), null);
  assert.deepEqual(event('email.complained').type, 'complained');
  assert.equal(event('email.complained', { from: 'a@surveyshowdown.app' }), null);
  assert.equal(event('email.complained', { from: 'a@notcostmydish.com' }), null);
  assert.equal(event('email.delivered'), null);
});
