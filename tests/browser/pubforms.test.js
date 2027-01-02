/* How the two public forms look (pub-look.css): they fit every screen, every word can be read in light and dark, what is missing is pointed out,
   and a form with every kind of question works from the first page to the last. What happens to a sent request is checked in leave.test.js. */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { start } = require('../lib/app');
let t; before(async () => { t = await start(); }); after(() => t.stop());
const SIZES = [[320, 568], [390, 844], [820, 1100], [1280, 800]];
const open = async (width, height, theme, where) => {
  const ph = width < 1000, a = await t.open({ context: await t.browser.newContext({ viewport: { width, height }, isMobile: ph, hasTouch: ph, colorScheme: theme, serviceWorkers: 'block', timezoneId: 'Asia/Kuala_Lumpur', locale: 'en-GB' }), path: where });
  await a.page.waitForSelector('#theForm,.state'); return a;
};
/* every piece of text on the page: its colour against what is behind it (4.5 to 1, or 3 to 1 for big letters) */
const faint = p => p.evaluate(() => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); cv.canvas.width = cv.canvas.height = 1;
  const rgba = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const back = e => { const l = []; for (let x = e; x; x = x.parentElement) { for (const c of [getComputedStyle(x).backgroundColor, x.matches('.fhead,.ok-hero') ? getComputedStyle(x, '::before').backgroundColor : '']) { if (!c) continue; const v = rgba(c); if (v[3] > 0) l.push(v); if (v[3] > .99) { return l.reverse().reduce((b, a) => over(a, b)); } } } return l.reverse().reduce((b, a) => over(a, b), [255, 255, 255, 1]); };
  const lum = c => { const f = c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const out = []; for (const e of document.querySelectorAll('.hdr *,#main *')) {
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !e.getClientRects().length || e.closest('.hp,option,[disabled]')) continue;
    const s = getComputedStyle(e), b = back(e), r = ratio(over(rgba(s.color), b), b), big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 700);
    if (r < (big ? 3 : 4.5)) out.push(e.textContent.trim().slice(0, 30) + ' ' + r.toFixed(2));
  } return out;
});

test('the leave form fits, reads well and can be filled in and sent, on every size in light and dark', async () => {
  for (const theme of ['light', 'dark']) await Promise.all(SIZES.map(async ([w, h]) => {
    const a = await open(w, h, theme, 'leave/'), p = a.page, at = theme + ' ' + w, ok = async s => { assert.deepEqual(await a.sticksOut(), [], at + ' ' + s); assert.deepEqual(await faint(p), [], at + ' ' + s); };
    assert.equal(await a.text('h1'), 'Apply for leave'); await ok('empty'); assert.equal(await p.evaluate(() => getComputedStyle(document.body).fontFamily.split(',')[0]), 'Figtree');
    /* the blue top reaches the top bar and both sides of the screen; the questions are one card */
    const g = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), q = [...document.querySelectorAll('.q')].map(x => x.getBoundingClientRect()); return { top: r('.fhead').top - r('.hdr').bottom, gaps: q.slice(1).map((x, i) => Math.round(x.top - q[i].bottom)), send: r('.send').top - q[q.length - 1].bottom, w: getComputedStyle(document.querySelector('.fhead'), '::before').width }; });
    assert.ok(Math.abs(g.top) <= 1, 'no gap under the bar: ' + g.top); assert.ok(g.gaps.every(x => x === -1 || x === 0), String(g.gaps)); assert.ok(g.send >= 12); assert.ok(parseFloat(g.w) >= w - 1);
    /* a box and a button can be told from the card they are on */
    assert.ok(await p.evaluate(() => { const n = c => c.match(/[\d.]+/g).slice(0, 3).map(Number), lum = c => { const f = n(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, back = lum(getComputedStyle(document.querySelector('.q')).backgroundColor); return ['#f_childName', '.opts.cols .opt span', '#f_dates'].every(s => { const x = lum(getComputedStyle(document.querySelector(s)).borderTopColor); return (Math.max(x, back) + .05) / (Math.min(x, back) + .05) >= 3; }); }), at + ' outlines');
    /* nothing filled in: each question says what it needs */
    await p.click('#sendBtn'); assert.equal(await p.locator('.q.bad .q-e:visible').count(), 4); await p.waitForFunction(() => document.activeElement.id === 'f_childName', null, { timeout: 3000 }); await ok('missing');
    await p.fill('#f_childName', 'Sample Name'); const sq = p.locator('.opts.cols .opt', { hasText: 'Squad 2' }); await sq.click(); assert.equal(await sq.locator('input').isChecked(), true); await p.waitForTimeout(250);   /* the colour fades in */
    const [on, off] = await p.$$eval('.opts.cols .opt span', l => [l.find(x => x.textContent === 'Squad 2'), l.find(x => x.textContent === 'Squad 3')].map(x => getComputedStyle(x).backgroundColor)); assert.notEqual(on, off, 'the chosen squad stands out');
    await p.keyboard.press('ArrowRight'); assert.equal(await p.locator('.opts.cols .opt', { hasText: 'Squad 3' }).locator('input').isChecked(), true, 'the arrow keys work too');
    await p.click('#f_dates'); await p.waitForSelector('.dp-pop'); await p.locator('.dp-pop .dp-d:not([disabled]):not(.out)').nth(20).click(); await p.waitForTimeout(250); assert.deepEqual(await a.sticksOut(), [], at + ' calendar'); const c = await p.$eval('.dp-pop', e => { const r = e.getBoundingClientRect(); return [r.left >= 0, r.right <= innerWidth, r.bottom <= innerHeight + 1]; }); assert.deepEqual(c, [true, true, true], at);
    await p.click('.dp-done'); await p.fill('#f_reason', 'Family trip'); assert.equal(await p.locator('.q.bad').count(), 0); await ok('filled in');
    await p.click('#sendBtn'); await p.waitForSelector('.ok-hero'); assert.match(await a.text('.copy'), /L-[A-Z0-9]{5}[\s\S]*Sample Name[\s\S]*Squad 3[\s\S]*Family trip/); await ok('sent'); assert.deepEqual(a.errors, []); await a.ctx.close();
  }));
});

