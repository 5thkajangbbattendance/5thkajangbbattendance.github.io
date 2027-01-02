/* View as: the Owner sees Parade HQ exactly as another login does, and nothing can be saved while looking. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, until } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());
const KEY = 'bb5kj-parade-demo-v3', LOGINS = ['demo-admin', 'demo-pc', 'demo-sq1', 'demo-cs', 'demo-web', 'demo-uni'];
async function viewAs(uid, o) { const a = await t.open(Object.assign({ go: 'staff' }, o)); await a.act('vaGo', `[data-u="${uid}"]`).click(); await a.page.waitForSelector('#vaBar'); await a.waitReady(); return a; }
const raw = a => a.page.evaluate(k => localStorage.getItem(k), KEY), memory = a => a.page.evaluate(k => JSON.stringify(Object.entries(localStorage).filter(x => x[0] !== k).sort()), KEY);
/* the words and the buttons of a page */
const look = a => a.page.evaluate(() => { const v = document.querySelector('#view').cloneNode(true); v.querySelectorAll('script,style').forEach(x => x.remove()); return [v.textContent.replace(/\s+/g, ' '), [...document.querySelectorAll('#view button,#view input,#view select')].map(b => (b.dataset.act || b.id || b.tagName) + (b.disabled ? ' off' : '')).join()]; });

/* Runs inside the page: presses every kind of button on it, fills in each pop-up and presses its main button. */
async function pressAll() {
  const wait = ms => new Promise(r => setTimeout(r, ms)), vis = e => { const r = e.getBoundingClientRect(); return r.width && r.height; }, seen = {}, hash = location.hash, last = () => [...document.querySelectorAll('.modal-wrap')].pop(), skip = ['signOut', 'vaStop', 'liveScr'];
  const key = e => (e.dataset.act || e.id || e.name || e.tagName) + '|' + Object.keys(e.dataset).filter(x => /^(v|s|k|t|to|m)$/.test(x)).map(x => e.dataset[x]).join();
  for (let n = 0; n < 400; n++) {
    const b = [...document.querySelectorAll('#view [data-act],#view input[type=checkbox],#view select')].find(e => vis(e) && !e.disabled && !skip.includes(e.dataset.act) && !seen[key(e)]); if (!b) break;
    seen[key(b)] = 1; document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    if (b.tagName === 'SELECT') { b.selectedIndex = b.options.length - 1; b.dispatchEvent(new Event('change', { bubbles: true })); } else b.click();
    await wait(12);
    for (let d = 0; d < 3; d++) {
      const m = last(); if (!m) break;
      m.querySelectorAll('input,textarea,select').forEach(i => {
        if (i.type === 'checkbox' || i.type === 'radio') { if (!i.checked) i.click(); return; } if (i.type === 'file' || i.disabled) return;
        if (i.tagName === 'SELECT') i.selectedIndex = Math.min(1, i.options.length - 1); else i.value = { date: '2026-12-12', number: '2', time: '10:00', color: '#123456' }[i.type] || (/numeric|decimal/.test(i.inputMode) ? '3' : 'Test text 1');
        for (const e of ['input', 'change']) i.dispatchEvent(new Event(e, { bubbles: true }));
      });
      await wait(4); const go = [...m.querySelectorAll('.modal-f .primary,.modal-f .danger,[data-m="go"],[data-m="yes"],[data-m="ok"]')].filter(x => vis(x) && !x.disabled).pop(); if (!go) break; go.click(); await wait(16); if (last() === m) { const e = m.querySelector('[data-err]'); if (e && !e.hidden) window.__t.push(e.textContent); break; }
    }
    for (let i = 0; i < 5 && last(); i++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(4);
    if (location.hash !== hash) { location.hash = hash; await wait(20); }
  }
  return Object.keys(seen).length;
}
const noteToasts = a => a.page.evaluate(() => { window.open = () => ({ close() {}, location: '' }); window.print = () => {}; window.__t = []; new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(x => { if (x.classList && x.classList.contains('toast')) window.__t.push(x.textContent); }))).observe(document.body, { childList: true, subtree: true }); });
async function pressEverything(a) { await noteToasts(a); let n = 0; for (const pg of (await a.nav()).filter(x => x !== 'inventory')) { await a.go(pg); n += await a.page.evaluate(`(${pressAll})()`); } return { n, toasts: await a.page.evaluate(() => window.__t) }; }

for (const uid of LOGINS) test(uid + ': the same menu, pages, words and buttons as the real login, and no button saves anything', async () => {
  const [a, real] = await Promise.all([viewAs(uid), t.open({ as: uid })]), b = await raw(a), m = await memory(a);
  assert.deepEqual(await a.nav(), await real.nav());
  for (const pg of await real.nav()) { if (pg === 'inventory') continue; await Promise.all([a.go(pg), real.go(pg)]); let x, y; await until(async () => { [x, y] = await Promise.all([look(a), look(real)]); return x.join() === y.join(); }, pg, 2500).catch(() => {}); assert.equal(x[0], y[0], pg); assert.equal(x[1], y[1], pg); }
  const r = await pressEverything(a); assert.ok(r.n >= 7, r.n + ' buttons'); assert.equal(await raw(a), b, 'database'); assert.equal(await memory(a), m, 'this phone');
  if (uid !== 'demo-cs') assert.ok(r.toasts.some(x => /^Look only\./.test(x)), 'says why'); assert.deepEqual(r.toasts.filter(x => /^(Saved|Marked|Cleared|Added|Posted|Parade (dis|re)|Note|Request|Rebuilt|Dropped|Deleted|Updated|Member login is)|saved|deleted|closed$/i.test(x) && !/Nothing is saved/.test(x)), []);
  assert.deepEqual(a.errors, []); await Promise.all([a.ctx.close(), real.ctx.close()]);
});
test('the same button-pressing as a real login does change the database (so the test above means something)', async () => { const a = await t.open({ as: 'demo-pc' }), b = await raw(a); await pressEverything(a); assert.notEqual(await raw(a), b); await a.ctx.close(); });

