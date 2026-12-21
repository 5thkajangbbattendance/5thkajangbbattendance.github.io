/* Runs firestore.rules in Google's Firestore emulator (on this computer, never the real database). */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const fb = require('firebase/compat/app').default; require('firebase/compat/firestore');
const RULES = fs.readFileSync(path.resolve(__dirname, '../../firestore.rules'), 'utf8');
const now = () => fb.firestore.FieldValue.serverTimestamp(), DEL = fb.firestore.FieldValue.delete();
/* refused requests are expected here, so the SDK's warnings about them are noise */
fb.firestore.setLogLevel('silent');

const people = {
  off1: { name: 'Officer One', section: 'officers', active: true }, pri1: { name: 'Primer One', section: 'primers', active: true },
  sr1: { name: 'Senior One', section: 'members', squad: 1, division: 'sr', active: true }, jr1: { name: 'Junior One', section: 'members', squad: 1, division: 'jr', active: true },
  sr2: { name: 'Senior Two', section: 'members', squad: 2, division: 'sr', active: true }, gone: { name: 'Senior Gone', section: 'members', squad: 1, division: 'sr', active: false }
};
const G = ['officers', 'primers', 'helper', 'sq1', 'sq2', 'sq3', 'sq4'];
const none = { read: [], write: [], see: [], mark: [] };
const login = (duty, more) => Object.assign({ duty, active: true, name: 'Login ' + duty, username: duty }, more);
/* a login with only this in its role */
const only = x => login('custom', { access: Object.assign({}, none, x) });
const staff = {
  owner: login('owner'), admin: login('admin'), pc: login('commander'), sq1: login('leader', { squad: 1 }), sq2: login('leader', { squad: 2 }),
  cs: login('cs'), web: login('web'), uni: login('uni'), revoked: login('admin', { active: false }), nothing: only({})
};

/* at: pretend "now" is this moment for the marking hours (Malaysia time, "2026-12-19T13:00"). */
async function open(projectId, { at } = {}) {
  let rules = RULES;
  if (at) {
    const i = rules.indexOf('function hoursOk('), j = rules.indexOf('}', i); assert.ok(i > 0, 'hoursOk is in the rules');
    const part = rules.slice(i, j), n = part.split('request.time').length - 1; assert.equal(n, 2, 'hoursOk reads the time twice');
    rules = rules.slice(0, i) + part.replaceAll('request.time', `timestamp.value(${Date.parse(at + '+08:00')})`) + rules.slice(j);
  }
  const env = await initializeTestEnvironment({ projectId: 'demo-' + projectId, firestore: { host: '127.0.0.1', port: 8080, rules } });
  const made = {}, db = uid => made[uid] = made[uid] || (uid ? env.authenticatedContext(uid, { email: uid + '@x.test' }) : env.unauthenticatedContext()).firestore();
  const put = docs => env.withSecurityRulesDisabled(async c => { const f = c.firestore(); await Promise.all(Object.entries(docs).map(([p, d]) => f.doc(p).set(d))); });
  return {
    env, db, put,
    async reset(extra = {}) {
      await env.clearFirestore(); const docs = { 'config/owner': { uid: 'owner' }, 'config/recovery': { key: 'secret-key-1' } };
      for (const [k, v] of Object.entries(staff)) docs['staff/' + k] = v;
      for (const [k, v] of Object.entries(people)) docs['people/' + k] = v;
      docs['config/rosterIndex'] = { officers: ['off1'], primers: ['pri1'], helper: [], sq1: ['sr1', 'jr1'], sq2: ['sr2'], sq3: [], sq4: [] };
      await put(Object.assign(docs, extra));
    },
    async read(p) { let d; await env.withSecurityRulesDisabled(async c => { d = (await c.firestore().doc(p).get()).data(); }); return d; },
    stop: () => env.cleanup()
  };
}
/* who = [names allowed]; everyone else in `all` must be refused */
async function onlyFor(allowed, all, fn, what) {
  for (const u of all) {
    const ok = await fn(u).then(() => true, e => { if (e.code !== 'permission-denied') throw e; return false; });
    assert.equal(ok, allowed.includes(u), `${what}: ${u || 'visitor'} ${ok ? 'got in' : 'was refused'}`);
  }
}
module.exports = { open, onlyFor, only, login, none, G, people, staff, yes: assertSucceeds, no: assertFails, now, DEL, fb, RULES };
