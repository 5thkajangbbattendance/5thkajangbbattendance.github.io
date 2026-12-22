/* Marking in the database: hours, squads, and the lock. Even a changed website cannot get around these. */
'use strict';
const { test, after } = require('node:test'), assert = require('node:assert/strict');
const { open, onlyFor, only, yes, no, DEL } = require('../lib/rules');
const SAT = '2026-12-19', P = 'parades/' + SAT, WHO = ['owner', 'admin', 'pc', 'sq1', 'sq2', 'cs', 'web', 'revoked', 'nothing', null], made = [];
after(() => Promise.all(made.map(r => r.stop())));
let n = 0; async function at(when, extra) { const r = await open('marking' + (++n), { at: when }); made.push(r); await r.reset(extra); return r; }
let k = 0; /* every write is different: writing what is already there changes nothing, so the rules allow it */
const m = (pid, s = 'P') => ({ ['marks.' + pid]: { s, by: 'x', at: String(++k) } });
const day = (o = {}) => ({ [P]: Object.assign({ status: 'open', marks: { sr1: { s: 'U' }, sr2: { s: 'U' }, off1: { s: 'U' } } }, o) });
const mark = (r, pid) => u => r.db(u).doc(P).update(m(pid));

test('Saturday 1:00 pm to midnight: each login marks only its own groups', async () => {
  for (const t of ['T13:00', 'T16:59', 'T23:59']) {
    const r = await at(SAT + t, day()); await onlyFor(['owner', 'admin', 'sq1'], WHO, mark(r, 'sr1'), t + ' sr1'); await onlyFor(['owner', 'admin', 'sq2'], WHO, mark(r, 'sr2'), t + ' sr2'); await onlyFor(['owner', 'admin', 'pc'], WHO, mark(r, 'off1'), t + ' off1');
  }
});
test('outside those hours only logins that run parades can mark', async () => {
  for (const t of ['2026-12-18T14:00', SAT + 'T00:01', SAT + 'T12:59', '2026-12-20T00:00', '2026-12-26T14:00']) { const r = await at(t, day()); await onlyFor(['owner', 'admin'], WHO, mark(r, 'sr1'), t); }
});
test('opened early by hand: squad leaders can mark, but not after that day', async () => {
  await onlyFor(['owner', 'admin', 'sq1'], WHO, mark(await at(SAT + 'T09:00', day({ opened: true })), 'sr1'), 'opened'); await onlyFor(['owner', 'admin'], WHO, mark(await at('2026-12-20T09:00', day({ opened: true })), 'sr1'), 'day after');
});
test('reopened after dismissal (keepOpen): squad leaders can mark; dismissed or off: they cannot', async () => {
  await onlyFor(['owner', 'admin', 'sq1'], WHO, mark(await at('2026-12-21T09:00', day({ keepOpen: true })), 'sr1'), 'reopened');
  for (const status of ['locked', 'off']) await onlyFor(['owner', 'admin'], WHO, mark(await at(SAT + 'T14:00', day({ status, opened: true, keepOpen: true })), 'sr1'), status);
});
test('a parade on another weekday stays closed until opened', async () => {
  const W = 'parades/2026-12-16', doc = o => ({ [W]: Object.assign({ status: 'open', marks: {} }, o) }), go = r => u => r.db(u).doc(W).update(m('sr1'));
  await onlyFor(['owner', 'admin'], WHO, go(await at('2026-12-16T14:00', doc())), 'Wednesday'); await onlyFor(['owner', 'admin', 'sq1'], WHO, go(await at('2026-12-16T14:00', doc({ opened: true }))), 'Wednesday, opened');
});
test('the first mark of the day may create the parade, with nothing extra in it', async () => {
  const r = await at(SAT + 'T14:00'), d = r.db('sq1').doc(P), mk = { sr1: { s: 'P' } };
  await no(d.set({ status: 'locked', marks: mk })); await no(d.set({ status: 'open', marks: mk, opened: true })); await no(d.set({ status: 'open', marks: mk, keepOpen: true })); await no(d.set({ status: 'open', marks: { sr2: { s: 'P' } } })); await no(d.set({ status: 'open', marks: { sr1: { s: 'P' }, sr2: { s: 'P' } } }));
  await yes(d.set({ status: 'open', marks: mk })); await no(r.db('sq1').doc('parades/2026-12-12').set({ status: 'open', marks: mk })); await no(r.db('sq1').doc('parades/2026-12-26').set({ status: 'open', marks: mk }));
});
test('squad leaders cannot dismiss, open, reopen, call off or delete a parade', async () => {
  const r = await at(SAT + 'T14:00', day()), d = r.db('sq1').doc(P);
  for (const x of [{ status: 'locked' }, { opened: true }, { keepOpen: true }, { status: 'off', reason: 'x' }, { note: 'x' }, { marks: {} }, { 'marks.sr2': DEL }]) await no(d.update(x)); await no(d.delete());
  for (const x of [{ opened: true }, { status: 'locked' }, { keepOpen: true, status: 'open' }]) await yes(r.db('admin').doc(P).update(x));
});
test('a leave login can mark leave ahead of the day, in groups it marks, until the lock', async () => {
  const lv = { 'staff/lv': only({ read: ['leave'], write: ['leave'], see: ['sq1'], mark: ['sq1'] }) };
  let r = await at('2026-12-16T10:00', lv); await yes(r.db('lv').doc(P).set({ status: 'open', marks: { sr1: { s: 'E' } } })); await no(r.db('lv').doc(P).update(m('sr2', 'E')));
  r = await at('2026-12-20T00:00', Object.assign(day(), lv)); await no(r.db('lv').doc(P).update(m('sr1', 'E')));
});

