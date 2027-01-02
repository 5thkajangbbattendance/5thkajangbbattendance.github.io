/* Leave requests: approve, undo, decline (Absent, held from squad leaders), and back to New. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, at, until, SAT, NEXT_SAT } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());
/* lv1 is for p29 (Squad 2) on SAT; its name is written without the English name, in capitals. */
const card = (a, id, act) => a.page.locator(`[data-lv="${id}"] [data-act="${act}"]`);
const rec = async (a, d = SAT, pid = 'p29') => (((await a.db())['parades/' + d] || {}).marks || {})[pid] || { s: 'U' };
const req = async (a, id = 'lv1') => (await a.db())['leaveRequests/' + id];
const shut = async a => { const m = a.page.locator('.modal-wrap'); if (await m.waitFor({ timeout: 1500 }).then(() => 1, () => 0)) await a.page.locator('.modal-wrap [data-m="__close"]').click(); };

test('Approve marks Leave with the reason; Undo puts everything back', async () => {
  const a = await t.open({ go: 'leave' });
  assert.match(await a.text('[data-lv="lv1"]'), /ABIGAIL TEO KAR MUN/);
  await card(a, 'lv1', 'lvApprove').click(); await a.press('yes');
  await until(async () => (await rec(a)).s === 'E', 'marked Leave');
  assert.equal((await rec(a)).leave, 'lv1'); assert.match((await rec(a)).why, /Sick, fever/);
  assert.equal((await req(a)).status, 'approved'); await shut(a);
  await a.act('lvF', '[data-v="approved"]').click(); await card(a, 'lv1', 'lvUndo').click(); await a.press('yes');
  await until(async () => (await rec(a)).s === 'U', 'mark undone');
  assert.equal((await req(a)).status, 'new'); assert.equal((await rec(a)).leave, undefined);
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('Undo leaves a mark alone when someone changed it by hand since', async () => {
  const a = await t.open({ go: 'leave' });
  await card(a, 'lv1', 'lvApprove').click(); await a.press('yes'); await until(async () => (await rec(a)).s === 'E', 'Leave'); await shut(a);
  await a.go('members'); await a.group('sq2'); await a.mark('p29', 'P').click(); await until(async () => (await rec(a)).s === 'P', 'Present');
  await a.go('leave'); await a.act('lvF', '[data-v="approved"]').click(); await card(a, 'lv1', 'lvUndo').click(); await a.press('yes');
  await until(async () => (await req(a)).status === 'new', 'back to new');
  assert.equal((await rec(a)).s, 'P'); await a.ctx.close();
});

test('Decline marks Absent with the reason, and squad leaders cannot change it', async () => {
  const a = await t.open({ go: 'leave' });
  await card(a, 'lv1', 'lvDecline').click(); await a.page.fill('#lvWhy', 'Enrolment rehearsal'); await a.press('go');
  await until(async () => (await rec(a)).s === 'A', 'marked Absent');
  const r = await rec(a); assert.equal(r.lk, true); assert.match(r.why, /Leave declined · Enrolment rehearsal/);
  assert.equal((await req(a)).status, 'declined'); assert.equal((await req(a)).declineWhy, 'Enrolment rehearsal'); await shut(a);
  await a.as('demo-sq2'); await a.go('members');
  assert.match(await a.text('.row[data-pid="p29"]'), /Leave declined/);
  for (const b of await a.page.locator('#view .row[data-pid="p29"] .mk').all()) assert.equal(await b.isDisabled(), true);
  await a.act('bulk', '[data-s="P"]').click(); await until(async () => (await rec(a, SAT, 'p27')).s === 'P', 'others marked');
  await a.clearAll('sq2'); await until(async () => (await rec(a, SAT, 'p27')).s === 'U', 'others cleared');
  assert.equal((await rec(a)).s, 'A'); assert.equal((await rec(a)).lk, true);
  await a.ctx.close();
});

test('Back to New takes the declined Absent away and unlocks it', async () => {
  const a = await t.open({ go: 'leave' });
  await card(a, 'lv1', 'lvDecline').click(); await a.press('go'); await until(async () => (await rec(a)).s === 'A', 'Absent'); await shut(a);
  await a.act('lvF', '[data-v="declined"]').click(); await card(a, 'lv1', 'lvReopen').click(); await a.press('yes');
  await until(async () => (await rec(a)).s === 'U', 'cleared');
  assert.equal((await rec(a)).lk, undefined); assert.equal((await req(a)).status, 'new'); assert.equal((await req(a)).declineWhy, undefined);
  await a.as('demo-sq2'); await a.go('members'); assert.equal(await a.mark('p29', 'P').isDisabled(), false);
  await a.ctx.close();
});

test('Decline then Back to New keeps an Absent that was there before', async () => {
  const a = await t.open({ go: 'members' }); await a.group('sq2');
  await a.mark('p29', 'A').click(); await until(async () => (await rec(a)).s === 'A', 'Absent');
  await a.go('leave'); await card(a, 'lv1', 'lvDecline').click(); await a.press('go'); await until(async () => (await rec(a)).lk === true, 'held'); await shut(a);
  await a.act('lvF', '[data-v="declined"]').click(); await card(a, 'lv1', 'lvReopen').click(); await a.press('yes');
  await until(async () => (await req(a)).status === 'new', 'new');
  assert.equal((await rec(a)).s, 'A'); assert.equal((await rec(a)).lk, undefined); await a.ctx.close();
});

test('Decline does not touch someone already marked Present', async () => {
  const a = await t.open({ go: 'members' }); await a.group('sq2');
  await a.mark('p29', 'P').click(); await until(async () => (await rec(a)).s === 'P', 'Present');
  await a.go('leave'); await card(a, 'lv1', 'lvDecline').click();
  assert.match(await a.text('.modal-wrap'), /Already marked/); await a.press('go');
  await until(async () => (await req(a)).status === 'declined', 'declined');
  assert.equal((await rec(a)).s, 'P'); assert.equal((await rec(a)).lk, undefined); await a.ctx.close();
});

test('an unknown name asks which member it is, and every day in the request is marked', async () => {
  const a = await t.open({ go: 'leave' });
  await card(a, 'lv2', 'lvApprove').click(); await a.page.fill('#lvPq', 'Hannah Siow'); await a.press('p:p13');
  await a.page.waitForFunction(() => /Approve leave/.test((document.querySelector('.modal-wrap h2') || {}).textContent || '')); await a.press('yes');
  await until(async () => (await rec(a, NEXT_SAT, 'p13')).s === 'E', 'second day marked');
  assert.equal((await rec(a, SAT, 'p13')).s, 'E'); assert.equal((await req(a, 'lv2')).pid, 'p13'); await a.ctx.close();
});

test('a parade-off day in the request is left alone', async () => {
  const a = await t.open({ edit: db => { db['parades/2026-12-26'] = { status: 'off', reason: 'Christmas', marks: {} }; db['leaveRequests/lv2'].pid = 'p13'; }, go: 'leave' });
  await card(a, 'lv2', 'lvApprove').click(); await a.press('yes'); await until(async () => (await rec(a, SAT, 'p13')).s === 'E', 'marked');
  assert.deepEqual((await a.db())['parades/2026-12-26'].marks, {}); await a.ctx.close();
});

test('leave can be handled on a weekday, outside the marking hours', async () => {
  const a = await t.open({ at: at('2026-12-16', '10:00'), as: 'demo-admin', go: 'leave' });
  await card(a, 'lv1', 'lvApprove').click(); await a.press('yes'); await until(async () => (await rec(a)).s === 'E', 'marked ahead'); await a.ctx.close();
});

test('squad leaders have no Leave requests page', async () => {
  const a = await t.open({ as: 'demo-sq2' });
  assert.ok(!(await a.nav()).includes('leave'));
  await a.page.evaluate(() => { location.hash = 'leave'; }); await a.page.waitForFunction(() => location.hash !== '#leave');
  assert.equal(await a.page.locator('[data-lv]').count(), 0); await a.ctx.close();
});

test('held people are listed on the parade, follow the marks, and older leave is added by itself', async () => {
  const held = async a => Object.keys(((await a.db())['parades/' + SAT] || {}).held || {}).sort().join();
  const a = await t.open({ go: 'leave', edit: db => { const x = db['parades/2026-12-19'] = db['parades/2026-12-19'] || { status: 'open', marks: {} }; x.marks.p27 = { s: 'E' }; x.held = { p30: true }; } });
  await until(async () => await held(a) === 'p27', 'older leave added, a stale name taken off');
  await card(a, 'lv1', 'lvDecline').click(); await a.press('go'); await until(async () => await held(a) === 'p27,p29', 'declined'); await shut(a);
  await a.go('members'); await a.group('sq2'); await a.mark('p29', 'P').click(); await until(async () => await held(a) === 'p27', 'marked Present by an officer');
  assert.equal((await rec(a)).s, 'P'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the wording is neutral when a name needs choosing', async () => {
  const a = await t.open({ go: 'leave' }); await a.page.waitForSelector('[data-lv="lv2"]'); assert.match(await a.text(), /Which member is this\?/); assert.doesNotMatch(await a.text(), /\bboy\b/i); await a.ctx.close();
});

/* Department Oversight: nine pages, no attendance group. Leave requests on its own is enough to decide a request. */
const DEPT = { read: ['person', 'leave', 'duty', 'roster', 'cs', 'inv', 'enquiries', 'orders', 'unisetup'], write: ['leave', 'duty', 'roster', 'cs', 'inv', 'enquiries', 'orders', 'unisetup'], see: [], mark: [] };
const dept = access => ({ edit: (db, x) => {
  db['roles/everyone'] = { name: 'Everyone', perms: {}, groups: {}, order: 99 };
  db['roles/dept'] = { name: 'Department Oversight', order: 1, perms: { leave: 'change' }, groups: {} };
  db['roles/sq2l'] = { name: 'Squad 2 Leader', order: 2, perms: {}, groups: { sq2: 'mark' } }; Object.assign(db['staff/demo-sq2'], { roles: ['sq2l'], access: { read: [], write: [], see: ['sq2'], mark: ['sq2'] } });
  db['staff/dept'] = { username: 'dept', name: 'Dept Officer', duty: 'custom', active: true, roles: ['dept'], access: x };
}, editArg: access || DEPT, as: 'dept', go: 'leave' });

test('Leave requests on its own can approve and undo, with no attendance page in the menu', async () => {
  const a = await t.open(dept()); assert.deepEqual((await a.nav()).filter(x => ['members', 'desk', 'set', 'command'].includes(x)), []);
  await card(a, 'lv1', 'lvApprove').click(); await a.press('yes'); await until(async () => (await rec(a)).s === 'E', 'marked Leave');
  assert.equal((await rec(a)).byName, 'Dept Officer'); assert.equal((await a.db())['parades/' + SAT].held.p29, true); await shut(a);
  await a.act('lvF', '[data-v="approved"]').click(); await card(a, 'lv1', 'lvUndo').click(); await a.press('yes'); await until(async () => (await rec(a)).s === 'U', 'undone');
  assert.equal(((await a.db())['parades/' + SAT].held || {}).p29, undefined); assert.deepEqual(a.errors, []); await a.ctx.close();
});
test('Leave requests on its own can decline and send back to New; the squad leader stays locked out in between', async () => {
  const a = await t.open(dept()); await card(a, 'lv1', 'lvDecline').click(); await a.press('go'); await until(async () => (await rec(a)).s === 'A', 'Absent'); assert.equal((await rec(a)).lk, true); await shut(a);
  await a.as('demo-sq2'); await a.go('members'); assert.equal(await a.mark('p29', 'P').isDisabled(), true);
  await a.as('dept'); await a.go('leave'); await a.act('lvF', '[data-v="declined"]').click(); await card(a, 'lv1', 'lvReopen').click(); await a.press('yes'); await until(async () => (await rec(a)).s === 'U', 'cleared'); await a.ctx.close();
});
test('a login with only Leave requests finds the member and approves on a phone', async () => {
  const a = await t.open(Object.assign(dept({ read: ['leave'], write: ['leave'], see: [], mark: [] }), { phone: true }));
  assert.match(await a.text('[data-lv="lv1"]'), /ABIGAIL TEO KAR MUN/); await card(a, 'lv1', 'lvApprove').click(); await a.press('yes'); await until(async () => (await rec(a)).s === 'E', 'Leave');
  assert.deepEqual(await a.sticksOut(), []); assert.deepEqual(a.errors, []); await a.ctx.close();
});
test('a login that sees one squad decides leave for that squad only', async () => {
  let a = await t.open(dept({ read: ['leave'], write: ['leave'], see: ['sq2'], mark: [] })); assert.equal(await a.page.locator('[data-lv="lv2"]').count(), 0);
  await card(a, 'lv1', 'lvApprove').click(); await a.press('yes'); await until(async () => (await rec(a)).s === 'E', 'Leave'); await a.ctx.close();
  a = await t.open(dept({ read: ['leave'], write: ['leave'], see: ['sq1'], mark: ['sq1'] })); assert.equal(await a.page.locator('[data-lv="lv1"]').count(), 0); await a.ctx.close();
});
test('approving still waits for nothing but the lock: a dismissed parade is refused, and See has no buttons', async () => {
  let a = await t.open(Object.assign(dept(), { at: at(SAT, '17:30') })); await card(a, 'lv1', 'lvApprove').click(); await a.toast(/You cannot mark/); assert.equal((await rec(a)).s, 'U'); await a.ctx.close();
  a = await t.open(dept({ read: ['leave', 'person'], write: [], see: [], mark: [] })); await a.page.waitForSelector('[data-lv="lv1"]'); assert.equal(await a.page.locator('[data-act="lvApprove"],[data-act="lvDecline"]').count(), 0); await a.ctx.close();
});
