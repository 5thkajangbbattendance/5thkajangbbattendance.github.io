/* Member login: Seniors only. Codes, set-up, the member's own page, and turning a login off. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, at, until, SAT } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());
/* p13 is a Senior in Squad 1; p14 is a Junior; p15 has no BB section. */
async function on(o = {}) {
  const a = await t.open(Object.assign({ go: 'mlogins' }, o));
  await a.act('mlSwitch', '[data-v="on"]').click(); await a.press('yes'); await a.toast(/Member login is on/);
  return a;
}
const codeOf = async (a, pid) => { const db = await a.db(), k = Object.keys(db).find(x => x.startsWith('memberCodes/') && db[x].pid === pid && !db[x].used); return k && k.slice(12); };
async function give(a, pid) { await a.act('mlGive', `[data-p="${pid}"]`).click(); return until(() => codeOf(a, pid), 'code for ' + pid); }
/* The member's page and Parade HQ share this browser's sample data, and Parade HQ keeps its own copy in memory while open,
   so only one of the two is open at a time. */
const last = a => a.ctx.pages()[0];
async function phone(a, o = {}) { await last(a).close(); return t.open(Object.assign({ context: a.ctx, path: 'me/', at: false }, o)); }
async function staff(a, go = 'mlogins') { await last(a).close(); return t.open({ context: a.ctx, go, at: false }); }
/* signing out draws the sign-in form twice, a moment apart */
async function out(m) { await m.page.click('#outBtn'); await m.page.waitForSelector('#fIn'); await m.page.waitForTimeout(400); }
async function setup(m, code, user = 'hannah', pw = 'password1') {
  await m.page.click('#toSetup'); await m.page.fill('#upC', code); await m.page.waitForSelector('#upWho .found,#upWho .err');
  await m.page.fill('#upU', user); await m.page.fill('#upP', pw); await m.page.click('#upGo');
}

