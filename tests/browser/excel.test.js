/* Excel for many parades (the year report, and any dates): the file is really made, opened again and compared with what Parade HQ shows. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
const { start, until, SAT, LAST_SAT, NEXT_SAT } = require('../lib/app'), X = require('xlsx');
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
const many = async a => { await a.act('excelMany').click(); await a.page.click('[data-xmk="any"]'); };
async function file(a) { const [f] = await Promise.all([a.page.waitForEvent('download'), a.press('go')]); return { name: f.suggestedFilename(), raw: fs.readFileSync(await f.path()) }; }
const rows = (wb, n) => X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null }), serial = d => Date.parse(d + 'T00:00:00Z') / 864e5 + 25569;

/* helpers for reading the file back: SUMMARY as tables, a half-year tab, and the fill of a cell */
const grid = (wb, n) => X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }), near = (x, y, m) => assert.ok(Math.abs(x - y) < 1e-9, `${m || ''} ${x} is not ${y}`);
const table = (wb, t) => { const r = grid(wb, 'SUMMARY'), i = r.findIndex(x => x[1] === t), o = {}; for (let k = i + 2; r[k] && r[k][1]; k++) o[r[k][1]] = r[k].slice(2).filter(v => v !== ''); return o; };
const cards = wb => { const r = grid(wb, 'SUMMARY'), i = r.findIndex(x => x[1] === 'Parades'); return Object.fromEntries([1, 4, 7, 10].map(c => [r[i][c], r[i - 1][c]])); };
const tab = (wb, n) => { const r = grid(wb, n), S = r[0].indexOf('Parades'), ws = wb.Sheets[n]; let m = ''; const day = r[1].map((d, c) => { if (/^[A-Z]{3,}$/.test(r[0][c])) m = r[0][c].slice(0, 3); return c > 3 && c < S ? d + ' ' + m : ''; }); return { r, S, n: r[1][S], days: day.filter(Boolean), row: w => r.find(x => x[2] === w), groups: r.filter(x => /^(Officers|Primers|Helper|Squad \d)$/.test(x[1])).map(x => x[1]), fill: (w, d) => { const c = ws[X.utils.encode_cell({ r: r.findIndex(x => x[2] === w), c: day.indexOf(d) })]; return c.s.fgColor ? c.s.fgColor.rgb : ''; } }; };
const read = f => X.read(f.raw, { cellFormula: true, cellStyles: true }), nameIn = db => p => db['people/' + p].name.replace(/^\S+\.\s/, '').toUpperCase();

