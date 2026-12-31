/* Member login in the database: Seniors only, their own record only, one code once. */
'use strict';
const { test, before, after, beforeEach } = require('node:test');
const { open, onlyFor, yes, no, now, only } = require('../lib/rules');
let r; before(async () => { r = await open('member'); }); after(() => r.stop());
const later = () => Date.now() + 864e5, code = (pid, x) => Object.assign({ pid, name: 'X', squad: 1, by: 'o', at: 'x', expMs: later() }, x);
beforeEach(() => r.reset({ 'config/memberView': { on: true }, 'memberCodes/AAAAAA': code('sr1'), 'memberCodes/BBBBBB': code('jr1'), 'memberCodes/CCCCCC': code('sr2', { expMs: Date.now() - 1 }), 'memberCodes/DDDDDD': code('gone'),
  'memberView/sr1/parts/att': { marks: {} }, 'memberView/sr2/parts/att': { marks: {} }, 'memberView/jr1/parts/att': { marks: {} }, 'memberView/_status': { d: {} } }));
/* the same three writes, in one save, that the member page makes */
function join(uid, c, pid, o = {}) {
  const db = r.db(uid), b = db.batch(), u = o.user || uid;
  b.set(db.doc('memberLogins/' + uid), Object.assign({ pid, username: u, code: c, active: true, at: now() }, o.login)); if (!o.keepCode) b.update(db.doc('memberCodes/' + c), { used: true, uid }); if (!o.noName) b.set(db.doc('memberNames/' + u), { email: uid + '@x.test', uid }); return b.commit();
}
const view = (uid, pid) => r.db(uid).doc('memberView/' + pid + '/parts/att').get();

test('a Senior with a code gets in and reads only their own record', async () => {
  await yes(join('kid', 'AAAAAA', 'sr1')); await yes(view('kid', 'sr1')); await no(view('kid', 'sr2')); const db = r.db('kid'); await yes(db.doc('memberView/_status').get()); await yes(db.doc('memberLogins/kid').update({ lastIn: now() }));
  for (const p of ['people/sr1', 'people/sr2', 'register/r1', 'parades/2026-12-12', 'staff/owner', 'leaveRequests/x', 'memberLogins/other', 'memberView/_index', 'services/s', 'cshours/sr1', 'config/org']) await no(db.doc(p).get());
  await no(db.collection('people').get()); await no(db.collection('memberLogins').get()); await no(db.doc('memberView/sr1/parts/att').set({ marks: { x: 'P' } })); await no(db.doc('people/sr1').update({ rank: 'X' })); await no(db.collection('activity').add({ by: 'kid' }));
});
test('refused: Junior, no longer active, expired code, used code, wrong member', async () => {
  await no(join('a', 'BBBBBB', 'jr1')); await no(join('a', 'DDDDDD', 'gone')); await no(join('a', 'CCCCCC', 'sr2')); await no(join('a', 'AAAAAA', 'sr2')); await no(join('a', 'ZZZZZZ', 'sr1')); await yes(join('kid', 'AAAAAA', 'sr1')); await no(join('b', 'AAAAAA', 'sr1'));
});
test('refused: skipping a step, adding fields, a taken username, or a staff login', async () => {
  await no(join('a', 'AAAAAA', 'sr1', { keepCode: true })); await no(join('a', 'AAAAAA', 'sr1', { noName: true })); await no(join('a', 'AAAAAA', 'sr1', { login: { active: false } })); await no(join('a', 'AAAAAA', 'sr1', { login: { admin: true } })); await no(join('a', 'AAAAAA', 'sr1', { user: 'A B' })); await no(join('sq1', 'AAAAAA', 'sr1'));
  await r.put({ 'memberCodes/EEEEEE': code('sr2') }); await yes(join('kid', 'AAAAAA', 'sr1', { user: 'hannah' })); await no(join('b', 'EEEEEE', 'sr2', { user: 'hannah' }));
});
test('a member cannot point their login at someone else or turn it back on', async () => {
  await yes(join('kid', 'AAAAAA', 'sr1')); const d = r.db('kid').doc('memberLogins/kid'); await no(d.update({ pid: 'sr2' })); await no(d.delete()); await yes(r.db('admin').doc('memberLogins/kid').update({ active: false })); await no(view('kid', 'sr1')); await no(d.update({ active: true })); await no(d.update({ lastIn: now() }));
});
test('access stops at once: no longer Senior, off the roll, or Member login off', async () => {
  await yes(join('kid', 'AAAAAA', 'sr1')); const p = await r.read('people/sr1');
  for (const x of [{ division: 'jr' }, { division: '' }, { active: false }, { section: 'primers' }]) { await r.put({ 'people/sr1': Object.assign({}, p, x) }); await no(view('kid', 'sr1')); } await r.put({ 'people/sr1': p }); await yes(view('kid', 'sr1'));
  await r.put({ 'config/memberView': { on: false } }); await no(view('kid', 'sr1')); await r.put({ 'memberCodes/EEEEEE': code('sr2') }); await no(join('b', 'EEEEEE', 'sr2'));
});
test('only Member logins staff make codes and turn logins off; only they switch it on', async () => {
  const ALL = ['owner', 'admin', 'pc', 'sq1', 'cs', 'web', 'uni', 'revoked', 'nothing', null], ok = ['owner', 'admin'];
  await onlyFor(ok, ALL, async u => { await r.db(u).doc('memberCodes/FFFFFF').set(code('sr2')); await r.db(u).doc('memberCodes/FFFFFF').delete(); }, 'make code'); await no(r.db('admin').doc('memberCodes/abc').set(code('sr2'))); await no(r.db('admin').doc('memberCodes/FFFFFF').set(code('sr2', { used: false })));
  await onlyFor(ok, ALL, u => r.db(u).doc('config/memberView').set({ on: true }), 'switch'); await yes(join('kid', 'AAAAAA', 'sr1')); await onlyFor(ok, ALL, u => r.db(u).doc('memberLogins/kid').update({ active: false }), 'turn off'); await onlyFor(ok, ALL, u => r.db(u).doc('memberLogins/kid').update({ pid: 'sr2' }).then(() => { throw new Error('pid changed'); }, e => { if (ok.includes(u)) return; throw e; }), 'change member');
});
test('copies: each login writes only the part it looks after, for people it marks', async () => {
  const w = (u, pid, part) => r.db(u).doc('memberView/' + pid + '/parts/' + part).set({ x: 1 });
  await yes(w('sq1', 'sr1', 'att')); await no(w('sq1', 'sr2', 'att')); for (const p of ['badges', 'cs', 'leave', 'profile', 'other']) await no(w('sq1', 'sr1', p)); await yes(w('cs', 'sr1', 'cs')); await no(w('cs', 'sr1', 'att')); for (const p of ['att', 'badges', 'cs', 'leave', 'profile']) await yes(w('admin', 'sr1', p)); await no(w('admin', 'sr1', 'other'));
  await r.put({ 'staff/lone': only({ read: ['leave'], write: ['leave'] }) }); await yes(w('lone', 'sr1', 'att')); await yes(w('lone', 'sr2', 'leave')); for (const p of ['badges', 'cs', 'profile']) await no(w('lone', 'sr1', p));
  await r.put({ 'config/memberView': { on: false } }); await no(w('admin', 'sr1', 'att'));
});
