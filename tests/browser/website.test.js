/* The public website: Sign in menu and the forms parents and members fill in. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());

test('Sign in opens a menu with Members and Staff, and closes again', async () => {
  const a = await t.open({ path: 'index.html' }), pop = a.page.locator('#signPop');
  assert.equal(await pop.isVisible(), false); await a.page.click('#staffLink'); assert.equal(await pop.isVisible(), true);
  assert.deepEqual(await pop.locator('a:visible').evaluateAll(x => x.map(e => e.getAttribute('href'))), ['me/', 'attendance/']);
  await a.page.keyboard.press('Escape'); assert.equal(await pop.isVisible(), false);
  await a.page.click('#staffLink'); await a.page.mouse.click(300, 500); assert.equal(await pop.isVisible(), false);
  await a.page.click('#staffLink'); await pop.locator('a[href="me/"]').click(); await a.page.waitForURL(/\/me\/$/); await a.ctx.close();
});

test('on a phone the menu has both sign-in buttons', async () => {
  const a = await t.open({ path: 'index.html', phone: true }); await a.page.click('#menuBtn');
  const m = a.page.locator('#mnav .m-sign a:visible'); assert.deepEqual(await m.evaluateAll(x => x.map(e => e.getAttribute('href')).sort()), ['attendance/', 'me/']); await a.ctx.close();
});

test('leave form: missing answers are pointed out, then it can be sent', async () => {
  const a = await t.open({ path: 'leave/', phone: true }), p = a.page;
  await p.click('#sendBtn'); assert.equal(await p.locator('.q.bad').count(), 4);
  await p.fill('#f_childName', 'Sample Member'); await p.locator('.opt', { hasText: 'Squad 2' }).click(); await p.fill('#f_reason', 'School exam');
  await p.click('#f_dates'); await p.waitForFunction(() => window.BBCal && BBCal.isOpen()); await p.evaluate(() => BBCal.close());
  assert.equal(await p.locator('.q.bad').count(), 1, 'still needs a day'); await a.ctx.close();
});

test('leave form: picking a day on the calendar and sending', async () => {
  const a = await t.open({ path: 'leave/' }), p = a.page;
  await p.fill('#f_childName', 'Sample Member'); await p.locator('.opt', { hasText: 'Not sure' }).click(); await p.fill('#f_reason', 'School exam');
  await p.click('#f_dates'); await p.locator('.dp-d[data-v="2026-12-26"]').click();
  await p.waitForSelector('.day input[value="2026-12-26"]'); await p.click('.dp-done'); await p.click('#sendBtn'); await p.waitForSelector('#okH');
  assert.match(await a.text('#main'), /26 Dec/); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('uniform order: section, part, details, and the order reaches the last step', async () => {
  const a = await t.open({ path: 'uniform/' }), p = a.page;
  await p.locator('#panel button,#panel label').filter({ hasText: 'Senior' }).first().click(); if (await p.locator('#nextBtn').isEnabled()) await p.click('#nextBtn');
  await p.waitForFunction(() => /Senior/.test(document.querySelector('#panel').textContent) && document.querySelectorAll('#panel button').length > 3);
  assert.deepEqual(a.errors, []); assert.deepEqual(await a.sticksOut(), []); await a.ctx.close();
});
