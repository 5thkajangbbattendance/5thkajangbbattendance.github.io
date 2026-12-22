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

test('a leave request from the website is declined: Absent, and the squad leader cannot change it', async () => {
  const v = await openAt('leave/', { phone: true }), p = v.page; await p.fill('#f_childName', 'Junior One'); await p.locator('.opt', { hasText: 'Squad 1' }).click(); await p.fill('#f_reason', 'Trip');
  await p.click('#f_dates'); await p.locator(`.dp-d[data-v="${SAT}"]`).click(); await p.click('.dp-done'); await p.click('#sendBtn'); await p.waitForSelector('#okH'); assert.deepEqual(v.errors, []); await v.ctx.close();
  await own.page.keyboard.press('Escape'); await own.go('leave'); await own.act('lvDecline').click(); await own.press('go'); await until(async () => (await mark('jr1')).s === 'A', 'Absent'); await own.page.keyboard.press('Escape');
  await until(() => sq.mark('jr1', 'P').isDisabled(), 'the squad leader sees it held'); assert.match(await sq.text('.row[data-pid="jr1"]'), /Leave declined/);
  const direct = await sq.page.evaluate(d => firebase.firestore().doc('parades/' + d).update({ 'marks.jr1': { s: 'P' } }).then(() => 'saved', e => e.code), SAT); assert.equal(direct, 'permission-denied'); assert.equal((await mark('sr1')).s, 'P');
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
test('revoking a login signs it out at once', async () => {
  const id = (await r.read('logins/squad1')).uid; await own.page.evaluate(i => firebase.firestore().doc('staff/' + i).update({ active: false }), id);
  await sq.page.waitForSelector('#lgForm'); assert.deepEqual(sq.errors, []); assert.deepEqual(own.errors, []);
});
