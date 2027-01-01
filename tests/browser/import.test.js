/* Import attendance (Owner): a made-up yearly Excel file, laid out like the company's, goes in and every mark is checked. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { start, until } = require('../lib/app'), X = require('xlsx');
const TOOL = path.resolve(__dirname, '../node_modules/xlsx/dist/xlsx.full.min.js'), sdk = u => /xlsx\.full\.min\.js/.test(u) && TOOL, DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'import-'));
let t; before(async () => { t = await start(); }); after(async () => { await t.stop(); fs.rmSync(DIR, { recursive: true }); });

const MON = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const sats = (a, b) => { const l = []; for (let d = Date.parse(a); d <= Date.parse(b); d += 864e5) if (new Date(d).getUTCDay() === 6) l.push(new Date(d).toISOString().slice(0, 10)); return l; };
/* one tab: who = [[number, name, section, {date: letter}], ...]; top = rows above the months, as in the company's 1H */
function tab(days, who, top) {
  const head = [null, null, null, null], sub = [null, null, null, null]; let m = ''; days.forEach(d => { const k = MON[+d.slice(5, 7) - 1]; head.push(k === m ? null : k); m = k; sub.push(+d.slice(8)); });
  const rules = [['Attendance Rules:'], [null, null, 'Meaning', 'Point'], [null, 'P', 'Present', 1], [null, 'LT', 'Late', 0.8], [null, 'A', 'Absent', 0], []];
  return [...(top ? [[null, '5th Sample Company Attendance Report'], [], ...rules] : []), head, [...sub, 30, '%'] /* 30 parades: a number that could be a day too */, [null, 'Squad 1'], ...who.map(w => [null, w[0], w[1], w[2], ...days.map(d => w[3][d] || null), 11.6, 0.9]), [], [null, null, 'Actual Attendance (P, LT, H)', null, ...days.map(() => 2)], [null, null, 'SUMMARY'], [null, null, 'Number of Parades', null, 13], ...(top ? [] : rules)];
}
const H1 = sats('2026-01-01', '2026-06-30'), H2 = sats('2026-07-01', '2026-12-31');
function book(name, tabs) { const wb = X.utils.book_new(); Object.entries(tabs).forEach(([n, r]) => X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(r), n)); const f = path.join(DIR, name); X.writeFile(wb, f); return f; }
const REPORT = [['Attendance Report for 2026', '1H', '2H', 'Total Attendance Score'], ['Senior Section'], ['ADA LIM', 2, 2, 4], ['Remarks:']];
const ADA = { '2026-03-07': 'P', '2026-03-14': 'LT' }, BEN = { '2026-03-07': 'A', '2026-03-14': 'h ' }, CAL = { '2026-03-07': 'L' };
const normal = () => book('2026_Attendance_Record_and_Summary.xlsx', { '1H': tab(H1, [[1, 'ADA LIM', 'SNR', ADA], [2, 'BEN  TAN ', 'JNR', BEN], [3, 'CAL ONG', 'P-JNR', CAL]], true),
  '2H': tab(H2, [[1, 'ADA LIM', 'SNR', { '2026-07-04': 'P', '2026-08-29': 'L' }], [2, 'BEN TAN', 'JNR', { '2026-07-04': 'L', '2026-10-03': 'N/A' }], [3, 'CAL ONG', 'JNR', { '2026-07-04': 'A' }], [4, 'DEE', 'P-JNR', { '2026-07-04': 'P' }]]), REPORT });
