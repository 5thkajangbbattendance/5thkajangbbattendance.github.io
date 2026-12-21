/* Records: Set Marks, service hours and badges, age, roster, promotion of marks into reports, orders, activity log. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, at, until, SAT, LAST_SAT } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());
const markOf = async (a, pid, d = SAT) => ((((await a.db())['parades/' + d] || {}).marks || {})[pid] || { s: 'U' }).s;
const badges = db => { db['config/badges'] = { groups: [], items: [
  { id: 'cs', name: 'Community Service Badge', sec: 'sr', group: 'Proficiency', o: 1, stages: true }, { id: 'drill', name: 'Drill Badge', sec: 'sr', group: 'Proficiency', o: 2, stages: true },
  { id: 'oys', name: 'Senior One Year Service Badge (Silver)', sec: 'sr', group: 'Service', o: 3, stages: true }] }; };
/* p20 (register r3) and p25 (r4) are Seniors in Members Data */

test('Set Marks marks several people on one date; the batch can be changed and undone', async () => {
  const a = await t.open({ go: 'set' });
  await a.act('smS', '[data-v="E"]').click(); await a.act('smTog', '[data-p="p13"]').click(); await a.act('smTog', '[data-p="p27"]').click();
  await a.act('smApply').click(); await a.press('yes'); await until(async () => await markOf(a, 'p13') === 'E' && await markOf(a, 'p27') === 'E', 'set');
  await a.act('smTab', '[data-v="hist"]').click(); await a.act('smhTo', '[data-v="P"]').click(); await a.press('yes'); await until(async () => await markOf(a, 'p27') === 'P', 'changed');
  await a.act('smhDel').click(); await a.press('yes'); await until(async () => await markOf(a, 'p13') === 'U' && await markOf(a, 'p27') === 'U', 'undone');
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('undoing a Set Marks batch gives back the mark someone had before', async () => {
  const a = await t.open({ go: 'members' });
  await a.mark('p13', 'L').click(); await until(async () => await markOf(a, 'p13') === 'L', 'Late');
  await a.go('set'); await a.act('smTog', '[data-p="p13"]').click(); await a.act('smApply').click(); await a.press('yes'); await until(async () => await markOf(a, 'p13') === 'P', 'set');
  await a.act('smTab', '[data-v="hist"]').click(); await a.act('smhDel').click(); await a.press('yes'); await until(async () => await markOf(a, 'p13') !== 'P', 'undone');
  assert.equal(await markOf(a, 'p13'), 'L'); await a.ctx.close();
});

test('service hours give the Community Service badge at 15 and 25 hours, and take it back', async () => {
  const a = await t.open({ edit: badges, go: 'cs' }), st = async () => (((await a.db())['register/r3'].badges || {}).cs || {}).st;
  await a.act('csTab', '[data-v="badges"]').click();
  const add = async h => { await a.page.fill('#view [data-input="csQ"]', 'Rachel Lee'); const row = a.page.locator('[data-badge="p20"]'); await row.locator('[data-f="h"]').fill(String(h)); await row.locator('[data-act="csAddH"]').click(); await a.toast(new RegExp('Added ' + h + ' h')); };
  await add(11.5); await a.page.waitForTimeout(1500); assert.equal(await st(), undefined, '14.5 hours is not enough');
  await add(0.5); await until(async () => await st() === 'Basic', 'Basic at 15 hours');
  await add(10); await until(async () => await st() === 'Advanced', 'Advanced at 25 hours');
  await a.edit(db => { const e = db['cshours/p20'].entries; Object.keys(e).forEach(k => { if (e[k].h === 10) delete e[k]; }); }); await until(async () => await st() === 'Basic', 'back to Basic');
  await a.ctx.close();
});

test('a Community Service badge given by hand counts as 15 or 25 hours', async () => {
  const a = await t.open({ edit: (db) => {
    db['config/badges'] = { groups: [], items: [{ id: 'cs', name: 'Community Service Badge', sec: 'sr', stages: true }] };
    db['register/r3'].badges = { cs: { st: 'Basic', on: '2025-05-01', n: 'Community Service Badge' } }; db['register/r4'].badges = { cs: { st: 'Advanced', on: '2026-12-13', n: 'Community Service Badge' } };
  }, go: 'cs' });
  await a.act('csTab', '[data-v="badges"]').click();
  await a.page.fill('#view [data-input="csQ"]', 'Rachel Lee'); assert.match(await a.text('[data-badge="p20"]'), /18 hours/, 'Basic 15 + 3 hours after it');
  await a.page.fill('#view [data-input="csQ"]', 'Ethan Phang'); assert.match(await a.text('[data-badge="p25"]'), /25 hours/); await a.ctx.close();
});

test('giving a badge: Advanced must be in a later year than Basic', async () => {
  const a = await t.open({ edit: badges, go: 'badges' }), b = async () => ((await a.db())['register/r3'].badges || {}).drill || {};
  const give = async (lv, on) => { await a.act('bgLv', `[data-v="${lv}"]`).click(); await a.page.$eval('#bgOn', (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, on); await a.page.check('[data-on="bgPick"][value="r3"]'); await a.act('bgGive').click(); };
  await a.act('bgSec', '[data-v="sr"]').click(); await a.act('bgPickBadge', '[data-id="drill"]').click();
  await give('Basic', '2025-06-01'); await until(async () => (await b()).st === 'Basic', 'Basic');
  await give('Advanced', '2025-12-01'); await a.toast(/later year/); assert.equal((await b()).st, 'Basic');
  await a.page.uncheck('[data-on="bgPick"][value="r3"]').catch(() => {});
  await give('Advanced', '2026-06-01'); await until(async () => (await b()).st === 'Advanced', 'Advanced'); assert.equal((await b()).bOn, '2025-06-01'); await a.ctx.close();
});

test('only the One Year Service badge counts each year; other badges count once', async () => {
  const a = await t.open({ edit: db => {
    db['config/badges'] = { groups: [], items: [{ id: 'oys', name: 'Senior One Year Service Badge (Silver)', sec: 'sr', stages: true }, { id: 'drill', name: 'Drill Badge', sec: 'sr', stages: true }] };
    db['register/r3'].badges = { oys: { st: 'Basic', on: '2025-12-31', times: ['2024-12-31', '2025-12-31'] }, drill: { st: 'Advanced', on: '2026-01-01', bOn: '2024-01-01' } };
  }, go: 'person/p20' });
  const n = await a.page.evaluate(() => { const m = document.querySelector('#view').innerText.match(/BADGES\s+(\d+)/i); return m && +m[1]; });
  assert.equal(n, 3); await a.ctx.close();
});

test('age goes up on 1 January, not on the birthday', async () => {
  for (const [day, age] of [['2026-12-31', 15], ['2027-01-01', 16]]) { const a = await t.open({ at: at(day), go: 'person/p20' }); assert.match(await a.text(), new RegExp('Age ' + age)); await a.ctx.close(); }
});

test('roster: add a person, then drop them; squads used for marking follow', async () => {
  const a = await t.open({ go: 'roster' }); await a.act('rsAdd').click(); await a.dialog();
  await a.page.fill('#pfName', 'Sample New Member'); await a.page.selectOption('#pfSq', '3'); await a.press('save');
  const find = async () => { const db = await a.db(); return Object.keys(db).find(k => k.startsWith('people/') && db[k].name === 'Sample New Member'); };
  const id = (await until(find, 'added')).slice(7); assert.ok((await a.db())['config/rosterIndex'].sq3.includes(id));
  await a.act('rsDrop', `[data-p="${id}"]`).click(); await a.press('yes'); await until(async () => !(await find()), 'dropped');
  assert.ok(!(await a.db())['config/rosterIndex'].sq3.includes(id)); await a.ctx.close();
});

test('moving a member to another squad moves who may mark them', async () => {
  const a = await t.open({ go: 'roster' }); await a.act('rsEdit', '[data-p="p13"]').click(); await a.dialog(); await a.page.selectOption('#pfSq', '2'); await a.press('save');
  await until(async () => (await a.db())['people/p13'].squad === 2, 'moved'); const i = (await a.db())['config/rosterIndex']; assert.ok(i.sq2.includes('p13') && !i.sq1.includes('p13'));
  await a.as('demo-sq2'); await a.go('members'); assert.equal(await a.page.locator('.row[data-pid="p13"]').count(), 1); await a.ctx.close();
});

test('the report adds up to the marks', async () => {
  const a = await t.open(), db = await a.db(), m = db['parades/' + LAST_SAT].marks;
  await a.go('report'); await a.page.locator(`[data-act="pickDate"][data-d="${LAST_SAT}"]`).click();
  const total = await a.page.locator('.stk-sum tbody tr.total td').allInnerTexts(), n = s => Object.values(m).filter(x => x.s === s).length;
  assert.equal(+total[1], 64); assert.equal(+total[2], n('P') + n('L') + n('H')); assert.equal(+total[3], n('P')); assert.equal(+total[4], n('L')); await a.ctx.close();
});

test('an order moves through its steps, and the change is in the activity log', async () => {
  const a = await t.open({ edit: db => { db['config/activity'] = { on: true }; }, go: 'orders/o1' });
  await a.act('orSt', '[data-v="ready"]').click(); await until(async () => (await a.db())['orders/o1'].status === 'ready', 'status changed');
  const db = await a.db(); assert.ok(Object.keys(db).some(k => k.startsWith('activity/') && !db[k].sample && db[k].areas.includes('orders') && db[k].by === 'demo-owner')); await a.ctx.close();
});

test('names with symbols are shown as text, never run as code', async () => {
  const a = await t.open({ edit: db => { const x = '<img src=x onerror="window.__hit=1">Bad'; db['people/p13'].name = x; db['leaveRequests/lv2'].childName = x; db['leaveRequests/lv2'].reason = x; db['enquiries/q1'].message = x; db['enquiries/q1'].parentName = x; db['orders/o1'].childName = x; db['notices/n-bbsunday'].title = x; } });
  for (const id of ['members', 'leave', 'enquiries', 'orders', 'orders/o1', 'roster', 'notices', 'person', 'person/p13', 'report', 'command']) { await a.go(id); await a.page.waitForTimeout(60); }
  assert.equal(await a.page.evaluate(() => window.__hit), undefined); await a.ctx.close();
});