test('held marks (Leave, or Absent after a declined request): only leave logins and Run parades can change them', async () => {
  const lv = { 'staff/lv': only({ read: ['leave'], write: ['leave'], see: ['sq1'], mark: ['sq1'] }) };
  const doc = day({ marks: { sr1: { s: 'A', lk: true }, jr1: { s: 'E' }, sr2: { s: 'U' } }, held: { sr1: true, jr1: true } });
  let r = await at(SAT + 'T14:00', Object.assign(doc, lv)), sq = r.db('sq1').doc(P);
  for (const x of [m('sr1'), m('jr1'), { 'marks.sr1': DEL }, { 'held.sr1': DEL }, { held: {} }, Object.assign({ 'held.sr1': DEL }, m('sr1')), Object.assign(m('sr1'), m('jr1'))]) await no(sq.update(x));
  await yes(r.db('sq2').doc(P).update(m('sr2'))); await yes(r.db('lv').doc(P).update(Object.assign({ 'held.sr1': DEL }, m('sr1')))); await yes(sq.update(m('sr1', 'L'))); await no(sq.update(m('jr1')));
  await no(r.db('lv').doc(P).update({ 'held.sr2': true })); await yes(r.db('admin').doc(P).update(Object.assign({ 'held.jr1': DEL }, m('jr1')))); await yes(sq.update(m('jr1', 'L')));
  await yes(sq.update(m('sr1', 'H')));   /* the list is empty again: nobody is held */
  await no(sq.update({ 'held.sr1': true }));
});
test('a parade may be created with held marks only by a leave login, for its own groups', async () => {
  const all = { read: ['leave'], write: ['leave'], see: ['officers', 'primers', 'helper', 'sq1', 'sq2', 'sq3', 'sq4'], mark: ['officers', 'primers', 'helper', 'sq1', 'sq2', 'sq3', 'sq4'] };
  const r = await at(SAT + 'T14:00', { 'staff/lv': only({ read: ['leave'], write: ['leave'], see: ['sq1'], mark: ['sq1'] }), 'staff/lvall': only(all) }), d = { status: 'open', marks: { sr1: { s: 'E' } }, held: { sr1: true } };
  await no(r.db('sq1').doc(P).set(d)); await no(r.db('lv').doc(P).set(Object.assign({}, d, { held: { sr1: true, sr2: true } }))); await yes(r.db('lv').doc(P).set(d)); await yes(r.db('lvall').doc('parades/2026-12-26').set({ status: 'open', marks: { sr2: { s: 'E' } } })); await yes(r.db('lvall').doc('parades/2027-01-02').set(d));
});