test('only Senior members are listed, counted and given codes', async () => {
  const a = await on(), db = await a.db();
  const srs = Object.keys(db).filter(k => k.startsWith('people/') && db[k].section === 'members' && db[k].division === 'sr').map(k => k.slice(7)).sort();
  assert.deepEqual((await a.page.$$eval('.ml-row', r => r.map(x => x.dataset.p))).sort(), srs);
  await a.act('mlGiveAll').click(); assert.match(await a.text('.modal-wrap'), new RegExp(srs.length + ' members'));
  await a.press('yes'); await a.toast(/codes ready/);
  const now = await a.db(), got = Object.keys(now).filter(k => k.startsWith('memberCodes/')).map(k => now[k].pid).sort();
  assert.deepEqual(got, srs); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('private copies are made for Seniors only', async () => {
  const a = await on(), db = await a.db();
  const pids = [...new Set(Object.keys(db).filter(k => /^memberView\/[^/]+\/parts\//.test(k)).map(k => k.split('/')[1]))];
  assert.ok(pids.includes('p13')); assert.ok(pids.every(p => db['people/' + p].division === 'sr'));
  await a.ctx.close();
});

test('a member sets up with a code, sees only their own record, signs out and in again', async () => {
  const a = await on(), code = await give(a, 'p13'), m = await phone(a);
  await setup(m, code); await m.page.waitForSelector('#attPct');
  const txt = await m.text('#main'), db = await m.db();
  assert.match(txt, /Hannah Siow Hui Min/); assert.match(txt, /Squad 1/);
  for (const k of Object.keys(db)) if (k.startsWith('people/') && k !== 'people/p13') assert.ok(!txt.includes(db[k].name), 'no other name: ' + db[k].name);
  const st = Object.keys(db).filter(k => k.startsWith('parades/') && db[k].status !== 'off').map(k => db[k].marks.p13.s).filter(s => s !== 'U');
  const pts = st.reduce((n, s) => n + { P: 1, L: .8, H: .5, E: .2, A: 0 }[s], 0);
  assert.equal(await m.text('#attPct'), Math.round(pts / st.length * 1000) / 10 + '%');
  await out(m);
  await m.page.fill('#inU', 'Hannah'); await m.page.fill('#inP', 'wrongpass'); await m.page.click('#inGo');
  await m.page.waitForSelector('.err'); assert.match(await m.text('.err'), /incorrect/);
  await m.page.fill('#inP', 'password1'); await m.page.click('#inGo'); await m.page.waitForSelector('#attPct');
  assert.deepEqual(m.errors, []); await a.ctx.close();
});

test('a code works once only, and a wrong or expired code is refused', async () => {
  const a = await on(), code = await give(a, 'p13'), m = await phone(a);
  await setup(m, code); await m.page.waitForSelector('#attPct'); await out(m);
  await m.page.click('#toSetup'); await m.page.fill('#upC', code); await m.page.waitForSelector('#upWho .err'); assert.match(await m.text('#upWho'), /already been used/);
  await m.page.fill('#upC', 'ZZZZZZ'); await m.page.waitForFunction(() => /doesn’t work/.test(document.querySelector('#upWho').textContent));
  const b = await staff(a), c2 = await give(b, 'p17');
  await b.ctx.clock.setSystemTime(at('2027-03-01'));                      /* codes last 60 days */
  const late = await phone(a); await late.page.click('#toSetup'); await late.page.fill('#upC', c2); await late.page.waitForSelector('#upWho .err'); assert.match(await late.text('#upWho'), /expired/);
  await a.ctx.close();
});

test('a taken username and a short password are refused', async () => {
  const a = await on(), c1 = await give(a, 'p13'), c2 = await give(a, 'p17'), m = await phone(a);
  await setup(m, c1); await m.page.waitForSelector('#attPct'); await out(m);
  await setup(m, c2, 'hannah'); await m.page.waitForSelector('#fUp > .err'); assert.match(await m.text('#fUp > .err'), /taken/);
  await m.page.fill('#upU', 'levi'); await m.page.fill('#upP', 'short'); await m.page.click('#upGo');
  await m.page.waitForFunction(() => /at least 8/.test((document.querySelector('#fUp > .err') || {}).textContent || '')); await a.ctx.close();
});

test('a member who is no longer a Senior is turned off, and staff can see it', async () => {
  const a = await on(), code = await give(a, 'p13'), m = await phone(a);
  await setup(m, code); await m.page.waitForSelector('#attPct');
  const b = await staff(a); await b.edit(db => { db['people/p13'].division = 'jr'; }); await b.go('mlogins');
  assert.match(await b.text('.ml-row[data-p="p13"]'), /Turned off/);
  const n = await phone(a); await n.page.waitForSelector('.msg'); assert.match(await n.text('#main'), /This login is turned off/);
  const c = await staff(a);
  assert.equal(await c.page.locator('.ml-row[data-p="p13"] [data-act="mlOn"]').count(), 0); await a.ctx.close();
});

test('Turn off stops the login; New code lets the member set up again', async () => {
  const a = await on(), code = await give(a, 'p13'), m = await phone(a); await setup(m, code); await m.page.waitForSelector('#attPct');
  let b = await staff(a); await b.act('mlOff', '[data-p="p13"]').click(); await b.press('yes'); await b.toast(/turned off/);
  let n = await phone(a); await n.page.waitForSelector('.msg'); assert.match(await n.text('#main'), /turned off/);
  b = await staff(a); await b.act('mlNew', '[data-p="p13"]').click(); await b.press('yes'); const c2 = await until(() => codeOf(b, 'p13'), 'new code');
  n = await phone(a); await out(n);
  await setup(n, c2, 'hannah.s', 'password2'); await n.page.waitForSelector('#attPct');
  await a.ctx.close();
});

test('today\'s mark shows on the member\'s page only after the parade is dismissed at 5:00 pm', async () => {
  const a = await on(), code = await give(a, 'p13'), days = p => p.page.locator('#att .days > div').count();
  await a.go('members'); await a.mark('p13', 'P').click();
  await until(async () => (((await a.db())['memberView/p13/parts/att'] || {}).marks || {})[SAT] === 'P', 'copy updated');
  const m = await phone(a); await setup(m, code); await m.page.waitForSelector('#attPct');
  const n = await days(m); assert.doesNotMatch(await m.text('#att .days'), /19 Dec/);
  await a.ctx.clock.setSystemTime(at(SAT, '17:00')); await m.page.reload(); await m.page.waitForSelector('#attPct');
  assert.equal(await days(m), n + 1); assert.match(await m.text('#att .days'), /19 Dec/); await a.ctx.close();
});

test('pressing Create while the code is still being checked waits for the check', async () => {
  const a = await on(), code = await give(a, 'p13'), m = await phone(a); await m.page.click('#toSetup'); await m.page.fill('#upU', 'hannah'); await m.page.fill('#upP', 'password1');
  await m.page.evaluate(c => { const i = document.querySelector('#upC'); i.value = c; i.dispatchEvent(new Event('input')); document.querySelector('#upGo').click(); }, code); await m.page.waitForSelector('#attPct');
  const b = await staff(a), n = await phone(b); await out(n); await n.page.click('#toSetup'); await n.page.fill('#upU', 'x.y'); await n.page.evaluate(() => { const i = document.querySelector('#upC'); i.value = 'ZZZZZZ'; i.dispatchEvent(new Event('input')); document.querySelector('#upGo').click(); });
  await n.page.waitForSelector('#fUp > .err'); await n.page.waitForSelector('#upWho .err'); assert.match(await n.text('#upWho'), /doesn’t work/); await a.ctx.close();
});

test('while Member login is off, the page says so', async () => {
  const a = await t.open(), m = await phone(a); await m.page.waitForSelector('.msg');
  assert.match(await m.text('#main'), /isn’t open yet/); await a.ctx.close();
});
