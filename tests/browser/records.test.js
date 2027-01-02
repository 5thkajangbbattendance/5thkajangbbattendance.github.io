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

/* Someone else's save (or the app's own start-up) redraws the page. What is half typed in a form on the page must stay. */
const others = (a, path, data) => a.page.evaluate(([p, d]) => window.testCommit([{ path: p, merge: true, data: d }]), [path, data]);
/* opens the page with the app's own save within reach of the test */
const openShared = async o => {
  const a = await t.open(o), line = 'var rawCommit=Store.commit.bind(Store);';
  await a.page.route(u => u.pathname.endsWith('/attendance/'), async x => { const q = await x.fetch(), b = await q.text(); assert.ok(b.includes(line)); await x.fulfill({ response: q, body: b.replace(line, line + 'window.testCommit=rawCommit;') }); });
  await a.page.reload(); await a.waitReady(); if (o.as) await a.as(o.as); if (o.go) await a.go(o.go); return a;
};
const CS = { edit: db => {
  db['roles/everyone'] = { name: 'Everyone', perms: {}, groups: {}, order: 99 }; db['roles/cs'] = { name: 'Community Service', order: 1, perms: { cs: 'change' }, groups: {} };
  db['staff/csr'] = { username: 'csr', name: 'CS Officer', duty: 'custom', active: true, roles: ['cs'], access: { read: ['cs'], write: ['cs'], see: [], mark: [] } };
}, as: 'csr', go: 'cs' };
for (const phone of [false, true]) test('a half-filled New service survives other saves' + (phone ? ' (phone)' : ''), async () => {
  const a = await openShared(Object.assign({ phone }, CS)), p = a.page, v = s => p.inputValue(s);
  await p.fill('#svName', 'Park clean-up'); await p.waitForTimeout(1500); await p.click('#svPlace'); await p.waitForTimeout(300);
  assert.equal(await v('#svName'), 'Park clean-up'); assert.equal(await p.evaluate(() => document.activeElement.id), 'svPlace', 'the cursor stays in the next box');
  await p.fill('#svPlace', 'Taman Prima'); await others(a, 'services/other', { name: 'Another service', date: SAT, hours: 2, officers: [], status: 'open', att: {} });
  await a.act('svOff').click(); await p.waitForTimeout(300); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(300);
  assert.match(await a.text(), /Another service/, 'the rest of the page is up to date'); assert.equal(await v('#svName'), 'Park clean-up'); assert.equal(await v('#svPlace'), 'Taman Prima'); assert.equal(await a.act('svOff').getAttribute('aria-pressed'), 'true');
  await a.act('svCreate').click(); await p.waitForSelector('#svFind'); const s = Object.values(await a.db()).find(x => x && x.name === 'Park clean-up'); assert.equal(s.place, 'Taman Prima'); assert.equal(s.officers.length, 1);
  await a.act('svBack').click(); assert.equal(await v('#svName'), '', 'a new form starts empty'); assert.deepEqual(a.errors, []); await a.ctx.close();
});
test('half-typed hours, a new group and the Uniform page header survive other saves, and clear once saved', async () => {
  const a = await openShared(CS), p = a.page, blur = async () => { await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(300); }; await p.waitForTimeout(1500);
  await a.act('csTab', '[data-v="badges"]').click(); const id = await p.locator('.bd-row').nth(3).getAttribute('data-badge'), hrs = async () => Object.values((await a.db())['cshours/' + id].entries).reduce((n, e) => n + e.h, 0), h = p.locator(`[data-badge="${id}"] [data-f="h"]`); await h.fill('3'); await others(a, 'cshours/' + id, { entries: { zz: { h: 1, note: '', at: '2026-12-01T00:00:00Z', by: 'x' } } }); await blur();
  assert.equal(await h.inputValue(), '3'); const before = await hrs(); await a.act('csAddH', `[data-p="${id}"]`).click(); await a.toast(/Added 3 h/); await blur(); assert.equal(await hrs(), before + 3); assert.equal(await h.inputValue(), '', 'empty again, so it is not added twice');
  await a.act('csTab', '[data-v="groups"]').click(); await p.fill('#grName', 'Helpers'); await others(a, 'csgroups/other', { name: 'Other group', members: [] }); await blur(); assert.equal(await p.inputValue('#grName'), 'Helpers'); assert.match(await a.text(), /Other group/);
  await a.act('grCreate').click(); await until(async () => Object.values(await a.db()).some(x => x && x.name === 'Helpers' && x.members), 'group saved'); await a.act('grBack').click(); assert.equal(await p.inputValue('#grName'), ''); await a.ctx.close();
  const b = await openShared({ as: 'demo-uni', go: 'unisetup' }), q = b.page, bl = async () => { await q.evaluate(() => document.activeElement.blur()); await q.waitForTimeout(300); }; await q.waitForTimeout(1500);
  await q.fill('#hTi', 'Order here'); await b.act('heroAdd').click(); await q.locator('.hero-chip [data-h="text"]').last().fill('New tag'); await others(b, 'uniformItems/zz', { name: 'Zed Cap', price: 1, order: 99, active: true }); await bl();
  assert.equal(await q.inputValue('#hTi'), 'Order here'); assert.equal(await q.locator('.hero-chip [data-h="text"]').last().inputValue(), 'New tag'); await b.act('heroSave').click(); await b.toast(/Header saved/); await bl(); assert.equal((await b.db())['config/site'].uniformHero.title, 'Order here');
  await b.act('heroReset').click(); await b.press('yes'); await b.toast(/Header reset/); await bl(); assert.equal(await q.inputValue('#hTi'), 'Order uniform parts'); assert.deepEqual(b.errors, []); await b.ctx.close();
});

