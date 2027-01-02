/* The new look: the switch in Settings, the menu with tabs, Today (squad cards, register, undo, one person's record, what is waiting), search and the Year sheet.
   Saving and permissions are the same code in both looks; the other files check those. */
'use strict';
const { test: run, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, until, at, SAT, LAST_SAT, NEXT_SAT, LOOK } = require('../lib/app');
const test = LOOK === 'new' ? run : run.skip;                    /* with BB_LOOK=old there is nothing here to check */
let t; before(async () => { t = await start(); }); after(() => t.stop());
const markOf = async (a, pid, d = SAT) => (((await a.db())['parades/' + d] || {}).marks || {})[pid];
const saved = (a, pid, s) => until(async () => ((await markOf(a, pid)) || { s: 'U' }).s === s, pid + ' saved as ' + s);
const isNew = a => a.page.evaluate(() => document.documentElement.classList.contains('n2') && document.getElementById('n2css').media === 'all');
const openSettings = async a => { await a.page.locator('[data-act="settings"]:visible').first().click(); await a.page.waitForSelector('.modal-wrap'); };
const undo = a => a.page.locator('#view [data-act="n2undo"]:visible').first();
const gone = a => a.page.waitForSelector('.modal-wrap', { state: 'detached' });
const PH = { width: 390, height: 844 };
/* part of a parade: Squad 1 all marked, half of Squad 3 */
const part = (db, d) => { const m = {}; let i = 0; for (const k of Object.keys(db)) if (k.startsWith('people/') && db[k].section === 'members') { i++; if (db[k].squad === 1) m[k.slice(7)] = { s: 'PPLPPAPPHPPEP'[i % 13], by: 'x', byName: 'Squad 1', at: d + 'T06:02:00.000Z' }; if (db[k].squad === 3 && i % 2) m[k.slice(7)] = { s: 'P' }; } db['parades/' + d] = { status: 'open', marks: m }; };

/* ---------- the switch ---------- */
test('the Owner goes back to the old look with one press, for every login and every device, and forward again', async () => {
  for (const phone of [undefined, PH]) {
    const a = await t.open({ phone, go: 'command' }); assert.equal(await isNew(a), true); assert.equal((await a.db())['config/org'].look, undefined);
    await openSettings(a); await a.page.click('[data-look-opt="old"]'); await until(async () => (await a.db())['config/org'].look === 'old', 'saved');
    assert.equal(await isNew(a), false); assert.equal(await a.page.getAttribute('[data-look-opt="old"]', 'aria-pressed'), 'true'); assert.equal(await a.page.getAttribute('[data-look-opt="new"]', 'aria-pressed'), 'false');
    await a.page.keyboard.press('Escape'); await gone(a);
    const old = async x => { assert.equal(await isNew(x), false); assert.ok(await x.page.locator('.kpis').count(), 'the old Command page'); assert.ok(!(await x.nav()).includes('sheet')); assert.equal(await x.page.locator('#n2Band,#n2Mf,.n2-tabs,.td,.n2-find').count(), 0, 'nothing of the new look is left'); assert.deepEqual(await x.sticksOut(), []); };
    await old(a); await a.page.reload(); await a.waitReady(); await old(a);
    assert.equal(await a.page.evaluate(() => localStorage.getItem('bb-look')), 'old', 'remembered, so the page opens in it straight away');
    await a.as('demo-sq1'); await a.go('members'); assert.equal(await isNew(a), false); await a.mark('p13', 'L').click(); await saved(a, 'p13', 'L');
    /* a typed address of the page only the new look has */
    await a.page.evaluate(() => { location.hash = 'sheet'; }); await a.page.waitForFunction(() => location.hash !== '#sheet');
    await a.as('demo-owner'); await a.go('command'); await openSettings(a); await a.page.click('[data-look-opt="new"]'); await until(async () => !('look' in (await a.db())['config/org']), 'new again');
    await a.page.keyboard.press('Escape'); await gone(a); assert.equal(await isNew(a), true); await a.page.waitForSelector('.td'); assert.equal(await a.page.evaluate(() => localStorage.getItem('bb-look')), null);
    assert.equal((await markOf(a, 'p13')).s, 'L', 'marks stay'); assert.equal((await a.db())['config/org'].code, '5THKJBB', 'the other settings stay'); assert.deepEqual(a.errors, []); await a.ctx.close();
  }
});

test('only the Owner has the switch, and not while viewing as someone', async () => {
  const a = await t.open({ as: 'demo-admin' }); await openSettings(a); assert.equal(await a.page.locator('[data-look-opt]').count(), 0); await a.ctx.close();
  const b = await t.open({ go: 'staff' }); await openSettings(b); assert.equal(await b.page.locator('[data-look-opt]').count(), 2); await b.page.keyboard.press('Escape'); await gone(b);
  await b.act('vaGo', '[data-u="demo-sq1"]').click(); await b.page.waitForSelector('#vaBar'); await b.waitReady(); await openSettings(b); assert.equal(await b.page.locator('[data-look-opt]').count(), 0); await b.ctx.close();
});