/* the sample form is replaced by one with every kind of question on three pages */
const Q = [{ id: 'a', type: 'short', label: 'Full name', required: true }, { id: 'b', type: 'choice', label: 'Shirt size', required: true, options: ['S', 'M', 'L'], other: true }, { id: 'c', type: 'checks', label: 'Which sessions?', options: ['Friday', 'Saturday morning with a very long description that wraps to the next line'], other: true },
  { id: 's1', type: 'section', label: 'Your views', help: 'A short **section** note.' }, { id: 'd', type: 'scale', label: 'How was camp?', min: 1, max: 10, lo: 'Poor', hi: 'Excellent' }, { id: 'e', type: 'rating', label: 'Rate the food', max: 5, icon: 'star', required: true }, { id: 'f', type: 'mcgrid', label: 'Rate each part', rows: ['Food', 'Games'], cols: ['Poor', 'Fair', 'Good', 'Great'] }, { id: 't', type: 'text', label: 'Please note', help: 'Bring a hat.' },
  { id: 's2', type: 'section', label: 'Last part' }, { id: 'g', type: 'datetime', label: 'Arrival' }, { id: 'i', type: 'file', label: 'Health form', maxFiles: 2 }, { id: 'j', type: 'agree', label: 'I agree that photos may be used on the company website.', required: true }, { id: 'k', type: 'email', label: 'Email' }];
const page = status => { const s = fs.readFileSync(path.join(__dirname, '../../form/index.html'), 'utf8'), r = /var DEMO=\{[\s\S]*?\}\]\}\};/; assert.match(s, r); return s.replace(r, () => 'var DEMO=' + JSON.stringify({ 'f-x': { title: 'Camp 2027 feedback and travel details', desc: 'Tell us how it went.\nMore at https://example.org/camp', eventDate: '2027-06-05', place: 'Port Dickson', status, closesAtMs: 0, thanks: 'Thank you!', cover: '', questions: Q } }) + ';'); };
const swap = async (a, status) => { await a.page.route(u => /\/form\/\?/.test(u.href), r => r.fulfill({ contentType: 'text/html', body: page(status) })); await a.page.reload(); await a.page.waitForSelector('#theForm,.state'); };

test('a sign-up form with every kind of question fits, reads well and goes from page to page to Sent', async () => {
  for (const theme of ['light', 'dark']) await Promise.all(SIZES.map(async ([w, h]) => {
    const a = await open(w, h, theme, 'form/?id=f-x'), p = a.page, at = theme + ' ' + w, ok = async s => { assert.deepEqual(await a.sticksOut(), [], at + ' ' + s); assert.deepEqual(await faint(p), [], at + ' ' + s); };
    await ok('not found'); await swap(a, 'open'); await ok('1'); await p.click('#nextBtn'); assert.equal(await p.locator('.q.bad').count(), 2); await ok('1 missing');
    await p.fill('#q_a', 'Sample Name'); await p.locator('label.opt', { hasText: /^M$/ }).click(); await ok('1 filled in'); await p.click('#nextBtn'); await p.waitForSelector('.sec h2'); assert.match(await a.text('.prog'), /Page 2 of 3/); await ok('2');
    /* phones: a scale of ten in two rows of five, and a grid of four answers that fits from 360 wide */
    if (w < 500) { const rows = await p.$$eval('.sc-c', l => { const o = {}; l.forEach(x => { const y = Math.round(x.getBoundingClientRect().top); o[y] = (o[y] || 0) + 1; }); return Object.values(o); }); assert.deepEqual(rows, [5, 5]); } if (w >= 360) assert.ok(await p.$eval('.gwrap', e => e.scrollWidth <= e.clientWidth + 1), 'the grid fits ' + w);
    await p.locator('.rt-c').nth(3).click(); await p.click('#nextBtn'); await p.waitForSelector('#sendBtn'); await ok('3'); await p.locator('#q_j').check(); await p.click('#sendBtn'); await p.waitForSelector('.ok-hero'); await ok('sent'); assert.match(await a.text('.copy'), /F-[A-Z0-9]{5}/);
    await swap(a, 'closed'); assert.match(await a.text('#main'), /This form is closed/); await ok('closed'); assert.deepEqual(a.errors, []); await a.ctx.close();
  }));
});
