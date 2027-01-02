/* Restore from backup (Owner), and an enquiry that becomes a member. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, until, SAT } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());
/* a restore file made from the demo database as it is now */
const fileOf = (db, change) => {
  const d = { app: '5th Kajang BB Parade HQ', version: 1, exportedAt: '2026-12-10T08:00:00.000Z', by: 'Owner', collections: {}, config: {} };
  for (const [k, v] of Object.entries(JSON.parse(JSON.stringify(db)))) { const i = k.indexOf('/'), c = k.slice(0, i), id = k.slice(i + 1); if (c === 'config') d.config[id] = v; else (d.collections[c] = d.collections[c] || {})[id] = v; }
  if (change) change(d); return d;
};
const openRestore = async a => { await a.page.locator('[data-act="settings"]:visible').first().click(); await a.press('restore'); await a.page.waitForSelector('#brFile', { state: 'attached' }); };
const give = (a, d) => a.page.setInputFiles('#brFile', { name: 'b (restore file).json', mimeType: 'application/json', buffer: Buffer.from(typeof d === 'string' ? d : JSON.stringify(d)) });
const part = (a, name) => a.page.locator('.br-part', { has: a.page.locator('summary b', { hasText: new RegExp('^' + name + '$') }) });
const go = a => a.page.locator('.modal-wrap [data-m="go"]');

