/* The whole thing for real: Parade HQ, the leave form and the member page signed in to a real (emulated) Firebase with the real rules.
   The clock is set to the coming Saturday, 2:00 pm, in the browser and in the marking-hours rule. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { start, until } = require('../lib/app'), R = require('../lib/rules');
const PROJECT = 'demo-bb', DAY = 864e5, kl = new Date(Date.now() + 8 * 36e5), SAT = new Date(+kl + ((6 - kl.getUTCDay() + 7) % 7) * DAY).toISOString().slice(0, 10);
const sdk = u => { const m = u.match(/firebase@[\d.]+\/(firebase-(?:app|auth|firestore)-compat\.js)/); return m && path.resolve(__dirname, '../node_modules/firebase', m[1]); };
const live = { config: { apiKey: 'demo-key', projectId: PROJECT, authDomain: 'x.test', emulatorHost: '127.0.0.1' }, sdk, at: new Date(SAT + 'T14:00:00+08:00') };
let t, r, own, sq;
const mark = async pid => (((await r.read('parades/' + SAT)) || {}).marks || {})[pid] || { s: 'U' };
before(async () => {
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
  t = await start(); r = await R.open('bb', { at: SAT + 'T14:00' }); await r.env.clearFirestore();
});
after(async () => { await t.stop(); await r.stop(); });
const openAt = (p, o) => t.open(Object.assign({}, live, { path: p }, o));
async function signIn(user, pass) { const a = await openAt('attendance/'); await a.page.fill('#lgUser', user); await a.page.fill('#lgPass', pass); await a.page.click('#lgForm .btn.primary'); return a; }

test('first-time setup makes the Owner', async () => {
  own = await openAt('attendance/'); const p = own.page; await p.waitForSelector('#suForm'); await p.fill('#suPass', 'password1'); await p.fill('#suPass2', 'password1'); await p.click('#suForm .btn.primary'); await own.waitReady();
  assert.equal(Object.keys((await r.read('config/owner'))).join(), 'uid');
  const docs = { 'config/rosterIndex': { officers: ['off1'], primers: ['pri1'], helper: [], sq1: ['sr1', 'jr1'], sq2: ['sr2'], sq3: [], sq4: [] } }; for (const [k, v] of Object.entries(R.people)) docs['people/' + k] = v; await r.put(docs);
});
test('the Owner makes a Squad 1 login, and it can sign in and mark only Squad 1', async () => {
  await own.go('staff'); await own.act('stNew').click(); await own.dialog(); const p = own.page; await p.fill('#nsName', 'Squad 1'); await p.fill('#nsUser', 'squad1'); await p.fill('#nsPass', 'password1'); await own.press('go'); await p.locator('.modal-wrap', { hasText: 'Login ready' }).waitFor(); assert.ok(await r.read('logins/squad1'));
  sq = await signIn('squad1', 'password1'); await sq.waitReady(); await sq.go('members'); await sq.mark('sr1', 'P').click(); await until(async () => (await mark('sr1')).s === 'P', 'marked in the database');
  assert.equal(await sq.page.locator('.row[data-pid="sr2"]').count(), 0);
  const direct = await sq.page.evaluate(d => firebase.firestore().doc('parades/' + d).update({ 'marks.sr2': { s: 'P' } }).then(() => 'saved', e => e.code), SAT); assert.equal(direct, 'permission-denied');
});
test('a wrong password is refused', async () => { const a = await signIn('squad1', 'nope-nope'); await a.page.waitForSelector('#lgErr:not([hidden])'); assert.match(await a.text('#lgErr'), /\S/); await a.ctx.close(); });

test('the live screen follows the squad leader’s marks as they are saved', async () => {
  const p = own.page, on = n => until(async () => await p.innerText('.lsc-on') === String(n), n + ' on parade'); await p.keyboard.press('Escape'); await own.go('command'); await own.act('liveScr').click(); await on(1);
  await sq.mark('sr1', 'A').click(); await on(0); await p.waitForSelector('.lsc-g [data-g="sq1"].hit'); await sq.mark('sr1', 'P').click(); await on(1);
  assert.equal(await p.innerText('.lsc-g [data-g="sq1"] .lsc-gs'), '1 to mark'); assert.equal(await sq.page.locator('[data-act="liveScr"]').count(), 0);
  /* someone joins the squad while the screen is open: the ring and the bar count them straight away */
  const all = async () => [+(await p.innerText('.lsc-t p')).match(/\d+/)[0], await p.locator('.lsc-tn line').count(), await p.locator('.lsc-g [data-g="sq1"] .n2-strip i').count()].join(), n = +(await all()).split(',')[0];
  await r.put({ 'people/joins': { name: 'Joins Today', section: 'members', squad: 1, active: true } }); await until(async () => await all() === [n + 1, n + 1, 3].join(), 'the ring and the bar follow'); await r.env.withSecurityRulesDisabled(c => c.firestore().doc('people/joins').delete()); await until(async () => await all() === [n, n, 2].join(), 'and back');
  /* the look is changed from another device while the screen is open */
  const org = await r.read('config/org'); await r.put({ 'config/org': Object.assign({}, org, { look: 'old' }) }); await p.waitForSelector('.lsc-t .lsc-bar'); assert.equal(await p.locator('.lsc-tn line').count(), 0); await r.put({ 'config/org': org }); await p.waitForSelector('.lsc-tn line'); assert.equal(await p.locator('.lsc-bar').count(), 0);
  await p.keyboard.press('Escape'); await p.waitForSelector('.lsc', { state: 'detached' });
});
test('Undo for a squad leader: a cleared note comes back in the same save, and a mark someone else has changed since stays', async () => {
  const s = sq.page, undo = s.locator('#view [data-act="n2undo"]:visible').first(), is = (x, memo) => until(async () => { const m = await mark('jr1'); return m.s === x && (m.memo || '') === (memo || ''); }, x + ' ' + (memo || ''));
  await sq.mark('jr1', 'L').click(); await is('L'); await sq.act('mkNote', '[data-p="jr1"]').click(); await s.fill('#mknT', 'Bus was late'); await sq.press('go'); await is('L', 'Bus was late');
  await sq.mark('jr1', 'L').click(); await is('U'); await undo.click(); await is('L', 'Bus was late'); await sq.mark('jr1', 'A').click(); await is('A', 'Bus was late');
  await own.go('members'); await own.mark('jr1', 'H').click(); await is('H', 'Bus was late'); await s.waitForSelector('.row[data-pid="jr1"] .mk[data-s="H"][aria-pressed="true"]'); await undo.click(); await sq.toast(/Changed since/); await is('H', 'Bus was late');
  await own.mark('jr1', 'H').click(); await is('U'); assert.deepEqual(sq.errors, []); assert.deepEqual(own.errors, []);
});
test('the Owner switches to the old look: a squad leader already inside follows at once, and only the Owner can switch', async () => {
  const is = (a, n) => until(async () => (await a.page.evaluate(() => document.documentElement.classList.contains('n2'))) === n, n ? 'new' : 'old'), org = async () => (await r.read('config/org')) || {}, p = own.page;
  await p.locator('[data-act="settings"]:visible').first().click(); await p.click('[data-look-opt="old"]'); await until(async () => (await org()).look === 'old', 'saved'); await is(own, false); await is(sq, false); await sq.page.waitForSelector('.row[data-pid="sr1"] .mk[data-s="U"]'); assert.equal((await mark('sr1')).s, 'P');
  await sq.mark('sr1', 'L').click(); await until(async () => (await mark('sr1')).s === 'L', 'the old page marks'); await sq.mark('sr1', 'P').click(); await until(async () => (await mark('sr1')).s === 'P', 'and back');
  assert.equal(await sq.page.evaluate(() => firebase.firestore().doc('config/org').set({ look: 'new' }, { merge: true }).then(() => 'saved', e => e.code)), 'permission-denied');
  await p.click('[data-look-opt="new"]'); await until(async () => !('look' in await org()), 'new again'); await is(own, true); await is(sq, true); await sq.page.waitForSelector('.td .row[data-pid="sr1"]'); await p.keyboard.press('Escape'); assert.deepEqual(sq.errors, []); assert.deepEqual(own.errors, []);
});
test('a leave request from the website is declined: Absent, and the squad leader cannot change it', async () => {
  const v = await openAt('leave/', { phone: true }), p = v.page; await p.fill('#f_childName', 'Junior One'); await p.locator('.opt', { hasText: 'Squad 1' }).click(); await p.fill('#f_reason', 'Trip');
  await p.click('#f_dates'); await p.locator(`.dp-d[data-v="${SAT}"]`).click(); await p.click('.dp-done'); await p.click('#sendBtn'); await p.waitForSelector('#okH'); assert.deepEqual(v.errors, []); await v.ctx.close();
  await own.page.keyboard.press('Escape'); await own.go('leave'); await own.act('lvDecline').click(); await own.press('go'); await until(async () => (await mark('jr1')).s === 'A', 'Absent'); await own.page.keyboard.press('Escape');
  await until(() => sq.mark('jr1', 'P').isDisabled(), 'the squad leader sees it held'); assert.match(await sq.text('.row[data-pid="jr1"]'), /Leave declined/);
  const direct = await sq.page.evaluate(d => firebase.firestore().doc('parades/' + d).update({ 'marks.jr1': { s: 'P' } }).then(() => 'saved', e => e.code), SAT); assert.equal(direct, 'permission-denied'); assert.equal((await mark('sr1')).s, 'P');
});
test('a login with Leave requests and no attendance group takes the decline back and approves it, but cannot mark', async () => {
  const p = own.page; await p.keyboard.press('Escape'); await own.go('staff'); await own.act('stNew').click(); await own.dialog(); await p.fill('#nsName', 'Dept'); await p.fill('#nsUser', 'dept'); await p.fill('#nsPass', 'password1'); await own.press('go');
  const uid = await until(async () => { let d; await r.env.withSecurityRulesDisabled(async c => { d = (await c.firestore().collection('staff').where('username', '==', 'dept').get()).docs[0]; }); return d && d.id; }, 'login made'); await p.keyboard.press('Escape');
  await r.put({ ['staff/' + uid]: { username: 'dept', name: 'Dept', duty: 'custom', active: true, access: { read: ['leave', 'person'], write: ['leave'], see: [], mark: [] } } });
  const d = await signIn('dept', 'password1'); await d.waitReady(); await d.go('leave'); await d.act('lvF', '[data-v="declined"]').click(); await d.act('lvReopen').click(); await d.press('yes'); await until(async () => (await mark('jr1')).s === 'U', 'taken back');
  await d.act('lvF', '[data-v="new"]').click(); await d.act('lvApprove').click(); await d.press('yes'); await until(async () => (await mark('jr1')).s === 'E', 'Leave in the database'); assert.equal((await mark('sr1')).s, 'P');
  for (const x of [{ 'marks.sr1': { s: 'A' } }, { 'marks.sr2': { s: 'P' } }]) assert.equal(await d.page.evaluate(([day, y]) => firebase.firestore().doc('parades/' + day).update(y).then(() => 'saved', e => e.code), [SAT, x]), 'permission-denied');
  assert.deepEqual(d.errors, []); await d.ctx.close();
});
test('a login with Report but not Badges makes the Year report with the pass mark the Owner saved', async () => {
  let uid; await r.env.withSecurityRulesDisabled(async c => { uid = (await c.firestore().collection('staff').where('username', '==', 'dept').get()).docs[0].id; }); const was = await r.read('staff/' + uid);
  await r.put({ 'config/badges': { items: [], groups: [], oys: { min: 95 } }, ['staff/' + uid]: { username: 'dept', name: 'Dept', duty: 'custom', active: true, access: { read: ['reports'], write: [], see: ['sq1'], mark: [] } } });
  const xl = path.resolve(__dirname, '../node_modules/xlsx/dist/xlsx.full.min.js'), d = await openAt('attendance/', { sdk: u => /xlsx\.full\.min\.js/.test(u) ? xl : sdk(u) }), p = d.page; await p.fill('#lgUser', 'dept'); await p.fill('#lgPass', 'password1'); await p.click('#lgForm .btn.primary');
  await d.waitReady(); await d.go('report'); await d.act('excelMany').click(); assert.match(await d.text('#xmN'), /^1 parade · /); const [f] = await Promise.all([p.waitForEvent('download'), d.press('go')]), s = require('xlsx').readFile(await f.path()).Sheets.REPORT;
  assert.match(s.F1.v, /\(95% and above\)/); assert.equal(s.G1, undefined); assert.deepEqual(d.errors, []); await d.ctx.close(); await r.env.withSecurityRulesDisabled(c => c.firestore().doc('config/badges').delete()); await r.put({ ['staff/' + uid]: was });
});
test('the Owner imports attendance from Excel: real rules, every mark in the database, and Undo clears them', async () => {
  const X = require('xlsx'), fs = require('node:fs'), f = path.join(require('node:os').tmpdir(), '2026 import ' + process.pid + '.xlsx'), xl = path.resolve(__dirname, '../node_modules/xlsx/dist/xlsx.full.min.js'), wb = X.utils.book_new(), ds = ['2026-03-07', '2026-03-14', '2026-03-28', '2026-04-04'];
  X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([[null, null, null, null, 'MARCH', null, null, 'APRIL'], [null, null, null, null, 7, 14, 28, 4, 4, '%'], [null, 'Squad 1'], [null, 1, 'SENIOR ONE', 'SNR', 'P', 'LT', 'H', 'A', 2.3, 0.6], [null, 2, 'JUNIOR ONE', 'JNR', null, 'P', 'L', 'P', 2.2, 0.5]]), '1H'); X.writeFile(wb, f);
  const d = await openAt('attendance/', { sdk: u => /xlsx\.full\.min\.js/.test(u) ? xl : sdk(u) }), p = d.page; await p.fill('#lgUser', 'owner'); await p.fill('#lgPass', 'password1'); await p.click('#lgForm .btn.primary'); await d.waitReady(); await d.go('set'); await d.act('atImport').click(); await p.setInputFiles('#atFile', f); await p.waitForSelector('#atN'); fs.rmSync(f); assert.equal(await p.innerText('.modal-wrap [data-m="go"]'), 'Import 7 marks'); await d.press('go');
  const got = async () => { const o = []; for (const x of ds) { const m = ((await r.read('parades/' + x)) || {}).marks || {}; o.push((m.sr1 || {}).s + '/' + (m.jr1 || {}).s); } return o.join(' '); }; await until(async () => await got() === 'P/undefined L/P H/E A/P', 'in the database'); assert.equal((await mark('sr1')).s, 'P');
  await p.waitForSelector('.smh-card'); await d.act('smhDel').first().click(); await d.press('yes'); await until(async () => await got() === 'U/undefined U/U U/U U/U', 'undone'); assert.equal((await mark('sr1')).s, 'P'); assert.deepEqual(d.errors, []); await d.ctx.close();
});
test('member login: code, set-up, own record, and staff sign-in refuses it', async () => {
  await own.page.keyboard.press('Escape'); await own.go('mlogins'); await own.act('mlSwitch', '[data-v="on"]').click(); await own.press('yes'); await until(async () => ((await r.read('config/memberView')) || {}).on, 'on');
  assert.deepEqual((await own.page.$$eval('.ml-row', x => x.map(e => e.dataset.p))).sort(), ['sr1', 'sr2']); await own.act('mlGive', '[data-p="sr1"]').click();
  const code = await until(async () => { let d; await r.env.withSecurityRulesDisabled(async c => { d = (await c.firestore().collection('memberCodes').get()).docs[0]; }); return d && d.id; }, 'code saved');
  const m = await openAt('me/', { phone: true }), p = m.page; await p.click('#toSetup'); await p.fill('#upC', code); await p.waitForSelector('#upWho .found'); await p.fill('#upU', 'senior.one'); await p.fill('#upP', 'password1'); await p.click('#upGo');
  await p.locator('#main', { hasText: 'No parades yet' }).waitFor(); /* marked today, but it is only 2 pm */ assert.match(await m.text('#main'), /Senior One/); assert.doesNotMatch(await m.text('#main'), /Senior Two|Junior One/); assert.deepEqual(m.errors, []);
  const peek = await p.evaluate(() => Promise.all(['people/sr2', 'memberView/sr2/parts/att', 'people/sr1'].map(x => firebase.app('member').firestore().doc(x).get().then(() => 'read', e => e.code)))); assert.deepEqual(peek, Array(3).fill('permission-denied'));
  const s = await signIn('senior.one', 'password1'); await s.page.waitForSelector('#lgErr:not([hidden])'); assert.match(await s.text('#lgErr'), /member login/i); await s.ctx.close();
  await own.act('mlOff', '[data-p="sr1"]').click(); await own.press('yes'); await until(async () => { let x; await r.env.withSecurityRulesDisabled(async c => { x = (await c.firestore().collection('memberLogins').get()).docs[0].data().active; }); return x === false; }, 'off');
  await p.reload(); await p.waitForSelector('.msg'); assert.match(await m.text('#main'), /turned off/); await m.ctx.close();
});
test('the Owner closes the website: visitors see the notice on a real page, and it opens again by itself', async () => {
  const p = own.page; await p.keyboard.press('Escape'); const v = await openAt('uniform/', { phone: true }), q = v.page; await q.waitForSelector('#panel'); assert.equal(await q.locator('#bbst').count(), 0);
  await own.go('website'); await own.act('wsClose').click(); await own.dialog(); await p.fill('#wsX', 'Back soon <b>'); await own.press('go'); await until(async () => ((await r.read('config/status')) || {}).on, 'closed');
  await own.page.waitForSelector('.ws-card.on'); await q.reload(); await q.waitForSelector('#bbst'); assert.match(await q.innerText('#bbst'), /maintenance[^]*Back soon <b>/i); assert.equal(await q.evaluate(() => document.body.inert), true);
  await own.act('wsOpen').click(); await until(async () => (await r.read('config/status')).on === false, 'open'); await q.clock.runFor(125000); await q.waitForSelector('#bbst', { state: 'detached' }); assert.equal(await q.evaluate(() => document.body.inert), false); assert.deepEqual(v.errors, []); await v.ctx.close();
});
test('the Owner closes the staff panel: a squad leader already inside is stopped at once, keeps what was typed, and gets back in', async () => {
  const p = own.page, q = sq.page; await p.keyboard.press('Escape'); await sq.go('members'); await q.evaluate(() => { const i = document.querySelector('#gsearch'); i.value = 'half typed'; });
  await own.go('website'); await p.locator('.ws-card[data-ws="hq"] [data-act="wsClose"]').click(); await own.dialog(); await own.press('go'); await q.waitForSelector('#hqShut'); assert.equal(await q.evaluate(() => document.body.inert), true); assert.equal(await p.locator('#hqShut').count(), 0);
  const n = await signIn('squad1', 'password1'); await n.page.waitForSelector('#hqShut'); assert.match(await n.text('#hqShut'), /under maintenance/); await n.page.click('[data-hq="out"]'); await n.page.waitForSelector('#lgForm'); await n.page.waitForSelector('#hqShut', { state: 'detached' }); await n.ctx.close();
  assert.equal(await q.evaluate(() => firebase.firestore().doc('config/org').set({ hqClosed: { on: false } }, { merge: true }).then(() => 'saved', e => e.code)), 'permission-denied', 'only the Owner can open it');
  await p.locator('.ws-card[data-ws="hq"] [data-act="wsOpen"]').click(); await q.waitForSelector('#hqShut', { state: 'detached' }); assert.equal(await q.evaluate(() => document.body.inert), false); assert.equal(await q.inputValue('#gsearch'), 'half typed');
});
test('View as: the Owner sees what Squad 1 sees and follows it live, nothing at all can be saved, and the Owner stays signed in', async () => {
  const p = own.page, id = (await r.read('logins/squad1')).uid, all = async () => { const out = {}; await r.env.withSecurityRulesDisabled(async c => { const db = c.firestore(); for (const k of ['people', 'staff', 'parades', 'changes', 'config', 'inventoryItems', 'inventoryMeta', 'activity', 'logins', 'memberView']) (await db.collection(k).get()).forEach(d => { out[k + '/' + d.id] = d.data(); }); }); return JSON.stringify(out); };
  const users = async () => (await (await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`, { method: 'POST', headers: { Authorization: 'Bearer owner', 'content-type': 'application/json' }, body: '{}' })).json()).userInfo.map(u => u.localId + u.passwordHash).sort().join();
  const into = async uid => { await p.keyboard.press('Escape'); await own.go('staff'); await own.act('vaGo', `[data-u="${uid}"]`).click(); await p.waitForSelector('#vaBar'); await own.waitReady(); };
  await into(id); assert.match(await own.text('#vaBar'), /Viewing as Squad 1/); assert.deepEqual(await own.nav(), await sq.nav()); await Promise.all([own.go('members'), sq.go('members')]);
  const rows = a => a.page.$$eval('#view .row[data-pid]', x => x.map(e => e.textContent.replace(/\s+/g, ' ')).join('|')); await until(async () => await rows(own) === await rows(sq), 'the same rows'); assert.equal(await p.locator('.row[data-pid="sr2"]').count(), 0);
  await sq.mark('sr1', 'L').click().catch(() => {}); await sq.mark('sr1', 'A').click(); await until(async () => (await mark('sr1')).s === 'A', 'saved by the squad leader'); await until(async () => await rows(own) === await rows(sq), 'the Owner sees it arrive');
  const was = await all(), who = await users(); await own.mark('sr1', 'P').click(); await own.toast(/Look only/); assert.match(await p.locator('.row[data-pid="sr1"] .mk[aria-pressed="true"]').innerText(), /A/);
  const direct = await p.evaluate(async day => { const db = firebase.firestore(), c = f => f().then(() => 'saved', e => e.code), b = db.batch(); b.set(db.doc('people/x'), { name: 'x' }); b.update(db.doc('parades/' + day), { 'marks.sr1': { s: 'P' } }); const i = window.BB_INV.db.batch(); i.set(window.BB_INV.db.collection('inventoryItems').doc('x'), { name: 'x' }); return Promise.all([c(() => b.commit()), c(() => i.commit()), c(() => db.doc('people/x').set({ name: 'x' })), c(() => db.doc('people/sr1').update({ name: 'x' })), c(() => db.doc('people/sr1').delete()), c(() => db.collection('people').add({ name: 'x' })), c(() => db.runTransaction(() => Promise.resolve()))]); }, SAT); assert.deepEqual(direct, Array(7).fill('view-as'));
  assert.equal(await p.evaluate(() => firebase.auth().currentUser.email.startsWith('owner')), true); await own.go('inventory'); const f = p.frameLocator('#invFrame'); await f.locator('#list-h').waitFor();
  await p.clock.runFor(3000); assert.equal(await all(), was); assert.equal(await users(), who); await p.click('#vaBar button'); await p.waitForSelector('#vaBar', { state: 'detached' }); await own.waitReady(); assert.ok((await own.nav()).includes('staff'));
  /* the login being viewed is revoked meanwhile: back to the Owner, still signed in */
  const dept = (await r.read('logins/dept')).uid; await into(dept); assert.deepEqual((await own.nav()).sort(), ['leave', 'person']); await r.put({ ['staff/' + dept]: Object.assign(await r.read('staff/' + dept), { active: false }) }); await p.clock.runFor(2000); await p.waitForSelector('#vaBar', { state: 'detached' }); await own.waitReady(); assert.ok((await own.nav()).includes('staff')); assert.equal(await p.locator('#lgForm').count(), 0);
  /* anyone else asking for it gets nothing */
  const menu = await sq.nav(); await sq.page.evaluate(x => sessionStorage.setItem('bb-view-as', x), dept); await sq.page.reload(); await sq.waitReady(); assert.equal(await sq.page.locator('#vaBar').count(), 0); assert.deepEqual(await sq.nav(), menu); assert.equal(await sq.page.evaluate(() => sessionStorage.getItem('bb-view-as')), null); assert.deepEqual(own.errors, []);
});
test('Restore from backup puts deleted records back exactly, dates included, and saves a safety copy first', async () => {
  const p = own.page, fs = require('node:fs'), when = new Date('2026-11-01T04:05:06.789Z'), T = { __time: when.toISOString() }; await p.keyboard.press('Escape');
  const inv = { name: 'Belt', section: 'general', category: 'Parts', stock: 5, threshold: 1, priceSen: 100, createdAt: '2026-01-01', updatedAt: '2026-01-01', by: 'Someone', byUid: 'someone' };
  await r.put({ 'orders/keep': { ref: 'U-KEEP', status: 'ready', createdAt: when }, 'people/later': { name: 'Added Later', section: 'members', squad: 2, active: true } });
  const jr1 = await r.read('people/jr1'), marks = (await r.read('parades/' + SAT)).marks; assert.ok(marks.sr1.at.toDate || typeof marks.sr1.at === 'string');
  const bk = { app: '5th Kajang BB Parade HQ', version: 1, exportedAt: when.toISOString(), by: 'Owner', config: { badges: { groups: [], items: [{ id: 'x', name: 'Drill' }] }, owner: { uid: 'intruder' } }, collections: {
    people: { jr1 }, orders: { keep: { ref: 'U-KEEP', status: 'ready', createdAt: T }, o9: { ref: 'U-9', childName: 'Junior One', status: 'paid', source: 'website', createdAt: T } }, enquiries: { q9: { parentName: 'P', status: 'closed', createdAt: T } },
    leaveRequests: { l9: { childName: 'Junior One', dates: ['2026-11-07'], status: 'approved', createdAt: T } }, formResponses: { f9: { formId: 'zz', answers: {}, createdAt: T } }, inventoryItems: { i9: inv }, parades: { '2026-10-31': { status: 'dismissed', marks: { jr1: { s: 'P', by: 'x', at: T } } } }, staff: { bad: { duty: 'admin', active: true, name: 'Old' } } } };
  await r.env.withSecurityRulesDisabled(c => c.firestore().doc('people/jr1').delete());
  await p.locator('[data-act="settings"]:visible').first().click(); await own.press('restore'); await p.waitForSelector('#brFile', { state: 'attached' });
  await p.setInputFiles('#brFile', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bk)) }); await p.waitForSelector('[data-br="gone"]');
  assert.doesNotMatch(await p.locator('.br-list').innerText(), /U-KEEP|changed|Old/, 'a record with the same date is not called changed'); await p.click('[data-br="gone"]');
  const dl = p.waitForEvent('download'); await p.locator('.modal-wrap [data-m="go"]').click(); await own.press('yes'); const copy = JSON.parse(fs.readFileSync(await (await dl).path(), 'utf8')); assert.ok(copy.collections.people.later && !copy.collections.people.jr1, 'the safety copy is from before');
  await p.locator('#brSt', { hasText: 'Done.' }).waitFor(); assert.doesNotMatch(await p.locator('#brSt').innerText(), /not restored/);
  assert.deepEqual(await r.read('people/jr1'), jr1); for (const k of ['orders/o9', 'enquiries/q9', 'leaveRequests/l9', 'formResponses/f9']) assert.equal((await r.read(k)).createdAt.toDate().getTime(), +when, k);
  assert.equal((await r.read('parades/2026-10-31')).marks.jr1.at.toDate().getTime(), +when); assert.equal((await r.read('inventoryItems/i9')).stock, 5); assert.equal((await r.read('config/badges')).items.length, 1);
  assert.equal(await r.read('staff/bad'), undefined); assert.notEqual((await r.read('config/owner')).uid, 'intruder'); const ix = await r.read('config/rosterIndex'); assert.ok(ix.sq1.includes('jr1') && ix.sq2.includes('later')); await own.press('close'); assert.deepEqual(own.errors, []);
});
test('revoking a login signs it out at once', async () => {
  const id = (await r.read('logins/squad1')).uid; await own.page.evaluate(i => firebase.firestore().doc('staff/' + i).update({ active: false }), id);
  await sq.page.waitForSelector('#lgForm'); assert.deepEqual(sq.errors, []); assert.deepEqual(own.errors, []);
});
test('signing out in another tab while viewing as someone: the next person to sign in there can work as usual', async () => {
  const p = own.page, dept = (await r.read('logins/dept')).uid; await r.put({ ['staff/' + dept]: Object.assign(await r.read('staff/' + dept), { active: true }) }); await p.keyboard.press('Escape'); await own.go('staff'); await own.act('vaGo', `[data-u="${dept}"]`).click(); await p.waitForSelector('#vaBar'); await own.waitReady();
  const two = await openAt('attendance/', { context: own.ctx }); await two.waitReady(); await two.page.evaluate(() => firebase.auth().signOut()); await p.waitForSelector('#lgForm'); await until(() => p.evaluate(() => sessionStorage.getItem('bb-view-as') === null && !document.querySelector('#vaBar')), 'the view has ended');
  await p.waitForSelector('#lgForm'); await p.fill('#lgUser', 'dept'); await p.fill('#lgPass', 'password1'); await p.click('#lgForm .btn.primary'); await own.waitReady();
  assert.notEqual(await p.evaluate(() => firebase.firestore().doc('leaveRequests/none').delete().then(() => 'saved', e => e.code)), 'view-as');
});
