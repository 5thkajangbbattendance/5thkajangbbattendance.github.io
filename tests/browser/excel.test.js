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
  /* choosing dates has no such question */
  await a.act('excelMany').click(); await a.page.click('[data-xmk="any"]'); assert.equal(await a.page.isVisible('#xmS'), false); await a.press('no');
  /* next January: sections are moved up on New Year's Day (Malaysia time), and the report for 2026 stays as it was */
  await a.edit(`(db)=>{Object.keys(db).filter(k=>k.startsWith('people/')&&db[k].division==='jr').forEach(k=>{const p=db[k];p.division='sr';p.sectionHistory=(p.sectionHistory||[]).concat([{from:'jr',to:'sr',at:'2026-12-31T17:00:00Z'}]);});}`);
  await a.page.clock.setFixedTime(new Date('2027-01-02T10:00:00+08:00')); await a.go('report'); await a.act('excelMany').click(); await a.page.click('[data-xmy="2026"]'); await a.page.selectOption('#xmS', 'first'); assert.match(await a.text('#xmMvN'), /^1 member /); b = await book(a);
  ['H', 'I', 'J', 'K'].forEach(c => { assert.equal(b.sec['MEMBER ' + c], 'Junior Section'); assert.equal(b.div('2H')['MEMBER ' + c], 'JNR'); }); assert.equal(b.sec[L], 'Pre-Junior Section'); assert.equal(b.sec['MEMBER A'], 'Senior Section'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('year report: notes and the reason for no parade are comments on the cells', async () => {
  const a = await yearWith((db, ids, par) => { db['parades/' + par[0]].marks[ids[3]].memo = 'Exam & <trial> 学校有表演'; db['parades/' + par[9]].marks[ids[11]].memo = 'x'.repeat(120); ids.slice(0, 11).forEach(i => { const m = db['parades/' + par[6]].marks[i]; if (m) m.memo = 'Note ' + i; }); });
  const raw = (await file(a)).raw, wb = X.read(raw), z = X.CFB.read(raw, { type: 'buffer' }), txt = p => Buffer.from(X.CFB.find(z, p).content).toString('utf8'), at = h => Object.fromEntries(Object.entries(wb.Sheets[h]).filter(x => x[1] && x[1].c).map(([k, v]) => [k, v.c[0].t])), cell = (h, who, day) => { const all = X.utils.sheet_to_json(wb.Sheets[h], { header: 1, defval: '' }), mon = []; let m = ''; all[0].forEach((x, c) => { if (/^[A-Z][a-z]{2}$/.test(x)) m = x; mon[c] = m; });
    return X.utils.encode_cell({ r: who ? all.findIndex(x => x[2] === who) : 1, c: all[1].findIndex((x, c) => c > 3 && x + ' ' + mon[c] === day) }); };
  assert.deepEqual(at('1H'), { [cell('1H', 'MEMBER D', '10 Jan')]: 'Exam & <trial> 学校有表演', [cell('1H', '', '14 Feb')]: 'Chinese New Year <eve> & more' });
  const two = at('2H'); assert.equal(Object.keys(two).length, 12); assert.equal(two[cell('2H', 'MEMBER L', '12 Dec')], 'x'.repeat(120)); assert.match(two[cell('2H', 'MEMBER A', '15 Aug')], /^Note /);
  /* each comment has its box, with an id of its own, and REPORT has none */
  const ids = ['1', '2'].flatMap(n => [...txt('/xl/drawings/vmlDrawing' + n + '.vml').matchAll(/<v:shape id="([^"]+)"/g)].map(m => m[1])); assert.equal(ids.length, 14); assert.equal(new Set(ids).size, 14); assert.equal(X.CFB.find(z, '/xl/comments3.xml'), null); assert.match(txt('/xl/worksheets/sheet1.xml'), /<pageSetup [^>]*\/><legacyDrawing r:id="rId1"\/><\/worksheet>$/); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('year report: the 3-year Service Badge list comes from the One Year Service badges, and only for a login that sees badges', async () => {
  const seed = (db, ids) => { const one = 'b1', jr = 'b2', three = 'b3'; db['config/badges'] = { groups: [], items: [{ id: one, name: 'Senior One Year Service Badge (Silver)', sec: 'sr' }, { id: jr, name: 'Junior One Year Service Badge (Yellow)', sec: 'jr' }, { id: three, name: 'Three Year Service Badge', sec: 'sr' }, { id: 'b4', name: 'Junior Service Badge (Blue)', sec: 'sr' }, { id: 'b5', name: 'Link Badge', sec: 'sr' }] };
    Object.keys(db).filter(k => k.startsWith('register/')).forEach(k => delete db[k]);
    const reg = (i, t, id, more) => { db['register/r' + i] = { englishName: db['people/' + ids[i]].name.replace(/^Pte\. /, ''), section: i < 7 ? 'Senior' : 'Junior', badges: Object.assign(t.length ? { [id]: { on: t.at(-1), times: t } } : {}, more) }; };
    reg(0, ['2024-12-07', '2025-12-06'], one); reg(1, ['2024-12-07', '2025-12-06'], one, { [three]: { on: '2025-12-06' } }); reg(2, ['2025-12-06'], one, { b4: { on: '2026-12-12' }, b5: { on: '2025-12-06' } }); reg(3, ['2023-12-02', '2024-12-07', '2026-12-05'], one); reg(4, [], one); reg(6, ['2024-12-07', '2025-12-06'], one); reg(7, ['2024-12-07', '2025-12-06'], jr, { b5: { on: '2026-12-12' } }); reg(11, [], jr, { b5: { on: '2026-11-28' } }); };
  let a = await yearWith(seed), b = await book(a); const got = i => b.row['MEMBER ' + String.fromCharCode(65 + i)].slice(6), head = b.R[0]; assert.deepEqual(head.slice(6), ['One Year Service badges, with 2026', 'Notes']);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 11].map(got), [[3, '3-year Service Badge'], [3, ''], [2, ''], [3, '3-year Service Badge'], [1, ''], ['', ''], [2, ''], [3, ''], ['', '']]);
  const at = b.R.findIndex(r => r[0] === '3-year Service Badges qualified (Senior)'); assert.deepEqual(b.R.slice(at + 1, at + 4).map(r => r.slice(0, 2)), [['MEMBER A', 'Eligible'], ['MEMBER D', 'Eligible'], ['', '']]);
  /* the officers' badges: only those given this year, with rows left to type in */
  const names = t => { const i = b.R.findIndex(r => r[0] === t); return b.R.slice(i + 1, i + 4).map(r => [r[0], r[1]]); }; assert.deepEqual(names('Junior Service Badges'), [['MEMBER C', 'Eligible'], ['', ''], ['', '']]); assert.deepEqual(names('Link Badge'), [['MEMBER H', 'Eligible'], ['MEMBER L', 'Eligible'], ['', '']]); const r0 = b.R.findIndex(r => r[0] === 'MEMBER A') + 1; assert.equal(b.wb.Sheets.REPORT['G' + r0].f, `2+IF(F${r0}="Passed",1,0)`); assert.deepEqual(a.errors, []); await a.ctx.close();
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
  /* the choice stays for the next download, and choosing dates has no such question */
  await a.act('excelMany').click(); assert.equal(await a.page.inputValue('[data-xmb="sr"]'), '2'); await a.page.click('[data-xmk="any"]'); assert.equal(await a.page.isVisible('#xmB'), false); assert.deepEqual(a.errors, []); await a.ctx.close();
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
