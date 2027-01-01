/* Excel for many parades (the year report, and any dates): the file is really made, opened again and compared with what Parade HQ shows. */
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
const many = async a => { await a.act('excelMany').click(); await a.page.click('[data-xmk="any"]'); };
async function file(a) { const [f] = await Promise.all([a.page.waitForEvent('download'), a.press('go')]); return { name: f.suggestedFilename(), raw: fs.readFileSync(await f.path()) }; }
const rows = (wb, n) => X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null }), serial = d => Date.parse(d + 'T00:00:00Z') / 864e5 + 25569;

test('one year: every person by every parade, with the same rates as Member profiles', async () => {
  const a = await open(); await many(a); assert.match(await a.text('#xmN'), /^3 parades · 63 people$/); assert.equal(await a.page.getAttribute('[data-xmy="2026"]', 'aria-pressed'), 'true');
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
  const a = await open(); await many(a); const f = await file(a), z = X.CFB.read(f.raw, { type: 'buffer' }), txt = p => Buffer.from(X.CFB.find(z, p).content).toString('utf8'), s1 = txt('/xl/worksheets/sheet1.xml'), st = txt('/xl/styles.xml');
  assert.match(s1, /<pane xSplit="1" ySplit="6" topLeftCell="B7" activePane="bottomRight" state="frozen"\/>/); assert.match(s1, /<conditionalFormatting sqref="D7:F69">(<cfRule type="cellIs"[^>]*><formula>"(P|LT|H|L|A)"<\/formula><\/cfRule>){5}/);
  /* every style used exists, and the parts come in the order Excel insists on */
  const used = Math.max(...[...s1.matchAll(/ s="(\d+)"/g)].map(m => +m[1])), n = +/<cellXfs count="(\d+)"/.exec(st)[1]; assert.ok(used < n); assert.equal(st.match(/<cellXfs[\s\S]*<\/cellXfs>/)[0].match(/<xf /g).length, n); assert.equal(st.match(/<font>/g).length, 4 + 5); assert.match(st, /<dxfs count="5">/);
  const order = ['<sheetPr', '<dimension', '<sheetViews', '<cols', '<sheetData', '<autoFilter', '<conditionalFormatting', '<pageMargins', '<pageSetup', '<ignoredErrors'].map(x => s1.indexOf(x)); assert.ok(order.every((x, i) => x > 0 && (!i || x > order[i - 1])), order.join());
  await a.ctx.close();
});