/* ---------- the menu ---------- */
test('every login: the menu has one line per place, the tabs are its pages, and everything fits on every size', async () => {
  const want = { 'demo-owner': 'today attendance people awards stores website staff', 'demo-pc': 'today attendance people stores', 'demo-sq1': 'today attendance people stores', 'demo-cs': 'awards', 'demo-web': 'stores website', 'demo-uni': 'stores' };
  await Promise.all([[1440, 900], [1100, 760], [820, 1100], [390, 844]].map(async ([width, height]) => {
    const a = await t.open(width < 1000 ? { phone: { width, height } } : { context: await t.browser.newContext({ viewport: { width, height }, timezoneId: 'Asia/Kuala_Lumpur', locale: 'en-GB', serviceWorkers: 'block' }) });
    for (const uid of Object.keys(want)) {
      await a.as(uid); const pls = await a.page.$$eval('#sideNav a', l => l.map(x => [x.dataset.place, x.dataset.pages.split(' ')])); assert.equal(pls.map(x => x[0]).join(' '), want[uid], uid);
      for (const id of pls.flatMap(x => x[1])) {
        await a.go(id); assert.deepEqual(await a.sticksOut(), [], uid + ' ' + id + ' ' + width);
        const g = await a.page.evaluate(() => { const vis = e => e && e.getBoundingClientRect().height > 0, tabs = [...document.querySelectorAll('.n2-tabs')].filter(vis); return { now: [...document.querySelectorAll('#sideNav [aria-current],#bnav [aria-current]')].filter(vis).map(x => x.dataset.place), tabs: tabs.map(n => [...n.querySelectorAll('a')].map(x => x.dataset.tab).join(' ')), on: tabs.map(n => n.querySelector('[aria-current]').dataset.tab).join(), h1: [...document.querySelectorAll('#view h1')].length }; });
        const pl = pls.find(x => x[1].includes(id)); assert.equal(g.now.length, 1, uid + ' ' + id); assert.ok(g.now[0] === pl[0] || g.now[0] === '__more', g.now[0]); assert.equal(g.h1, 1, id);
        assert.deepEqual(g.tabs, pl[0] === 'today' || pl[1].length < 2 ? [] : [pl[1].join(' ')], uid + ' ' + id + ' ' + width); if (g.tabs.length) assert.equal(g.on, id);
      }
    }
    assert.deepEqual(a.errors, []); await a.ctx.close();
  }));
});

test('the numbers in the menu and on the tabs are what is waiting, and go down when it is answered', async () => {
  const a = await t.open({ go: 'leave' }), n = async s => ((await a.page.locator(s + ' .nbadge').count()) ? +(await a.page.locator(s + ' .nbadge').first().textContent()) : 0);
  await until(async () => await n('#sideNav [data-place="attendance"]') === 2, 'two waiting'); assert.equal(await n('.n2-tabs [data-tab="leave"]'), 2); await until(async () => await n('#sideNav [data-place="website"]') === 6, '1 enquiry and 5 form responses');
  await a.page.click('[data-lv="lv1"] [data-act="lvApprove"]'); await a.press('yes'); await a.page.locator('.modal-wrap [data-m="__close"]').click({ timeout: 1500 }).catch(() => {}); await until(async () => await n('#sideNav [data-place="attendance"]') === 1, 'one left'); assert.equal(await n('.n2-tabs [data-tab="leave"]'), 1);
  const p = await t.open({ phone: PH }); await until(async () => +(await p.page.locator('#bnav [data-place="__more"] .nbadge').textContent()) === 7, 'the places behind More, added up'); await p.ctx.close(); await a.ctx.close();
});

