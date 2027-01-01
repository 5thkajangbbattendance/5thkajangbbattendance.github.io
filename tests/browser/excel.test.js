/* Excel for many parades: the file is really made, opened again and compared with what Parade HQ shows. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
const { start, SAT, LAST_SAT, NEXT_SAT } = require('../lib/app'), X = require('xlsx');
const TOOL = path.resolve(__dirname, '../node_modules/xlsx/dist/xlsx.full.min.js'), sdk = u => /xlsx\.full\.min\.js/.test(u) && TOOL;
let t; before(async () => { t = await start(); }); after(() => t.stop());

/* p13 P,L,A and a note; p14 on leave; one day off; leave already given for next week; p20 has left; p21 left and was never marked */
const seed = (db, [d, last, next]) => {
  Object.keys(db).filter(k => k.startsWith('parades/')).forEach(k => delete db[k]);
  const all = s => Object.fromEntries(Object.keys(db).filter(k => k.startsWith('people/')).map(k => k.slice(7)).filter(p => p !== 'p21').map(p => [p, { s, byName: 'Owner', at: '2026-12-12T06:00:00Z' }]));
  db['parades/2025-12-20'] = { status: 'open', marks: all('H') }; db['parades/2026-01-10'] = { status: 'open', marks: Object.assign(all('P'), { p14: { s: 'E' } }) };
  db['parades/2026-11-28'] = { status: 'off', reason: 'Public holiday' }; db['parades/' + last] = { status: 'open', marks: Object.assign(all('P'), { p13: { s: 'L', memo: 'Came at 2.30, bus & <late>' } }) };
  db['parades/' + d] = { status: 'open', marks: { p13: { s: 'A' } } }; db['parades/' + next] = { status: 'open', marks: { p13: { s: 'E' } } };
  db['people/p20'].active = false; db['people/p21'].active = false;
};
const open = o => t.open(Object.assign({ sdk, edit: seed, editArg: [SAT, LAST_SAT, NEXT_SAT], go: 'report' }, o));
async function file(a) { const [f] = await Promise.all([a.page.waitForEvent('download'), a.press('go')]); return { name: f.suggestedFilename(), raw: fs.readFileSync(await f.path()) }; }
const rows = (wb, n) => X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null }), serial = d => Date.parse(d + 'T00:00:00Z') / 864e5 + 25569;

test('one year: every person by every parade, with the same rates as Member profiles', async () => {
  const a = await open(); await a.act('excelMany').click(); assert.match(await a.text('#xmN'), /^3 parades · 63 people$/); assert.equal(await a.page.getAttribute('[data-xmy="2026"]', 'aria-pressed'), 'true');
  const f = await file(a), wb = X.read(f.raw), db = await a.db(); assert.equal(f.name, 'attendance_10-01-2026_to_19-12-2026.xlsx'); assert.deepEqual(wb.SheetNames, ['Attendance', 'Parades', 'Groups', 'Notes']);
  const r = rows(wb, 'Attendance'), h = r.findIndex(x => x[0] === 'Name'), name = p => db['people/' + p].name.replace(/^\S+\.\s/, '').toUpperCase(), of = p => r.find(x => String(x[0]).replace(' (left)', '') === name(p));
  assert.deepEqual(r[h], ['Name', 'Rank', 'Group', serial('2026-01-10'), serial(LAST_SAT), serial(SAT), 'P', 'LT', 'H', 'L', 'A', 'Attended', 'Marked', 'Rate %']);
  assert.deepEqual(of('p13').slice(2), ['Squad 1', 'P', 'LT', 'A', 1, 1, 0, 0, 1, 2, 3, 60]); assert.deepEqual(of('p14').slice(3), ['L', 'P', null, 1, 0, 0, 1, 0, 1, 2, 60]);
  assert.match(of('p20')[0], / \(left\)$/); assert.equal(of('p21'), undefined); assert.equal(r.length, h + 1 + 63 + 3);
  const foot = k => r.find(x => x[0] === k).slice(3, 6); assert.deepEqual(foot('Attended'), [62, 63, 0]); assert.deepEqual(foot('Marked'), [63, 63, 1]); assert.deepEqual(foot('Rate %'), [98.7, 99.7, 0]);
  const p = rows(wb, 'Parades'); assert.deepEqual(p.slice(1, 5).map(x => [x[0], x[7], x[8], x[10]]), [[serial('2026-01-10'), 62, 63, null], [serial('2026-11-28'), null, null, 'No parade: Public holiday'], [serial(LAST_SAT), 63, 63, null], [serial(SAT), 0, 1, null]]);
  const g = rows(wb, 'Groups'), sum = k => g.slice(1, -1).reduce((n, x) => n + x[k], 0); for (const k of [1, 2, 3, 4, 5, 6, 7, 8]) assert.equal(sum(k), g.at(-1)[k]); assert.equal(g.at(-1)[1], 63); assert.deepEqual(p.at(-1).slice(2, 10), g.at(-1).slice(2));
  assert.deepEqual(rows(wb, 'Notes').slice(1), [[serial(LAST_SAT), name('p13'), 'Squad 1', 'Late', 'Came at 2.30, bus & <late>']]);
  for (const [who, rate] of [['p13', '60%'], ['p14', '60%']]) { await a.go('person/' + who); assert.equal(await a.text('.pf-att-rate'), rate); }
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the file keeps the names in view, colours the marks, and is sound inside', async () => {
  const a = await open(); await a.act('excelMany').click(); const f = await file(a), z = X.CFB.read(f.raw, { type: 'buffer' }), txt = p => Buffer.from(X.CFB.find(z, p).content).toString('utf8'), s1 = txt('/xl/worksheets/sheet1.xml'), st = txt('/xl/styles.xml');
  assert.match(s1, /<pane xSplit="1" ySplit="6" topLeftCell="B7" activePane="bottomRight" state="frozen"\/>/); assert.match(s1, /<conditionalFormatting sqref="D7:F69">(<cfRule type="cellIs"[^>]*><formula>"(P|LT|H|L|A)"<\/formula><\/cfRule>){5}/);
  /* every style used exists, and the parts come in the order Excel insists on */
  const used = Math.max(...[...s1.matchAll(/ s="(\d+)"/g)].map(m => +m[1])), n = +/<cellXfs count="(\d+)"/.exec(st)[1]; assert.ok(used < n); assert.equal(st.match(/<cellXfs[\s\S]*<\/cellXfs>/)[0].match(/<xf /g).length, n); assert.equal(st.match(/<font>/g).length, 4 + 5); assert.match(st, /<dxfs count="5">/);
  const order = ['<sheetPr', '<dimension', '<sheetViews', '<cols', '<sheetData', '<autoFilter', '<conditionalFormatting', '<pageMargins', '<pageSetup', '<ignoredErrors'].map(x => s1.indexOf(x)); assert.ok(order.every((x, i) => x > 0 && (!i || x > order[i - 1])), order.join());
  await a.ctx.close();
});

