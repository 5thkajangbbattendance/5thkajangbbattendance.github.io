/* Three Year and Long Year Service Badges: 3 and 5 Senior One Year Service badges unlock them, everywhere badges are shown, and nothing is saved for it. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, until } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());

const YEARS = ['2020-12-05', '2021-12-04', '2022-12-03', '2023-12-02', '2024-12-07', '2025-12-06'];
/* ten Seniors with 0, 2, 3, 4, 5 and 6 years, one Junior with five Junior years, one Primer with three Senior years, one Senior who left */
const seed = (db, [Y, more]) => {
  db['config/badges'] = { groups: [], oys: { min: 50 }, items: [
    { id: 'b1', name: 'Senior One Year Service Badge (Silver)', sec: 'sr', group: 'Service', o: 3 }, { id: 'b2', name: 'Junior One Year Service Badge (Yellow)', sec: 'jr', group: 'Service', o: 3 },
    { id: 'b3', name: 'Three Year Service Badge', sec: 'sr', group: 'Service', o: 4 }, { id: 'b6', name: 'Long Year Service Badge', sec: 'sr', group: 'Service', o: 5 }, { id: 'b7', name: 'Drill Badge', sec: 'sr', group: 'Proficiency', o: 1 }] };
  for (const k of Object.keys(db)) if (k.startsWith('register/')) delete db[k];
  const add = (pid, n, x) => { const p = db['people/' + pid], s = (x && x.sec) || 'Senior', d = Y.slice(6 - n), id = s === 'Junior' ? 'b2' : 'b1'; p.division = s === 'Junior' ? 'jr' : 'sr'; if (x && x.left) p.active = false;
    db['register/' + pid] = { englishName: p.name, section: s, badges: Object.assign(n ? { [id]: { on: d[n - 1], times: d } } : {}, x && x.b) }; };
  add('p12', 0); add('p13', 2); add('p14', 3); add('p15', 4); add('p16', 5); add('p17', 6);
  add('p18', 0, { b: { b3: { on: '2019-11-30', st: 'Basic' } } });                         /* given by hand, from before the records */
  add('p19', 3, { b: { b3: { on: '2026-01-10', st: 'Advanced', bOn: '2025-12-06' } } });   /* given by hand on another day */
  add('p20', 5, { sec: 'Junior' }); add('p21', 3, { sec: 'Primer' }); add('p22', 4, { left: true });
  if (more) (0, eval)('(' + more + ')')(db);
};
const open = (o, more) => t.open(Object.assign({ edit: seed, editArg: [YEARS, more ? more.toString() : ''], go: 'badges' }, o));
const names = async a => { const db = await a.db(), o = {}; for (const k in db) if (k.startsWith('people/')) o[db[k].name] = k.slice(7); return o; };
/* the tracker as [[heading, [[person, date, filled, count], ...]], ...] */
const tracker = async a => { const n = await names(a), l = await a.page.$$eval('.sv-card', c => c.map(x => [x.querySelector('.bg-sh b').textContent, [...x.querySelectorAll('.sv-r')].map(r => [r.querySelector('.grow b').textContent, (r.querySelector('small').textContent.match(/\d\d\/\d\d\/\d{4}|No date/) || [''])[0], r.querySelectorAll('.sv-m i.on').length, r.querySelector('.sv-n').textContent, r.querySelector('.sv-n').classList.contains('near')])])); return l.map(([h, r]) => [h, r.map(x => [n[x[0]]].concat(x.slice(1)))]); };
const tab = (a, v) => a.act('bgTab', `[data-v="${v}"]`).click();
const saved = async (a, pid) => (await a.db())['register/' + pid].badges;

