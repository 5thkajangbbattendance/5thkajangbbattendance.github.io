/* Marking hours: squad leaders mark on Saturdays from 1:00 pm to 5:00 pm, unless a login that runs parades opens it. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, at, until, SAT } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());
const OPEN_NOTE = /Marking is open on Saturdays, 1:00 pm to 5:00 pm/, SHUT_NOTE = /dismissed at 5:00 pm/;

for (const [when, date, time, can, note] of [
  ['Saturday 12:59 pm', SAT, '12:59', false, OPEN_NOTE], ['Saturday 1:00 pm', SAT, '13:00', true],
  ['Saturday 4:59 pm', SAT, '16:59', true], ['Saturday 5:00 pm', SAT, '17:00', false, SHUT_NOTE],
  ['Friday 2:00 pm', '2026-12-18', '14:00', false, OPEN_NOTE], ['Sunday 2:00 pm', '2026-12-20', '14:00', false, OPEN_NOTE],
  ['Saturday 12:30 am', SAT, '00:30', false, OPEN_NOTE]
]) test(`${when}: a squad leader ${can ? 'can' : 'cannot'} mark`, async () => {
  const a = await t.open({ at: at(date, time), as: 'demo-sq1', go: 'members' });
  assert.equal(await a.mark('p13', 'P').isDisabled(), !can);
  assert.equal(await a.page.locator('#view [data-act="bulk"]').count() > 0, can);
  if (note) assert.match(await a.text(), note);
  if (can) { await a.mark('p13', 'P').click(); await until(async () => ((await a.db())['parades/' + date] || { marks: {} }).marks.p13, 'saved'); }
  await a.ctx.close();
});

test('the Owner and Admin can mark at any time', async () => {
  for (const uid of ['demo-owner', 'demo-admin']) for (const [d, h] of [[SAT, '09:00'], [SAT, '20:00'], ['2026-12-16', '10:00']]) {
    const a = await t.open({ at: at(d, h), as: uid, go: 'members' });
    assert.equal(await a.mark('p13', 'P').isDisabled(), false, uid + ' ' + d + ' ' + h); await a.ctx.close();
  }
});

test('Open for marking lets a squad leader mark on another day, and Close marking shuts it', async () => {
  const day = '2026-12-16', a = await t.open({ at: at(day, '10:00'), as: 'demo-admin', go: 'command' });
  assert.match(await a.text(), /Closed/);
  await a.act('openMark').click(); await until(async () => ((await a.db())['parades/' + day] || {}).opened === true, 'opened');
  assert.equal((await a.db())['parades/' + day].openedBy, 'Admin');
  await a.as('demo-sq1'); await a.go('members');
  assert.equal(await a.mark('p13', 'P').isDisabled(), false);
  await a.as('demo-admin'); await a.go('command'); await a.act('closeMark').click();
  await until(async () => !((await a.db())['parades/' + day] || {}).opened, 'closed');
  await a.as('demo-sq1'); await a.go('members');
  assert.equal(await a.mark('p13', 'P').isDisabled(), true);
  await a.ctx.close();
});

test('an opened day still closes by itself at 5:00 pm', async () => {
  const day = '2026-12-16', a = await t.open({ at: at(day, '17:00'), edit: db => { db['parades/2026-12-16'] = { status: 'open', opened: true, marks: {} }; }, as: 'demo-sq1', go: 'members' });
  assert.equal(await a.mark('p13', 'P').isDisabled(), true); await a.ctx.close();
});

test('Reopen after 5:00 pm lets squad leaders correct marks; Dismiss locks them', async () => {
  const a = await t.open({ at: at(SAT, '18:00'), edit: db => { db['parades/2026-12-19'] = { status: 'open', marks: { p13: { s: 'P', at: '', by: 'x', byName: 'X' } } }; }, go: 'command' });
  assert.match(await a.text(), /Dismissed/);
  await a.act('reopen').click(); await until(async () => (await a.db())['parades/' + SAT].keepOpen === true, 'reopened');
  await a.as('demo-sq1'); await a.go('members'); assert.equal(await a.mark('p13', 'A').isDisabled(), false);
  await a.as('demo-owner'); await a.go('command'); await a.act('dismiss').click(); await a.press('yes');
  await until(async () => (await a.db())['parades/' + SAT].status === 'dismissed', 'dismissed');
  await a.as('demo-sq1'); await a.go('members'); assert.equal(await a.mark('p13', 'A').isDisabled(), true);
  await a.ctx.close();
});

test('a squad leader never gets the Open, Close, Dismiss or Reopen buttons', async () => {
  const a = await t.open({ at: at('2026-12-16', '10:00'), as: 'demo-sq1', go: 'command' });
  assert.equal(await a.page.locator('[data-act="openMark"],[data-act="closeMark"],[data-act="dismiss"],[data-act="reopen"],[data-act="setOff"]').count(), 0);
  await a.go('members'); assert.equal(await a.page.locator('[data-act="openMark"]').count(), 0);
  await a.ctx.close();
});
