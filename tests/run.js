/* Runs the tests.  node run.js            everything
                    node run.js browser    the pages only (quick, no Java needed)
                    node run.js rules      the database rules and the full sign-in test (starts Google's emulator)
                    node run.js marking    only files with "marking" in their name */
'use strict';
const { spawn } = require('node:child_process'), fs = require('node:fs'), path = require('node:path'), net = require('node:net'), os = require('node:os');
const want = process.argv[2] || '', AT_ONCE = Math.max(1, Math.min(4, os.cpus().length));
const files = ['browser', 'rules'].flatMap(d => fs.readdirSync(path.join(__dirname, d)).filter(f => f.endsWith('.test.js')).map(f => d + '/' + f)).filter(f => !want || (['browser', 'rules'].includes(want) ? f.startsWith(want + '/') : f.includes(want)) && !(process.env.BB_LOOK === 'old' && f === 'browser/look.test.js'));   /* that file is about the new look only */
if (!files.length) { console.error('No test file matches "' + want + '".'); process.exit(1); }
const busy = port => new Promise(r => { const s = net.connect(port, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(true); }).on('error', () => r(false)); });

async function emulator() {
  if (await busy(8080) && await busy(9099)) return async () => {};                 /* already running */
  const p = spawn(process.execPath, [require.resolve('firebase-tools/lib/bin/firebase.js'), 'emulators:start', '--project', 'demo-bb', '--only', 'auth,firestore'], { cwd: __dirname, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; const gone = new Promise(r => p.on('exit', r));
  await new Promise((ok, fail) => {
    const see = d => { log += d; if (/All emulators ready/.test(log)) ok(); }; p.stdout.on('data', see); p.stderr.on('data', see);
    p.on('exit', () => fail(new Error('The emulator did not start (it needs Java 11 or newer):\n' + log)));
  });
  return async () => { p.kill('SIGINT'); await gone; };
}
function run(file) {
  return new Promise(done => {
    const t0 = Date.now(), p = spawn(process.execPath, ['--test', '--test-force-exit', '--test-reporter=spec', file], { cwd: __dirname }); let out = '', late = false;
    const stop = setTimeout(() => { late = true; p.kill('SIGKILL'); }, 180000);
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
    p.on('close', code => {
      clearTimeout(stop); const n = k => +(out.match(new RegExp('^ℹ ' + k + ' (\\d+)', 'm')) || [])[1] || 0, ok = code === 0 && !late && n('pass') > 0;
      console.log((ok ? 'PASS ' : 'FAIL ') + file.padEnd(32) + String(n('pass')).padStart(3) + ' passed' + (n('fail') ? ', ' + n('fail') + ' failed' : '') + '  ' + Math.round((Date.now() - t0) / 1000) + ' s');
      if (!ok) console.log(late ? 'Stopped after 3 minutes.\n' + out : out.includes('failing tests:') ? out.slice(out.indexOf('failing tests:')) : out);
      done({ ok, pass: n('pass'), fail: n('fail') });
    });
  });
}
(async () => {
  const t0 = Date.now(), stop = files.some(f => f.startsWith('rules/')) ? await emulator() : async () => {}, results = [], queue = files.slice();
  try { await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) results.push(await run(queue.shift())); })); } finally { await stop(); }
  const bad = results.filter(r => !r.ok).length, sum = k => results.reduce((a, r) => a + r[k], 0);
  console.log('\n' + (bad ? bad + ' of ' + files.length + ' files FAILED' : 'All good') + ': ' + sum('pass') + ' tests passed' + (sum('fail') ? ', ' + sum('fail') + ' failed' : '') + ' in ' + Math.round((Date.now() - t0) / 1000) + ' s');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