test('a deleted member comes back exactly, can be marked again, and nothing else changes', async () => {
  const a = await t.open(), first = await a.db(), file = fileOf(first);
  await a.edit(db => { delete db['people/p13']; const x = db['config/rosterIndex']; Object.keys(x).forEach(k => { x[k] = x[k].filter(i => i !== 'p13'); }); db['people/pnew'] = { name: 'Added Later', section: 'members', rank: 'Private', squad: 1, active: true }; });
  const was = await a.db(); await openRestore(a); await give(a, file);
  await part(a, 'Roster').waitFor(); assert.equal(await go(a).isDisabled(), true, 'nothing is ticked at the start'); assert.match(await part(a, 'Roster').innerText(), /1 deleted/);
  await part(a, 'Roster').locator('summary b').click(); await part(a, 'Roster').locator('.br-ck[data-gone]').check(); assert.equal((await go(a).innerText()).trim(), 'Restore 1 record');
  await go(a).click(); await a.press('yes'); await a.page.locator('#brSt', { hasText: 'Done. 1 record restored.' }).waitFor();
  const now = await a.db(); assert.deepEqual(now['people/p13'], first['people/p13']); assert.ok(now['people/pnew'], 'someone added after the backup stays');
  assert.ok(Object.entries(now['config/rosterIndex']).some(([, v]) => v.includes('p13')) && now['config/rosterIndex'].sq1.includes('pnew'), 'squad lists are rebuilt');
  for (const k of Object.keys(was)) if (k !== 'config/rosterIndex') assert.deepEqual(now[k], was[k], k);
  const log = Object.entries(now).filter(([k]) => k.startsWith('activity/') && !was[k]).map(x => x[1]); assert.equal(log.length, 1); assert.match(log[0].items[0].what, /^Restored from the backup of/);
  await a.press('close'); await a.go('members'); await a.mark('p13', 'P').click(); await until(async () => (((await a.db())['parades/' + SAT] || {}).marks || {}).p13?.s === 'P', 'marked'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('changed records show what differs, and go back only when ticked', async () => {
  const a = await t.open(), file = fileOf(await a.db());
  await a.edit(db => { db['people/p13'].rank = 'Corporal'; db['people/p27'].squad = 4; db['enquiries/q1'].status = 'closed'; });
  const old = file.collections.people; await openRestore(a); await give(a, file); await part(a, 'Roster').waitFor();
  await part(a, 'Roster').locator('summary b').click(); assert.match(await part(a, 'Roster').innerText(), new RegExp('Rank: Corporal → ' + old.p13.rank));
  await part(a, 'Roster').locator('.br-row', { hasText: 'Rank: Corporal' }).locator('input').check(); await go(a).click();
  assert.match(await a.page.locator('.modal-wrap').last().innerText(), /1 record will be replaced/); await a.press('no');
  assert.equal((await a.db())['people/p13'].rank, 'Corporal', 'Cancel changes nothing');
  await go(a).click(); await a.press('yes'); await a.page.locator('#brSt', { hasText: 'Done.' }).waitFor();
  const now = await a.db(); assert.equal(now['people/p13'].rank, old.p13.rank); assert.equal(now['people/p27'].squad, 4); assert.equal(now['enquiries/q1'].status, 'closed'); await a.ctx.close();
});

test('an old backup never changes the look', async () => {
  const a = await t.open(), look = async () => ((await a.db())['config/org'] || {}).look, was = await look(), other = was === 'old' ? undefined : 'old', file = fileOf(await a.db(), d => { if (other) d.config.org.look = other; else delete d.config.org.look; });
  await openRestore(a); await give(a, file); await a.page.locator('#brBox', { hasText: 'Nothing to restore' }).waitFor(); await a.press('close');
  await a.edit(db => { db['config/org'].code = 'NEW'; }); await openRestore(a); await give(a, file); await part(a, 'Settings').waitFor(); await part(a, 'Settings').locator('.br-all').check(); await go(a).click(); await a.press('yes'); await a.page.locator('#brSt', { hasText: 'Done.' }).waitFor();
  assert.equal((await a.db())['config/org'].code, '5THKJBB'); assert.equal(await look(), was); await a.ctx.close();
});

test('an old backup never closes or opens the staff panel', async () => {
  const shut = { on: true, title: 'Closed' }, a = await t.open(), file = fileOf(await a.db(), d => { d.config.org.hqClosed = shut; });
  await openRestore(a); await give(a, file); await a.page.locator('#brBox', { hasText: 'Nothing to restore' }).waitFor(); await a.press('close');
  for (const now of ['changed', 'deleted']) {
    await a.edit((db, x) => { if (x === 'deleted') delete db['config/org']; else db['config/org'].code = 'NEW'; }, now); await openRestore(a); await give(a, file); await part(a, 'Settings').waitFor(); await part(a, 'Settings').locator('.br-all').check(); await go(a).click(); await a.press('yes'); await a.page.locator('#brSt', { hasText: 'Done.' }).waitFor();
    const o = (await a.db())['config/org']; assert.equal(o.code, '5THKJBB', now); assert.equal(o.hqClosed, undefined, now); await a.press('close');
  }
  await a.ctx.close();
});

test('logins, roles and logs are never offered', async () => {
  const a = await t.open(), file = fileOf(await a.db(), d => { d.collections.staff = Object.assign({}, d.collections.staff, { gone: { name: 'Old Login', duty: 'admin', active: true } }); d.collections.roles = { r9: { name: 'Old Role' } }; d.collections.logins = { old: { uid: 'x' } }; d.collections.activity = { z: { by: 'x' } }; d.config.owner = { uid: 'someone-else' }; d.config.rosterIndex = {}; });
  await openRestore(a); await give(a, file); await a.page.locator('#brBox', { hasText: 'Nothing to restore' }).waitFor(); assert.equal(await go(a).isVisible(), false); await a.ctx.close();
});

test('a wrong file is refused and another can be chosen', async () => {
  const a = await t.open(), db = await a.db(), err = () => a.page.locator('.modal-wrap [data-err]:not([hidden])').innerText();
  await openRestore(a); for (const bad of ['PK\u0003\u0004 excel', '{"a":1}', '[]', 'null']) { await give(a, bad); await a.page.locator('.modal-wrap [data-err]:not([hidden])').waitFor(); assert.match(await err(), /not a restore file/); }
  await give(a, fileOf(db, d => { d.version = 2; })); await until(async () => /newer Parade HQ/.test(await err()), 'newer');
  await give(a, fileOf(db, d => { d.collections.people['a/b'] = { name: 'Bad Id' }; d.collections.people.x = 'text'; d.collections.people.brok = { name: 'Good One', section: 'members', squad: 1 }; })); await part(a, 'Roster').waitFor(); assert.equal(await part(a, 'Roster').locator('.br-row').count(), 1);
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('names from a file are shown as text, never run', async () => {
  const a = await t.open(); await openRestore(a); await give(a, fileOf(await a.db(), d => { d.collections.people.x1 = { name: '<img src=x onerror="window.bad=1">', section: 'members', squad: 1 }; })); await part(a, 'Roster').waitFor();
  assert.equal(await a.page.locator('.br-row img').count(), 0); assert.equal(await a.page.evaluate(() => window.bad), undefined); await a.ctx.close();
});

test('tick everything deleted, tick a whole part, on a phone', async () => {
  for (const phone of [{ width: 390, height: 844 }, { width: 320, height: 640 }]) {
    const a = await t.open({ phone }); await openRestore(a); await a.page.locator('[data-br="demo"]').click(); await part(a, 'Roster').waitFor(); assert.deepEqual(await a.sticksOut(), []);
    await a.page.locator('[data-br="gone"]').click(); assert.equal((await go(a).innerText()).trim(), 'Restore 3 records');
    const all = part(a, 'Roster').locator('.br-all'); assert.equal(await all.evaluate(x => x.indeterminate), true); await all.click(); assert.equal((await go(a).innerText()).trim(), 'Restore 4 records');
    for (const s of await a.page.locator('.br-part summary b').all()) await s.click(); assert.deepEqual(await a.sticksOut(), []); await go(a).click(); await a.press('yes'); await a.page.locator('#brSt', { hasText: 'Done. 4 records restored.' }).waitFor(); await a.page.waitForTimeout(150); assert.equal(await a.page.locator('.toast', { hasText: 'New enquiry' }).count(), 0, 'an old enquiry put back is not announced as new'); assert.deepEqual(a.errors, []); await a.ctx.close();
  }
});

test('only the Owner has Restore', async () => {
  const a = await t.open({ as: 'demo-admin' });
  await a.page.locator('[data-act="settings"]:visible').first().click(); assert.equal(await a.page.locator('[data-m="restore"]').count(), 0); await a.ctx.close();
});

/* ---- enquiry to member ---- */
const openQ = async (a, id = 'q1') => { await a.go('enquiries'); await a.act('eqOpen', `[data-id="${id}"]`).click(); };
test('an enquiry becomes a member: Roster, Members Data and the enquiry in one save', async () => {
  const a = await t.open({ phone: true }), was = await a.db(); await openQ(a); assert.deepEqual(await a.sticksOut(), []); await a.press('join'); await a.page.waitForSelector('#ejName'); assert.deepEqual(await a.sticksOut(), []);
  const p = a.page; assert.equal(await p.inputValue('#ejName'), 'Sample Child'); assert.equal(await p.locator('[name=ejDiv]:checked').getAttribute('value'), 'pj', 'age 8');
  await a.press('go'); assert.match(await p.locator('.modal-wrap [data-err]').innerText(), /Choose the squad/); await p.selectOption('#ejSq', '3'); await p.locator('#ejDob').evaluate(x => { x.value = '2015-05-01'; x.dispatchEvent(new Event('change', { bubbles: true })); });
  assert.equal(await p.locator('[name=ejDiv]:checked').getAttribute('value'), 'jr', 'the birth date decides'); await a.press('go'); await a.toast(/added to Squad 3/);
  const now = await a.db(), pid = now['enquiries/q1'].joined, m = now['people/' + pid], r = Object.entries(now).find(([k]) => k.startsWith('register/') && !was[k])[1];
  assert.deepEqual([m.name, m.section, m.squad, m.rank, m.division, m.active], ['Sample Child', 'members', 3, 'Recruit', 'jr', true]); assert.ok(now['config/rosterIndex'].sq3.includes(pid));
  assert.deepEqual([r.englishName, r.section, r.dob, r.age, r.school, r.parentPhone, r.emergencyContact], ['Sample Child', 'Junior', '2015-05-01', 11, 'SJK(C) Yu Hua', '012-345 6789', 'Sample Parent Tan']); assert.equal(now['enquiries/q1'].status, 'closed');
  await a.go('enquiries'); assert.match(await a.text(), /Joined/); await openQ(a); assert.equal(await p.locator('[data-m="join"]').count(), 0); await a.press('prof'); await until(async () => (await a.hash()) === '#person/' + pid, 'profile'); assert.match(await a.text(), /Sample Child/i); assert.deepEqual(a.errors, []); await a.ctx.close();
});
test('someone already on the roster is not added twice', async () => {
  const a = await t.open({ edit: db => { db['enquiries/q1'].childName = db['people/p13'].name.toLowerCase(); } }), n = db => Object.keys(db).filter(k => k.startsWith('people/')).length, was = n(await a.db());
  await openQ(a); await a.press('join'); await a.page.selectOption('#ejSq', '1'); await a.press('go'); await a.page.locator('.modal-wrap [data-err]', { hasText: 'already on the roster' }).waitFor(); assert.equal(n(await a.db()), was); await a.ctx.close();
});
test('Members Data already kept for the name is filled in, not overwritten or doubled', async () => {
  const a = await t.open({ edit: db => { db['register/rq'] = { englishName: 'Sample Child', section: 'Junior', school: 'Old School', parentPhone: '', badges: { x: { st: 'Basic' } } }; } });
  await openQ(a); await a.press('join'); await a.page.selectOption('#ejSq', '1'); await a.press('go'); await a.toast(/added/); const db = await a.db(), r = db['register/rq'];
  assert.deepEqual([r.school, r.parentPhone, r.section, r.badges.x.st], ['Old School', '012-345 6789', 'Pre-Junior', 'Basic']); assert.equal(Object.keys(db).filter(k => k.startsWith('register/') && db[k].englishName === 'Sample Child').length, 1); await a.ctx.close();
});
test('Add to roster needs both Enquiries and Roster', async () => {
  const acc = w => ({ read: ['enquiries', 'roster'], write: w, see: [], mark: [] }), who = { e: ['enquiries'], r: ['roster'], both: ['enquiries', 'roster'] };
  const a = await t.open({ edit: (db, x) => { Object.keys(x).forEach(k => { db['staff/j-' + k] = { username: k, name: 'J ' + k, duty: 'custom', active: true, access: x[k] }; }); }, editArg: Object.fromEntries(Object.entries(who).map(([k, w]) => [k, acc(w)])) });
  for (const k of Object.keys(who)) { await a.as('j-' + k); await openQ(a); assert.equal(await a.page.locator('[data-m="join"]').count(), k === 'both' ? 1 : 0, k); await a.page.reload(); await a.waitReady(); }
  await a.ctx.close();
});