test('the tracker lists every Senior by what they have unlocked, and how far the next one is', async () => {
  for (const phone of [undefined, true, { width: 360, height: 740 }, { width: 320, height: 568 }]) {
    const a = await open({ phone }); await tab(a, 'svc');
    const got = await tracker(a); got.forEach(g => g[1].sort((x, y) => x[0] < y[0] ? -1 : 1));
    assert.deepEqual(got, [
      ['Long Year Service Badge 2', [['p16', '06/12/2025', 5, '5', false], ['p17', '07/12/2024', 5, '6', false]]],
      ['Three Year Service Badge 4', [['p14', '06/12/2025', 3, '3 of 5', false], ['p15', '07/12/2024', 4, '4 of 5', true], ['p18', '30/11/2019', 0, '0 of 5', false], ['p19', '10/01/2026', 3, '3 of 5', false]]],
      ['Not yet 2', [['p12', '', 0, '0 of 3', false], ['p13', '', 2, '2 of 3', true]]]]);
    assert.deepEqual(await a.sticksOut(), []);
    /* a member opens on the service badges, with the two unlocked ones following the dates */
    await a.page.locator('.sv-r').first().click(); await a.page.waitForSelector('.modal-wrap'); assert.equal(await a.page.inputValue('#bgMq'), 'year service'); assert.equal(await a.page.isVisible('[data-bg="b7"]'), false); assert.equal(await a.page.isVisible('[data-bg="b1"]'), true); assert.deepEqual(await a.sticksOut(), []);
    /* the date stands beside the name */
    assert.deepEqual(await a.page.evaluate(() => [...document.querySelectorAll('.modal-wrap .bg-er.auto')].map(l => { const n = l.querySelector('.check').getBoundingClientRect(), d = l.querySelector('.bg-auto').getBoundingClientRect(); return d.left >= n.right && d.top < n.bottom && d.bottom > n.top; })), [true, true]);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  }
});