test('More on a phone has every place that is not in the bar, and the public site', async () => {
  const a = await t.open({ phone: PH, go: 'command' }); assert.deepEqual(await a.page.$$eval('#bnav [data-place]', l => l.map(x => x.dataset.place)), ['today', 'attendance', 'people', 'awards', '__more']);
  await a.page.tap('#bnav [data-act="more"]'); await a.page.waitForSelector('.n2-more'); const m = await a.page.$$eval('.n2-more [data-m]', l => l.map(x => x.dataset.m)); for (const x of ['orders', 'inventory', 'website', 'staff', 'activity', '__settings']) assert.ok(m.includes(x), x);
  await a.press('staff'); await a.page.waitForSelector('#bnav [data-act="more"][aria-current="page"]'); assert.equal(await a.hash(), '#staff'); assert.equal(await a.text('#mTitle'), 'Staff'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

/* ---------- search ---------- */
test('search finds a page or a person from anywhere: the button, or / on a keyboard', async () => {
  const a = await t.open({ go: 'badges' }); await a.page.keyboard.press('/'); await a.page.waitForSelector('#n2q'); assert.equal(await a.page.evaluate(() => document.activeElement.id), 'n2q');
  await a.page.keyboard.type('hannah siow'); await a.page.keyboard.press('Enter'); await a.page.waitForFunction(() => location.hash === '#person/p13'); await gone(a);
  await a.page.click('#sideNav [data-act="n2find"]'); await a.page.fill('#n2q', 'duty'); await a.page.keyboard.press('Enter'); await a.page.waitForFunction(() => location.hash === '#duty'); await gone(a);
  /* names with a word that starts like this come before names that only have it inside */
  await a.page.keyboard.press('/'); await a.page.fill('#n2q', 'han'); assert.match(await a.text('#n2r li:nth-child(3)'), /Hannah/); assert.doesNotMatch(await a.text('#n2r li:nth-child(8)'), /Hannah/); await a.page.keyboard.press('Escape'); await gone(a);
  await a.page.keyboard.press('/'); await a.page.fill('#n2q', 'zzzz'); assert.match(await a.text('#n2r'), /Nothing matches/); await a.page.keyboard.press('Enter'); assert.equal(await a.hash(), '#duty'); await a.page.keyboard.press('Escape'); await gone(a);
  /* the arrows choose; what is typed is shown as plain text */
  await a.page.keyboard.press('/'); await a.page.fill('#n2q', 'hannah'); await a.page.keyboard.press('ArrowDown'); assert.equal(await a.page.$$eval('#n2r li', l => l.findIndex(x => x.classList.contains('on'))), 1); await a.page.fill('#n2q', '<b>x'); assert.equal(await a.page.locator('#n2r b').count(), 0); await a.page.keyboard.press('Escape'); await gone(a);
  /* typing / in a box is just a / */
  await a.go('command'); await a.page.fill('#mkQ', ''); await a.page.focus('#mkQ'); await a.page.keyboard.type('a/'); assert.equal(await a.page.inputValue('#mkQ'), 'a/'); assert.equal(await a.page.locator('#n2q').count(), 0); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('search only offers what the login may open, and works on a page it can only look at', async () => {
  const a = await t.open({ as: 'demo-cs', go: 'cs' }); await a.page.keyboard.press('/'); await a.page.waitForSelector('#n2q'); assert.deepEqual(await a.page.$$eval('#n2r [data-m]', l => l.map(x => x.dataset.m)), ['g:cs']);
  await a.page.fill('#n2q', 'hannah'); assert.match(await a.text('#n2r'), /Nothing matches/); await a.ctx.close();
  const b = await t.open({ phone: PH, edit: db => { db['staff/look'] = { username: 'l', name: 'Looker', duty: 'custom', active: true, access: { read: ['roster'], write: [], see: [], mark: [] } }; }, as: 'look', go: 'roster' });
  await b.page.tap('#n2Mf'); await b.page.waitForSelector('#n2q'); assert.deepEqual(await b.sticksOut(), []); await b.ctx.close();
});

/* ---------- Today: cards and register ---------- */
test('the cards, the ring and the totals count the marks, and the chosen group is the one below', async () => {
  const a = await t.open({ edit: part, editArg: SAT, go: 'command' }), m = (await a.db())['parades/' + SAT].marks, v = Object.values(m), n = s => v.filter(x => x.s === s).length;
  const card = g => a.page.$eval(`.td-g[data-g="${g}"]`, e => [e.querySelector('.n').textContent, !!e.querySelector('.ok'), e.getAttribute('aria-pressed')]);
  assert.deepEqual(await card('sq1'), ['13/13', true, 'true']); assert.deepEqual(await card('sq2'), ['0/13', false, 'false']); const three = v.length - 13; assert.deepEqual(await card('sq3'), [three + '/13', false, 'false']);
  assert.equal(await a.text('.td-ring b'), String(v.length)); assert.equal(await a.page.locator('.td-ring line').count(), 64); assert.deepEqual(await a.page.$$eval('.td-tot b', l => l.map(x => +x.textContent)), ['P', 'L', 'H', 'E', 'A'].map(n));
  assert.match(await a.text('#view .rg-s'), /^All marked, \d+ here$/); assert.equal(await a.text('#view [data-act="n2g"][data-next]'), 'Next: Squad 2');
  await a.act('n2g', '[data-next]').click(); assert.equal(await a.text('#mkOut h2'), 'Squad 2'); assert.equal((await a.page.$$('#view .row')).length, 13);
  /* mark the rest, one by one the next group still to do is offered */
  await a.act('bulk', '[data-g="sq2"]').click(); await saved(a, 'p27', 'P'); await a.page.waitForSelector('#view [data-act="n2g"][data-g="sq3"][data-next]'); assert.deepEqual(await card('sq2'), ['13/13', true, 'true']); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the past Saturdays and the year’s rate beside a name are the same as on the person’s page', async () => {
  const a = await t.open({ go: 'members' }), db = await a.db(), ds = Object.keys(db).filter(k => k.startsWith('parades/')).map(k => k.slice(8)).filter(d => d < SAT && d >= '2026' && Object.keys(db['parades/' + d].marks || {}).length).sort();
  const heads = await a.page.$$eval('.rg-hd .o5,.rg-hd .o9', l => l.map(x => x.textContent)); assert.equal(heads.length, Math.min(ds.length, 9)); assert.equal(heads[heads.length - 1], '12Dec');
  for (const p of ['p13', 'p12', 'p18']) { const got = await a.page.$$eval(`#view .row[data-pid="${p}"] .rg-c`, l => l.map(x => x.className.match(/k-(\w)/)[1])), want = ds.slice(-9).map(d => ((db['parades/' + d].marks || {})[p] || { s: 'U' }).s); assert.deepEqual(got, want, p); }
  const pct = await a.text('#view .row[data-pid="p13"] .rg-p'); await a.go('person/p13'); const rate = parseFloat((await a.text()).match(/Attendance 2026\s+([\d.]+)%/i)[1]); assert.equal(pct, Math.round(rate) + '%'); await a.ctx.close();
});

test('the buttons stand in straight columns on every size, with no past parade this year, one, and many', async () => {
  const wipe = (db, keep) => { for (const k of Object.keys(db)) if (k.startsWith('parades/2027') && k !== 'parades/' + keep) delete db[k]; if (keep) { const m = {}; Object.keys(db).filter(k => k.startsWith('people/')).forEach(k => { m[k.slice(7)] = { s: 'P' }; }); db['parades/' + keep] = { status: 'dismissed', marks: m }; } };
  await Promise.all([[1440, 900], [1180, 760], [1020, 760], [820, 1100], [844, 390], [390, 844], [320, 568]].map(async ([width, height]) => {
    for (const [date, keep, past] of [['2027-01-02', null, 0], ['2027-01-09', '2027-01-02', 1], [SAT, null, 7]]) {
      const ctx = await t.browser.newContext({ viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000, serviceWorkers: 'block', timezoneId: 'Asia/Kuala_Lumpur' }), a = await t.open({ context: ctx, at: at(date), edit: wipe, editArg: keep, go: 'members/sq1' });
      const g = await a.page.evaluate(() => { const x = s => [...new Set([...document.querySelectorAll(s)].map(e => Math.round(e.getBoundingClientRect().left)))], w = [...document.querySelectorAll('#view .row .mk')].map(e => e.getBoundingClientRect().width); return { rows: document.querySelectorAll('#view .row').length, cols: ['P', 'L', 'H', 'E', 'A'].map(s => x('#view .row .mk[data-s="' + s + '"]').length), min: Math.min(...w), past: document.querySelectorAll('#view .row:first-child .rg-c').length, hd: [...document.querySelectorAll('.rg-hd')].filter(e => e.offsetHeight > 70).length }; }), why = [date, width, JSON.stringify(g)].join(' ');
      assert.equal(g.rows, 13, why); assert.deepEqual(g.cols, [1, 1, 1, 1, 1], why); assert.ok(g.min >= 36, why); assert.equal(g.past, past, why); assert.equal(g.hd, 0, why); assert.deepEqual(await a.sticksOut(), [], why); assert.deepEqual(a.errors, [], why); await ctx.close();
    }
  }));
});

test('Uniform setup: the buttons of an item stay inside its box on narrow phones', async () => {
  await Promise.all([320, 345, 360, 375, 390, 412].map(async width => {
    const ctx = await t.browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Kuala_Lumpur' }), a = await t.open({ context: ctx, as: 'demo-uni', go: 'unisetup' });
    await a.page.waitForSelector('#view .ui-ft .acts');
    const g = await a.page.evaluate(() => [...document.querySelectorAll('#view .ui-it')].map(e => { const b = e.getBoundingClientRect(); return [...e.querySelectorAll('.ibtn')].map(x => x.getBoundingClientRect()).filter(x => x.width && (x.right > b.right || x.left < b.left || x.width < 40 || x.height < 40)).length; }));
    assert.ok(g.length > 3, 'items at ' + width); assert.deepEqual(g.filter(Boolean), [], 'buttons outside the box at ' + width); assert.deepEqual(await a.sticksOut(), [], 'page at ' + width); await ctx.close();
  }));
});

test('the state beside the date follows the clock: opens at 1, open until 5, dismissed', async () => {
  const a = await t.open({ as: 'demo-sq1', at: at(SAT, '12:58'), go: 'members' }), st = () => a.text('#n2St'); assert.match(await st(), /^Opens/); assert.equal(await a.mark('p13', 'P').isDisabled(), true);
  await a.page.clock.runFor(150000); assert.match(await st(), /^Open until 5:00 pm$/); assert.equal(await a.mark('p13', 'P').isDisabled(), false); await a.mark('p13', 'P').click(); await saved(a, 'p13', 'P');
  await a.page.clock.fastForward('04:02:00'); await a.page.clock.runFor(25000); assert.equal(await st(), 'Dismissed'); assert.equal(await a.mark('p13', 'P').isDisabled(), true); assert.equal(await undo(a).count(), 0, 'nothing to undo when marking is closed'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the mark buttons have a clear outline in light and dark, and the chosen one can be read', async () => {
  const lum = c => { const v = c.slice(0, 3).map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }, ratio = (x, y) => { const [p, q] = [lum(x), lum(y)].sort((m, n) => n - m); return (p + .05) / (q + .05); };
  for (const colorScheme of ['light', 'dark']) for (const width of [1440, 390]) {
    const a = await t.open({ context: await t.browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 1000, hasTouch: width < 1000, colorScheme, timezoneId: 'Asia/Kuala_Lumpur', serviceWorkers: 'block' }), go: 'members/sq1' }); await a.page.waitForTimeout(400);
    const rgb = s => a.page.evaluate(x => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.fillStyle = x; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; }, s);
    const look = (p, s) => a.page.evaluate(q => { const e = document.querySelector(q), c = getComputedStyle(e); return { bd: c.borderTopColor, w: parseFloat(c.borderTopWidth), bg: c.backgroundColor, fg: c.color, sur: getComputedStyle(e.closest('.card')).backgroundColor }; }, `#view .row[data-pid="${p}"] .mk[data-s="${s}"]`);
    const u = await look('p13', 'P'), sur = await rgb(u.sur); assert.ok(u.w >= 1, JSON.stringify(u)); assert.ok(ratio(await rgb(u.bd), sur) >= 3, `outline ${colorScheme} ${width}: ${ratio(await rgb(u.bd), sur)}`); assert.ok(ratio(await rgb(u.fg), sur) >= 4.5, 'letters');
    for (const s of ['P', 'L', 'H', 'E', 'A']) { await a.mark('p13', s).click(); await a.page.waitForSelector(`#view .row[data-pid="p13"] .mk[data-s="${s}"][aria-pressed="true"]`); await a.page.waitForTimeout(260); const k = await look('p13', s); assert.ok(ratio(await rgb(k.fg), await rgb(k.bg)) >= 4.5, `${s} ${colorScheme}: ${ratio(await rgb(k.fg), await rgb(k.bg))}`); assert.ok(ratio(await rgb(k.bg), sur) >= 1.9, s + ' stands out ' + colorScheme + ' ' + ratio(await rgb(k.bg), sur)); const o = await look('p13', s === 'P' ? 'A' : 'P'); assert.ok(ratio(await rgb(o.fg), sur) >= 4.5, 'the other letters'); }
    await a.ctx.close();
  }
});

/* ---------- undo ---------- */
test('Undo takes back one press at a time: a mark, a change, a cleared note, a whole squad', async () => {
  const a = await t.open({ as: 'demo-sq1', go: 'members' }); assert.equal(await undo(a).isDisabled(), true);
  await a.mark('p13', 'P').click(); await saved(a, 'p13', 'P'); await a.act('mkNote', '[data-p="p13"]').click(); await a.page.fill('#mknT', 'Left early'); await a.press('go'); await until(async () => (await markOf(a, 'p13')).memo === 'Left early', 'note');
  await a.mark('p13', 'A').click(); await saved(a, 'p13', 'A'); await a.mark('p13', 'A').click(); await saved(a, 'p13', 'U'); assert.equal((await markOf(a, 'p13') || {}).memo, undefined);
  await undo(a).click(); await saved(a, 'p13', 'A'); await until(async () => (await markOf(a, 'p13')).memo === 'Left early', 'the note is back'); await undo(a).click(); await saved(a, 'p13', 'P');
  await a.act('bulk', '[data-g="sq1"]').click(); await saved(a, 'p12', 'P'); await undo(a).click(); await saved(a, 'p12', 'U'); assert.equal((await markOf(a, 'p13')).s, 'P', 'the one marked before stays');
  await a.clearAll('sq1'); await saved(a, 'p13', 'U'); await undo(a).click(); await saved(a, 'p13', 'P'); await undo(a).click(); await saved(a, 'p13', 'U'); assert.equal(await undo(a).isDisabled(), true);
  assert.ok(Object.values(await a.db()).some(x => x && x.pid === 'p13' && x.date === SAT && x.from === 'P' && x.to === 'U'), 'an undo is in Changes too'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('Undo never goes over someone else’s mark, another date, or another login', async () => {
  const a = await t.open({ go: 'members/sq2' }), shut = () => a.page.locator('.modal-wrap [data-m="__close"]').click({ timeout: 1500 }).catch(() => {});
  /* marked Late here, then the leave request is approved on its own page: Undo leaves the Leave alone */
  await a.mark('p29', 'L').click(); await saved(a, 'p29', 'L'); await a.go('leave'); await a.page.click('[data-lv="lv1"] [data-act="lvApprove"]'); await a.press('yes'); await saved(a, 'p29', 'E'); await shut(); await a.go('members'); await undo(a).click(); await a.toast(/Changed since/); assert.equal((await markOf(a, 'p29')).s, 'E'); await a.group('sq1');
  await a.mark('p12', 'P').click(); await saved(a, 'p12', 'P'); await a.act('datePrev').click(); await a.page.waitForFunction(d => document.querySelector('#dateIn').value === d, LAST_SAT); assert.equal(await undo(a).isDisabled(), true, 'another date'); await a.act('dateToday').click(); assert.equal(await undo(a).isDisabled(), false);
  await a.as('demo-sq1'); await a.go('members'); assert.equal(await undo(a).isDisabled(), true, 'another login'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

/* ---------- one person ---------- */
test('a name opens that person’s record: beside the list on a computer, a sheet on a phone; Escape closes it', async () => {
  for (const phone of [undefined, PH]) {
    const a = await t.open({ phone, edit: part, editArg: SAT, go: 'members/sq1' }), rc = a.page.locator('.rc'); await a.act('n2rec', '[data-p="p13"]').click(); assert.match(await rc.innerText(), /^HS\s+Hannah Siow Hui Min\s+Private, Squad 1/); assert.match(await rc.innerText(), /Marked by\s+Squad 1, 2:02 pm/); assert.match(await rc.innerText(), /Came\s+\d+ of \d+/); assert.deepEqual(await a.sticksOut(), []);
    await rc.locator('.mk[data-s="H"]').click(); await saved(a, 'p13', 'H'); await a.page.waitForSelector('.rc .mk[data-s="H"][aria-pressed="true"]');
    if (phone) { assert.equal(await a.page.evaluate(() => { const r = document.querySelector('.rc').getBoundingClientRect(); return Math.round(innerHeight - r.bottom); }), 0, 'sits on the bottom edge'); await a.page.locator('.n2-veil').click({ position: { x: 20, y: 20 } }); } else await a.page.keyboard.press('Escape');
    assert.equal(await rc.count(), 0); assert.equal(await a.page.evaluate(() => (document.activeElement.dataset || {}).act), 'n2rec', 'back on the name');
    await a.act('n2rec', '[data-p="p13"]').click(); await rc.locator('a[href="#person/p13"]').click(); await a.page.waitForFunction(() => location.hash === '#person/p13'); await a.page.goBack(); await a.page.waitForSelector('.td'); assert.equal(await rc.count(), 0); assert.deepEqual(a.errors, []); await a.ctx.close();
  }
});

/* ---------- a phone ---------- */
test('on a phone a squad opens full screen with its own bar, and the phone’s back button goes back to the squads', async () => {
  for (const phone of [PH, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
    const a = await t.open({ phone, go: 'command' }); assert.equal(await a.page.locator('#view .row').count(), 0, 'the squads first'); await a.act('n2g', '[data-g="sq3"]').click(); await a.page.waitForSelector('#view .row'); assert.equal(await a.hash(), '#command/sq3'); assert.equal(await a.page.locator('#view .row').count(), 13);
    const g = await a.page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); const rows = [...document.querySelectorAll('#view .row')]; scrollTo(0, 300); const inView = rows.filter(x => { const q = x.getBoundingClientRect(); return q.top >= r('.rg-top').bottom - 1 && q.bottom <= r('.rg-foot').top + 1; }).length; scrollTo(0, 1e6); return { inView, last: rows[rows.length - 1].getBoundingClientRect().bottom, foot: r('.rg-foot').top, footB: r('.rg-foot').bottom, nav: r('#bnav').height ? r('#bnav').top : innerHeight, top: r('.rg-top').top }; });
    assert.ok(g.inView >= (phone.height > 700 ? 4 : 3), 'enough names between the bars: ' + JSON.stringify(g)); assert.ok(g.last <= g.foot + 1, 'the last name is not behind the bar: ' + JSON.stringify(g)); assert.ok(g.footB <= g.nav + 1); assert.ok(Math.abs(g.top) < 2, 'the squad’s name stays at the top');
    const small = await a.page.$$eval('#view .row .mk,#view .rg-foot button,#view .rg-back,#view .more-b', b => b.filter(x => x.offsetWidth && (x.offsetWidth < 40 || x.offsetHeight < 40)).map(x => x.className + ' ' + x.offsetWidth + 'x' + x.offsetHeight)); assert.deepEqual(small, []);
    await a.act('bulk', ':visible').click(); const ids = await a.page.$$eval('#view .row', l => l.map(x => x.dataset.pid)); await saved(a, ids[0], 'P'); await a.act('n2g', '[data-next]:visible').click(); await a.page.waitForFunction(() => location.hash === '#command/sq4'); await a.page.goBack(); await a.page.waitForFunction(() => location.hash === '#command'); assert.equal(await a.page.locator('.td-gl .ok').count(), 1);
    await a.act('n2g', '[data-g="sq1"]').click(); await a.act('n2back').click(); await a.page.waitForFunction(() => location.hash === '#command'); assert.deepEqual(a.errors, []); await a.ctx.close();
  }
});

test('a squad leader on a phone lands straight on their own squad', async () => {
  const a = await t.open({ phone: PH, as: 'demo-sq2', go: 'command' }); assert.equal(await a.page.locator('#view .row').count(), 13); assert.equal(await a.page.locator('#view .td-gl,#view .rg-back').count(), 0); assert.equal(await a.page.locator('#view .mk[data-s="E"]').count(), 0);
  await a.page.evaluate(() => { location.hash = 'command/sq1'; }); await a.page.waitForTimeout(200); const sq = (await a.db()); assert.ok((await a.page.$$eval('#view .row', l => l.map(x => x.dataset.pid))).every(p => sq['people/' + p].squad === 2), 'a typed address does not open another squad'); assert.deepEqual(await a.sticksOut(), []); await a.ctx.close();
});

/* ---------- what is waiting ---------- */
test('leave can be answered on Today, and only by a login that may', async () => {
  const a = await t.open({ go: 'command' }), row = '#n2Wait [data-act="n2op"][data-id="lv1"]'; assert.equal(await a.page.locator('#n2Wait [data-act="lvApprove"]').count(), 0); await a.page.click(row); assert.match(await a.text('#n2Wait'), /Sick/); await a.act('lvApprove', '[data-id="lv1"]').click(); await a.press('yes'); await until(async () => ((await markOf(a, 'p29')) || {}).s === 'E', 'Leave'); await a.page.locator('.modal-wrap [data-m="__close"]').click({ timeout: 1500 }).catch(() => {}); await until(async () => await a.page.locator(row).count() === 0, 'off the list'); await a.ctx.close();
  const b = await t.open({ as: 'demo-pc', go: 'command' }); assert.equal(await b.page.locator('#n2Wait [data-act="n2op"]').count(), 0); await b.ctx.close();
  const c = await t.open({ edit: db => { db['staff/see'] = { username: 's', name: 'See', duty: 'custom', active: true, access: { read: ['command', 'leave'], write: [], see: ['sq1', 'sq2'], mark: [] } }; }, as: 'see', go: 'command' }); await c.page.click('#n2Wait [data-act="n2op"][data-id="lv1"]'); assert.equal(await c.page.locator('[data-act="lvApprove"],[data-act="lvDecline"]').count(), 0, 'See has no buttons'); assert.ok(await c.page.locator('#view .row').count() > 0); assert.equal(await c.page.locator('#view .mk:not([disabled]),#view [data-act="bulk"],#view [data-act="n2undo"],#view [data-act="n2more"]').count(), 0, 'and can look at the marks but not change them'); assert.deepEqual(await c.sticksOut(), []); await c.ctx.close();
});

test('this parade: dismiss, reopen, parade off and back, from Today', async () => {
  for (const phone of [undefined, PH]) {
    const a = await t.open({ phone, go: 'command' }), st = () => a.text('#n2St'), status = async () => ((await a.db())['parades/' + SAT] || {}).status;
    await a.act('dismiss').click(); if (await a.page.locator('.modal-wrap').count()) await a.press('yes'); await until(async () => await status() === 'dismissed', 'dismissed'); await until(async () => await st() === 'Dismissed', 'shown');
    await a.act('reopen').click(); if (await a.page.locator('.modal-wrap').count()) await a.press('yes'); await until(async () => await status() === 'open', 'open again');
    await a.page.click('.td-off summary'); await a.page.fill('#offReason', 'Haze'); await a.act('setOff').click(); await until(async () => await status() === 'off', 'off'); await until(async () => await st() === 'Parade off', 'shown'); await a.act('cancelOff').click(); await until(async () => await status() === 'open', 'on'); assert.deepEqual(a.errors, []); await a.ctx.close();
  }
});

/* ---------- Year sheet ---------- */
test('the Year sheet shows every mark of the half year, parade-off days and the year’s totals, and only the squads this login sees', async () => {
  const a = await t.open({ edit: db => { db['parades/2026-03-07'] = { status: 'dismissed', marks: { p13: { s: 'H' } } }; db['parades/2026-12-26'] = { status: 'off', reason: 'Christmas', marks: {} }; }, go: 'sheet' }), db = await a.db(), ds = Object.keys(db).filter(k => k.startsWith('parades/')).map(k => k.slice(8));
  const line = async p => a.page.$$eval('.ys tbody tr', (l, n) => { const r = l.find(x => x.querySelector('.n').textContent === n); return [...r.querySelectorAll('td')].slice(1).map(x => x.querySelector('.sr') ? x.querySelector('.sr').textContent : x.textContent); }, p), heads = () => a.page.$$eval('.ys thead th', l => l.slice(2, -5).map(x => x.textContent));
  const nm = db['people/p13'].name.replace(/^\w+\.\s/, ''); let r = await line(nm), h = await heads(); assert.equal(h.length, 26); assert.ok(h.every(x => /^\d+(Jul|Aug|Sep|Oct|Nov|Dec)$/.test(x)));
  const W = { P: 'Present', L: 'Late', H: 'Half-day present', E: 'Leave', A: 'Absent', U: '' }, M = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], iso = x => '2026-' + String(7 + M.indexOf(x.slice(-3))).padStart(2, '0') + '-' + x.slice(0, -3).padStart(2, '0');
  h.forEach((x, i) => assert.equal(r[i + 1], W[(((db['parades/' + iso(x)] || {}).marks || {}).p13 || { s: 'U' }).s], x)); assert.ok(await a.page.locator('.ys thead th.no').count() >= 1, 'parade off is striped');
  const n = s => ds.filter(d => d.startsWith('2026') && (db['parades/' + d].marks || {}).p13 && db['parades/' + d].marks.p13.s === s).length; assert.deepEqual(r.slice(-5), ['P', 'L', 'H', 'E', 'A'].map(s => n(s) ? String(n(s)) : '·'), 'the totals are for the whole year');
  await a.act('n2half', '[data-v="0"]').click(); h = await heads(); assert.ok(h.includes('7Mar')); r = await line(nm); assert.equal(r[h.indexOf('7Mar') + 1], 'Half-day present');
  await a.act('n2sg', '[data-v="sq2"]').click(); assert.equal(await a.page.locator('.ys tbody tr').count(), 13); assert.deepEqual(a.errors, []); await a.ctx.close();
  const b = await t.open({ as: 'demo-sq1', phone: PH, go: 'sheet' }); const names = await b.page.$$eval('.ys tbody .n', l => l.map(x => x.textContent)); assert.equal(names.length, 13); assert.equal(await b.page.locator('[data-act="n2sg"][data-v="sq2"]').count(), 0); assert.deepEqual(await b.sticksOut(), []);
  /* a long name stays in its own column */
  assert.deepEqual(await b.page.$$eval('.ys tbody .n', l => l.filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.textContent)), []); await b.ctx.close();
});

test('a login that marks nobody, and a squad with nobody in it, get a page that still makes sense', async () => {
  const a = await t.open({ edit: db => { for (const k of Object.keys(db)) if (k.startsWith('people/') && db[k].squad === 4) db[k].active = false; db['staff/cmd'] = { username: 'c', name: 'Cmd', duty: 'custom', active: true, access: { read: ['command'], write: [], see: [], mark: [] } }; }, go: 'command' });
  assert.equal(await a.text('.td-g[data-g="sq4"] .n'), '0/0'); await a.act('n2g', '[data-g="sq4"]').click(); assert.match(await a.text('#mkOut'), /No one posted here yet/); await a.as('cmd'); await a.go('command'); assert.match(await a.text(), /does not see any attendance group/); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the theme button goes light, dark, auto, and the whole page follows', async () => {
  const a = await t.open({ go: 'command' }), dark = () => a.page.evaluate(() => [document.documentElement.classList.contains('dk'), getComputedStyle(document.querySelector('#view .card')).backgroundColor]), seen = {};
  for (let i = 0; i < 3; i++) { await a.page.click('#n2Theme'); const w = await a.text('#n2Theme'), d = await dark(); seen[w] = d; } assert.deepEqual(Object.keys(seen).sort(), ['Auto', 'Dark', 'Light']); assert.equal(seen.Dark[0], true); assert.equal(seen.Light[0], false); assert.notEqual(seen.Dark[1], seen.Light[1]); assert.deepEqual(a.errors, []); await a.ctx.close();
});
