/* Every page opens without an error and fits the screen: desktop, phone, and a small phone, in light and dark. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, DESKTOP } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());
const STAFF = ['command', 'desk', 'members', 'set', 'leave', 'duty', 'person', 'person/p13', 'mlogins', 'report', 'dates', 'changes', 'activity', 'roster', 'promo', 'badges', 'cs', 'staff', 'website', 'notices', 'forms', 'enquiries', 'orders', 'orders/o1'];
const PUBLIC = [['index.html', 'main,#about'], ['me/', '#main .msg'], ['leave/', '#theForm'], ['uniform/', '#panel *'], ['notices/', '#main'], ['form/?id=f-bbsunday', 'form'], ['404.html', 'body']];
const SIZES = { desktop: null, phone: { width: 390, height: 844 }, 'small phone': { width: 320, height: 640 } };

for (const [name, size] of Object.entries(SIZES)) {
  test('Parade HQ on a ' + name, async () => {
    const a = await t.open(size ? { phone: size } : {}), bad = [];
    for (const id of STAFF) {
      await a.go(id); await a.page.waitForTimeout(60);
      (await a.sticksOut()).forEach(x => bad.push(id + ': ' + x));
      if ((await a.text()).trim().length < 20) bad.push(id + ': page is empty');
      a.errors.splice(0).forEach(e => bad.push(id + ': ' + e));
    }
    assert.deepEqual(bad, []); await a.ctx.close();
  });
  test('public pages on a ' + name, async () => {
    const bad = [];
    for (const [path, sel] of PUBLIC) {
      const a = await t.open({ path, phone: size || undefined }); await a.page.waitForSelector(sel, { state: 'attached' }); await a.page.waitForTimeout(100);
      (await a.sticksOut()).concat(a.errors).forEach(x => bad.push(path + ': ' + x)); await a.ctx.close();
    }
    assert.deepEqual(bad, []);
  });
}

test('squad leader on a phone: marking fits, and the bottom menu is there', async () => {
  const a = await t.open({ phone: { width: 320, height: 640 }, as: 'demo-sq1', go: 'members' });
  assert.deepEqual(await a.sticksOut(), []);
  assert.ok(await a.page.locator('#bnav').isVisible());
  const small = await a.page.$$eval('#view .row .mk:not(.clr)', b => b.filter(x => x.offsetWidth && (x.offsetWidth < 36 || x.offsetHeight < 36)).length);
  assert.equal(small, 0, 'mark buttons are big enough to tap'); await a.ctx.close();
});

test('dark theme: every page opens, and text is not dark on dark', async () => {
  const ctx = await t.browser.newContext({ viewport: DESKTOP, colorScheme: 'dark', serviceWorkers: 'block' });
  const a = await t.open({ context: ctx }), bad = [];
  const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  for (const id of STAFF) {
    await a.go(id);
    const [bg, fg] = await a.page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('#view h1') || document.querySelector('#view h2')).color]);
    if (lum(bg) > .2) bad.push(id + ': background stays light'); if ((lum(fg) + .05) / (lum(bg) + .05) < 4.5) bad.push(id + ': heading is hard to read');
  }
  assert.deepEqual(bad.concat(a.errors), []); await ctx.close();
});
