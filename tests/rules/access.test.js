/* Who may read and change each part of the database. The website hides pages; these rules are what really keeps people out. */
'use strict';
const { test, before, after, beforeEach } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { open, onlyFor, only, yes, no, now, G, RULES } = require('../lib/rules');
let r; before(async () => { r = await open('access'); }); after(() => r.stop());
beforeEach(() => r.reset({
  'register/r1': { englishName: 'Senior One', dob: '2010-01-01', rank: 'Private', section: 'Senior', badges: {} }, 'duties/2026-12-19': { slots: {} }, 'parades/2026-12-12': { status: 'open', marks: {} },
  'changes/c1': { by: 'owner' }, 'activity/a1': { by: 'owner' }, 'enquiries/q1': { parentName: 'A' }, 'leaveRequests/l1': { childName: 'A', status: 'new' }, 'orders/o1': { source: 'manual', status: 'new' },
  'services/s1': { name: 'S' }, 'cshours/sr1': { entries: {} }, 'csgroups/g1': { name: 'G' }, 'config/drive': { url: 'x' }, 'uniformRounds/r1': { name: 'R' }, 'formResponses/f1': { formId: 'x' },
  'inventoryItems/i1': { name: 'Belt', createdAt: '1' }, 'roles/x': { name: 'X' }, 'posts/draft': { published: false }, 'posts/live': { published: true }, 'notices/draft': { published: false }, 'notices/live': { published: true },
  'memberCodes/ABCDEF': { pid: 'sr1' }, 'memberLogins/m1': { pid: 'sr1', active: true, username: 'm' }, 'config/org': { orgName: 'X' }, 'config/activity': { on: true }, 'forms/f': { status: 'open' }
}));
const ALL = ['owner', 'admin', 'pc', 'sq1', 'cs', 'web', 'uni', 'revoked', 'nothing', 'stranger', null];
const STAFF = ['owner', 'admin', 'pc', 'sq1', 'cs', 'web', 'uni', 'nothing'];
const READ = {
  'people/sr1': ['owner', 'admin', 'pc', 'sq1', 'cs'], 'register/r1': ['owner', 'admin'], 'parades/2026-12-12': ['owner', 'admin', 'pc', 'sq1'], 'duties/2026-12-19': STAFF,
  'changes/c1': ['owner', 'admin'], 'activity/a1': ['owner', 'admin'], 'enquiries/q1': ['owner', 'admin', 'web'], 'leaveRequests/l1': ['owner', 'admin'], 'orders/o1': ['owner', 'admin', 'web', 'uni'],
  'services/s1': ['owner', 'admin', 'pc', 'sq1', 'cs'], 'cshours/sr1': ['owner', 'admin', 'pc', 'sq1', 'cs'], 'csgroups/g1': ['owner', 'admin', 'pc', 'sq1', 'cs'], 'config/drive': ['owner', 'admin', 'web', 'uni'],
  'uniformRounds/r1': ['owner', 'admin', 'web', 'uni'], 'formResponses/f1': ['owner', 'admin', 'web'], 'inventoryItems/i1': ['owner', 'admin', 'pc', 'sq1', 'uni'], 'roles/x': STAFF, 'staff/admin': STAFF,
  'config/org': STAFF, 'config/activity': STAFF, 'config/badges': STAFF, 'config/rosterIndex': STAFF, 'config/recovery': [], 'posts/draft': ['owner', 'admin', 'web'], 'posts/live': ALL, 'notices/draft': ['owner', 'admin', 'web'], 'notices/live': ALL,
  'config/owner': ALL, 'config/site': ALL, 'config/status': ALL, 'config/uniform': ALL, 'config/leave': ALL, 'config/memberView': ALL, 'config/payproof': ALL, 'team/t': ALL, 'uniformItems/u': ALL, 'forms/f': ALL, 'logins/x': ALL, 'memberCodes/ABCDEF': ALL, 'memberNames/x': ALL,
  'memberLogins/m1': ['owner', 'admin'], 'memberView/sr1/parts/att': [], 'memberView/_status': STAFF, 'memberView/_index': ['owner', 'admin'], 'anything/else': []
};
for (const [p, who] of Object.entries(READ)) test('read ' + p, () => onlyFor(who, ALL, u => r.db(u).doc(p).get(), 'read ' + p));

const LIST = { staff: STAFF, people: ['owner', 'admin', 'pc', 'sq1', 'cs'], logins: [], memberCodes: ['owner', 'admin'], memberLogins: ['owner', 'admin'], memberNames: [], leaveRequests: ['owner', 'admin'], orders: ['owner', 'admin', 'web', 'uni'], forms: ['owner', 'admin', 'web'], enquiries: ['owner', 'admin', 'web'], posts: ['owner', 'admin', 'web'] };
for (const [c, who] of Object.entries(LIST)) test('list ' + c, () => onlyFor(who, ALL, u => r.db(u).collection(c).get(), 'list ' + c));