/* Parade HQ: Ada, Ben, Cal (left) and "Dee Wong", with no marks at all */
const seed = (db, more) => { Object.keys(db).filter(k => /^(parades|changes|people|register)\//.test(k)).forEach(k => delete db[k]);
  [['a', 'Ada Lim'], ['b', 'Cpl. Ben Tan'], ['c', 'Cal Ong'], ['d', 'Dee Wong'], ['e', 'Eve Chan']].forEach(([id, name], i) => { db['people/' + id] = { name, section: 'members', rank: 'Private', squad: 1, division: 'sr', active: id !== 'c', order: i }; }); Object.assign(db, more); };
const open = (more, o) => t.open(Object.assign({ sdk, edit: seed, editArg: more || {}, go: 'set' }, o));
const pick = async (a, f) => { if (!await a.page.locator('.modal-wrap').count()) await a.act('atImport').click(); await a.page.setInputFiles('#atFile', f); await a.page.waitForFunction(() => { const b = document.querySelector('#atBox'); return b && b.textContent && !/^Reading/.test(b.textContent); }); };
const marks = async a => { const db = await a.db(), o = {}; Object.keys(db).filter(k => k.startsWith('parades/')).sort().forEach(k => Object.keys(db[k].marks || {}).sort().forEach(p => { const s = db[k].marks[p].s; if (s && s !== 'U') o[k.slice(13) + ' ' + p] = s; })); return o; };
const go = a => a.page.locator('.modal-wrap [data-m="go"]');
const ALL = { '03-07 a': 'P', '03-07 b': 'A', '03-07 c': 'E', '03-14 a': 'L', '03-14 b': 'H', '07-04 a': 'P', '07-04 b': 'E', '07-04 c': 'A', '07-04 d': 'P' };

test('the whole file goes in, only the marks, and Undo takes them out again', async () => {
  const a = await open({}, { phone: true }), was = await a.db(); await pick(a, normal());
  assert.equal(await a.text('#atN'), '2026 · 3 parades · 4 members'); assert.match(await a.text('#atM'), /^Only Leave on 29 Aug, so no parade\. Left out\.$/); assert.equal(await go(a).innerText(), 'Import 9 marks'); assert.equal(await a.page.isVisible('#atD'), false); assert.equal(await a.page.locator('#atBox .notice:visible').count(), 0);
  /* DEE is not written in full in the file: one clear match, shown to check */
  assert.deepEqual(await a.page.$$eval('.at-who select', s => s.map(x => x.value)), ['d']); assert.deepEqual(await a.sticksOut(), []); assert.deepEqual(await marks(a), {});
  await go(a).click(); await a.page.waitForSelector('.smh-card'); assert.deepEqual(await marks(a), ALL); const db = await a.db(), other = d => Object.fromEntries(Object.entries(d).filter(([k]) => !/^(parades|activity)\//.test(k))); assert.deepEqual(other(db), other(was)); assert.equal(Object.keys(db).filter(k => k.startsWith('changes/')).length, 0);
  assert.ok(Object.values(db).some(x => x.items && x.items[0].what === 'Attendance 2026 from Excel')); const m = db['parades/2026-03-07'].marks.a; assert.equal(m.byName, db['parades/2026-03-07'].marks.b.byName); assert.ok(!('memo' in m));
  /* the batch can be undone, but not turned into one mark by accident */
  assert.match(await a.text('.smh-card'), /Import from Excel[\s\S]*4 people · 3 parades[\s\S]*Attendance 2026 from Excel/); assert.equal(await a.page.locator('.smh-card [data-act="smhTo"]').count(), 0); assert.deepEqual(await a.sticksOut(), []);
  await a.act('smhDel').click(); await a.press('yes'); await until(async () => !Object.keys(await marks(a)).length, 'undone'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('marks that are different: kept unless the Owner says otherwise, and Undo brings the old ones back', async () => {
  const more = { 'parades/2026-03-07': { status: 'dismissed', marks: { a: { s: 'P', memo: 'On time' }, b: { s: 'P' } } }, 'parades/2026-07-04': { status: 'off', reason: 'Camp' }, 'parades/2026-12-05': { status: 'dismissed', marks: { a: { s: 'P' } } } };
  const a = await open(more, { phone: { width: 320, height: 568 } }); await pick(a, normal()); assert.equal(await a.text('#atDn'), '1 mark is different in Parade HQ'); assert.equal(await go(a).innerText(), 'Import 3 marks');
  const say = await a.text('#atM'); assert.match(say, /No parade in Parade HQ on 4 Jul\. Left out\./); assert.match(say, /Parade HQ also has marks on 5 Dec\. They stay\./); assert.match(say, /1 already the same in Parade HQ\./);
  await a.page.click('#atDs'); assert.match((await a.text('#atDl')).replace(/\s+/g, ' '), /Ben Tan 07\/03\/2026 P Present A Absent/); assert.deepEqual(await a.sticksOut(), []); assert.ok(await a.page.$eval('#atDl li > span', e => e.getBoundingClientRect().width) > 125, 'the name has room');
  await a.page.selectOption('#atU', 'file'); assert.equal(await go(a).innerText(), 'Import 4 marks'); await a.page.selectOption('#atU', 'keep'); await go(a).click(); await a.page.waitForSelector('.smh-card'); const kept = { '03-07 a': 'P', '03-07 b': 'P', '03-07 c': 'E', '03-14 a': 'L', '03-14 b': 'H', '12-05 a': 'P' }; assert.deepEqual(await marks(a), kept);
  /* again with the file's marks: only the different one is left to import, and it is written in Changes */
  await a.act('smTab', '[data-v="set"]').click(); await pick(a, normal()); await a.page.selectOption('#atU', 'file'); assert.equal(await go(a).innerText(), 'Import 1 mark'); await go(a).click(); await until(async () => (await marks(a))['03-07 b'] === 'A', 'changed');
  const db = await a.db(); assert.deepEqual(Object.values(db).filter(x => x.from && x.to).map(x => [x.pid, x.from, x.to]), [['b', 'P', 'A']]); assert.equal(db['parades/2026-03-07'].marks.a.memo, 'On time'); assert.equal(db['parades/2026-07-04'].status, 'off');
  await a.act('smhDel').first().click(); await a.press('yes'); await until(async () => (await marks(a))['03-07 b'] === 'P', 'back'); assert.deepEqual(await marks(a), kept); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('names that do not match: skip or choose, and never two names for one person', async () => {
  const f = book('2026 names.xlsx', { '1H': tab(H1, [[1, 'ADA LIM', 'SNR', ADA], [2, 'SOMEBODY ELSE', 'JNR', BEN], [3, 'CHAN EVE', 'JNR', { '2026-03-07': 'P', '2026-03-14': 'X' }]]) });
  const a = await open({ 'people/f': { name: 'Ada Lim', section: 'members', squad: 2, active: false } }), p = a.page; await pick(a, f);
  /* two people called Ada Lim: the Owner chooses. Eve's names are the other way round: one clear match. */
  const sel = () => p.$$eval('.at-who .field', l => l.map(x => x.querySelector('span').textContent + '=' + x.querySelector('select').value)); assert.deepEqual(await sel(), ['ADA LIM=', 'SOMEBODY ELSE=', 'CHAN EVE=e']);
  assert.equal(await a.text('#atN'), '2026 · 2 parades · 1 member (2 skipped)'); assert.equal(await go(a).innerText(), 'Import 1 mark'); assert.match(await a.text('#atBox .notice'), /1 mark could not be read[\s\S]*CHAN EVE, 14\/03\/2026: “X”/);
  await p.selectOption('.at-who select >> nth=0', 'a'); await p.selectOption('.at-who select >> nth=1', 'a'); assert.ok(await go(a).isDisabled()); assert.match(await a.text('#atE'), /Two names in the file are set to Ada Lim/);
  await p.selectOption('.at-who select >> nth=1', ''); assert.equal(await p.isVisible('#atE'), false); await go(a).click(); await p.waitForSelector('.smh-card'); assert.deepEqual(await marks(a), { '03-07 a': 'P', '03-07 e': 'P', '03-14 a': 'L' }); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('wrong files are refused with a clear message, and only the Owner has the button', async () => {
  const a = await open(), p = a.page, one = [[1, 'ADA LIM', 'SNR', ADA]], says = async (f, re) => { await pick(a, f); assert.match(await a.text('#atBox'), re); assert.equal(await go(a).isVisible(), false); };
  await says(book('Attendance.xlsx', { '1H': tab(H1, one) }), /The year is not in the file name/); await says(book('2025 Attendance.xlsx', { '1H': tab(H1, one) }), /not Saturdays in 2025/); await says(book('Attendance 2025 to 2026.xlsx', { '2H 2025': tab(H2, one), '1H 2026': tab(H1, one) }), /more than one year/); await says(book('2026 uniform.xlsx', { Sheet1: [['Item', 'Price'], ['Beret', 30]] }), /No attendance found/);
  const junk = path.join(DIR, '2026 broken.xlsx'); fs.writeFileSync(junk, Buffer.from('PK\u0003\u0004 not really')); await says(junk, /not an Excel file, or it has a password/);
  /* the year may be inside the file instead, a day after today waits, and a good file works after the bad ones */
  await pick(a, book('Attendance.xlsx', { '2H': tab(H2, [[1, 'ADA LIM', 'SNR', { '2026-12-12': 'P', '2026-12-26': 'P' }]]), REPORT })); assert.equal(await go(a).innerText(), 'Import 1 mark'); assert.match(await a.text('#atM'), /1 mark after today left out/); await a.press('no'); assert.deepEqual(await marks(a), {});
  await a.as('demo-admin'); await a.go('command'); await a.go('set'); assert.equal(await a.act('atImport').count(), 0); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('a Year report made by Parade HQ can be read back, mark for mark', async () => {
  const more = {}; H1.slice(8, 20).concat(H2.slice(0, 12)).forEach((d, n) => { more['parades/' + d] = { status: 'dismissed', marks: {} }; ['a', 'b', 'c', 'd', 'e'].forEach((p, i) => { if (!(p === 'e' && n < 14)) more['parades/' + d].marks[p] = { s: 'PLHEA'[(n * 3 + i) % 5] }; }); });
  const a = await open(more, { go: 'report' }), had = await marks(a); await a.act('excelMany').click(); const [f] = await Promise.all([a.page.waitForEvent('download'), a.press('go')]), file = path.join(DIR, '2026 Attendance Record and Summary.xlsx'); await f.saveAs(file);
  await a.edit(db => { Object.keys(db).filter(k => k.startsWith('parades/')).forEach(k => delete db[k]); }); await a.go('set'); await pick(a, file); assert.equal(await a.page.locator('.at-who select').count(), 0); assert.equal(await a.text('#atN'), '2026 · 24 parades · 5 members');
  await go(a).click(); await a.page.waitForSelector('.smh-card'); assert.deepEqual(await marks(a), had); assert.deepEqual(a.errors, []); await a.ctx.close();
});
