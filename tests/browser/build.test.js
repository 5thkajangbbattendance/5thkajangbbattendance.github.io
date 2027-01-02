/* The pages people open are built from app.html, site.html and the others. If someone forgets "node build.js", this says so. */
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process'), { ROOT } = require('../lib/app');

test('the built pages are up to date', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bb-build-'));
  try {
    for (const f of fs.readdirSync(ROOT)) if (/\.(html|js|css)$/.test(f)) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
    execFileSync(process.execPath, ['build.js'], { cwd: dir });
    for (const f of ['index.html', 'attendance/index.html', 'attendance/sw.js', 'attendance/manifest.webmanifest', 'uniform/index.html', 'form/index.html', 'notices/index.html', 'leave/index.html', 'me/index.html'])
      assert.ok(fs.readFileSync(path.join(dir, f)).equals(fs.readFileSync(path.join(ROOT, f))), f + ' is out of date: run node build.js');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('no roster files or spreadsheets are in the repo', () => {
  const files = execFileSync('git', ['ls-files'], { cwd: ROOT }).toString();
  assert.doesNotMatch(files, /\.(csv|xlsx?|db)$/im); assert.doesNotMatch(files, /^data\//m);
});

test('no two functions in Parade HQ have the same name (the later one would silently replace the first)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'app.html'), 'utf8'), main = src.slice(src.indexOf('<!-- BB-REVIEW -->')) + '\n' + fs.readFileSync(path.join(ROOT, 'hq-look.js'), 'utf8'), names = [...main.matchAll(/^(?:function (\w+)\(|(ACT\.\w+|ON\.\w+|VIEWS\.\w+)=)/gm)].map(m => m[1] || m[2]);
  assert.ok(names.length > 500, names.length + ' found'); assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});