const WRITE = {
  'people/new': ['owner', 'admin'], 'register/new': ['owner', 'admin'], 'config/rosterIndex': ['owner', 'admin'], 'config/badges': ['owner', 'admin'], 'config/org': ['owner'], 'config/recovery': ['owner'], 'config/activity': ['owner'], 'roles/new': ['owner'],
  'staff/new': ['owner'], 'logins/new': ['owner'], 'posts/new': ['owner', 'admin', 'web'], 'team/new': ['owner', 'admin', 'web'], 'postImages/new': ['owner', 'admin', 'web'], 'config/site': ['owner', 'admin', 'web'], 'notices/new': ['owner', 'admin', 'web'], 'forms/new': ['owner', 'admin', 'web'],
  'uniformItems/new': ['owner', 'admin', 'web', 'uni'], 'config/uniform': ['owner', 'admin', 'web', 'uni'], 'uniformRounds/new': ['owner', 'admin', 'web', 'uni'], 'config/drive': ['owner', 'admin'], 'services/new': ['owner', 'admin', 'cs'], 'csgroups/new': ['owner', 'admin', 'cs'], 'cshours/new': ['owner', 'admin', 'cs'], 'anything/else': []
};
for (const [p, who] of Object.entries(WRITE)) test('write ' + p, () => { let n = 0; return onlyFor(who, ALL, u => r.db(u).doc(p).set({ x: ++n }), 'write ' + p); });   /* a new value each time: saving what is already there is not a change */

const EDIT = { 'orders/o1': ['owner', 'admin', 'web', 'uni'], 'leaveRequests/l1': ['owner', 'admin'], 'enquiries/q1': ['owner', 'admin', 'web'], 'formResponses/f1': ['owner', 'admin', 'web'], 'staff/admin': ['owner'], 'changes/c1': [], 'activity/a1': [] };
for (const [p, who] of Object.entries(EDIT)) test('change and delete ' + p, async () => {
  await onlyFor(who, ALL, u => r.db(u).doc(p).update({ status: 'by ' + u }), 'change ' + p); const d = await r.read(p);
  await onlyFor(who, ALL, async u => { await r.db(u).doc(p).delete(); await r.put({ [p]: d }); }, 'delete ' + p);
});

test('nobody can give themselves a role or become the Owner', async () => {
  for (const u of ['admin', 'sq1', 'nothing', 'stranger']) {
    const db = r.db(u), s = db.doc('staff/' + u);
    await no(s.set({ duty: 'owner', active: true, name: u })); await no(s.set({ duty: 'owner', active: true, name: u, recoveryKey: 'wrong' })); await no(s.set({ duty: 'admin', active: true, name: u })); await no(db.doc('config/owner').set({ uid: u }));
  }
  await no(r.db('admin').doc('staff/admin').update({ access: { read: G, write: G, see: G, mark: G } })); await no(r.db('revoked').doc('staff/revoked').update({ active: true }));
});

test('the right recovery key makes a new Owner', async () => {
  const db = r.db('newowner'), b = db.batch(); b.set(db.doc('staff/newowner'), { duty: 'owner', active: true, name: 'N', recoveryKey: 'secret-key-1' }); b.set(db.doc('config/owner'), { uid: 'newowner' }); await yes(b.commit());
});

test('the first Owner can be set up only while there is none', async () => {
  await r.env.clearFirestore(); const mk = u => { const db = r.db(u), b = db.batch(); b.set(db.doc('staff/' + u), { duty: 'owner', active: true, name: u }); b.set(db.doc('config/owner'), { uid: u }); return b.commit(); };
  await yes(mk('first')); await no(mk('second'));
});

test('one permission in a role opens one area only', async () => {
  const AREA = { roster: 'people/x', duty: 'duties/2026-12-26', badges: 'config/badges', cs: 'services/x', web: 'team/x', notices: 'notices/x', unisetup: 'uniformItems/x', drive: 'config/drive', leave: 'config/leave', run: 'parades/2020-01-04' };
  const data = p => p.startsWith('duties') ? { slots: {} } : p === 'config/leave' ? { open: true } : p.startsWith('parades') ? { status: 'off' } : { name: 'x' };
  for (const [k, p] of Object.entries(AREA)) { await r.put({ ['staff/w-' + k]: only({ read: [k], write: [k] }), ['staff/r-' + k]: only({ read: [k] }) }); await yes(r.db('w-' + k).doc(p).set(data(p))); await no(r.db('r-' + k).doc(p).set(data(p))); }
  for (const k of Object.keys(AREA)) for (const [j, p] of Object.entries(AREA)) if (j !== k && !(k === 'roster' && j === 'badges')) await no(r.db('w-' + k).doc(p).set(data(p)));
});

