/* Command: a new year starts from nothing, and a squad with no marks is not ranked. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, at, LOOK } = require('../lib/app'), NEW = LOOK === 'new';
let t; before(async () => { t = await start(); }); after(() => t.stop());

/* three parades at the end of 2026 and, if asked, one on 2 January 2027; squads: [Squad 1, Squad 2, ...] marks, each given to everyone in the squad */
const seed = (db, now) => {
  for (const k of Object.keys(db)) if (k.startsWith('parades/')) delete db[k];
  const ppl = Object.keys(db).filter(k => k.startsWith('people/') && db[k].section === 'members'), put = (d, sq, st) => { const marks = {}; ppl.forEach(k => { const m = sq[db[k].squad - 1]; if (m) marks[k.slice(7)] = { s: m }; }); db['parades/' + d] = { status: st || 'dismissed', marks }; };
  put('2026-12-12', ['P', 'P', 'L', 'P']); put('2026-12-19', ['P', 'A', 'L', 'P']); put('2026-12-26', ['L', 'P', 'P', 'E']); if (now) put('2027-01-02', now, 'open');
};
const open = (now, o) => t.open(Object.assign({ at: at('2027-01-02', '14:00'), edit: seed, editArg: now || null, go: 'command' }, o));
/* the same numbers, where each look shows them */
const words = async l => (await l.innerText()).replace(/\s+/g, ' ').trim(), low = a => a.page.locator('.td-low .card').first();
const rate = async a => NEW ? words(low(a).locator('.card-h')) : (await a.page.locator('.kpi', { hasText: 'Attendance rate' }).innerText()).replace(/\s+/g, ' ').trim();
const trend = async a => { const c = NEW ? low(a) : a.page.locator('.card', { hasText: 'Strength trend' }).last(); return { text: (await c.innerText()).replace(/\s+/g, ' ').trim(), bars: await c.locator('.chart .b-lbl').allTextContents() }; };
const award = async a => { const c = a.page.locator('.card', { hasText: 'Squad award' }).last(); return (await c.locator('.rank-list li').count()) ? c.locator('.rank-list li').evaluateAll(l => l.map(x => [x.querySelector('.rk').textContent, x.querySelector('b').textContent, x.querySelector('.muted').textContent, x.querySelector('b.num').textContent, x.classList.contains('top')])) : c.locator('.empty').innerText(); };

test('before the first parade of the year is marked, nothing from last year is shown', async () => {
  for (const phone of [undefined, true, { width: 320, height: 568 }]) {
    const a = await open(null, { phone }); assert.equal(await rate(a), NEW ? 'Attendance' : 'Attendance rate — No parades in 2027 yet');
    const s = await trend(a); assert.match(s.text, /^(Attendance|Strength trend) No parades in 2027 yet\.$/); assert.deepEqual(s.bars, []);
    assert.equal(await award(a), 'Nothing marked yet.'); await a.act('award', '[data-v="month"]').click(); assert.equal(await award(a), 'No parades in January yet.');
    /* All time still looks back: 12, 19 and 26 December */
    await a.act('award', '[data-v="all"]').click(); assert.deepEqual(await award(a), [['1', 'Squad 1', '3 parades', '93.3%', true], ['2', 'Squad 3', '3 parades', '86.7%', false], ['3', 'Squad 4', '3 parades', '73.3%', false], ['4', 'Squad 2', '3 parades', '66.7%', false]]);
    assert.deepEqual(await a.sticksOut(), []); assert.deepEqual(a.errors, []); await a.ctx.close();
  }
});

test('the numbers in Parade today stay inside their boxes on a small phone', async () => {
  for (const width of [320, 360, 390]) { const a = await open(['P', 'L', null, 'A'], { phone: { width, height: 640 } }); assert.deepEqual(await a.page.evaluate(() => [...document.querySelectorAll('.mini')].map(x => { const r = document.createRange(); r.selectNodeContents(x.querySelector('b')); return [r.getBoundingClientRect().right <= x.getBoundingClientRect().right - 2, x.textContent]; }).filter(x => !x[0])), []); if (NEW) assert.deepEqual(await a.page.evaluate(() => [...document.querySelectorAll('.td-g .n,.td-tot li,.td-ring b')].filter(x => x.scrollWidth > x.clientWidth + 1 && x.tagName !== 'B').map(x => x.textContent)), []); await a.ctx.close(); }
});

test('the first marks of the year are the only ones counted, and last year is still there on its own dates', async () => {
  const a = await open(['P', null, 'P', 'A']); assert.match(await rate(a), NEW ? /^Attendance Last 1 parade \d+(\.\d)?%$/ : /^Attendance rate \d+(\.\d)?% Last 1 parade$/); assert.deepEqual((await trend(a)).bars, ['02/01']); assert.match((await trend(a)).text, /^(Attendance|Strength trend) Last 1 parade /);
  /* equal squads share a place; a squad nobody has marked has none, and comes last, after one with 0% */
  const now = [['1', 'Squad 1', '1 parade', '100%', true], ['1', 'Squad 3', '1 parade', '100%', true], ['3', 'Squad 4', '1 parade', '0%', false], ['–', 'Squad 2', 'Not marked', '—', false]];
  assert.deepEqual(await award(a), now); await a.act('award', '[data-v="month"]').click(); assert.deepEqual(await award(a), now);
  await a.page.$eval('#dateIn', e => { e.value = '2026-12-26'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await a.page.waitForFunction(() => /Last 3 parades/.test(document.querySelector('#view').innerText)); assert.deepEqual((await trend(a)).bars, ['12/12', '19/12', '26/12']);
  assert.deepEqual(a.errors, []); await a.ctx.close();
  /* nobody came: no gold for 0% */
  const b = await open(['A', 'A', 'A', 'A']); assert.deepEqual((await award(b)).map(x => [x[0], x[3], x[4]]), [['1', '0%', false], ['1', '0%', false], ['1', '0%', false], ['1', '0%', false]]); await b.ctx.close();
});