test('any dates, a whole year and everyone: the year report with the staff in it', async () => {
  const a = await open(); await many(a); assert.match(await a.text('#xmN'), /^3 parades · 63 people$/); assert.equal(await a.page.getAttribute('[data-xmy="2026"]', 'aria-pressed'), 'true');
  const f = await file(a), wb = read(f), db = await a.db(), name = nameIn(db); assert.equal(f.name, '2026 Attendance Record and Summary.xlsx'); assert.deepEqual(wb.SheetNames, ['SUMMARY', '1H', '2H', 'REPORT']);
  const h1 = tab(wb, '1H'), h2 = tab(wb, '2H'); assert.deepEqual([h1.n, h2.n], [1, 2]); assert.deepEqual(h1.groups, ['Officers', 'Primers', 'Helper', 'Squad 1', 'Squad 2', 'Squad 3', 'Squad 4']);
  const mk = (h, w, d) => h.row(w)[h.r[1].findIndex((x, c) => c > 3 && h.days[c - 4] === d)]; assert.deepEqual([mk(h1, name('p13'), '10 JAN'), mk(h2, name('p13'), '12 DEC'), mk(h2, name('p13'), '19 DEC')], ['P', 'LT', 'A']); assert.equal(mk(h1, name('p14'), '10 JAN'), 'L');
  assert.ok(h1.row(name('p20') + ' (left)')); assert.ok(!h1.row(name('p21')) && !h1.row(name('p21') + ' (left)'));
  /* black: no parade, or gone by then. yellow: not marked. white: still to come */
  assert.equal(h2.fill(name('p13'), '28 NOV'), '000000'); assert.equal(h2.fill(name('p13'), '5 DEC'), '000000'); assert.equal(h2.fill(name('p20') + ' (left)', '19 DEC'), '000000'); assert.equal(h2.fill(name('p14'), '19 DEC'), 'FFF200'); assert.equal(h2.fill(name('p13'), '26 DEC'), ''); assert.equal(h2.fill(name('p13'), '12 DEC'), '');
  /* REPORT: members by section, then the staff with how many they came to, and no badge or award for them */
  const R = grid(wb, 'REPORT'), row = w => R.find(x => x[0] === w); near(row(name('p13'))[4], 1.8 / 3); near(row(name('p14'))[4], 1.2 / 3); assert.equal(row(name('p13'))[5], 'Failed');
  const staff = Object.keys(db).filter(k => k.startsWith('people/') && db[k].section === 'officers').map(k => k.slice(7)), at = R.findIndex(x => x[0] === 'Officers'); assert.ok(staff.length > 1); staff.forEach(p => { const x = row(name(p)); assert.ok(R.indexOf(x) > at); assert.equal(x[5], 2); near(x[4], 2 / 3); }); assert.equal(R[at - 1][5], 'Parades attended');
  const rem = R.findIndex(x => x[0] === 'Remarks:'), below = R.slice(rem).flat().join('|'); staff.forEach(p => assert.ok(!below.includes(name(p))));
  /* SUMMARY by squad: every mark counted here again from the data */
  const S = table(wb, 'By squad and group'), all = Object.keys(db).filter(k => k.startsWith('people/')).map(k => Object.assign({ id: k.slice(7) }, db[k])), G = { 'Squad 1': p => p.section === 'members' && p.squad === 1, Officers: p => p.section === 'officers', Primers: p => p.section === 'primers', Total: () => true }, ps = ['2026-01-10', LAST_SAT, SAT];
  for (const [g, is] of Object.entries(G)) { const ids = all.filter(p => is(p) && p.id !== 'p21').map(p => p.id), c = s => ids.reduce((n, i) => n + ps.filter(d => (db['parades/' + d].marks[i] || {}).s === s).length, 0), v = ['P', 'L', 'H', 'E', 'A'].map(c); assert.deepEqual(S[g].slice(0, 6), [ids.length, ...v], g); near(S[g][6], (v[0] + v[1] * .8 + v[2] * .5 + v[3] * .2) / (ids.length * 3), g); }
  assert.equal(cards(wb).Members, all.filter(p => p.section === 'members').length - 1); assert.equal(cards(wb).Parades, 3);
  /* the note is a comment on its cell */
  assert.ok(Object.values(wb.Sheets['2H']).some(c => c && c.c && c.c[0].t === 'Came at 2.30, bus & <late>')); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the file is sound inside: styles, the order Excel insists on, printing, and no grid lines', async () => {
  const a = await open(); await many(a); const f = await file(a), z = X.CFB.read(f.raw, { type: 'buffer' }), txt = p => Buffer.from(X.CFB.find(z, p).content).toString('utf8'), st = txt('/xl/styles.xml'), wbx = txt('/xl/workbook.xml'), sh = [1, 2, 3, 4].map(n => txt('/xl/worksheets/sheet' + n + '.xml'));
  const n = +/<cellXfs count="(\d+)"/.exec(st)[1]; assert.equal(st.match(/<cellXfs[\s\S]*<\/cellXfs>/)[0].match(/<xf /g).length, n); for (const k of ['font', 'fill', 'border', 'dxf']) { const m = new RegExp('<' + k + 's count="(\\d+)">([\\s\\S]*?)</' + k + 's>').exec(st); assert.equal(m[2].match(new RegExp('<' + k + '>', 'g')).length, +m[1], k); }
  [...st.matchAll(/borderId="(\d+)"/g)].forEach(m => assert.ok(+m[1] < 4)); const ids = sh.map(s => [...s.matchAll(/ s="(\d+)"/g)].map(m => +m[1])); assert.ok(Math.max(...ids.flat()) < n);
  const order = ['<sheetPr', '<dimension', '<sheetViews', '<sheetFormatPr', '<cols', '<sheetData', '<mergeCells', '<conditionalFormatting', '<dataValidations', '<pageMargins', '<pageSetup', '<headerFooter', '<rowBreaks', '<legacyDrawing'];
  sh.forEach((s, i) => { const at = order.map(x => s.indexOf(x)).filter(x => x >= 0); assert.deepEqual(at, at.slice().sort((x, y) => x - y), 'sheet ' + (i + 1)); assert.match(s, /<sheetView showGridLines="0"/); }); assert.equal(sh.filter(s => /tabSelected/.test(s)).length, 1); assert.match(sh[0], /tabSelected="1"/);
  /* SUMMARY is one page; the names and dates stay in view and are printed on every page */
  assert.match(sh[0], /orientation="portrait" fitToWidth="1" fitToHeight="1"/); assert.match(sh[1], /<pane xSplit="4" ySplit="2" topLeftCell="E3"/); assert.match(wbx, /_xlnm\.Print_Area" localSheetId="0">'SUMMARY'!\$A\$1:\$M\$\d+</); assert.match(wbx, /_xlnm\.Print_Area" localSheetId="3">'REPORT'!\$A\$1:\$F\$\d+</); assert.match(wbx, /_xlnm\.Print_Titles" localSheetId="1">'1H'!\$1:\$2</);
  /* a new page starts at a squad or a heading, never inside one */
  const wb = read(f); ['1H', '2H', 'REPORT'].forEach((k, i) => { const g = grid(wb, k), ids = [...sh[i + 1].matchAll(/<brk id="(\d+)"/g)].map(m => +m[1]); assert.ok(ids.length > 0, k); ids.forEach(r => assert.match(String(g[r][k === 'REPORT' ? 0 : 1] || g[r][2]), /^(Squad \d|Primers|Helper|Actual Attendance.*|Attendance Report.*|Remarks:)$/, k + ' ' + r)); });
  await a.ctx.close();
});

test('choosing dates and who: part of a year, two years, one squad, and nothing to download', async () => {
  const a = await open({ phone: true }), p = a.page, set = async (id, v) => { await p.$eval('#' + id, (e, x) => { e.value = x; e.dispatchEvent(new Event('change', { bubbles: true })); }, v); }, off = () => p.isDisabled('.modal-wrap [data-m="go"]');
  await many(a); assert.deepEqual(await p.$$eval('[data-xmy]', b => b.map(x => x.textContent)), ['2026', '2025']); assert.deepEqual(await a.sticksOut(), []);
  await set('xmF', '2026-12-31'); assert.match(await a.text('#xmN'), /From must be on or before To/); assert.ok(await off()); assert.equal(await p.isVisible('#xmB'), false); await set('xmF', '2026-02-01'); await set('xmT', '2026-03-01'); assert.match(await a.text('#xmN'), /No parades between/); assert.ok(await off()); await set('xmF', ''); assert.match(await a.text('#xmN'), /Choose both dates/); assert.ok(await off());
  await set('xmF', '2025-12-01'); await set('xmT', NEXT_SAT); await p.selectOption('#xmG', 'sq1'); assert.equal(await a.text('#xmN'), '4 parades · 12 people'); assert.ok(!await off());
  let f = await file(a), wb = read(f); const db = await a.db(), name = nameIn(db); assert.equal(f.name, 'Attendance Squad 1 20-12-2025 to 19-12-2026.xlsx'); assert.deepEqual(wb.SheetNames, ['SUMMARY', '2H 2025', '1H 2026', '2H 2026', 'REPORT']);
  let R = grid(wb, 'REPORT'); assert.deepEqual(R[0].slice(0, 7), ['Attendance Report, 20 Dec 2025 to 19 Dec 2026, Squad 1', '2H 2025', '1H 2026', '2H 2026', 'Total Attendance Score', 'Total Attendance %', 'Attendance (70% and above)']); assert.deepEqual(R.find(x => x[0] === name('p13')).slice(1, 7), [.5, 1, .8, 2.3, .575, 'Failed']);
  for (const n of wb.SheetNames.slice(1, 4)) assert.deepEqual(tab(wb, n).groups, ['Squad 1']); assert.deepEqual(Object.keys(table(wb, 'By squad')), ['Squad 1']); assert.ok(!R.some(x => /Service Badge|Award/.test(x[0])), 'badges and awards are for a whole year');
  /* two months: only those dates and one half year, and the awards carry no year */
  await many(a); await set('xmF', '2026-12-01'); await set('xmT', '2026-12-15'); await p.selectOption('#xmG', 'members'); assert.match(await a.text('#xmN'), /^1 parade · /); f = await file(a); wb = read(f); assert.equal(f.name, 'Attendance 12-12-2026 to 12-12-2026.xlsx'); assert.deepEqual(wb.SheetNames, ['SUMMARY', '2H', 'REPORT']); assert.deepEqual(tab(wb, '2H').days, ['5 DEC', '12 DEC']); assert.equal(tab(wb, '2H').r[0][1], '1 Dec to 15 Dec 2026');
  R = grid(wb, 'REPORT'); assert.equal(R[0][0], 'Attendance Report, 12 Dec 2026'); assert.ok(R.some(x => x[0] === 'Best Attendance') && R.some(x => x[0] === 'Good Attendance')); assert.ok(!R.some(x => /badge/i.test(x[0] + x[4])));
  /* from December until today is not a whole year either */
  await many(a); await set('xmT', SAT); await file(a).then(x => { assert.equal(x.name, 'Attendance 12-12-2026 to 19-12-2026.xlsx'); assert.equal(grid(read(x), 'REPORT')[0][0], 'Attendance Report, 12 Dec to 19 Dec 2026'); });
  await many(a); await p.click('[data-xmy="2025"]'); assert.equal(await p.inputValue('#xmT'), '2025-12-31'); assert.match(await a.text('#xmN'), /^1 parade · /);
  /* left open for a week: "2026" still ends today */
  await p.click('[data-xmy="2026"]'); await a.press('no'); await p.clock.setFixedTime(new Date('2026-12-26T14:00:00+08:00')); await many(a); assert.equal(await p.inputValue('#xmT'), NEXT_SAT); assert.equal(await p.getAttribute('[data-xmy="2026"]', 'aria-pressed'), 'true');
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('with only members marked, "Choose dates" for the year is the same file as the Year report', async () => {
  const a = await yearOpen('', { editArg: [WHO, PAR, ''] }), all = wb => ['SUMMARY', '1H', '2H', 'REPORT'].map(n => grid(wb, n).map(r => r.filter(v => !/^Made by/.test(v)))); await a.act('excelMany').click(); const y = await file(a); await many(a); await a.page.selectOption('#xmG', 'all'); const d = await file(a); assert.equal(d.name, y.name); assert.deepEqual(all(read(d)), all(read(y))); assert.deepEqual(a.errors, []); await a.ctx.close();
});

/* the answers are saved with the formulas, so a wrong formula would only show after a change in Excel. Here every answer is wiped and worked out again by LibreOffice. */
const office = ['/usr/bin/soffice', '/usr/local/bin/soffice', '/Applications/LibreOffice.app/Contents/MacOS/soffice'].find(x => fs.existsSync(x));
async function again(raw) {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'bb-xl-')), z = X.CFB.read(raw, { type: 'buffer' }); let n = 0;
  z.FullPaths.forEach((f, i) => { if (!/worksheets\/sheet\d+\.xml$/.test(f)) return; const t = Buffer.from(z.FileIndex[i].content).toString('utf8').replace(/(<f>[^<]*<\/f>)<v>[^<]*<\/v>/g, (m, x) => { n++; return x; }); z.FileIndex[i].content = Buffer.from(t); z.FileIndex[i].size = z.FileIndex[i].content.length; });
  fs.writeFileSync(path.join(dir, 'a.xlsx'), X.CFB.write(z, { fileType: 'zip', type: 'buffer' })); await require('node:util').promisify(require('node:child_process').execFile)(office, ['-env:UserInstallation=file://' + dir + '/me', '--headless', '--convert-to', 'xlsx', '--outdir', dir + '/out', dir + '/a.xlsx'], { timeout: 60000 });
  const was = X.read(raw, { cellFormula: true }), now = X.readFile(dir + '/out/a.xlsx'); fs.rmSync(dir, { recursive: true, force: true }); const bad = []; let k = 0;
  was.SheetNames.forEach(s => Object.entries(was.Sheets[s]).forEach(([c, v]) => { if (!v || !v.f) return; k++; const a = v.v || 0, b = (now.Sheets[s][c] || {}).v || 0; if (!(a === b || Math.abs(a - b) < 1e-9)) bad.push(`${s}!${c} ${v.f}: ${a} or ${b}`); })); assert.equal(k, n); assert.ok(k > 20); assert.deepEqual(bad, []);
}
test('every formula gives the number that is shown: the year, two years with staff, and one group', { skip: !office && 'LibreOffice is not installed' }, async () => {
  const a = await yearOpen(), b = await open(), raw = []; await a.act('excelMany').click(); raw.push((await file(a)).raw);
  for (const g of ['all', 'officers']) { await many(b); await b.page.$eval('#xmF', e => { e.value = '2025-12-01'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await b.page.selectOption('#xmG', g); raw.push((await file(b)).raw); }
  for (const r of raw) await again(r);   /* one at a time: each starts LibreOffice */ assert.deepEqual(a.errors.concat(b.errors), []); await a.ctx.close(); await b.ctx.close();
});

test('staff: their own file, groups nobody marked are left out, and a day with only staff is no parade for the members', async () => {
  const a = await open(), ids = Object.entries(await a.db()).filter(([k, v]) => k.startsWith('people/') && v.section === 'officers').map(([k]) => k.slice(7)), p = a.page;
  await a.edit(`(db)=>{Object.keys(db).filter(k=>k.startsWith('parades/')&&db[k].marks).forEach(k=>Object.keys(db[k].marks).forEach(i=>{if(/primers|helper/.test(db['people/'+i].section))delete db[k].marks[i];}));db['parades/2026-05-02']={status:'open',marks:{${ids.map((i, n) => i + `:{s:'${n ? 'P' : 'E'}'}`).join()}}};}`); await a.go('report'); await many(a);
  assert.match(await a.text('#xmN'), /^3 parades · /); assert.match(await a.text('#xmM'), /1 day with no member marked, not counted as a parade\./); assert.match(await a.text('#xmM'), /Primers, Helper: no marks, left out\./); let wb = read(await file(a)); assert.deepEqual(tab(wb, '1H').groups, ['Officers', 'Squad 1', 'Squad 2', 'Squad 3', 'Squad 4']); assert.equal(tab(wb, '1H').n, 1);
  await many(a); await p.selectOption('#xmG', 'officers'); assert.equal(await a.text('#xmN'), `3 parades · ${ids.length} people`); assert.equal(await p.isVisible('#xmB'), false); const f = await file(a); wb = read(f); assert.equal(f.name, 'Attendance Officers 10-01-2026 to 12-12-2026.xlsx'); assert.equal(grid(wb, 'REPORT').find(x => x[0] === 'Number of parades')[1], 3);
  { const c = cards(wb); near(c['Average attendance'], 1 - .8 / (ids.length * 3)); assert.deepEqual([c.Parades, c.People, c['Last parade']], [3, ids.length, '12 Dec 2026']); } assert.ok(!grid(wb, 'REPORT').some(x => /Attendance Award|Pass mark/.test(x[0]))); { const name = nameIn(await a.db()), R = grid(wb, 'REPORT'); ids.forEach((i, n) => assert.equal(R.find(x => x[0] === name(i))[5], n ? 3 : 2, 'on Leave is not attended')); } await many(a); await p.selectOption('#xmG', 'helper'); assert.match(await a.text('#xmN'), /No parades between/); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('the report for one parade has the notes, and no connection gives a message instead of a broken file', async () => {
  const a = await open(); await a.page.evaluate(d => { const i = document.querySelector('#dateIn'); i.value = d; i.dispatchEvent(new Event('change', { bubbles: true })); }, LAST_SAT);
  const [f] = await Promise.all([a.page.waitForEvent('download'), a.act('excel').click()]), r = rows(X.readFile(await f.path()), 'Nominal roll'); assert.equal(r[0][7], 'Note'); assert.equal(r.filter(x => x[7]).length, 2); assert.ok(r.some(x => x[7] === 'Came at 2.30, bus & <late>')); await a.ctx.close();
  const b = await open({ sdk: null }); await b.act('excelMany').click(); await b.press('go'); await b.page.waitForSelector('.modal-wrap [data-err]:not([hidden])'); assert.match(await b.text('.modal-wrap [data-err]'), /Could not load the Excel tool/); await b.ctx.close();
});

/* ---------- the year report: 1H, 2H and REPORT ---------- */
const HALF1 = ['2026-01-10', '2026-01-17', '2026-02-07', '2026-03-07', '2026-06-27'], HALF2 = ['2026-07-04', '2026-08-15', '2026-09-12', '2026-10-03', LAST_SAT], PAR = HALF1.concat(HALF2);
/* who: [BB section, squad, a letter for each of the 10 parades (. = not marked), worked out by hand: score in 1H, 2H, passes, award] */
const WHO = [
  ['sr', 1, 'PPPPP PPPPP', 5, 5, 'Passed', 'best'], ['sr', 2, 'PLPPP PPPPP', 4.8, 5, 'Passed', 'best'], ['sr', 1, 'PPPPP PPHPP', 5, 4.5, 'Passed', 'good'], ['sr', 2, 'APPPP PPPPP', 4, 5, 'Passed', 'good'],
  ['sr', 3, 'ALPPP PPPPP', 3.8, 5, 'Passed', ''], ['sr', 3, 'AAAPP PPPPP', 2, 5, 'Passed', ''], ['sr', 4, 'AAALP PPPPP', 1.8, 5, 'Failed', ''],
  ['jr', 1, 'PPPPP PPPPP', 5, 5, 'Passed', 'best'], ['jr', 2, 'PPPPP PPPPP', 5, 5, 'Passed', 'best'], ['jr', 3, 'PPPPP HPPPP', 5, 4.5, 'Passed', 'good'], ['jr', 4, '..... PPPPP', 0, 5, 'Failed', ''],
  ['pj', 1, 'PPPPP PPPPE', 5, 4.2, 'Passed', 'best'], ['pj', 2, 'PPPPP PP.PP', 5, 4, 'Passed', 'best'], ['', 4, 'PPPPP PPPPP', 5, 5, 'Passed', ''], ['pj', 4, 'PP... .....', 2, 0, 'Failed', '']
];
const yearSeed = (db, [who, par, extra]) => {
  Object.keys(db).filter(k => /^(parades|changes)\//.test(k)).forEach(k => delete db[k]);
  const ids = Object.keys(db).filter(k => k.startsWith('people/') && db[k].section === 'members').map(k => k.slice(7)); ids.forEach(i => { db['people/' + i].active = false; });
  par.forEach(d => { db['parades/' + d] = { status: 'dismissed', marks: {} }; }); db['parades/2026-02-14'] = { status: 'off', reason: 'Chinese New Year <eve> & more' }; db['parades/2025-12-20'] = { status: 'open', marks: { [ids[30]]: { s: 'P' } } };
  who.forEach((w, i) => { const p = db['people/' + ids[i]]; Object.assign(p, { active: i !== 14, division: w[0], squad: w[1], name: 'Pte. Member ' + String.fromCharCode(65 + i) }); [...w[2].replace(' ', '')].forEach((c, n) => { if (c !== '.') db['parades/' + par[n]].marks[ids[i]] = { s: c }; }); });
  if (extra === 'same names') { db['people/' + ids[0]].name = db['people/' + ids[1]].name = 'Same Name'; db['people/' + ids[2]].name = 'same name'; db['people/' + ids[3]].name = 'Ann <b>& "Co"'; }
};
const yearOpen = (x, o) => t.open(Object.assign({ sdk, edit: yearSeed, editArg: [WHO, PAR, x || ''], go: 'report' }, o)), cellsOf = (ws, c) => Object.keys(ws).filter(k => k.replace(/\d+/, '') === c).map(k => [+k.slice(c.length), ws[k].v]);

test('year report: 1H, 2H and REPORT, with the numbers worked out by hand', async () => {
  const a = await yearOpen(), p = a.page; await a.act('excelMany').click(); assert.equal(await p.getAttribute('[data-xmk="year"]', 'aria-pressed'), 'true'); assert.equal(await p.isVisible('#xmF'), false); assert.equal(await a.text('#xmN'), '10 parades · 1H 5 · 2H 5 · 15 members');
  assert.match(await a.text('#xmM'), /^1 mark missing \(yellow in the file\)\. Each counts as 0\.\s+1 member with no BB section, left out of the awards\.$/);
  const f = await file(a), wb = X.read(f.raw, { cellFormula: true, cellStyles: true }); assert.equal(f.name, '2026 Attendance Record and Summary.xlsx'); assert.deepEqual(wb.SheetNames, ['SUMMARY', '1H', '2H', 'REPORT']);
  const nm = i => 'MEMBER ' + String.fromCharCode(65 + i) + (i === 14 ? ' (left)' : ''), R = wb.Sheets.REPORT, rowOf = Object.fromEntries(cellsOf(R, 'A').map(x => [x[1], x[0]]));
  ['1H', '2H'].forEach((k, h) => {
    const ws = wb.Sheets[k], all = X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }), S = all[0].indexOf('Parades'); assert.equal(all[1][S], 5); assert.equal(all[1][S + 1], '%'); assert.match(ws[X.utils.encode_cell({ r: 1, c: S })].f, /^COUNTIF\(E\d+:[A-Z]+\d+,">0"\)$/);
    /* every Saturday of the half year has its column */
    const days = all[1].slice(4, S); assert.equal(days.length, 26); assert.deepEqual(all.filter(x => /^Squad/.test(x[1])).map(x => x[1]), ['Squad 1', 'Squad 2', 'Squad 3', 'Squad 4']);
    /* someone who came in July is not in 1H, and someone who left in March is not in 2H */
    WHO.forEach((w, i) => { const r = all.findIndex(x => x[2] === nm(i)), x = all[r]; if (/^\.+$/.test(w[2].split(' ')[h])) { assert.equal(r, -1); return; } assert.equal(x[3], { sr: 'SNR', jr: 'JNR', pj: 'P-JNR', '': '-' }[w[0]]); assert.equal(x[S], w[3 + h], k + ' ' + nm(i)); assert.ok(Math.abs(x[S + 1] - w[3 + h] / 5) < 1e-9);
      assert.equal(x.slice(4, S).join(''), w[2].split(' ')[h].replace(/\./g, '').replace(/L/g, 'LT').replace(/E/g, 'L')); assert.match(ws[X.utils.encode_cell({ r, c: S })].f, /^SUMPRODUCT\(COUNTIF\(/); assert.match(ws[X.utils.encode_cell({ r, c: S + 1 })].f, /COUNTIF\(.*"N\/A"\)/); });
    /* Seniors first, then Juniors, Pre-Juniors, and those with no section */
    const sq1 = all.findIndex(x => x[1] === 'Squad 1'); assert.deepEqual(all.slice(sq1 + 1, sq1 + 6).map(x => x[3]), ['SNR', 'SNR', 'JNR', 'P-JNR', '']);
    /* each day, and the summary, worked out by hand */
    const tot = t => all.find(x => x[2] === t).slice(4, S).filter(x => x !== 0), one = t => all.find(x => x[2] === t)[3]; assert.deepEqual(tot('Members marked'), h ? [14, 14, 13, 14, 14] : [14, 14, 13, 13, 13]); assert.deepEqual(tot('Actual Attendance (P, LT, H)'), h ? [14, 14, 13, 14, 13] : [10, 12, 11, 13, 13]);
    assert.deepEqual(tot('Attendance in %').map(x => Math.round(x * 1000)), h ? [1000, 1000, 1000, 1000, 929] : [714, 857, 846, 1000, 1000]); assert.deepEqual([one('Number of Parades'), one('Number of Members'), one('- Number'), Math.round(one('- Percentage') * 1000)], h ? [5, 14, 14, 986] : [5, 14, 12, 884]); assert.equal(all.some(x => x[2] === '14 Feb: Chinese New Year <eve> & more'), !h);
  });
  /* REPORT: each section from the highest down */
  WHO.forEach((w, i) => { const r = rowOf[nm(i)], v = c => R[c + r].v; assert.deepEqual([v('B'), v('C')], [w[3], w[4]]); assert.ok(Math.abs(v('D') - w[3] - w[4]) < 1e-9 && Math.abs(v('E') - (w[3] + w[4]) / 10) < 1e-9, nm(i)); assert.equal(v('F'), w[5], nm(i)); assert.match(R['B' + r].f, /^IFERROR\(VLOOKUP\(\$A\d+,'1H'!\$C\$\d+:\$[A-Z]+\$\d+,29,FALSE\),0\)$/); assert.match(R['F' + r].f, /"Passed","Failed"/); });
  const col = cellsOf(R, 'A').map(x => x[1]), part = (t, n) => col.slice(col.indexOf(t) + 1, col.indexOf(t) + 1 + n); assert.deepEqual(part('Senior Section', 7), [0, 1, 2, 3, 4, 5, 6].map(nm)); assert.deepEqual(part('Junior Section', 4), [7, 8, 9, 10].map(nm)); assert.deepEqual(part('Pre-Junior Section', 3), [11, 12, 14].map(nm)); assert.deepEqual(part('Section not set', 1), [nm(13)]);
  assert.equal(R['B' + rowOf['Number of parades in 2026']].v, 10); assert.equal(R['B' + rowOf['Pass mark for the 1-year Service Badge']].v, 0.7); assert.match(R.F1.v, /^Qualify for 1-year Service Badge \(70% and above\)$/);
  const from = t => rowOf[t], list = (a1, b1) => cellsOf(R, 'B').filter(x => x[0] > from(a1) && x[0] < from(b1)).map(x => x[1]).filter(Boolean); assert.deepEqual(list('Best Attendance Award 2026', 'Good Attendance Award 2026'), [0, 7, 8, 11].map(nm)); assert.deepEqual(list('Good Attendance Award 2026', '3-year Service Badges qualified (Senior)'), [1, 2, 3, 9, 12].map(nm));
  const q = from('1-year Service Badges qualified'); assert.deepEqual([1, 2, 3].map(n => [R['B' + (q + n)].v, Math.round(R['C' + (q + n)].v * 1e4)]), [[6, 8571], [3, 7500], [2, 6667]]);
  /* SUMMARY: the same numbers, from the same hand-worked list */
  const pts = l => l.reduce((t, w) => t + w[3] + w[4], 0) / (l.length * 10), ok = l => l.filter(w => w[5] === 'Passed').length, c = cards(wb); assert.deepEqual([c.Parades, c.Members, c['Passed for 1-year badge']], [10, 15, 12]); near(c['Average attendance'], pts(WHO));
  const S = table(wb, 'By section'), Q = table(wb, 'By squad'), sec = { 'Senior Section': 'sr', 'Junior Section': 'jr', 'Pre-Junior Section': 'pj', 'Section not set': '' }; for (const [k, d] of Object.entries(sec).concat([['Total', null]])) { const l = WHO.filter(w => d === null || w[0] === d); assert.deepEqual([S[k][0], S[k][2]], [l.length, ok(l)], k); near(S[k][1], pts(l), k); near(S[k][3], ok(l) / l.length, k); }
  for (const n of [1, 2, 3, 4, 0]) { const l = WHO.filter(w => !n || w[1] === n), x = Q[n ? 'Squad ' + n : 'Total'], all = l.map(w => w[2]).join(''); assert.deepEqual(x.slice(0, 6), [l.length, ...['P', 'L', 'H', 'E', 'A'].map(m => all.split(m).length - 1)], 'squad ' + n); near(x[6], pts(l), 'squad ' + n); }
  const G = grid(wb, 'SUMMARY'), g0 = G.findIndex(x => x[1] === 'Best Attendance Award 2026'), side = k => G.slice(g0 + 1, g0 + 12).map(x => x[k]).filter(x => /^MEMBER/.test(x)); assert.equal(G[g0][7], 'Good Attendance Award 2026'); assert.deepEqual(side(3), [0, 7, 8, 11].map(nm)); assert.deepEqual(side(9), [1, 2, 3, 9, 12].map(nm)); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('year report: two people with one name stay apart, and odd letters do no harm', async () => {
  const a = await yearOpen('same names'); await a.act('excelMany').click(); const wb = X.read((await file(a)).raw), A = cellsOf(wb.Sheets.REPORT, 'A').map(x => x[1]), C = ['1H', '2H'].map(k => cellsOf(wb.Sheets[k], 'C').map(x => x[1]));
  for (const n of ['SAME NAME (Squad 1)', 'SAME NAME (Squad 2)', 'SAME NAME (Squad 1) 2', 'ANN <B>& "CO"']) { assert.equal(A.filter(x => x === n).length, 1, n); C.forEach(c => assert.equal(c.filter(x => x === n).length, 1, n)); } assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('year report: another year shows only who was marked then; your own pass mark is used; the pop-up fits small phones', async () => {
  const a = await yearOpen('', { phone: { width: 320, height: 568 }, edit: (db, x) => { /* as above, and a pass mark of 90% */ }, editArg: null }); await a.edit(yearSeed, [WHO, PAR, '']); await a.edit(db => { db['config/badges'] = Object.assign({}, db['config/badges'], { oys: { min: 90 } }); }); await a.go('report');
  await a.act('excelMany').click(); assert.deepEqual(await a.sticksOut(), []); await a.page.click('[data-xmy="2025"]'); assert.equal(await a.text('#xmN'), '1 parade · 1H 0 · 2H 1 · 1 member'); await a.page.click('[data-xmy="2026"]'); assert.match(await a.text('#xmN'), /^10 parades/);
  const R = X.read((await file(a)).raw).Sheets.REPORT, rows = Object.fromEntries(cellsOf(R, 'A').map(x => [x[1], x[0]])); assert.match(R.F1.v, /90% and above/); assert.equal(R['F' + rows['MEMBER D']].v, 'Passed'); assert.equal(R['F' + rows['MEMBER E']].v, 'Failed'); await a.ctx.close();
});

/* changes on top of the sample year: f runs in the page with (db, ids of the members, the year's parades) */
const yearWith = async (f, o) => { const a = await yearOpen('', Object.assign({ go: null }, o)); await a.edit(`(db)=>{const ids=Object.keys(db).filter(k=>k.startsWith('people/')&&db[k].section==='members').map(k=>k.slice(7));(${f})(db,ids,${JSON.stringify(PAR)});}`); await a.go('report'); await a.act('excelMany').click(); return a; };
const book = async a => { const wb = X.read((await file(a)).raw, { cellFormula: true }), R = X.utils.sheet_to_json(wb.Sheets.REPORT, { header: 1, raw: true, defval: '' }); let k = ''; const sec = {}, row = {}; R.forEach(r => { if (/^(Senior|Junior|Pre-Junior) Section$|^Section not set$/.test(r[0])) k = r[0]; else if (r[0] === 'Remarks:') k = ''; else if (k && /^MEMBER/.test(r[0])) { sec[r[0]] = k; row[r[0]] = r; } });
  const div = h => { const all = X.utils.sheet_to_json(wb.Sheets[h], { header: 1, defval: '' }); return Object.fromEntries(all.filter(x => /^MEMBER/.test(x[2])).map(x => [x[2], x[3]])); }; return { wb, R, sec, row, div }; };

test('year report: a day with only Leave marked was no parade, so nobody loses for it', async () => {
  const a = await yearWith((db, ids) => { db['parades/2026-05-02'] = { status: 'open', marks: { [ids[0]]: { s: 'E', memo: 'Away' }, [ids[9]]: { s: 'E' } } }; });
  assert.equal(await a.text('#xmN'), '10 parades · 1H 5 · 2H 5 · 15 members'); assert.match(await a.text('#xmM'), /1 day with only Leave marked, not counted as a parade\./);
  const b = await book(a), one = X.utils.sheet_to_json(b.wb.Sheets['1H'], { header: 1, defval: '' }), S = one[0].indexOf('Parades'), r = one.find(x => x[2] === 'MEMBER A'); assert.equal(one[1][S], 5); assert.equal(r[S], 5); assert.equal(r[S + 1], 1); assert.ok(!r.slice(4, S).includes('L')); assert.equal(b.row['MEMBER A'][4], 1); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('year report: a member who moved up in July, and a past year after everyone has moved up', async () => {
  const a = await yearWith((db, ids) => { db['people/' + ids[11]].division = 'jr'; db['people/' + ids[11]].sectionHistory = [{ from: 'pj', to: 'jr', at: '2026-07-01T04:00:00Z' }]; }, { phone: { width: 320, height: 568 } });
  assert.match(await a.text('#xmMvN'), /^1 member changed section in 2026$/); assert.deepEqual(await a.sticksOut(), []); let b = await book(a); const L = 'MEMBER L';
  assert.deepEqual([b.div('1H')[L], b.div('2H')[L], b.sec[L], b.row[L].at(-1)], ['P-JNR', 'JNR', 'Pre-Junior Section', 'Moved to Junior during 2026']);
  await a.act('excelMany').click(); await a.page.selectOption('#xmS', 'last'); b = await book(a); assert.deepEqual([b.div('1H')[L], b.div('2H')[L], b.sec[L]], ['P-JNR', 'JNR', 'Junior Section']);
  /* choosing dates makes the same REPORT, so it asks the same */
  await a.act('excelMany').click(); await a.page.click('[data-xmk="any"]'); assert.match(await a.text('#xmMvN'), /^1 member changed section in 2026$/); assert.equal(await a.page.isVisible('#xmS'), true); await a.press('no');
  /* next January: sections are moved up on New Year's Day (Malaysia time), and the report for 2026 stays as it was */
  await a.edit(`(db)=>{Object.keys(db).filter(k=>k.startsWith('people/')&&db[k].division==='jr').forEach(k=>{const p=db[k];p.division='sr';p.sectionHistory=(p.sectionHistory||[]).concat([{from:'jr',to:'sr',at:'2026-12-31T17:00:00Z'}]);});}`);
  await a.page.clock.setFixedTime(new Date('2027-01-02T10:00:00+08:00')); await a.go('report'); await a.act('excelMany').click(); await a.page.click('[data-xmy="2026"]'); await a.page.selectOption('#xmS', 'first'); assert.match(await a.text('#xmMvN'), /^1 member /); b = await book(a);
  ['H', 'I', 'J', 'K'].forEach(c => { assert.equal(b.sec['MEMBER ' + c], 'Junior Section'); assert.equal(b.div('2H')['MEMBER ' + c], 'JNR'); }); assert.equal(b.sec[L], 'Pre-Junior Section'); assert.equal(b.sec['MEMBER A'], 'Senior Section'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('year report: notes and the reason for no parade are comments on the cells', async () => {
  const a = await yearWith((db, ids, par) => { db['parades/' + par[0]].marks[ids[3]].memo = 'Exam & <trial> 学校有表演'; db['parades/' + par[9]].marks[ids[11]].memo = 'x'.repeat(120); ids.slice(0, 11).forEach(i => { const m = db['parades/' + par[6]].marks[i]; if (m) m.memo = 'Note ' + i; }); });
  const raw = (await file(a)).raw, wb = X.read(raw), z = X.CFB.read(raw, { type: 'buffer' }), txt = p => Buffer.from(X.CFB.find(z, p).content).toString('utf8'), at = h => Object.fromEntries(Object.entries(wb.Sheets[h]).filter(x => x[1] && x[1].c).map(([k, v]) => [k, v.c[0].t])), cell = (h, who, day) => { const all = X.utils.sheet_to_json(wb.Sheets[h], { header: 1, defval: '' }), mon = []; let m = ''; all[0].forEach((x, c) => { if (/^[A-Z]{3,}$/.test(x)) m = x[0] + x.slice(1, 3).toLowerCase(); mon[c] = m; });
    return X.utils.encode_cell({ r: who ? all.findIndex(x => x[2] === who) : 1, c: all[1].findIndex((x, c) => c > 3 && x + ' ' + mon[c] === day) }); };
  assert.deepEqual(at('1H'), { [cell('1H', 'MEMBER D', '10 Jan')]: 'Exam & <trial> 学校有表演', [cell('1H', '', '14 Feb')]: 'Chinese New Year <eve> & more' });
  const two = at('2H'); assert.equal(Object.keys(two).length, 12); assert.equal(two[cell('2H', 'MEMBER L', '12 Dec')], 'x'.repeat(120)); assert.match(two[cell('2H', 'MEMBER A', '15 Aug')], /^Note /);
  /* each comment has its box, with an id of its own, and SUMMARY and REPORT have none */
  const ids = ['2', '3'].flatMap(n => [...txt('/xl/drawings/vmlDrawing' + n + '.vml').matchAll(/<v:shape id="([^"]+)"/g)].map(m => m[1])); assert.equal(ids.length, 14); assert.equal(new Set(ids).size, 14); assert.equal(X.CFB.find(z, '/xl/comments1.xml') || X.CFB.find(z, '/xl/comments4.xml'), null); assert.match(txt('/xl/worksheets/sheet2.xml'), /<legacyDrawing r:id="rId1"\/><\/worksheet>$/); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('year report: the 3-year and Long Year Service Badge lists come from the One Year Service badges, and only for a login that sees badges', async () => {
  const seed = (db, ids) => { const one = 'b1', jr = 'b2', three = 'b3'; db['config/badges'] = { groups: [], items: [{ id: one, name: 'Senior One Year Service Badge (Silver)', sec: 'sr' }, { id: jr, name: 'Junior One Year Service Badge (Yellow)', sec: 'jr' }, { id: three, name: 'Three Year Service Badge', sec: 'sr' }, { id: 'b6', name: 'Long Year Service Badge', sec: 'sr' }, { id: 'b4', name: 'Junior Service Badge (Blue)', sec: 'sr' }, { id: 'b5', name: 'Link Badge', sec: 'sr' }] };
    Object.keys(db).filter(k => k.startsWith('register/')).forEach(k => delete db[k]);
    const reg = (i, t, id, more) => { db['register/r' + i] = { englishName: db['people/' + ids[i]].name.replace(/^Pte\. /, ''), section: i < 7 ? 'Senior' : 'Junior', badges: Object.assign(t.length ? { [id]: { on: t.at(-1), times: t } } : {}, more) }; };
    reg(0, ['2024-12-07', '2025-12-06'], one); reg(1, ['2024-12-07', '2025-12-06'], one, { [three]: { on: '2025-12-06' } }); reg(2, ['2025-12-06'], one, { b4: { on: '2026-12-12' }, b5: { on: '2025-12-06' } }); reg(3, ['2023-12-02', '2024-12-07', '2026-12-05'], one); reg(4, ['2022-12-03', '2023-12-02', '2024-12-07', '2025-12-06'], one); reg(5, ['2023-12-02', '2024-12-07', '2025-12-06'], one, { b6: { on: '2026-12-05' } }); reg(6, ['2024-12-07', '2025-12-06'], one); reg(7, ['2024-12-07', '2025-12-06'], jr, { b5: { on: '2026-12-12' } }); reg(11, [], jr, { b5: { on: '2026-11-28' } }); };
  let a = await yearWith(seed), b = await book(a); const got = i => b.row['MEMBER ' + String.fromCharCode(65 + i)].slice(6), head = b.R[0]; assert.deepEqual(head.slice(6), ['Year', 'Notes', 'Status']);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 11].map(got), [[3, '3-year Service Badge', 'Eligible'], [3, '', ''], [2, '', ''], [3, '3-year Service Badge', 'Eligible'], [5, 'Long Year Service Badge', 'Eligible'], [4, 'Long Year Service Badge', 'Eligible'], [2, '', ''], [3, '', ''], ['', '', '']]);
  const at = b.R.findIndex(r => r[0] === '3-year Service Badges qualified (Senior)'); assert.deepEqual(b.R.slice(at + 1, at + 4).map(r => r.slice(0, 2)), [['MEMBER A', 'Eligible'], ['MEMBER D', 'Eligible'], ['', '']]); assert.equal(b.R[at][3], '3rd One Year Service badge in 2026');
  /* Long Year: the 5th comes this year (E), or given by hand this year (F, with only four) */
  const lg = b.R.findIndex(r => r[0] === 'Long Year Service Badges qualified (Senior)'); assert.deepEqual(b.R.slice(lg + 1, lg + 4).map(r => r.slice(0, 2)), [['MEMBER E', 'Eligible'], ['MEMBER F', 'Eligible'], ['', '']]); assert.equal(b.R[lg][3], '5th One Year Service badge in 2026');
  /* the officers' badges: only those given this year, with rows left to type in */
  const names = t => { const i = b.R.findIndex(r => r[0] === t); return b.R.slice(i + 1, i + 4).map(r => [r[0], r[1]]); }; assert.deepEqual(names('Junior Service Badges'), [['MEMBER C', 'Eligible'], ['', ''], ['', '']]); assert.deepEqual(names('Link Badge'), [['MEMBER H', 'Eligible'], ['MEMBER L', 'Eligible'], ['', '']]); const r0 = b.R.findIndex(r => r[0] === 'MEMBER A') + 1; { const G = grid(b.wb, 'SUMMARY'), two = t => { const i = G.findIndex(x => x[1] === t); return [1, 7].map(k => [G[i][k]].concat(G.slice(i + 1, i + 6).map(x => x[k]).filter(Boolean))); };
    assert.deepEqual(two('3-year Service Badge'), [['3-year Service Badge', 'MEMBER A', 'MEMBER D'], ['Long Year Service Badge', 'MEMBER E', 'MEMBER F']]); assert.deepEqual(two('Junior Service Badge'), [['Junior Service Badge', 'MEMBER C'], ['Link Badge', 'MEMBER H', 'MEMBER L']]); } assert.equal(b.wb.Sheets.REPORT['G' + r0].f, `2+IF(F${r0}="Passed",1,0)`); assert.deepEqual(a.errors, []); await a.ctx.close();
  /* a role with the report, but without badges and Members Data */
  a = await yearWith(`(db,ids)=>{(${seed})(db,ids);db['staff/rep']={username:'rep',name:'Report only',duty:'custom',active:true,roles:[],access:{read:['reports'],write:[],see:['sq1','sq2','sq3','sq4'],mark:[]}};db['config/badges'].oys={min:95};}`);
  await a.press('no'); await a.as('rep'); await a.go('report'); await a.act('excelMany').click(); b = await book(a); assert.equal(b.R[0].length, 6); assert.match(b.R[0][5], /95% and above/); assert.equal(b.row['MEMBER A'][5], 'Passed'); assert.equal(b.row['MEMBER D'][5], 'Failed'); assert.ok(!b.R.some(r => r[1] === 'Eligible')); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('year report: Best goes to the highest person, or the highest two where the officers say so, even under 90%', async () => {
  const lists = b => { const from = t => b.R.findIndex(r => r[0] === t), part = (x, y) => b.R.slice(from(x) + 1, from(y)).map(r => String(r[1])).filter(Boolean).map(n => n.replace('MEMBER ', '')).join(' '); return [part('Best Attendance Award 2026', 'Good Attendance Award 2026'), part('Good Attendance Award 2026', '3-year Service Badges qualified (Senior)')]; };
  /* H, I, J: Juniors under 90%, H highest; M: Pre-Junior with nothing but absences */
  const a = await yearWith((db, ids, par) => { par.slice(0, 2).forEach(d => { db['parades/' + d].marks[ids[7]] = { s: 'A' }; }); par.slice(0, 3).forEach(d => { [8, 9].forEach(i => { db['parades/' + d].marks[ids[i]] = { s: 'A' }; }); }); par.forEach(d => { db['parades/' + d].marks[ids[11]] = { s: 'A' }; db['parades/' + d].marks[ids[12]] = { s: 'A' }; delete db['parades/' + d].marks[ids[14]]; }); }, { phone: { width: 320, height: 568 } });
  assert.deepEqual(await a.sticksOut(), []); assert.deepEqual(lists(await book(a)), ['A H -', 'B C D - -']);
  await a.act('excelMany').click(); await a.page.selectOption('[data-xmb="sr"]', '2'); await a.page.selectOption('[data-xmb="jr"]', '2'); assert.deepEqual(lists(await book(a)), ['A B H I -', 'C D - -']);
  /* the choice stays for the next download, and for chosen dates */
  await a.act('excelMany').click(); assert.equal(await a.page.inputValue('[data-xmb="sr"]'), '2'); await a.page.click('[data-xmk="any"]'); assert.equal(await a.page.inputValue('[data-xmb="sr"]'), '2'); assert.equal(await a.page.isVisible('#xmB'), true); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('One Year Service uses the whole year, so the page and the year report always agree', async () => {
  const seed = (db, ids) => { db['config/badges'] = { groups: [], items: [{ id: 'b1', name: 'Senior One Year Service Badge (Silver)', sec: 'sr' }, { id: 'b2', name: 'Junior One Year Service Badge (Yellow)', sec: 'jr' }] }; Object.keys(db).filter(k => k.startsWith('register/')).forEach(k => delete db[k]); db['parades/2026-05-02'] = { status: 'open', marks: { [ids[0]]: { s: 'E' } } };
    ids.slice(0, 13).forEach((id, i) => { db['register/r' + i] = { englishName: db['people/' + id].name.replace(/^Pte\. /, ''), section: i < 7 ? 'Senior' : i < 11 ? 'Junior' : 'Pre-Junior', badges: {} }; }); };
  const a = await yearWith(seed, { phone: true }), b = await book(a), ticked = async () => (await a.page.$$eval('.oy-card', cs => cs.map(c => [...c.querySelectorAll('li')].filter(l => l.querySelector('input').checked).map(l => l.querySelector('b').textContent.trim().toUpperCase().replace('MEMBER ', '')).sort().join('')))).sort();
  const passed = k => Object.keys(b.sec).filter(n => b.sec[n] === k && b.row[n][5] === 'Passed').map(n => n.replace('MEMBER ', '')).sort().join(''), want = [passed('Senior Section'), passed('Junior Section')].sort(); assert.deepEqual(want, ['ABCDEF', 'HIJ']);
  await a.go('badges'); await a.act('bgTab', '[data-v="oys"]').click(); assert.deepEqual(await ticked(), want); assert.deepEqual(await a.sticksOut(), []);
  /* K came in July and never missed since: 5 of 10 parades, so 50% and not close either; G has 68% */
  const t1 = await a.text(); assert.doesNotMatch(t1, /Member K/); assert.match(t1, /Member G[\s\S]{0,40}68%/);
  /* January: everyone has moved up. The badge for 2026 is still for the section they were in */
  await a.edit(`(db)=>{Object.keys(db).filter(k=>k.startsWith('people/')&&db[k].division).forEach(k=>{const p=db[k],to={pj:'jr',jr:'sr',sr:'sr'}[p.division];if(to!==p.division){p.sectionHistory=[{from:p.division,to,at:'2027-01-01T04:00:00Z'}];p.division=to;}});Object.keys(db).filter(k=>k.startsWith('register/')).forEach(k=>{db[k].section={'Pre-Junior':'Junior',Junior:'Senior',Senior:'Senior'}[db[k].section];});}`);
  await a.page.clock.setFixedTime(new Date('2027-01-02T10:00:00+08:00')); await a.go('badges'); await a.act('bgTab', '[data-v="oys"]').click(); await a.page.selectOption('[data-on="oyYearSel"]', '2026'); assert.deepEqual(await ticked(), want);
  await a.act('oyGive').click(); await until(async () => { const db = await a.db(); return Object.keys(db).filter(k => k.startsWith('register/') && (db[k].badges.b2 || {}).on === '2026-12-31').length === 3; }, 'given'); assert.deepEqual(a.errors, []); await a.ctx.close();
});
