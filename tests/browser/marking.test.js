/* Taking attendance: what each button saves, and who may press it. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, until, SAT, LAST_SAT, LOOK } = require('../lib/app'), NEW = LOOK === 'new';
let t; before(async () => { t = await start(); }); after(() => t.stop());
const markOf = async (a, pid, d = SAT) => (((await a.db())['parades/' + d] || {}).marks || {})[pid];
const saved = (a, pid, s) => until(async () => ((await markOf(a, pid)) || { s: 'U' }).s === s, pid + ' saved as ' + s);

test('every mark button saves its own mark, who made it, and a line in Changes', async () => {
  const a = await t.open({ go: 'members' });
  for (const s of ['P', 'L', 'H', 'E', 'A']) {
    await a.mark('p13', s).click(); await saved(a, 'p13', s);
    await a.page.waitForSelector(`#view .row[data-pid="p13"] .mk[data-s="${s}"][aria-pressed="true"]`);
  }
  const db = await a.db(), rec = db['parades/' + SAT].marks.p13;
  assert.equal(rec.by, 'demo-owner'); assert.equal(rec.byName, 'Owner'); assert.ok(rec.at);
  const ch = Object.values(db).filter(x => x && x.pid === 'p13' && x.date === SAT && x.from !== undefined);
  assert.deepEqual(ch.map(x => x.from + '>' + x.to).sort(), ['E>A', 'H>E', 'L>H', 'P>L', 'U>P']);
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('pressing the same mark again clears it (the old look has an x as well)', async () => {
  const a = await t.open({ as: 'demo-sq1', go: 'members' });
  await a.mark('p13', 'P').click(); await saved(a, 'p13', 'P');
  await a.mark('p13', 'P').click(); await saved(a, 'p13', 'U');
  await a.mark('p13', 'A').click(); await saved(a, 'p13', 'A');
  await a.clear('p13'); await saved(a, 'p13', 'U');
  await a.ctx.close();
});

test('All Present only fills people still unmarked, and Revoke All clears the group', async () => {
  const a = await t.open({ as: 'demo-sq1', go: 'members' });
  await a.mark('p13', 'A').click(); await saved(a, 'p13', 'A');
  await a.act('bulk', '[data-g="sq1"][data-s="P"]').click(); await saved(a, 'p12', 'P');
  let m = (await a.db())['parades/' + SAT].marks;
  assert.equal(m.p13.s, 'A', 'an Absent already given stays');
  assert.equal(Object.keys(m).length, 13);
  assert.equal(Object.values(m).filter(x => x.s === 'P').length, 12);
  await a.clearAll('sq1'); await saved(a, 'p12', 'U');
  m = (await a.db())['parades/' + SAT].marks;
  assert.ok(Object.values(m).every(x => x.s === 'U'));
  await a.ctx.close();
});

test('a squad leader sees and marks only their own squad, without a Leave button', async () => {
  const a = await t.open({ as: 'demo-sq2', go: 'members' });
  const ids = await a.page.$$eval('#view .row[data-pid]', r => r.map(x => x.dataset.pid)), db = await a.db();
  assert.equal(ids.length, 13); assert.ok(ids.every(id => db['people/' + id].squad === 2));
  assert.equal(await a.page.locator('#view .mk[data-s="E"]').count(), 0);
  await a.ctx.close();
});

test('the Parade Commander marks officers and primers, not squads', async () => {
  const a = await t.open({ as: 'demo-pc', go: 'desk' });
  const ids = []; for (const g of ['primers', 'officers', 'helper']) { if (NEW) await a.group(g); ids.push(...await shown(a)); }
  assert.equal(new Set(ids).size, 11); if (NEW) { assert.equal(ids.length, 11); await a.group('officers'); }
  await a.mark('p1', 'P').click(); await saved(a, 'p1', 'P');
  assert.ok(!(await a.nav()).includes('members'));
  await a.ctx.close();
});

test('a Leave mark cannot be changed by a squad leader, one by one or with the bulk buttons', async () => {
  const a = await t.open({ go: 'members' });
  await a.mark('p13', 'E').click(); await saved(a, 'p13', 'E');
  await a.as('demo-sq1'); await a.go('members');
  const mks = await a.page.locator('#view .row[data-pid="p13"] .mk').all(); assert.equal(mks.length, 5); for (const b of mks) assert.equal(await b.isDisabled(), true, 'locked');
  await a.act('bulk', '[data-s="P"]').click(); await saved(a, 'p12', 'P'); assert.equal((await markOf(a, 'p13')).s, 'E');
  await a.clearAll('sq1'); await saved(a, 'p12', 'U'); assert.equal((await markOf(a, 'p13')).s, 'E');
  await a.ctx.close();
});

test('parade off: nobody can mark that date, and cancelling it opens it again', async () => {
  const a = await t.open({ go: 'command' });
  if (NEW) await a.page.click('.td-off summary');
  await a.page.fill('#offReason', 'Public holiday'); await a.act('setOff').click();
  await until(async () => ((await a.db())['parades/' + SAT] || {}).status === 'off', 'parade off saved');
  await a.go('members');
  assert.equal(await a.mark('p13', 'P').isDisabled(), true); assert.match(await a.text(), /Parade off: Public holiday/);
  await a.go('command'); await a.act('cancelOff').click();
  await until(async () => (await a.db())['parades/' + SAT].status === 'open', 'parade on again');
  await a.go('members'); assert.equal(await a.mark('p13', 'P').isDisabled(), false);
  await a.ctx.close();
});

test('the attendance rate counts P 1, Late 0.8, Half-day 0.5, Leave 0.2, Absent 0', async () => {
  const a = await t.open({ edit: (db, d) => {
    Object.keys(db).filter(k => k.startsWith('parades/')).forEach(k => delete db[k]);
    ['P', 'L', 'H', 'E', 'A'].forEach((s, i) => { db['parades/2026-11-' + String(7 + i).padStart(2, '0')] = { status: 'dismissed', marks: { p13: { s, at: '', by: 'x', byName: 'X' } } }; });
  } });
  await a.go('person/p13');
  assert.match(await a.text(), /50%/);          /* (1 + .8 + .5 + .2 + 0) / 5 */
  await a.ctx.close();
});