test('choosing dates and who: two years, one squad, and nothing to download', async () => {
  const a = await open({ phone: true }), p = a.page, set = async (id, v) => { await p.$eval('#' + id, (e, x) => { e.value = x; e.dispatchEvent(new Event('change', { bubbles: true })); }, v); }, off = () => p.isDisabled('.modal-wrap [data-m="go"]');
  await many(a); assert.deepEqual(await p.$$eval('[data-xmy]', b => b.map(x => x.textContent)), ['2026', '2025']); assert.deepEqual(await a.sticksOut(), []);
  await set('xmF', '2026-12-31'); assert.match(await a.text('#xmN'), /From must be on or before To/); assert.ok(await off()); await set('xmF', '2026-02-01'); await set('xmT', '2026-03-01'); assert.match(await a.text('#xmN'), /No parades between/); assert.ok(await off());
  await set('xmF', '2025-12-01'); await set('xmT', NEXT_SAT); await p.selectOption('#xmG', 'sq1'); assert.equal(await a.text('#xmN'), '4 parades · 12 people'); assert.ok(!await off());
  const f = await file(a), wb = X.read(f.raw), r = rows(wb, 'Attendance'); assert.equal(f.name, 'attendance_20-12-2025_to_19-12-2026.xlsx'); assert.match(r[1][0], /20\/12\/2025 to 19\/12\/2026 · Squad 1$/); assert.ok(r.slice(6, -3).every(x => x[2] === 'Squad 1'));
  assert.deepEqual(rows(wb, 'Groups').map(x => x[0]), ['Group', 'Squad 1', 'Total']); await many(a); await p.click('[data-xmy="2025"]'); assert.equal(await p.inputValue('#xmT'), '2025-12-31'); assert.match(await a.text('#xmN'), /^1 parade · /);
  /* left open for a week: "2026" still ends today */
  await p.click('[data-xmy="2026"]'); await a.press('no'); await p.clock.setFixedTime(new Date('2026-12-26T14:00:00+08:00')); await many(a); assert.equal(await p.inputValue('#xmT'), NEXT_SAT); assert.equal(await p.getAttribute('[data-xmy="2026"]', 'aria-pressed'), 'true');
  assert.deepEqual(a.errors, []); await a.ctx.close();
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
  const f = await file(a), wb = X.read(f.raw, { cellFormula: true, cellStyles: true }); assert.equal(f.name, '2026 Attendance Record and Summary.xlsx'); assert.deepEqual(wb.SheetNames, ['1H', '2H', 'REPORT']);
  const nm = i => 'MEMBER ' + String.fromCharCode(65 + i) + (i === 14 ? ' (left)' : ''), R = wb.Sheets.REPORT, rowOf = Object.fromEntries(cellsOf(R, 'A').map(x => [x[1], x[0]]));
  ['1H', '2H'].forEach((k, h) => {
    const ws = wb.Sheets[k], all = X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }), S = all[0].indexOf('Parades'); assert.equal(all[1][S], 5); assert.equal(all[1][S + 1], '%'); assert.match(ws[X.utils.encode_cell({ r: 1, c: S })].f, /^COUNTIF\(E\d+:[A-Z]+\d+,">0"\)$/);
    /* every Saturday of the half year has its column */
    const days = all[1].slice(4, S); assert.equal(days.length, 26); assert.deepEqual(all.filter(x => /^Squad/.test(x[1])).map(x => x[1]), ['Squad 1', 'Squad 2', 'Squad 3', 'Squad 4']);
    WHO.forEach((w, i) => { const r = all.findIndex(x => x[2] === nm(i)), x = all[r]; assert.equal(x[3], { sr: 'SNR', jr: 'JNR', pj: 'P-JNR', '': '-' }[w[0]]); assert.equal(x[S], w[3 + h], k + ' ' + nm(i)); assert.ok(Math.abs(x[S + 1] - w[3 + h] / 5) < 1e-9);
      assert.equal(x.slice(4, S).join(''), w[2].split(' ')[h].replace(/\./g, '').replace(/L/g, 'LT').replace(/E/g, 'L')); assert.match(ws[X.utils.encode_cell({ r, c: S })].f, /^SUMPRODUCT\(COUNTIF\(/); assert.match(ws[X.utils.encode_cell({ r, c: S + 1 })].f, /COUNTIF\(.*"N\/A"\)/); });
    /* Seniors first, then Juniors, Pre-Juniors, and those with no section */
    const sq1 = all.findIndex(x => x[1] === 'Squad 1'); assert.deepEqual(all.slice(sq1 + 1, sq1 + 6).map(x => x[3]), ['SNR', 'SNR', 'JNR', 'P-JNR', '']);
    const tot = t => all.find(x => x[2] === t).slice(4, S).filter(x => x !== 0); assert.deepEqual(tot('Marked'), h ? [14, 14, 13, 14, 14] : [14, 14, 13, 13, 13]); assert.equal(all.some(x => x[2] === '14 Feb: Chinese New Year <eve> & more'), !h);
  });
  /* REPORT: each section from the highest down */
  WHO.forEach((w, i) => { const r = rowOf[nm(i)], v = c => R[c + r].v; assert.deepEqual([v('B'), v('C')], [w[3], w[4]]); assert.ok(Math.abs(v('D') - w[3] - w[4]) < 1e-9 && Math.abs(v('E') - (w[3] + w[4]) / 10) < 1e-9, nm(i)); assert.equal(v('F'), w[5], nm(i)); assert.match(R['B' + r].f, /^IFERROR\(VLOOKUP\(\$A\d+,'1H'!\$C\$\d+:\$[A-Z]+\$\d+,29,FALSE\),0\)$/); assert.match(R['F' + r].f, /"Passed","Failed"/); });
  const col = cellsOf(R, 'A').map(x => x[1]), part = (t, n) => col.slice(col.indexOf(t) + 1, col.indexOf(t) + 1 + n); assert.deepEqual(part('Senior Section', 7), [0, 1, 2, 3, 4, 5, 6].map(nm)); assert.deepEqual(part('Junior Section', 4), [7, 8, 9, 10].map(nm)); assert.deepEqual(part('Pre-Junior Section', 3), [11, 12, 14].map(nm)); assert.deepEqual(part('Section not set', 1), [nm(13)]);
  assert.equal(R['B' + rowOf['Number of parades in 2026']].v, 10); assert.equal(R['B' + rowOf['Pass mark for the 1-year Service Badge']].v, 0.7); assert.match(R.F1.v, /^Qualify for 1-year Service Badge \(70% and above\)$/);
  const from = t => rowOf[t], list = (a1, b1) => cellsOf(R, 'B').filter(x => x[0] > from(a1) && x[0] < from(b1)).map(x => x[1]).filter(Boolean); assert.deepEqual(list('Best Attendance Award 2026', 'Good Attendance Award 2026'), [0, 1, 7, 8, 11, 12].map(nm)); assert.deepEqual(list('Good Attendance Award 2026', '3-year Service Badges qualified (Senior)'), [2, 3, 9].map(nm).concat('-'));
  const q = from('1-year Service Badges qualified'); assert.deepEqual([1, 2, 3].map(n => [R['B' + (q + n)].v, Math.round(R['C' + (q + n)].v * 1e4)]), [[6, 8571], [3, 7500], [2, 6667]]); assert.deepEqual(a.errors, []); await a.ctx.close();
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