test('Member profiles: the boxes of the last parades belong to the year chosen; a new year starts empty', async () => {
  const keep = (db, d) => { const m = {}; Object.keys(db).filter(k => k.startsWith('people/')).forEach(k => { m[k.slice(7)] = { s: 'L' }; }); for (const k of Object.keys(db)) if (k.startsWith('parades/2027')) delete db[k]; if (d) db['parades/' + d] = { status: 'dismissed', marks: m }; };
  for (const [date, d] of [['2027-01-02', null], ['2027-01-09', '2027-01-02']]) {
    const a = await t.open({ at: at(date), edit: keep, editArg: d, go: 'person/p13' }), p = a.page;
    const see = () => p.evaluate(() => { const c = [...document.querySelectorAll('#view .card')].find(x => x.querySelector('.pf-att')); return { rate: c.querySelector('.pf-k').textContent, head: (c.querySelector('.pf-strip') || { previousElementSibling: {} }).previousElementSibling.textContent || '', days: [...c.querySelectorAll('.pf-strip li')].map(x => x.title), none: [...c.querySelectorAll('.empty')].map(x => x.textContent) }; });
    await p.waitForSelector('.pf-att'); await until(async () => (await see()).rate.endsWith('2027'), 'opens on this year');
    let g = await see(); assert.equal(g.days.length, d ? 1 : 0, JSON.stringify(g)); assert.ok(g.days.every(x => x.includes('/2027'))); assert.equal(g.head, d ? 'Last 1 parade' : ''); assert.ok(d || g.none.includes('No parades in 2027 yet.'), JSON.stringify(g.none));
    await p.click('[data-act="pfYear"][data-v="-1"]'); await until(async () => (await see()).rate.endsWith('2026'), 'last year');
    g = await see(); assert.ok(g.days.length > 1 && g.days.length <= 12, JSON.stringify(g)); assert.ok(g.days.every(x => x.includes('/2026')), JSON.stringify(g.days)); assert.equal(g.head, 'Last ' + g.days.length + ' parades');
    assert.deepEqual(a.errors, []); await a.ctx.close();
  }
});
