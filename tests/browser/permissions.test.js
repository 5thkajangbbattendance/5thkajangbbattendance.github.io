/* Who can open what. Every page needs its own permission, and a typed address cannot get around it. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, until, LOOK } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());
const ALL = ['command', 'desk', 'members', 'set', 'leave', 'duty', 'person', 'mlogins', 'report', 'dates', 'changes', 'activity', 'roster', 'promo', 'badges', 'cs', 'staff', 'inventory', 'website', 'notices', 'forms', 'enquiries', 'orders'];
const EXPECT = {
  /* the new look adds one page, the Year sheet, for logins that see attendance */
  'demo-owner': ALL, 'demo-admin': ALL,
  'demo-pc': ['command', 'desk', 'duty', 'person', 'dates', 'inventory'],
  'demo-sq1': ['command', 'members', 'duty', 'person', 'dates', 'inventory'],
  'demo-cs': ['cs'], 'demo-web': ['website', 'notices', 'forms', 'enquiries', 'orders'], 'demo-uni': ['inventory', 'orders', 'unisetup']
};
const sorted = x => x.slice().sort(), SHEET = ['demo-owner', 'demo-admin', 'demo-pc', 'demo-sq1', 'one-run', 'one-reports'], plus = (uid, l) => sorted(LOOK === 'new' && SHEET.includes(uid) ? l.concat('sheet') : l);

for (const uid of Object.keys(EXPECT)) test(uid + ': the menu shows exactly its pages, and other addresses lead away', async () => {
  const a = await t.open({ as: uid });
  assert.deepEqual(sorted(await a.nav()), plus(uid, EXPECT[uid]));
  for (const id of ALL.concat('unisetup', 'sheet').filter(x => !plus(uid, EXPECT[uid]).includes(x))) {
    await a.page.evaluate(h => { location.hash = h; }, id);
    await a.page.waitForFunction(h => location.hash !== '#' + h, id);
  }
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

/* A login with one permission of a custom role gets that page and nothing else. */
const ONE = {
  command: ['command'], dates: ['dates'], duty: ['duty'], person: ['person'], run: ['desk', 'members', 'set'], leave: ['leave'], reports: ['report'], roster: ['roster'], promo: ['promo'],
  badges: ['badges'], changes: ['changes'], cs: ['cs'], web: ['website'], notices: ['notices', 'forms'], enquiries: ['enquiries'], orders: ['orders'], unisetup: ['unisetup'], inv: ['inventory'], staff: ['staff'], activity: ['activity'], mlogin: ['mlogins']
};
const G = ['officers', 'primers', 'helper', 'sq1', 'sq2', 'sq3', 'sq4'];
test('each permission on its own opens only its own page', async () => {
  const see = ['command', 'dates', 'person', 'reports', 'changes', 'staff', 'activity'];
  const acc = {}; Object.keys(ONE).forEach(k => { const all = k === 'run' || k === 'reports'; acc[k] = { read: [k], write: see.includes(k) ? [] : [k], see: all ? G : [], mark: k === 'run' ? G : [] }; });
  const a = await t.open({ edit: (db, x) => {
    db['roles/everyone'] = { name: 'Everyone', perms: {}, groups: {} };
    Object.keys(x).forEach(k => { db['staff/one-' + k] = { username: 'u' + k, name: 'Only ' + k, duty: 'custom', active: true, roles: [], access: x[k] }; });
  }, editArg: acc });
  for (const k of Object.keys(ONE)) {
    await a.as('one-' + k);
    assert.deepEqual(sorted(await a.nav()), plus('one-' + k, ONE[k]), k);
  }
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('a login with no permission at all gets an empty Parade HQ', async () => {
  const a = await t.open({ edit: db => { db['staff/none'] = { username: 'n', name: 'Nobody', duty: 'custom', active: true, access: { read: [], write: [], see: [], mark: [] } }; }, as: 'none' });
  assert.deepEqual(await a.nav(), []); assert.match(await a.text(), /Nothing to open yet/); await a.ctx.close();
});

test('See without Change: the page opens but its editing buttons are gone', async () => {
  const a = await t.open({ edit: db => { db['staff/look'] = { username: 'l', name: 'Looker', duty: 'custom', active: true, access: { read: ['leave', 'badges', 'roster', 'orders'], write: [], see: [], mark: [] } }; }, as: 'look' });
  await a.go('leave'); assert.equal(await a.page.locator('[data-act="lvApprove"]:visible,[data-act="lvDecline"]:visible,[data-act="lvDel"]:visible').count(), 0);
  await a.go('roster'); assert.equal(await a.page.locator('[data-act="rsAdd"]:visible,[data-act="rsEdit"]:visible,[data-act="rsDrop"]:visible').count(), 0);
  await a.go('badges'); assert.equal(await a.page.locator('[data-act="bgGive"]:visible').count(), 0);
  await a.ctx.close();
});

test('Set up roles keeps every login\'s access exactly as it was', async () => {
  const a = await t.open(), was = {};
  const uids = ['demo-admin', 'demo-pc', 'demo-sq1', 'demo-sq4', 'demo-cs', 'demo-web', 'demo-uni'];
  for (const u of uids) { await a.as(u); was[u] = sorted(await a.nav()); }
  await a.as('demo-owner'); await a.go('staff');
  const b = a.page.locator('[data-act="rlSetup"]');
  if (!await b.count()) await a.act('stTab', '[data-v="roles"]').click();
  await b.first().click(); await a.press('yes');
  await until(async () => (await a.db())['roles/everyone'], 'roles made');
  for (const u of uids) { await a.as(u); assert.deepEqual(sorted(await a.nav()), was[u], u); }
  await a.ctx.close();
});

test('guide wording is for the Owner only', async () => {
  const a = await t.open({ go: 'roster' }); const g = /Everyone posted in the company, by section and squad/;
  assert.match(await a.text(), g); await a.as('demo-admin'); await a.go('roster'); assert.doesNotMatch(await a.text(), g); await a.ctx.close();
});