test('Stop goes back to the Owner on the Staff page; a refresh keeps viewing; the theme chosen while looking is not kept', async () => {
  const a = await viewAs('demo-sq1'), p = a.page; await p.reload(); await p.waitForSelector('#vaBar'); await a.waitReady(); assert.match(await a.text('#vaBar'), /Viewing as Squad 1/);
  await p.locator('[data-act="settings"]:visible').first().click(); assert.match(await a.text('.modal-wrap'), /Viewing as Squad 1/); assert.equal(await p.locator('#viewAs,[data-m="out"],[data-m="reset"]').count(), 0); await p.click('[data-theme-opt="dark"]'); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await a.press('va'); await p.waitForSelector('#vaBar', { state: 'detached' }); await a.waitReady(); assert.equal(await a.hash(), '#staff'); assert.ok((await a.nav()).includes('staff')); assert.notEqual(await p.evaluate(() => document.documentElement.dataset.theme), 'dark'); assert.equal(await p.evaluate(() => sessionStorage.getItem('bb-view-as')), null);
  await a.act('stEdit', '[data-u="demo-sq1"]').click(); await a.dialog(); await p.fill('#seName', 'Squad One'); await a.press('go'); await until(async () => (await a.db())['staff/demo-sq1'].name === 'Squad One', 'the Owner can save again'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('only the Owner can, and never as the Owner, a revoked login or one that is gone', async () => {
  const o = await t.open({ go: 'staff', edit: db => { db['staff/demo-sq1'].active = false; db['staff/boss2'] = { username: 'boss2', name: 'Boss Two', duty: 'owner', active: true }; } }), p = o.page, have = await p.$$eval('#view [data-act="vaGo"]', b => b.map(x => x.dataset.u));
  assert.ok(have.includes('demo-sq2')); for (const x of ['demo-owner', 'boss2', 'demo-sq1']) assert.ok(!have.includes(x), x);
  for (const x of ['demo-sq1', 'boss2', 'nobody', 'demo-owner']) { await p.evaluate(v => sessionStorage.setItem('bb-view-as', v), x); await p.reload(); await o.waitReady(); assert.equal(await p.locator('#vaBar').count(), 0, x); assert.equal(await p.evaluate(() => sessionStorage.getItem('bb-view-as')), null); assert.ok((await o.nav()).includes('staff')); }
  await o.ctx.close(); const a = await t.open({ as: 'demo-admin', go: 'staff' }); assert.equal(await a.page.locator('[data-act="vaGo"]').count(), 0); await a.ctx.close();
});

test('a closed staff panel: the Owner sees the notice they see, with a way back', async () => {
  const a = await viewAs('demo-sq1', { edit: db => { db['config/org'] = Object.assign({}, db['config/org'], { hqClosed: { on: true, msg: 'Back at 5' } }); } }).catch(e => e); if (a instanceof Error) throw a;
  await a.page.waitForSelector('#hqShut'); assert.match(await a.text('#hqShut'), /Stop viewing/); await a.page.click('[data-hq="va"]'); await a.page.waitForSelector('#hqShut', { state: 'detached' }); await a.waitReady(); assert.ok((await a.nav()).includes('staff')); await a.ctx.close();
});

for (const [name, phone] of [['a phone', true], ['a small phone', { width: 320, height: 568 }], ['a phone on its side', { width: 844, height: 390 }], ['a computer', false]]) test('on ' + name + ': everything fits, and the bar never hides the end of a page or the menu', async () => {
  const s = await t.open({ phone, go: 'staff' }); assert.deepEqual(await s.sticksOut(), []); await s.ctx.close(); const a = await viewAs('demo-pc', { phone });
  for (const pg of await a.nav()) {
    await a.go(pg); assert.deepEqual(await a.sticksOut(), [], pg); const at = () => a.page.evaluate(() => { scrollTo(0, 1e6); const r = e => e.getBoundingClientRect(), bar = r(document.querySelector('#vaBar')), nav = document.querySelector('#bnav'), v = [...document.querySelectorAll('#view button,#view a,#view input,#view .card')].filter(e => r(e).height && !e.closest('.ys-s')).map(e => r(e).bottom); return { bar: bar.top, stop: r(document.querySelector('#vaBar button')).height, low: Math.max(...v), nav: nav && r(nav).height ? r(nav).top : 1e9, foot: bar.bottom, left: bar.left, right: innerWidth - bar.right }; });
    let g; await until(async () => { g = await at(); return g.low <= g.bar; }, pg, 1500).catch(() => {}); if (pg !== 'inventory') assert.ok(g.low <= g.bar, pg + ': ' + JSON.stringify(g)); assert.ok(g.foot <= g.nav && g.left >= 8 && g.right >= 8 && g.stop >= 44, JSON.stringify(g));
  }
  await a.ctx.close();
});
