/* Opens the built pages in a real browser, in demo mode (invented names, nothing leaves the browser), at a fixed time.
   Tests press the same buttons people press, then read what was saved. */
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { execSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const DB_KEY = 'bb5kj-parade-demo-v3';
/* Parade HQ has two looks. The tests run in the new one; BB_LOOK=old runs them in the old one. */
const LOOK = process.env.BB_LOOK === 'old' ? 'old' : 'new';

/* Playwright is used from this folder if it is installed here, or from the computer's global packages. */
function playwright() {
  try { return require('playwright'); } catch (e) { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
}

function serve() {
  return new Promise(ok => {
    const s = http.createServer((q, r) => {
      let p = path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(r);
    });
    s.listen(0, '127.0.0.1', () => ok({ url: 'http://127.0.0.1:' + s.address().port + '/', close: () => { s.closeAllConnections(); s.close(); } }));
  });
}

/* Malaysia time -> a moment. The usual test time is a Saturday during parade. */
const at = (date, time) => new Date(date + 'T' + (time || '14:00') + ':00+08:00');
const SAT = '2026-12-19', LAST_SAT = '2026-12-12', NEXT_SAT = '2026-12-26';
const PHONE = { width: 390, height: 844 }, DESKTOP = { width: 1280, height: 900 };

/* One browser for a test file: const t = await start(); ... await t.stop(); */
async function start() {
  const server = await serve(), browser = await playwright().chromium.launch();
  /* config: null for demo mode, or a Firebase config (emulator tests); sdk(url): the file to use for a Firebase script */
  async function open(o = {}) {
    const size = o.phone ? (o.phone === true ? PHONE : o.phone) : DESKTOP;
    const ctx = o.context || await browser.newContext({ viewport: size, isMobile: !!o.phone, hasTouch: !!o.phone, locale: 'en-GB', timezoneId: 'Asia/Kuala_Lumpur', serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(String(e && e.message || e)));
    if (o.at !== false) await page.clock.install({ time: o.at || at(SAT) });
    await page.route('**/*', r => {
      const u = r.request().url();
      if (u.endsWith('/firebase-config.js')) return r.fulfill({ contentType: 'text/javascript', body: 'window.BB_FIREBASE_CONFIG=' + JSON.stringify(o.config || null) + ';' });
      if (o.sdk && o.sdk(u)) return r.fulfill({ contentType: 'text/javascript', path: o.sdk(u) });
      if (u.startsWith(server.url) || /^(data|blob):/.test(u) || (o.config && /^http:\/\/127\.0\.0\.1:/.test(u))) return r.continue();
      return r.abort();                                     /* no test ever talks to the internet */
    });
    const drawAll = () => page.addStyleTag({ content: '*{content-visibility:visible!important}' }), app = make(page, ctx, errors, drawAll);
    await page.goto(server.url + (o.path || 'attendance/'));
    /* the browser draws list rows only as they come on screen, and an undrawn row reads as empty; draw them all */
    await drawAll();
    if (o.edit) { await app.waitReady(); await app.edit(o.edit, o.editArg); }
    /* the old look is saved with the company settings, the way the Owner chooses it */
    else if (LOOK === 'old' && !o.path && !o.config) { await app.waitReady(); if (((await app.db())['config/org'] || {}).look !== 'old') await app.edit(() => {}); }
    if (!o.path) await app.waitReady();
    if (o.as) await app.as(o.as);
    if (o.go) await app.go(o.go);
    return app;
  }
  function make(page, ctx, errors, drawAll) {
    const app = {
      page, ctx, errors, url: server.url,
      waitReady: () => page.waitForSelector('#view .ph', { timeout: 15000 }),
      /* everything saved in the demo database */
      db: () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), DB_KEY),
      /* change the sample data before a test: edit((db, arg) => { ... }) */
      async edit(fn, arg) {
        await page.evaluate(([k, src, a, look]) => { const db = JSON.parse(localStorage.getItem(k)); (0, eval)('(' + src + ')')(db, a); if (look === 'old') db['config/org'] = Object.assign({ look }, db['config/org']); localStorage.setItem(k, JSON.stringify(db)); }, [DB_KEY, fn.toString(), arg === undefined ? null : arg, LOOK]);
        await page.reload(); await app.waitReady(); await drawAll();
      },
      /* preview as another login, the way the Settings pop-up does it */
      async as(uid) {
        await page.locator('[data-act="settings"]:visible').first().click();
        await page.selectOption('#viewAs', uid);
        await page.keyboard.press('Escape');
        await page.waitForSelector('.modal-wrap', { state: 'detached' });
      },
      async go(id) {
        await page.evaluate(h => { location.hash = h; }, id);
        await page.waitForFunction(h => location.hash === '#' + h && document.querySelector('#view').childElementCount > 0, id);
      },
      hash: () => page.evaluate(() => location.hash),
      /* press a pop-up's button */
      press: v => page.locator('.modal-wrap [data-m="' + v + '"]:visible').last().click(),
      /* a pop-up puts the cursor in its first box a moment after it opens; wait for that before typing in it */
      dialog: () => page.waitForFunction(() => { const m = [...document.querySelectorAll('.modal-wrap')].pop(); return m && m.contains(document.activeElement); }),
      act: (a, more) => page.locator('#view [data-act="' + a + '"]' + (more || '')).first(),
      async toast(re) { await page.waitForFunction(s => [...document.querySelectorAll('.toast')].some(t => new RegExp(s, 'i').test(t.textContent)), re.source, { timeout: 8000 }); },
      text: s => page.locator(s || '#view').first().innerText(),
      nav: () => page.$$eval('#sideNav a[data-page],#sideNav a[data-pages]', a => a.flatMap(x => (x.dataset.page || x.dataset.pages).split(' '))),
      /* clear one mark: the old look has an x for it, the new one clears when the same mark is pressed again */
      async clear(pid) { const row = '#view .row[data-pid="' + pid + '"] .marks '; await page.locator(row + (LOOK === 'old' ? '.mk[data-s="U"]' : '.mk[aria-pressed="true"]')).click(); },
      /* open one group (sq1, officers ...) on the page where it is marked */
      async group(g) { if (LOOK === 'new') return app.act('n2g', '[data-g="' + g + '"]').click(); if (await app.act('msq', '[data-v="' + g + '"]').count()) await app.act('msq', '[data-v="' + g + '"]').click(); },
      /* clear a whole group; the question is answered with Yes */
      async clearAll(g) { if (LOOK === 'old') await app.act('revoke', '[data-g="' + g + '"]').click(); else { await app.act('n2more', '[data-g="' + g + '"]').click(); await app.press('U'); await page.waitForSelector('.modal-wrap [data-m="yes"]'); } await app.press('yes'); },
      mark: (pid, s) => page.locator('#view .row[data-pid="' + pid + '"] .mk[data-s="' + s + '"]'),
      /* what sticks out sideways past the screen (things inside a box that scrolls sideways on purpose are fine) */
      sticksOut: () => page.evaluate(() => {
        const W = document.documentElement.clientWidth, out = [];
        if (document.documentElement.scrollWidth > W + 1) out.push('page is ' + document.documentElement.scrollWidth + ' wide on a ' + W + ' screen');
        for (const e of document.body.querySelectorAll('*')) {
          const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.left < -1000 || (r.right <= W + 1 && r.left >= -1)) continue;   /* -9999 = hidden on purpose */
          let ok = false; for (let p = e; p && p !== document.body; p = p.parentElement) { const c = getComputedStyle(p); if ((p !== e && /auto|scroll|hidden|clip/.test(c.overflowX)) || c.position === 'fixed' || c.visibility === 'hidden' || c.clipPath !== 'none' || c.clip !== 'auto') { ok = true; break; } }
          if (!ok) out.push(e.tagName.toLowerCase() + '.' + String(e.className.baseVal || e.className).trim().replace(/\s+/g, '.') + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
        }
        return out.slice(0, 5);
      }),
      close: () => page.close()
    };
    return app;
  }
  return { open, url: server.url, browser, stop: async () => { await browser.close(); server.close(); } };
}

/* Waits until fn gives a true value (saves arrive a moment after a click). */
async function until(fn, what, ms = 6000) {
  const end = Date.now() + ms; let v;
  for (;;) { v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('Timed out: ' + (what || fn)); await new Promise(r => setTimeout(r, 40)); }
}
module.exports = { LOOK, start, at, until, serve, playwright, ROOT, SAT, LAST_SAT, NEXT_SAT, PHONE, DESKTOP };