test('choosing dates and who: two years, one squad, and nothing to download', async () => {
  const a = await open({ phone: true }), p = a.page, set = async (id, v) => { await p.$eval('#' + id, (e, x) => { e.value = x; e.dispatchEvent(new Event('change', { bubbles: true })); }, v); }, off = () => p.isDisabled('.modal-wrap [data-m="go"]');
  await a.act('excelMany').click(); assert.deepEqual(await p.$$eval('[data-xmy]', b => b.map(x => x.textContent)), ['2026', '2025']); assert.deepEqual(await a.sticksOut(), []);
  await set('xmF', '2026-12-31'); assert.match(await a.text('#xmN'), /From must be on or before To/); assert.ok(await off()); await set('xmF', '2026-02-01'); await set('xmT', '2026-03-01'); assert.match(await a.text('#xmN'), /No parades between/); assert.ok(await off());
  await set('xmF', '2025-12-01'); await set('xmT', NEXT_SAT); await p.selectOption('#xmG', 'sq1'); assert.equal(await a.text('#xmN'), '4 parades · 12 people'); assert.ok(!await off());
  const f = await file(a), wb = X.read(f.raw), r = rows(wb, 'Attendance'); assert.equal(f.name, 'attendance_20-12-2025_to_19-12-2026.xlsx'); assert.match(r[1][0], /20\/12\/2025 to 19\/12\/2026 · Squad 1$/); assert.ok(r.slice(6, -3).every(x => x[2] === 'Squad 1'));
  assert.deepEqual(rows(wb, 'Groups').map(x => x[0]), ['Group', 'Squad 1', 'Total']); await a.act('excelMany').click(); await p.click('[data-xmy="2025"]'); assert.equal(await p.inputValue('#xmT'), '2025-12-31'); assert.match(await a.text('#xmN'), /^1 parade · /);
  /* left open for a week: "2026" still ends today */
  await p.click('[data-xmy="2026"]'); await a.press('no'); await p.clock.setFixedTime(new Date('2026-12-26T14:00:00+08:00')); await a.act('excelMany').click(); assert.equal(await p.inputValue('#xmT'), NEXT_SAT); assert.equal(await p.getAttribute('[data-xmy="2026"]', 'aria-pressed'), 'true');
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the report for one parade has the notes, and no connection gives a message instead of a broken file', async () => {
  const a = await open(); await a.page.evaluate(d => { const i = document.querySelector('#dateIn'); i.value = d; i.dispatchEvent(new Event('change', { bubbles: true })); }, LAST_SAT);
  const [f] = await Promise.all([a.page.waitForEvent('download'), a.act('excel').click()]), r = rows(X.readFile(await f.path()), 'Nominal roll'); assert.equal(r[0][7], 'Note'); assert.equal(r.filter(x => x[7]).length, 2); assert.ok(r.some(x => x[7] === 'Came at 2.30, bus & <late>')); await a.ctx.close();
  const b = await open({ sdk: null }); await b.act('excelMany').click(); await b.press('go'); await b.page.waitForSelector('.modal-wrap [data-err]:not([hidden])'); assert.match(await b.text('.modal-wrap [data-err]'), /Could not load the Excel tool/); await b.ctx.close();
});