test('last week stays as it was when today is marked', async () => {
  const a = await t.open({ go: 'members' }), was = (await a.db())['parades/' + LAST_SAT];
  await a.mark('p13', 'P').click(); await saved(a, 'p13', 'P');
  assert.deepEqual((await a.db())['parades/' + LAST_SAT], was);
  await a.ctx.close();
});

const shown = a => a.page.$$eval('#view .row[data-pid]', r => r.map(x => x.dataset.pid));
const find = async (a, q) => { await a.page.fill('#mkQ', q); };
test('the search finds anyone from either page, and marks only that person', async () => {
  const a = await t.open({ go: 'members' }), db = await a.db(), name = p => db['people/' + p].name;
  await a.group('sq4'); await find(a, name('p13').slice(0, 9).toLowerCase());   /* a Squad 1 name, with Squad 4 open */
  assert.deepEqual(await shown(a), ['p13']); assert.match(await a.text('#mkOut h2'), /Squad 1/);
  assert.equal(await a.page.locator('#view [data-act="bulk"],#view [data-act="revoke"]').count(), 0, 'nothing here marks a whole squad');
  await a.mark('p13', 'L').click(); await saved(a, 'p13', 'L'); await a.page.waitForSelector('#view .row[data-pid="p13"] .mk[data-s="L"][aria-pressed="true"]');
  assert.deepEqual(Object.keys((await a.db())['parades/' + SAT].marks).filter(k => k !== 'p13'), []); if (NEW) assert.equal(await a.text('#view .td-ring b'), '1'); else assert.match(await a.text('#view .ph .sub'), /^1\/53 on parade/);
  assert.equal(await a.page.inputValue('#mkQ'), name('p13').slice(0, 9).toLowerCase(), 'the search stays');
  await a.page.click('#mkQ'); await a.page.keyboard.type(name('p1').split(' ').slice(-1)[0]);           /* typing replaces the last name; p1 is an officer */
  assert.ok((await shown(a)).includes('p1')); await a.mark('p1', 'P').click(); await saved(a, 'p1', 'P');
  await find(a, 'zzzz'); assert.match(await a.text('#mkOut'), /No names match “zzzz”/);
  await find(a, ''); assert.equal((await shown(a)).length, 14, 'back to the squad that was open');
  await find(a, 'a'); await a.go('desk'); assert.equal(await a.page.inputValue('#mkQ'), ''); assert.equal((await shown(a)).length, NEW ? 6 : 11);
  await find(a, name('p13')); assert.deepEqual(await shown(a), ['p13']); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the search keeps the cursor while marks arrive, and while the same box is still in use', async () => {
  const a = await t.open({ phone: true, go: 'members' }); await a.page.tap('#mkQ'); await a.page.keyboard.type('hannah');
  /* on an iPhone, tapping a button leaves the cursor in the search box */
  await a.page.$eval('#view .row[data-pid="p13"] .mk[data-s="P"]', b => b.click());
  await a.page.waitForSelector('#view .row[data-pid="p13"] .mk[data-s="P"][aria-pressed="true"]'); await saved(a, 'p13', 'P');
  assert.equal(await a.page.evaluate(() => document.activeElement.id), 'mkQ'); await a.page.keyboard.type(' siow'); assert.equal(await a.page.inputValue('#mkQ'), 'hannah siow'); assert.deepEqual(await shown(a), ['p13']);
  assert.deepEqual(await a.sticksOut(), []); await a.page.keyboard.press('Enter'); assert.notEqual(await a.page.evaluate(() => document.activeElement.id), 'mkQ');
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('on a phone the names found show above the keyboard, and the page does not jump after a mark', async () => {
  for (const phone of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    const a = await t.open({ phone, go: 'members' }), top = sel => a.page.$eval(sel, e => e.getBoundingClientRect().top), bar = await a.page.$eval('.mtop', e => e.getBoundingClientRect().bottom);
    await a.page.tap('#mkQ'); await a.page.keyboard.type('hannah siow');
    const y = await top('#mkQ'), b = await a.page.$eval('#view .row[data-pid="p13"] .mk[data-s="A"]', e => e.getBoundingClientRect().bottom);
    assert.ok(y >= bar && y < bar + 30, 'the box is right under the top bar: ' + y); assert.ok(b < phone.height * 0.56, 'the buttons are above the keyboard: ' + b);
    await a.mark('p13', 'A').tap(); await a.page.waitForSelector('#view .row[data-pid="p13"] .mk[data-s="A"][aria-pressed="true"]'); await saved(a, 'p13', 'A');
    assert.ok(Math.abs(await top('#mkQ') - y) < 3, 'the page stays where it was'); assert.deepEqual(await a.sticksOut(), []); assert.deepEqual(a.errors, []); await a.ctx.close();
  }
});

test('the search is for logins that run parades: Owner and Admin, not squad leaders or the commander', async () => {
  for (const [who, page, n] of [['demo-admin', 'members', 1], ['demo-admin', 'desk', 1], ['demo-sq1', 'members', 0], ['demo-pc', 'desk', 0]]) {
    const a = await t.open({ as: who, go: page }); assert.equal(await a.page.locator('#mkQ').count(), n, who + ' on ' + page); await a.ctx.close();
  }
});

test('Command counts Half-day as on parade in Formation too, the same as the total above it', async () => {
  const a = await t.open({ edit: (db, d) => { const m = {}; Object.keys(db).filter(k => k.startsWith('people/') && db[k].squad === 1 && db[k].active !== false).forEach((k, i) => { m[k.slice(7)] = { s: i < 3 ? 'H' : i < 5 ? 'L' : 'P' }; }); db['parades/' + d] = { status: 'open', marks: m }; }, editArg: SAT, go: 'command' });
  if (NEW) { assert.match((await a.text('#view .td-ring')).replace(/\s+/g, ' '), /13 ?of 64/); assert.match((await a.text('#view .td-g[data-g="sq1"]')).replace(/\s+/g, ' '), /Squad 1 ?13 ?\/13/); assert.equal(await a.text('#view .rg-s'), 'All marked, 13 here'); }
  else { assert.match((await a.text('#view .kpis > :nth-child(2)')).replace(/\s+/g, ' '), /13 ?\/64/); assert.match((await a.text('#view .bars li:nth-child(4)')).replace(/\s+/g, ' '), /Squad 1 ?13\/13/); }
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

/* ---------- a note on a mark ---------- */
const memo = async (a, pid) => ((await markOf(a, pid)) || {}).memo;
const write = async (a, pid, t) => { await a.act('mkNote', `[data-p="${pid}"]`).click(); await a.page.fill('#mknT', t); await a.press('go'); await a.page.waitForSelector('.modal-wrap', { state: 'detached' }); };
test('a note: saved with the mark, kept when the mark changes, gone when it is cleared, and every step is in Changes', async () => {
  const a = await t.open({ as: 'demo-sq1', go: 'members' }), row = '#view .row[data-pid="p13"]', T = 'Came at 2.30, <b>bus</b> was "late"';
  assert.equal(await a.page.locator('[data-act="mkNote"]').count(), 0, 'no note without a mark');
  await a.mark('p13', 'L').click(); await saved(a, 'p13', 'L'); await write(a, 'p13', '  Came at 2.30,\n<b>bus</b>  was "late" '); await until(async () => await memo(a, 'p13') === T, 'note saved');
  assert.equal(await a.text(row + (NEW ? ' .mk-note' : ' .mk-note span')), T); assert.equal(await a.page.locator(row + ' .mk-note b').count(), 0, 'shown as plain text');
  await a.mark('p13', 'H').click(); await saved(a, 'p13', 'H'); assert.equal(await memo(a, 'p13'), T, 'kept when the mark changes');
  await a.act('mkNote', '[data-p="p13"]').click(); assert.equal(await a.page.inputValue('#mknT'), T); await a.press('del'); await until(async () => await memo(a, 'p13') === undefined, 'removed'); assert.equal((await markOf(a, 'p13')).s, 'H');
  await write(a, 'p13', 'Left early'); await a.clear('p13'); await saved(a, 'p13', 'U'); assert.equal(await memo(a, 'p13'), undefined, 'cleared with the mark');
  await a.mark('p13', 'P').click(); await saved(a, 'p13', 'P'); assert.equal(await a.page.locator(row + ' .mk-note').count(), 0);
  const ch = Object.values(await a.db()).filter(x => x && x.pid === 'p13' && x.date === SAT && x.from !== undefined).sort((x, y) => x.at < y.at ? -1 : 1);
  assert.deepEqual(ch.filter(x => x.note !== undefined).map(x => [x.from, x.to, x.note, x.by]).sort((x, y) => x[2] < y[2] ? -1 : 1), [['H', 'H', '', 'demo-sq1'], ['L', 'L', T, 'demo-sq1'], ['H', 'H', 'Left early', 'demo-sq1']].sort((x, y) => x[2] < y[2] ? -1 : 1));
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('a note shows in Report, Changes and the member’s profile, and the member’s own copy never has it', async () => {
  const N = 'Parent called at 1.15, fever', a = await t.open({ go: 'members' }); await a.mark('p13', 'A').click(); await saved(a, 'p13', 'A'); await write(a, 'p13', N);
  await a.go('report'); assert.match(await a.text('.stk-roll tr:has(.r-note)'), /HANNAH SIOW[\s\S]*Parent called at 1\.15, fever/);
  await a.go('changes'); assert.match((await a.text('#chList tr')).replace(/\s+/g, ' '), /Absent Note: Parent called at 1\.15, fever/); assert.doesNotMatch(await a.text('#chList tr'), /→/); assert.match(await a.text('#chList tr:nth-child(2)'), /→/);
  await a.go('person/p13'); assert.match(await a.text('.pf-notes'), /Parent called at 1\.15, fever\s+Saturday, 19\/12\/2026/); await a.act('pfAll').click(); assert.equal(await a.text('.pf-nt'), N);
  await a.page.clock.runFor(8000); const db = await a.db(); assert.ok(!JSON.stringify(Object.keys(db).filter(k => /^member/.test(k)).map(k => db[k])).includes('fever'), 'not in what members can read');
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('only a login that may change the mark can write its note', async () => {
  const seed = (db, d) => { db['parades/' + d] = { status: 'open', marks: { p13: { s: 'A', memo: 'Called', byName: 'Owner', at: '2026-12-19T06:00:00Z' }, p14: { s: 'E', memo: 'Family trip', byName: 'Owner', at: '2026-12-19T06:00:00Z' }, p15: { s: 'P', byName: 'Owner', at: '2026-12-19T06:00:00Z' } }, held: { p14: true } }; };
  const see = async (as, at) => { const a = await t.open({ as, at, edit: seed, editArg: SAT, go: 'members' }); const r = {}; for (const p of ['p13', 'p14', 'p15']) r[p] = await a.page.$eval(`#view .row[data-pid="${p}"]`, e => [(e.querySelector('.mk-note') || {}).textContent || '', e.querySelectorAll('[data-act="mkNote"]').length]); assert.deepEqual(a.errors, []); await a.ctx.close(); return r; };
  const sat = h => new Date(SAT + 'T' + h + ':00+08:00');
  assert.deepEqual(await see('demo-sq1'), { p13: ['Called', 1], p14: ['Family trip', 0], p15: ['', 1] }, 'their own squad, not Leave');
  assert.deepEqual(await see('demo-sq1', sat('17:30')), { p13: ['Called', 0], p14: ['Family trip', 0], p15: ['', 0] }, 'after 5 pm they can read but not write');
  assert.deepEqual(await see('demo-admin', sat('17:30')), { p13: ['Called', 1], p14: ['Family trip', 1], p15: ['', 1] });
});

test('a note that is open while the mark is cleared elsewhere is not saved', async () => {
  const a = await t.open({ go: 'members' }); await a.mark('p13', 'P').click(); await saved(a, 'p13', 'P'); await a.act('mkNote', '[data-p="p13"]').click(); await a.page.fill('#mknT', 'x');
  await a.page.$eval('#view .row[data-pid="p13"] .mk[data-s="' + (NEW ? 'P' : 'U') + '"]', b => b.click()); await saved(a, 'p13', 'U'); await a.press('go'); assert.match(await a.text('.modal-wrap [data-err]'), /can’t be changed now/); assert.equal(await memo(a, 'p13'), undefined); await a.ctx.close();
});
test('a mark with no saved time shows who marked it, without a stray dot', async () => {
  const a = await t.open({ edit: (db, d) => { db['parades/' + d] = { status: 'open', marks: { p13: { s: 'P', byName: 'Owner' } } }; }, editArg: SAT, go: 'members' });
  if (NEW) { await a.act('n2rec', '[data-p="p13"]').click(); assert.deepEqual(await a.page.$$eval('.rc .kv2:first-of-type li', l => l.map(e => e.textContent)), ['Marked byOwner']); return a.ctx.close(); }
  const x = (await a.page.locator('.row[data-pid="p13"] .who').textContent()).replace(/\s+/g, ' '); assert.match(x, /Owner · Add note/); assert.doesNotMatch(x, /· ·/); await a.ctx.close();
});