test('Member profiles can read the roll and attendance, but not change them', async () => {
  await r.put({ 'staff/prof': only({ read: ['person'] }) }); const db = r.db('prof');
  await yes(db.collection('people').get()); await yes(db.doc('parades/2026-12-12').get()); await no(db.doc('people/sr1').update({ rank: 'X' })); await no(db.doc('parades/2026-12-12').update({ marks: { sr1: { s: 'P' } } })); await no(db.doc('register/r1').get());
});

test('Promotion can change rank and BB section, and nothing else', async () => {
  await r.put({ 'staff/pro': only({ read: ['promo'], write: ['promo'] }) }); const db = r.db('pro');
  await yes(db.doc('people/sr1').update({ rank: 'Corporal', rankSince: '2026-12-19', division: 'sr' })); await no(db.doc('people/sr1').update({ name: 'X' })); await no(db.doc('people/sr1').update({ squad: 2 })); await no(db.doc('people/sr1').update({ section: 'officers' }));
  await yes(db.doc('people/pri1').update({ section: 'officers', rank: 'Warrant Officer' })); await no(db.doc('people/pri1').update({ section: 'members' })); await no(db.doc('people/sr1').delete());
  await yes(db.doc('register/r1').update({ rank: 'Corporal' })); await no(db.doc('register/r1').update({ dob: '2000-01-01' })); await yes(db.doc('config/rosterIndex').update({ officers: ['off1', 'pri1'], primers: [] })); await no(db.doc('config/rosterIndex').update({ sq1: [] }));
});

test('Badges can change a member\'s badges, and nothing else in Members Data', async () => {
  await r.put({ 'staff/bad': only({ read: ['badges'], write: ['badges'] }) }); const d = r.db('bad').doc('register/r1');
  await yes(d.update({ badges: { a: { st: 'Basic' } }, updatedAt: 'x' })); await no(d.update({ dob: '2000-01-01' })); await no(d.delete());
});

test('Uniform logins can change only the payment and uniform parts of the website settings', async () => {
  await r.put({ 'config/site': { phone: '1', payMethods: [] } }); const d = r.db('uni').doc('config/site');
  await yes(d.update({ payMethods: [{ id: 'a' }] })); await no(d.update({ phone: '2' })); await no(d.set({ payMethods: [] })); await no(d.delete());
});

test('log entries: only in your own name, with the server\'s time', async () => {
  const e = x => Object.assign({ by: 'sq1', byName: 'Login leader', at: 'x', ts: now(), areas: ['run'], n: 1, items: [] }, x), c = r.db('sq1').collection('activity');
  await yes(c.add(e({}))); await no(c.add(e({ by: 'owner' }))); await no(c.add(e({ byName: 'Someone' }))); await no(c.add(e({ ts: new Date(0) }))); await no(c.add(e({ extra: 1 }))); await no(r.db('stranger').collection('activity').add(e({ by: 'stranger' })));
  await yes(r.db('sq1').collection('changes').add({ by: 'sq1' })); await no(r.db('sq1').collection('changes').add({ by: 'owner' }));
});

test('duties saved without roles are the same in the rules and in Parade HQ', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../app.html'), 'utf8'), line = re => { const m = src.match(re); assert.ok(m, String(re)); return m[0]; };
  const fn = name => line(new RegExp('^function ' + name + '\\((?:.*\\}$|[\\s\\S]*?^\\})', 'm'));
  const code = ['GKEYS', 'ALL_AREAS', 'SEE_ONLY', 'PG_SEE'].map(v => line(new RegExp('^var ' + v + '=.*;$', 'm'))).concat(['uniqSort', 'mkAccess', 'dutyAccess'].map(fn)).join('\n');
  const dutyAccess = new Function(code + '\nreturn dutyAccess;')(), app = {}; for (const d of ['admin', 'commander', 'leader', 'cs', 'web', 'uni']) app[d] = dutyAccess(d, 1);
  const rules = {}; for (const m of RULES.matchAll(/d == '(\w+)' \? (\{[^}]*\})/g)) rules[m[1]] = JSON.parse(m[2].replace(/'sq' \+ string\(me\(\)\.get\('squad', 0\)\)/g, "'sq1'").replace(/'/g, '"').replace(/"-"/g, ''));
  for (const d of Object.keys(app)) for (const k of ['read', 'write', 'see', 'mark']) assert.deepEqual([...new Set(app[d][k])].sort(), rules[d][k].slice().sort(), d + ' ' + k);
});
test('only the Owner can put back a deleted enquiry, order, leave request or form response as it was', async () => {
  const old = new Date('2026-10-01T04:00:00Z'), rec = { status: 'closed', source: 'website', createdAt: old, handledBy: 'Owner' };
  for (const c of ['enquiries', 'orders', 'leaveRequests', 'formResponses']) await onlyFor(['owner'], [null, 'owner', 'admin', 'web', 'uni', 'sq1', 'revoked', 'nothing'], u => r.db(u).doc(`${c}/back-${u}`).set(rec), c);
});