test('the unlocked badges count and show everywhere, and are never saved', async () => {
  const a = await open(), p = a.page, before = JSON.stringify(Object.entries(await a.db()).filter(x => x[0].startsWith('register/')));
  const n = await names(a);
  /* Members: 3 years = 4 badges, 5 years = 7, 6 years = 8; by hand 0 years = 1; a Junior with 5 Junior years = 5 */
  await tab(a, 'mem'); const count = async () => Object.fromEntries((await p.$$eval('.bg-mrow', l => l.map(r => [r.querySelector('b').textContent, +r.querySelector('.pill').textContent]))).map(x => [n[x[0]], x[1]]));
  await a.act('bgSec', '[data-v="sr"]').click(); let c = await count(); assert.deepEqual(['p12', 'p13', 'p14', 'p15', 'p16', 'p17', 'p18', 'p19'].map(k => c[k]), [0, 2, 4, 5, 7, 8, 1, 4]);
  await a.act('bgSec', '[data-v="jr"]').click(); assert.equal((await count()).p20, 5); await a.act('bgSec', '[data-v="pm"]').click(); assert.equal((await count()).p21, 4);
  /* Badge list: 3 Year held by p14-p19, the Primer and the one who left; Long Year by p16 and p17 */
  await tab(a, 'list'); await a.act('bgLsec', '[data-v="sr"]').click(); const held = async s => +(await p.locator('.bg-list li', { hasText: s }).innerText()).match(/(\d+) member/)[1]; assert.equal(await held('Three Year'), 8); assert.equal(await held('Long Year'), 2);
  /* Give badges: nobody who has it is offered it, at either level */
  await tab(a, 'give'); await a.act('bgSec', '[data-v="sr"]').click(); await a.act('bgPickBadge', '[data-id="b3"]').click(); assert.equal(await p.locator('[data-id="b3"] .bg-cnt').innerText(), '7');
  const lists = async () => [(await p.$$eval('[data-on="bgPick"]', l => l.map(i => i.value))).sort(), (await p.$$eval('.bg-mlist.done b', l => l.map(b => b.textContent))).map(x => n[x]).sort()];
  assert.deepEqual(await lists(), [['p12', 'p13'], ['p14', 'p15', 'p16', 'p17', 'p18', 'p19', 'p22']]);
  await a.act('bgLv', '[data-v="Advanced"]').click(); assert.deepEqual(await lists(), [['p12', 'p13', 'p18'], ['p14', 'p15', 'p16', 'p17', 'p19', 'p22']]);
  /* the profile: where it came from, its own date, and the one given by hand as it was */
  const card = async pid => { await a.go('person/' + pid); return (await p.$$eval('.bgv-l li', l => l.map(x => x.textContent.replace(/\s+/g, ' ').trim()))).filter(x => /Three|Long/.test(x)).sort(); };
  assert.deepEqual(await card('p16'), ['Long Year Service Badge06/12/2025From One Year Service', 'Three Year Service Badge02/12/2023From One Year Service']);
  assert.deepEqual(await card('p19'), ['Three Year Service BadgeAdvanced10/01/2026Basic 06/12/2025']); assert.deepEqual(await card('p13'), []);
  assert.equal(JSON.stringify(Object.entries(await a.db()).filter(x => x[0].startsWith('register/'))), before);
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('giving the 3rd and the 5th One Year Service badge unlocks them, and the message says so', async () => {
  const a = await open({}, db => { for (const k of Object.keys(db)) if (k.startsWith('parades/')) delete db[k]; const m = {}; ['p12', 'p13', 'p14', 'p15', 'p16', 'p18', 'p19'].forEach(i => { m[i] = { s: 'P' }; }); db['parades/2026-12-12'] = { status: 'dismissed', marks: m }; }), n = await names(a);
  await tab(a, 'oys'); const un = (await a.page.$$eval('.oy-card li', l => l.filter(x => x.querySelector('.oy-un')).map(x => [x.querySelector('b').textContent, x.querySelector('.oy-un').textContent]))).map(x => [n[x[0]], x[1]]).sort();
  assert.deepEqual(un, [['p13', '+ Three Year'], ['p15', '+ Long Year']]);
  await a.act('oyGive').click(); await a.toast(/given to 7 members\. Three Year Service Badge unlocked for 1 member\. Long Year Service Badge unlocked for 1 member$/);
  await tab(a, 'svc'); const g = await tracker(a); assert.equal(g[0][0], 'Long Year Service Badge 3'); assert.deepEqual(g[0][1].find(x => x[0] === 'p15'), ['p15', '19/12/2026', 5, '5', false]); assert.deepEqual(g[1][1].find(x => x[0] === 'p13'), ['p13', '19/12/2026', 3, '3 of 5', false]); assert.deepEqual(g[2], ['Not yet 1', [['p12', '', 1, '1 of 3', false]]]);
  const b = await saved(a, 'p13'); assert.deepEqual(Object.keys(b), ['b1']); assert.equal(b.b1.times.length, 3);
  /* the same from Give badges: p12 gets two more years */
  await tab(a, 'give'); await a.act('bgSec', '[data-v="sr"]').click(); await a.act('bgPickBadge', '[data-id="b1"]').click();
  for (const [d, re] of [['2024-12-07', /given to 1 member$/], ['2025-12-06', /given to 1 member\. Three Year Service Badge unlocked for 1 member$/]]) { await until(async () => { await a.page.evaluate(v => { const e = document.querySelector('#bgOn'); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, d); return (await a.text('#bgRight')).toLowerCase().includes('not given in ' + d.slice(0, 4)); }, 'the date'); await a.page.check('[data-on="bgPick"][value="p12"]'); await a.act('bgGive').click(); await a.toast(re); }
  /* giving the Three Year Service Badge by hand is not "unlocked" */
  await a.edit(db => { db['register/p12'].badges = {}; }); await a.go('badges'); await a.act('bgSec', '[data-v="sr"]').click(); await a.act('bgPickBadge', '[data-id="b3"]').click(); await a.page.check('[data-on="bgPick"][value="p12"]'); await a.act('bgGive').click(); await a.toast(/given to 1 member$/); await until(async () => ((await saved(a, 'p12')).b3 || {}).st === 'Basic', 'by hand');
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('a member’s sheet follows the years as they are added and removed; one given by hand is left alone', async () => {
  const a = await open(), p = a.page, sheet = async pid => { await p.locator(`.sv-r[data-r="${pid}"]`).click(); await a.dialog(); }; await tab(a, 'svc');
  const st = id => p.$eval(`.modal-wrap [data-bg="${id}"]`, c => { const li = c.closest('li'); return [c.checked, c.disabled, li.querySelector('.bg-auto').textContent, getComputedStyle(li.querySelector('.bg-dts')).display !== 'none']; });
  await sheet('p13'); assert.deepEqual(await st('b3'), [false, false, '', true]); await p.click('[data-tadd="b1"]'); assert.deepEqual(await st('b3'), [true, true, '19/12/2026', false]);
  /* an earlier date moves the day it was unlocked */
  await p.locator('[data-bgt="b1"]').last().evaluate(e => { e.value = '2023-12-02'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForFunction(() => document.querySelector('.modal-wrap [data-bg="b3"]').closest('li').querySelector('.bg-auto').textContent === '06/12/2025');
  await a.press('save'); await until(async () => (await saved(a, 'p13')).b1.times.length === 3, 'saved'); assert.deepEqual(Object.keys(await saved(a, 'p13')), ['b1']); let g = await tracker(a); assert.ok(g[1][1].some(x => x[0] === 'p13' && x[1] === '06/12/2025'));
  /* take a year away: the badge goes too, and the box can be ticked by hand again */
  await p.waitForSelector('.modal-wrap', { state: 'detached' }); await sheet('p13'); await p.locator('[data-tdel]:visible').last().click(); assert.deepEqual(await st('b3'), [false, false, '', true]); await a.press('save'); await until(async () => (await saved(a, 'p13')).b1.times.length === 2, 'removed'); await p.waitForSelector('.modal-wrap', { state: 'detached' }); g = await tracker(a); assert.ok(g[2][1].some(x => x[0] === 'p13'));
  /* by hand: its own date, still editable; untick it and the automatic one takes over */
  await sheet('p19'); assert.deepEqual(await st('b3'), [true, false, '', true]); await p.click('[data-bg="b3"]'); /* not uncheck(): the automatic one ticks the box again at once */ await p.waitForFunction(() => document.querySelector('.modal-wrap [data-bg="b3"]').disabled); assert.deepEqual(await st('b3'), [true, true, '06/12/2025', false]); await a.press('save'); await until(async () => !(await saved(a, 'p19')).b3, 'by hand removed'); assert.deepEqual(Object.keys(await saved(a, 'p19')), ['b1']);
  /* untick One Year Service altogether */
  await p.waitForSelector('.modal-wrap', { state: 'detached' }); await sheet('p16'); assert.equal((await st('b6'))[2], '06/12/2025'); await p.uncheck('[data-bg="b1"]'); await p.waitForFunction(() => !document.querySelector('.modal-wrap [data-bg="b6"]').checked); assert.deepEqual([await st('b3'), await st('b6')], [[false, false, '', true], [false, false, '', true]]); await a.press('no');
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('other ways of writing the names, a badge missing from the list, and a login that can only look', async () => {
  let a = await open({}, db => { const l = db['config/badges'].items; l[2].name = '3 years service badge'; l[3].name = 'Long Service Badge'; l[2].retired = true; db['staff/look'] = { username: 'l', name: 'Looker', duty: 'custom', active: true, access: { read: ['badges'], write: [], see: [], mark: [] } }; });
  await tab(a, 'svc'); assert.deepEqual((await tracker(a)).map(x => x[0]), ['Long Service Badge 2', '3 years service badge 4', 'Not yet 2']);
  /* look only: the same lists, and nothing to press in the sheet */
  await a.as('look'); await a.go('badges'); await tab(a, 'svc'); assert.deepEqual((await tracker(a)).map(x => x[1].length), [2, 4, 2]); assert.equal(await a.page.locator('.g').count(), 0); await a.page.locator('.sv-r').first().click(); await a.page.waitForSelector('.modal-wrap .bgv'); assert.match(await a.text('.modal-wrap'), /Long Service Badge[\s\S]*From One Year Service/); assert.equal(await a.page.locator('.modal-wrap [data-bg]').count(), 0); assert.deepEqual(a.errors, []); await a.ctx.close();
  /* without the Long Year badge in the list */
  a = await open({}, db => { db['config/badges'].items.splice(3, 1); }); await tab(a, 'svc'); assert.deepEqual((await tracker(a)).map(x => [x[0], x[1].map(r => r[3]).sort()]), [['Three Year Service Badge 6', ['0', '3', '3', '4', '5', '6']], ['Not yet 2', ['0 of 3', '2 of 3']]]); await a.ctx.close();
  a = await open({}, db => { db['config/badges'].items.splice(2, 2); }); await tab(a, 'svc'); assert.match(await a.text(), /No Three Year or Long Year Service Badge in the badge list/); await tab(a, 'mem'); await a.act('bgSec', '[data-v="sr"]').click(); assert.deepEqual((await a.page.$$eval('.bg-mrow .pill', l => l.map(x => +x.textContent))).sort(), [0, 1, 2, 3, 4, 4, 4, 5, 6]); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('a change in the badge list counts at once', async () => {
  const a = await open(), rename = async (id, to) => { await tab(a, 'list'); await a.act('bgLsec', '[data-v="sr"]').click(); await a.act('bgEdit', `[data-id="${id}"]`).click(); await a.dialog(); await a.page.fill('#bgEName', to); await a.press('save'); await a.toast(/Badge saved/); await a.page.waitForSelector('.modal-wrap', { state: 'detached' }); await tab(a, 'svc'); return (await tracker(a)).map(x => x[0]); };
  await tab(a, 'svc'); assert.equal((await tracker(a)).length, 3); assert.deepEqual(await rename('b6', 'Old Badge'), ['Three Year Service Badge 6', 'Not yet 2']); assert.deepEqual(await rename('b6', 'Long Year Badge for Service'), ['Three Year Service Badge 6', 'Not yet 2']); assert.deepEqual(await rename('b6', '5 Year Service Badge'), ['5 Year Service Badge 2', 'Three Year Service Badge 4', 'Not yet 2']);
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the member’s own page and Year in Review have the unlocked badges', async () => {
  const a = await open({}, db => { db['parades/2025-12-06'] = { status: 'dismissed', marks: { p14: { s: 'P' }, p16: { s: 'P' } } }; });
  await a.go('mlogins'); await a.act('mlSwitch', '[data-v="on"]').click(); await a.press('yes'); await a.toast(/Member login is on/); const part = async p => (((await a.db())['memberView/' + p + '/parts/badges'] || {}).list || []).map(x => [x.name, x.dates.length, x.n]).sort();
  await until(async () => (await part('p16')).length === 3, 'the member’s copy'); assert.deepEqual(await part('p16'), [['Long Year Service Badge', 1, 1], ['Senior One Year Service Badge (Silver)', 5, 5], ['Three Year Service Badge', 1, 1]]); assert.deepEqual(await part('p13'), [['Senior One Year Service Badge (Silver)', 2, 2]]);
  await a.go('person/p14'); await a.act('yrMe').click(); await a.page.selectOption('.yrv-y', '2025'); await a.page.waitForFunction(() => /2025 Year in Review.*2 badges earned/.test((document.querySelector('.yrv img') || {}).alt || '')); assert.deepEqual(a.errors, []); await a.ctx.close();
});
