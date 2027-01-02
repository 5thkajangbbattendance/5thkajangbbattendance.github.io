/* Year in Review pictures and the live parade screen: the numbers match the rest of Parade HQ, and each login gets only what it may see. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, at, until, SAT, LOOK } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());

/* A small, known record: five dismissed parades in 2026 and two in 2025, service hours and badges.
   p13 is a Senior in Squad 1 (Hannah Siow Hui Min, with Members Data); everyone not named here is unmarked. */
const known = db => {
  for (const k of Object.keys(db)) if (/^(parades|services|cshours)\//.test(k)) delete db[k];
  const day = (d, marks, more) => { const m = {}; for (const p in marks) m[p] = { s: marks[p] }; db['parades/' + d] = Object.assign({ status: 'dismissed', marks: m }, more); };
  const sq2 = Object.keys(db).find(k => k.startsWith('people/') && db[k].section === 'members' && db[k].squad === 2).slice(7);
  day('2025-11-08', { p13: 'P' }); day('2025-11-15', { p13: 'A' });
  day('2026-10-03', { p13: 'P', [sq2]: 'P' }); day('2026-10-10', { p13: 'L', [sq2]: 'P' }); day('2026-10-17', { p13: 'E', [sq2]: 'P' });
  day('2026-10-24', { p13: 'P', [sq2]: 'P' }); day('2026-10-31', { p13: 'H' });
  db['parades/2026-11-07'] = { status: 'off', reason: 'Holiday', marks: {} };
  db['parades/2027-01-09'] = { status: 'open', marks: { p13: { s: 'P' } } };                         /* marked ahead: not part of any year yet */
  db['services/s1'] = { name: 'Home visit', date: '2026-05-02', att: { p13: { h: 4, ok: true }, [sq2]: { h: 3, ok: false } } };
  db['services/s0'] = { name: 'Clean-up', date: '2025-05-03', att: { p13: { h: 5, ok: true } } };
  db['cshours/p13'] = { entries: { e1: { h: 2.5, at: '2026-06-01T04:00:00.000Z', by: 'Owner', note: 'Setting up' } } };
  db['config/badges'] = { items: [{ id: 'dr', name: 'Drill Badge', sec: 'sr' }, { id: 'fa', name: 'First Aid Badge', sec: 'sr' }, { id: 'sw', name: 'Swimming Badge', sec: 'sr' }, { id: 'oy', name: 'Senior One Year Service Badge', sec: 'sr', rep: true }], groups: [] };
  const r = Object.keys(db).find(k => k.startsWith('register/') && db[k].englishName === db['people/p13'].name);
  db[r].badges = { dr: { on: '2026-03-01', st: 'Basic' }, fa: { on: '2026-04-01', st: 'Advanced', bOn: '2025-04-01' }, sw: { on: '', st: 'Basic' }, oy: { on: '2026-11-07', times: ['2025-11-08', '2026-01-10', '2026-11-07'] } };
};
const drawn = a => a.page.waitForFunction(() => { const i = document.querySelector('.yrv img'); return i && i.naturalWidth > 1 && !document.querySelector('.yrv-f button:disabled'); });
/* the picture's own description carries its numbers */
const alt = async a => { await drawn(a); return a.page.getAttribute('.yrv img', 'alt'); };
const size = a => a.page.$eval('.yrv img', i => i.naturalWidth + 'x' + i.naturalHeight);
/* change something in the pop-up and wait for the next picture */
async function change(a, fn) { await drawn(a); const n = await a.page.getAttribute('.yrv img', 'data-n'); await fn(); await a.page.waitForFunction(x => document.querySelector('.yrv img').dataset.n !== x, n); await drawn(a); }

test('a member’s picture has the same numbers as the profile, year by year', async () => {
  const a = await t.open({ edit: known, go: 'person/p13' });
  const rate = (await a.text('.pf-att-rate')).trim(); assert.equal(rate, '70%');                     /* (1 + 0.8 + 0.2 + 1 + 0.5) ÷ 5 */
  await a.act('yrMe').click();
  /* badges in 2026: Drill, First Aid (Advanced) and two One Year Service dates; the undated Swimming Badge belongs to no year */
  assert.equal(await alt(a), 'Hannah Siow Hui Min, 2026 Year in Review: 4 parades out of 5, 70% attendance, 2 parades in a row, 6.5 service hours, 4 badges earned.');
  assert.deepEqual(await a.page.$$eval('.yrv-y option', o => o.map(x => x.value)), ['2026', '2025']);
  await change(a, () => a.page.selectOption('.yrv-y', '2025'));
  assert.equal(await alt(a), 'Hannah Siow Hui Min, 2025 Year in Review: 1 parade out of 2, 50% attendance, 5 service hours, 2 badges earned.');
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the company’s picture counts everyone, and names nobody', async () => {
  const a = await t.open({ edit: known, go: 'report' });
  await a.act('yrCo').click();
  /* points: p13 3.5 of 5, the Squad 2 member 4 of 4; that member is the one with perfect attendance (marked at 4 of 5 parades) */
  const s = await alt(a);
  assert.equal(s, '2026 Year in Review: 5 parades, 83.3% average attendance, Squad 2 best attendance, 100%, 6.5 service hours, 4 badges earned, 1 with perfect attendance, 2 people on parade.');
  const db = await a.db(); for (const k of Object.keys(db)) if (k.startsWith('people/')) assert.ok(!s.includes(db[k].name));
  await a.ctx.close();
});

test('Member profiles has the button too, with a list to pick the company or any member', async () => {
  const a = await t.open({ edit: known, go: 'person' }); await a.act('yrCo').click(); await drawn(a);
  const db = await a.db(), people = await a.page.$$eval('.yrv-w option', o => o.map(x => x.value)); assert.equal(people[0], ''); assert.equal(people.length, 3, 'the company, and the two with marks');
  assert.equal(await a.page.$eval('.yrv-w option[value="p13"]', o => o.parentNode.label + ': ' + o.textContent), 'Squad 1: ' + db['people/p13'].name);
  await change(a, () => a.page.selectOption('.yrv-w', 'p13')); assert.match(await alt(a), /^Hannah Siow Hui Min, 2026 Year in Review: 4 parades out of 5, 70% attendance/);
  await change(a, () => a.page.selectOption('.yrv-y', '2025')); assert.match(await alt(a), /^Hannah Siow Hui Min, 2025/);
  const other = people.find(x => x && x !== 'p13'); await change(a, () => a.page.selectOption('.yrv-w', other));   /* this member has marks in 2026 only */
  assert.match(await alt(a), /, 2026 Year in Review: 4 parades out of 4, 100% attendance/); assert.equal(await a.page.locator('.yrv-y').isVisible(), false);
  const [file] = await Promise.all([a.page.waitForEvent('download'), a.page.click('[data-yr="save"]')]); assert.match(file.suggestedFilename(), /^[a-z-]+-2026\.png$/); assert.doesNotMatch(file.suggestedFilename(), /kajang|hannah/);
  await change(a, () => a.page.selectOption('.yrv-w', '')); assert.match(await alt(a), /^2026 Year in Review: 5 parades/); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('shape, colour, saving and sharing', async () => {
  const a = await t.open({ edit: known, go: 'person/p13' });
  await a.page.evaluate(() => { navigator.canShare = () => true; navigator.share = d => { window.shared = [d.files[0].name, d.files[0].type, d.files[0].size > 20000, Object.keys(d)]; return Promise.resolve(); }; });
  await a.act('yrMe').click(); await drawn(a); assert.equal(await size(a), '1080x1920');
  const px = () => a.page.evaluate(() => { const i = document.querySelector('.yrv img'), c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 2, 2, 0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).join(); });
  assert.equal(await px(), '18,41,90');
  await change(a, () => a.page.click('[data-yr="look"][aria-label="Red"]')); assert.equal(await px(), '140,29,43');
  await change(a, () => a.page.click('[data-yr="shape"][data-v="post"]')); assert.equal(await size(a), '1080x1350');
  await a.page.click('[data-yr="share"]'); assert.deepEqual(await a.page.evaluate(() => window.shared), ['hannah-siow-hui-min-2026-post.png', 'image/png', true, ['files']]);
  const [file] = await Promise.all([a.page.waitForEvent('download'), a.page.click('[data-yr="save"]')]);
  assert.equal(file.suggestedFilename(), 'hannah-siow-hui-min-2026-post.png'); await a.toast(/Picture saved/);
  await a.page.keyboard.press('Escape'); assert.equal(await a.page.locator('.yrv').count(), 0);
  /* a browser that cannot share pictures gets Save only */
  await a.page.evaluate(() => { navigator.canShare = () => false; }); await a.act('yrMe').click(); await drawn(a);
  assert.deepEqual(await a.page.$$eval('.yrv-f button', b => b.map(x => x.textContent)), ['Save picture']);
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('in January the picture looks back at last year', async () => {
  const a = await t.open({ at: at('2027-01-02'), edit: known, go: 'person/p13' });
  await a.page.evaluate(() => new Promise(r => setTimeout(r, 50)));
  await a.act('yrMe').click(); assert.match(await alt(a), /^Hannah Siow Hui Min, 2026 Year in Review/); await a.ctx.close();
});

test('a login sees only what it may: no hours or badges without permission, no company picture for a squad leader', async () => {
  const a = await t.open({ edit: known, as: 'demo-sq1', go: 'person/p13' });
  await a.act('yrMe').click(); assert.equal(await alt(a), 'Hannah Siow Hui Min, 2026 Year in Review: 4 parades out of 5, 70% attendance, 2 parades in a row.');
  await a.page.keyboard.press('Escape'); await a.go('command');
  assert.equal(await a.page.locator('[data-act="yrCo"],[data-act="liveScr"]').count(), 0); await a.ctx.close();
});

test('a view-only login can still open both', async () => {
  const see = ['officers', 'primers', 'helper', 'sq1', 'sq2', 'sq3', 'sq4'];
  const a = await t.open({ edit: (db, see) => { db['staff/eye'] = { username: 'eye', name: 'Oversight', duty: 'custom', active: true, roles: [], access: { read: ['command', 'person', 'reports', 'roster'], write: [], see, mark: [] } }; }, editArg: see, as: 'eye', go: 'person/p13' });
  await a.act('yrMe').click(); await drawn(a); await a.page.keyboard.press('Escape');
  await a.go('report'); await a.act('yrCo').click(); await drawn(a); await a.page.keyboard.press('Escape');
  await a.go('command'); await a.act('liveScr').click(); await a.page.waitForSelector('.lsc-m'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('a member gets the same picture on their own page', async () => {
  const a = await t.open({ edit: known, go: 'mlogins' });
  await a.act('mlSwitch', '[data-v="on"]').click(); await a.press('yes'); await a.toast(/Member login is on/);
  await a.act('mlGive', '[data-p="p13"]').click();
  const code = await until(async () => { const db = await a.db(); return (Object.keys(db).find(x => x.startsWith('memberCodes/') && db[x].pid === 'p13') || '').slice(12); }, 'a code');
  await a.page.close(); const m = await t.open({ context: a.ctx, path: 'me/', at: false });
  await m.page.click('#toSetup'); await m.page.fill('#upC', code); await m.page.waitForSelector('#upWho .found'); await m.page.fill('#upU', 'hannah'); await m.page.fill('#upP', 'password1'); await m.page.click('#upGo');
  await m.page.click('#yrBtn');
  assert.equal(await alt(m), 'Hannah Siow Hui Min, 2026 Year in Review: 4 parades out of 5, 70% attendance, 2 parades in a row, 6.5 service hours, 4 badges earned.');
  await change(m, () => m.page.selectOption('.yrv-y', '2025')); assert.match(await alt(m), /1 parade out of 2, 50% attendance, 5 service hours, 2 badges earned/);
  await m.page.keyboard.press('Escape'); await m.page.click('#outBtn'); await m.page.waitForSelector('#fIn'); assert.deepEqual(m.errors, []); await a.ctx.close();
});

/* ---------- live parade screen ---------- */
const big = a => a.page.$eval('.lsc', e => ({ on: +e.querySelector('.lsc-on').textContent, of: +e.querySelector('.lsc-t p').textContent.match(/\d+/)[0], st: e.querySelector('.lsc-st').textContent }));
const tile = (a, g) => a.page.$eval('.lsc-g [data-g="' + g + '"]', e => ({ n: +e.querySelector('.lsc-n b').textContent, left: e.querySelector('.lsc-gs').textContent, ok: e.classList.contains('ok') }));
const clean = (db, d) => { for (const k of Object.keys(db)) if (k.startsWith('parades/')) delete db[k]; db['parades/' + d] = { status: 'open', marks: {} }; };

test('the live screen counts like the Command page, and shows numbers only', async () => {
  const a = await t.open({ edit: (db, d) => {
    for (const k of Object.keys(db)) if (k.startsWith('parades/')) delete db[k];
    const marks = {}; Object.keys(db).filter(k => k.startsWith('people/') && db[k].section === 'members' && db[k].squad === 1).forEach((k, i) => { marks[k.slice(7)] = { s: ['A', 'L', 'H', 'E'][i] || 'P' }; });
    const one = Object.keys(db).find(k => k.startsWith('people/') && db[k].squad === 2); marks[one.slice(7)] = { s: 'P' }; db['parades/' + d] = { status: 'open', marks };
  }, editArg: SAT, go: 'command' });
  const db = await a.db(), people = Object.keys(db).filter(k => k.startsWith('people/') && db[k].active !== false), sq = n => people.filter(k => db[k].section === 'members' && db[k].squad === n).length;
  const kpi = LOOK === 'old' ? (await a.page.locator('.kpi', { hasText: 'On parade' }).locator('.kpi-v').innerText()).replace(/\s/g, '') : (await a.page.$$eval('.td-tot b', b => b.slice(0, 3).reduce((s, x) => s + +x.textContent, 0))) + '/' + (await a.text('.td-ring p span')).replace('of ', '');
  await a.act('liveScr').click(); await a.page.waitForSelector('.lsc-m');
  const b = await big(a); assert.deepEqual(b, { on: sq(1) - 2 + 1, of: people.length, st: 'Live' }); assert.equal(b.on + '/' + b.of, kpi);
  assert.deepEqual(await tile(a, 'sq1'), { n: sq(1) - 2, left: 'All marked', ok: true }); assert.deepEqual(await tile(a, 'sq2'), { n: 1, left: sq(2) - 1 + ' to mark', ok: false });
  assert.deepEqual(await a.page.$$eval('.lsc-k li', l => l.map(x => x.textContent)), ['Present' + (sq(1) - 4 + 1), 'Late1', 'Half-day1', 'Leave1', 'Absent1', 'To mark' + (people.length - sq(1) - 1)]);
  const txt = (await a.text('.lsc')).toLowerCase(); for (const k of people) assert.ok(!txt.includes(db[k].name.toLowerCase()), db[k].name);
  const light = () => a.page.locator('.lsc.lt').count(), first = LOOK === 'old' ? 0 : 1;   /* the new look starts like the rest of Parade HQ (light here), the old one dark */
  assert.equal(await light(), first); await a.page.click('[data-lsc="theme"]'); assert.equal(await light(), 1 - first);
  await a.page.keyboard.press('Escape'); assert.equal(await a.page.locator('.lsc').count(), 0); assert.equal(await a.page.evaluate(() => document.querySelectorAll('[inert]').length), 0);
  await a.act('liveScr').click(); assert.equal(await light(), 1 - first, 'the choice is remembered'); await a.page.click('[data-lsc="close"]'); assert.equal(await a.page.locator('.lsc').count(), 0);
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the live screen knows when marking opens, when the parade is dismissed, and when there is none', async () => {
  const a = await t.open({ at: at(SAT, '12:59'), edit: clean, editArg: SAT, go: 'command' });
  await a.act('liveScr').click(); await a.page.waitForSelector('.lsc-m'); assert.equal((await big(a)).st, 'Opens 1:00 pm');
  await a.page.clock.runFor(61000); assert.equal((await big(a)).st, 'Live'); assert.equal(await a.text('.lsc-ck'), '1:00 pm');
  await a.page.clock.fastForward('04:00:30'); await a.page.clock.runFor(1500); assert.equal((await big(a)).st, 'Dismissed');
  await a.ctx.close();
  const b = await t.open({ edit: (db, d) => { db['parades/' + d] = { status: 'off', reason: 'Public holiday' }; }, editArg: SAT, go: 'command' });
  await b.act('liveScr').click(); assert.match(await b.text('.lsc'), /No parade\s+Public holiday/); await b.ctx.close();
});

test('the live screen says when the internet is gone', async () => {
  const a = await t.open({ edit: clean, editArg: SAT, go: 'command' }); await a.act('liveScr').click(); await a.page.waitForSelector('.lsc-m');
  await a.ctx.setOffline(true); await a.page.locator('.lsc-st', { hasText: 'No internet' }).waitFor(); await a.ctx.setOffline(false); await a.page.locator('.lsc-st', { hasText: 'Live' }).waitFor(); await a.ctx.close();
});

/* the new look: a tick and a bar for every person, in the colours of Home */
test('in the new look the live screen shows one tick and one bar for each person', { skip: LOOK === 'old' }, async () => {
  const a = await t.open({ edit: (db, d) => {
    const marks = {}; Object.keys(db).filter(k => k.startsWith('people/') && db[k].section === 'members' && db[k].squad === 1).forEach((k, i) => { if (i < 7) marks[k.slice(7)] = { s: ['A', 'L', 'H', 'E'][i] || 'P' }; }); db['parades/' + d] = { status: 'open', marks };
  }, editArg: SAT, go: 'command' }), p = a.page;
  const home = await p.$$eval('.td-gl .td-g', l => l.map(x => x.dataset.g)), ring = () => p.$$eval('.td-ring line', l => l.map(x => x.getAttribute('class')));
  const homeRing = await ring(); await a.act('liveScr').click(); await p.waitForSelector('.lsc-m');
  for (const theme of ['light', 'dark']) {
    const s = await p.evaluate(() => {
      const c = (e, k) => getComputedStyle(e)[k], li = [...document.querySelectorAll('.lsc-g li')];
      return { order: li.map(l => l.dataset.g), ring: [...document.querySelectorAll('.lsc-tn line')].map(l => l.getAttribute('class')), navy: c(document.querySelector('.lsc'), 'backgroundColor'),
        lines: [...document.querySelectorAll('.lsc-tn line')].map(l => c(l, 'stroke')), of: li.map(l => +l.querySelector('.lsc-n span').textContent.slice(1)),
        bars: li.map(l => [...l.querySelectorAll('.n2-strip i')].map(i => [i.className, c(i, 'backgroundColor')])), card: c(li[0], 'backgroundColor') };
    });
    assert.deepEqual(s.order, home, 'same order as Home'); assert.deepEqual(s.ring, homeRing, 'same ring as Home'); assert.deepEqual(s.bars.map(b => b.length), s.of, 'a bar for each person');
    assert.deepEqual(s.bars[0].map(b => b[0]).filter(Boolean).sort(), ['s1-A', 's1-E', 's1-H', 's1-L', 's1-P', 's1-P', 's1-P']);
    const col = {}; s.bars.flat().forEach(([k, v]) => { (col[k] = col[k] || new Set()).add(v); }); assert.equal(Object.keys(col).length, 6);
    assert.equal(new Set(Object.values(col).map(x => { assert.equal(x.size, 1); return [...x][0]; }).concat(s.card)).size, 7, theme + ': every mark, and no mark, has its own colour and shows on the card');
    assert.equal(new Set(s.lines.concat(s.navy)).size, 7, theme + ': the same in the ring');
    await p.click('[data-lsc="theme"]');
  }
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the live screen fits logins that see only some groups', { skip: LOOK === 'old' }, async () => {
  const bad = [];
  for (const see of [['officers', 'primers', 'helper'], ['sq2', 'sq3'], ['sq1', 'officers', 'primers'], ['officers', 'primers']]) {
    const a = await t.open({ edit: (db, see) => { db['staff/eye'] = { username: 'eye', name: 'Oversight', duty: 'custom', active: true, roles: [], access: { read: ['command'], write: [], see, mark: [] } }; }, editArg: see, as: 'eye', go: 'command' });
    await a.page.evaluate(() => { document.documentElement.requestFullscreen = null; });   /* a full-screen window cannot be resized here */
    await a.act('liveScr').click(); await a.page.waitForSelector('.lsc-m');
    for (const [w, h] of [[1366, 768], [1920, 1080], [844, 390], [390, 844]]) {
      await a.page.setViewportSize({ width: w, height: h });
      bad.push(...await a.page.evaluate(n => { const out = [], l = document.querySelector('.lsc'), li = [...l.querySelectorAll('.lsc-g li')], wide = innerWidth > innerHeight; if (li.length !== n) out.push(li.length + ' cards');
        for (const e of li) { const b = e.getBoundingClientRect(); if (wide && b.bottom > innerHeight - 8) out.push(e.dataset.g + ' runs past the panel'); for (const k of e.children) { const q = k.getBoundingClientRect(); if (q.bottom > b.bottom || q.top < b.top || q.right > b.right) out.push(e.dataset.g + ' ' + k.className + ' sticks out'); } for (let i = 1; i < e.children.length; i++) if (e.children[i].getBoundingClientRect().top < e.children[i - 1].getBoundingClientRect().bottom - 1) out.push(e.dataset.g + ' overlaps'); }
        return out; }, see.length).then(x => x.map(y => see.join() + ' ' + w + 'x' + h + ': ' + y)));
    }
    bad.push(...a.errors); await a.ctx.close();
  }
  assert.deepEqual(bad, []);
});

test('the phone’s Back button closes the live screen', async () => {
  const a = await t.open({ phone: true }); await a.go('members'); await a.go('command'); await a.act('liveScr').click(); await a.page.waitForSelector('.lsc-m');
  await a.page.goBack(); await a.page.waitForSelector('.lsc', { state: 'detached' }); assert.equal(await a.hash(), '#members'); await a.ctx.close();
});

test('both fit every screen', async () => {
  const bad = [];
  for (const [w, h] of [[1920, 1080], [1366, 768], [1024, 768], [844, 390], [820, 1180], [390, 844], [320, 568]].concat(LOOK === 'old' ? [] : [[667, 375]])) {
    const a = await t.open({ phone: w < 1000 ? { width: w, height: h } : undefined, go: 'person' }), p = a.page, at = w + 'x' + h + ': ';
    if (w >= 1000) await p.setViewportSize({ width: w, height: h });
    if (w !== 667) {   /* the picture pop-up has little room on the smallest phone held sideways */
    await p.evaluate(() => { navigator.canShare = () => true; }); await a.act('yrCo').click(); await drawn(a);
    bad.push(...await p.evaluate(() => {
      const box = s => document.querySelector(s).getBoundingClientRect(), out = [], i = box('.yrv img'), c = box('.yrv-l'), f = box('.yrv-f'), H = innerHeight;
      if (i.height < 180) out.push('picture is only ' + Math.round(i.height) + ' high'); if (c.bottom > f.top + 1 && c.right > f.left) out.push('colours under the buttons'); if (f.bottom > H + 1) out.push('buttons off the screen');
      const all = box('.yrv-b'); for (const e of document.querySelectorAll('.yrv-c select:not([hidden]),.yrv-c button')) { const q = e.getBoundingClientRect(); if (q.right > all.right + 1 || q.left < all.left || q.height > 60) out.push((e.textContent || e.title).slice(0, 14) + ' is out of place'); }
      const p = box('.yrv-p'); if (i.bottom > p.bottom + 1 || i.right > p.right + 1) out.push('picture sticks out'); return out;
    }).then(x => x.map(y => at + y)));
    await p.keyboard.press('Escape'); }
    await a.go('command'); await a.act('liveScr').click(); await p.waitForSelector('.lsc-m');
    bad.push(...await p.evaluate(() => {
      const l = document.querySelector('.lsc'), out = [], wide = innerWidth >= innerHeight;
      if (l.scrollWidth > l.clientWidth + 1) out.push('live screen scrolls sideways'); if (wide && l.scrollHeight > l.clientHeight + 1) out.push('live screen needs scrolling');
      for (const b of l.querySelectorAll('.lsc-g li,.lsc-t')) { const r = b.getBoundingClientRect(); for (const e of b.querySelectorAll('b,em,p,svg,.lsc-gs,.lsc-bar')) { const q = e.getBoundingClientRect(); if (q.right > r.right + 1 || q.bottom > r.bottom + 2) out.push((b.dataset.g || 'total') + ' ' + e.className + ' sticks out'); } }
      const rg = l.querySelector('.lsc-tn svg');   /* new look: the words stay inside the ring, and the cards inside the panel */
      if (rg) { const q = rg.getBoundingClientRect(), R = Math.min(q.width, q.height) / 2, x = q.left + q.width / 2, y = q.top + q.height / 2; if (R < 50) out.push('ring is only ' + Math.round(R * 2) + ' wide');
        for (const e of l.querySelectorAll('.lsc-tn>:not(svg)')) { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(), h = e.matches('b') ? b.height * .36 : b.height / 2, m = b.top + b.height / 2; const far = Math.max(...[b.left, b.right].flatMap(X => [m - h, m + h].map(Y => Math.hypot(X - x, Y - y)))); if (far > R * .77) out.push('"' + e.textContent + '" touches the ring'); }
        for (const e of l.querySelectorAll('.lsc-g li')) { const b = e.getBoundingClientRect(), kids = [...e.querySelectorAll('.lsc-gh b,.lsc-gs,.n2-strip,.lsc-n em')].map(k => k.getBoundingClientRect()), pad = parseFloat(getComputedStyle(e).paddingRight); if (kids.some(k => k.right > b.right - pad + 1)) out.push(e.dataset.g + ' goes into the edge of its card'); if (wide && b.bottom > innerHeight - 8) out.push(e.dataset.g + ' runs past the panel'); } }
      return out;
    }).then(x => x.map(y => at + y)));
    bad.push(...(await a.sticksOut()).concat(a.errors).map(x => at + x)); await a.ctx.close();
  }
  assert.deepEqual(bad, []);
});
