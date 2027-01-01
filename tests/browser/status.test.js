/* The website and staff panel switches (Parade HQ, Website page) and the "having trouble" screen on the public pages. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());
const PAGES = ['index.html', 'uniform/', 'leave/', 'notices/', 'form/', 'me/'];
const S = { on: true, kind: 'maint', title: 'We’re doing some maintenance', text: 'Line one\nLine two', until: '2026-12-19T17:00', phone: '+60 12-345 6789', at: '2026-12-19T05:00:00.000Z', by: 'Owner' };
const close = (a, s) => a.edit((db, x) => { db['config/status'] = x; }, s || S);
const see = async (a, path) => { const p = await a.ctx.newPage(); await p.route('**/*', r => r.request().url().startsWith(t.url) && !r.request().url().endsWith('/firebase-config.js') ? r.continue() : r.request().url().endsWith('/firebase-config.js') ? r.fulfill({ contentType: 'text/javascript', body: 'window.BB_FIREBASE_CONFIG=null;' }) : r.abort()); await p.clock.install({ time: new Date('2026-12-19T14:00:00+08:00') }); await p.goto(t.url + path); return p; };

test('the Owner closes the website with a notice, and opens it again', async () => {
  const a = await t.open({ go: 'website' }), p = a.page;
  assert.match(await a.text('.ws-card'), /Open/); await a.act('wsClose').click(); await a.dialog();
  assert.equal(await p.inputValue('#wsT'), 'We’re doing some maintenance');
  await p.locator('.modal-wrap label', { hasText: 'Website down' }).click(); assert.match(await p.inputValue('#wsT'), /down/);
  await p.fill('#wsX', 'My own words'); await p.locator('.modal-wrap label', { hasText: 'Other' }).click(); assert.equal(await p.inputValue('#wsX'), 'My own words', 'own words stay');
  await p.fill('#wsT', ''); await a.press('go'); assert.match(await a.text('.modal-wrap [data-err]'), /title/); await p.fill('#wsT', 'Camp week');
  await p.fill('#wsH', '17:00'); await a.press('go'); assert.match(await a.text('.modal-wrap [data-err]'), /date/);
  await p.fill('#wsD', '2026-12-19');
  await p.fill('#wsH', '13:00'); await a.press('go'); assert.match(await a.text('.modal-wrap [data-err]'), /past/); await p.fill('#wsH', '17:00'); await a.press('go'); await p.waitForSelector('.modal-wrap', { state: 'detached' });
  const s = (await a.db())['config/status']; assert.equal(s.on, true); assert.equal(s.title, 'Camp week'); assert.equal(s.until, '2026-12-19T17:00'); assert.equal(s.kind, 'other');
  assert.match(await a.text('.ws-card'), /Closed[^]*Camp week[^]*Back by 19\/12\/2026, 5:00 pm/);
  await a.go('members'); assert.equal(await p.locator('.ws-strip').count(), 1); assert.match(await a.text('.ws-strip'), /closed to visitors/); await a.act('wsOpen').click(); await a.toast(/open/); await p.waitForSelector('.ws-strip', { state: 'detached' });
  assert.equal((await a.db())['config/status'].on, false); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('only the Owner has the switch; other logins with the Website page see that it is closed', async () => {
  const a = await t.open({ go: 'website' }); await a.as('demo-admin'); const who = await a.page.evaluate(() => document.body.classList.contains('not-owner')); assert.equal(who, true, 'previewing as Admin');
  await a.go('website'); assert.equal(await a.page.locator('.ws-card,.ws-strip').count(), 0); await close(a); await a.as('demo-admin'); await a.go('website');
  assert.match(await a.text('.ws-card'), /Closed/); assert.equal(await a.page.locator('[data-act="wsOpen"],[data-act="wsClose"]').count(), 0); await a.go('command'); assert.equal(await a.page.locator('.ws-strip').count(), 0); await a.ctx.close();
});

test('while closed, every public page shows the notice, on a computer and a phone', async () => {
  for (const phone of [false, { width: 320, height: 568 }]) {
    const a = await t.open({ phone }); await close(a);
    for (const path of PAGES) {
      const p = await see(a, path); await p.waitForSelector('#bbst'); const x = await p.innerText('#bbst');
      assert.match(x, /maintenance[^]*Line one\nLine two[^]*Back by Saturday,? 19 December, 5:00 pm[^]*WhatsApp an officer[^]*Staff sign in/, path);
      assert.equal(await p.locator('#bbst a').first().getAttribute('href'), 'https://wa.me/60123456789'); assert.equal(await p.evaluate(() => document.body.inert && document.querySelector('#bbst').scrollWidth <= innerWidth), true);
      await p.close();
    }
    await a.ctx.close();
  }
});

test('View website lets the Owner look while it is closed; a page left open opens by itself', async () => {
  const a = await t.open({ go: 'website' }); await close(a); await a.go('website'); assert.match(await a.page.locator('.ph a.btn').getAttribute('href'), /\?peek=1$/);
  const p = await see(a, 'index.html?peek=1'); await p.waitForSelector('#bbpk'); assert.equal(await p.locator('#bbst').count(), 0); await p.goto(t.url + 'notices/'); await p.waitForSelector('#bbpk'); assert.equal(await p.locator('#bbst').count(), 0);
  await p.click('#bbpk'); await p.waitForSelector('#bbst'); assert.equal(await p.locator('#bbpk').count(), 0);
  await a.act('wsOpen').click(); await p.waitForSelector('#bbst', { state: 'detached' }); assert.equal(await p.evaluate(() => document.body.inert), false); await a.ctx.close();
});

test('a "Back by" time that has passed is not shown', async () => {
  const a = await t.open(); await close(a, { ...S, until: '2026-12-19T13:00' }); const p = await see(a, 'index.html'); await p.waitForSelector('#bbst'); assert.doesNotMatch(await p.innerText('#bbst'), /Back by/); await a.ctx.close();
});

test('when the Firebase files do not load, visitors are told; samples are never shown as real', async () => {
  const config = { apiKey: 'k', projectId: 'x' };
  for (const path of PAGES) {
    const a = await t.open({ path, config, phone: true }), p = a.page; await p.waitForSelector('#bbst'); assert.match(await p.innerText('#bbst'), /having trouble[^]*Try again/);
    assert.equal(await p.locator('[data-bb="open"]').count(), path === 'index.html' ? 1 : 0, path);
    if (path === 'index.html') {
      await p.click('[data-bb="open"]'); await p.waitForSelector('#bbst', { state: 'detached' }); assert.equal(await p.locator('#demoFlag').isVisible(), false); assert.doesNotMatch(await p.innerText('body'), /\bExample\b/);
      await p.fill('#jfParent', 'Sample Parent'); await p.fill('#jfPhone', '012-345 6789'); await p.check('#jfConsent'); await p.click('#jfSubmit'); await p.waitForSelector('#jfErr:not([hidden])'); assert.equal(await p.locator('#joinCard .ok').count(), 0, 'never says sent when it was not');
    }
    await a.ctx.close();
  }
});

test('the switch works when the database answers but its Firebase files do not', async () => {
  const a = await t.open({ path: 'index.html', config: { apiKey: 'k', projectId: 'x' } }), p = a.page; await p.waitForSelector('#bbst');
  await p.route('https://firestore.googleapis.com/**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ fields: { on: { booleanValue: true }, title: { stringValue: 'Down for repairs' } } }) }));
  await p.reload(); await p.waitForFunction(() => /Down for repairs/.test((document.querySelector('#bbst') || {}).textContent)); await a.ctx.close();
});

const hq = (a, more) => a.edit((db, x) => { db['config/org'].hqClosed = x; }, Object.assign({ on: true, kind: 'maint', title: 'Parade HQ is under maintenance', text: 'Line one\nLine two', until: '2026-12-19T17:00', at: '2026-12-19T05:00:00.000Z', by: 'Owner' }, more));
test('the Owner closes the staff panel: every other login sees the notice, the Owner and the website carry on', async () => {
  const a = await t.open({ go: 'website' }), p = a.page, card = p.locator('.ws-card[data-ws="hq"]'); assert.match(await card.innerText(), /Staff panel\s+Open/);
  await card.locator('[data-act="wsClose"]').click(); await a.dialog(); assert.match(await a.text('.modal-wrap'), /Squad leaders cannot mark/); await p.fill('#wsX', 'Back after lunch'); await a.press('go'); await p.waitForSelector('.modal-wrap', { state: 'detached' });
  const o = (await a.db())['config/org']; assert.equal(o.hqClosed.on, true); assert.equal(o.code, '5THKJBB', 'the other settings stay'); assert.equal((await a.db())['config/status'], undefined, 'the website is not touched');
  assert.match(await card.innerText(), /Closed[^]*Back after lunch/); assert.match(await p.locator('.ws-card[data-ws="site"]').innerText(), /Website\s+Open/); assert.equal(await p.locator('#hqShut').count(), 0);
  await a.go('members'); assert.match(await a.text('.ws-strip'), /staff panel is closed to staff/i);
  const v = await see(a, 'index.html'); await v.waitForTimeout(500); assert.equal(await v.locator('#bbst').count(), 0); await v.close();
  for (const u of Object.keys(await p.evaluate(k => Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(k))).filter(([x, s]) => x.startsWith('staff/') && s.duty !== 'owner')), 'bb5kj-parade-demo-v3'))) {
    await p.locator('[data-act="settings"]:visible').first().click(); await p.selectOption('#viewAs', u.slice(6)); await p.waitForSelector('#hqShut'); assert.match(await a.text('#hqShut'), /under maintenance[^]*Back after lunch/, u); assert.equal(await p.evaluate(() => document.body.inert), true);
    await p.click('[data-hq="owner"]'); await p.waitForSelector('#hqShut', { state: 'detached' }); assert.equal(await p.evaluate(() => document.body.inert), false); await p.keyboard.press('Escape'); await p.waitForSelector('.modal-wrap', { state: 'detached' });
  }
  await p.locator('.ws-strip [data-act="wsOpen"]').click(); await a.toast(/staff panel is open/i); await p.waitForSelector('.ws-strip', { state: 'detached' }); await a.as('demo-admin'); assert.equal(await p.locator('#hqShut').count(), 0);
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('both closed: the Owner has a way to open each one; a past "Back by" is not shown', async () => {
  const a = await t.open({ phone: { width: 320, height: 568 } }); await close(a); await hq(a, { until: '2026-12-19T13:00' }); await a.go('members'); assert.equal(await a.page.locator('.ws-strip').count(), 2); assert.deepEqual((await a.sticksOut()).filter(x => /ws-/.test(x)), []);
  await a.page.locator('[data-act="settings"]:visible').first().click(); await a.page.selectOption('#viewAs', 'demo-admin'); await a.page.waitForSelector('#hqShut'); assert.doesNotMatch(await a.text('#hqShut'), /Back by/); assert.match(await a.text('#hqShut'), /Line one\nLine two/);
  assert.equal(await a.page.evaluate(() => document.querySelector('#hqShut').scrollWidth <= innerWidth), true); await a.ctx.close();
});

test('the activity log says what happened in plain words', async () => {
  const a = await t.open({ go: 'website' }), p = a.page; await p.locator('.ws-card[data-ws="hq"] [data-act="wsClose"]').click(); await a.dialog(); await a.press('go'); await p.waitForSelector('.modal-wrap', { state: 'detached' });
  await a.go('activity'); assert.match(await a.text(), /Staff panel[^]*Closed: Parade HQ is under maintenance/); await a.ctx.close();
});
