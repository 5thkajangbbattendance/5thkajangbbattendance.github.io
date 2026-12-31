/* What a visitor can send from the website: only the right fields, only while it is open, never read back. */
'use strict';
const { test, before, after, beforeEach } = require('node:test');
const { open, onlyFor, yes, no, now, only } = require('../lib/rules');
let r, v; before(async () => { r = await open('public'); }); after(() => r.stop());
beforeEach(async () => { await r.reset({ 'config/uniform': { open: true, roundId: 'r1' }, 'forms/open': { status: 'open' }, 'forms/shut': { status: 'closed' }, 'forms/late': { status: 'open', closesAtMs: Date.now() - 1000 } }); v = r.db(null); });
const leave = x => Object.assign({ childName: 'A', squad: 'sq1', dates: ['2026-12-26'], reason: 'Exam', note: '', parentName: '', phone: '', ref: 'LV1', status: 'new', source: 'website', createdAt: now() }, x);
const order = x => Object.assign({ kind: 'member', section: 'sr', childName: 'A', squad: '', age: '', parentName: 'B', phone: '0123456789', email: '', notes: '', items: [{ id: 'a', qty: 1 }], total: 10, ref: 'U1', round: 'r1', payMethod: '', status: 'new', source: 'website', createdAt: now() }, x);
const ask = x => Object.assign({ parentName: 'A', phone: '0123456789', email: '', childName: '', age: '', school: '', message: '', status: 'new', source: 'website', createdAt: now() }, x);
const bad = async (col, mk, list) => { for (const x of list) await no(v.collection(col).add(mk(x))); };

test('leave request: accepted when right, refused when wrong', async () => {
  await yes(v.collection('leaveRequests').add(leave())); await yes(v.collection('leaveRequests').add(leave({ squad: '', dates: Array(8).fill('2026-12-26') })));
  await bad('leaveRequests', leave, [{ childName: '' }, { childName: 'x'.repeat(81) }, { reason: '' }, { reason: 'x'.repeat(301) }, { squad: 'sq5' }, { dates: [] }, { dates: ['26/12/2026'] }, { dates: Array(9).fill('2026-12-26') }, { status: 'approved' }, { createdAt: new Date() }, { applied: true }, { phone: 'x'.repeat(31) }]);
  await no(v.collection('leaveRequests').get());
});
test('leave form closed: refused; opened again: accepted', async () => {
  await yes(r.db('admin').doc('config/leave').set({ open: false })); await no(v.collection('leaveRequests').add(leave())); await yes(r.db('admin').doc('config/leave').set({ open: true })); await yes(v.collection('leaveRequests').add(leave()));
  await no(r.db('sq1').doc('config/leave').set({ open: false })); await no(r.db('admin').doc('config/leave').delete());
});
test('uniform order: accepted when right, refused when wrong or closed', async () => {
  await yes(v.collection('orders').add(order())); await bad('orders', order, [{ childName: '' }, { parentName: '' }, { phone: '123' }, { items: [] }, { total: -1 }, { total: 20000 }, { round: 'r0' }, { status: 'paid' }, { section: 'x' }, { createdAt: new Date() }, { paid: true }]);
  await r.put({ 'config/uniform': { open: false, roundId: 'r1' } }); await no(v.collection('orders').add(order())); await r.put({ 'config/uniform': { open: true, roundId: 'r1', closesAtMs: Date.now() - 1000 } }); await no(v.collection('orders').add(order()));
});
test('payment proof: a parent can add one, and change nothing else', async () => {
  await r.put({ 'orders/o1': { source: 'website', status: 'new', total: 10 }, 'orders/done': { source: 'website', status: 'collected' } }); const e = { id: 'x'.repeat(20), name: 'a.jpg', mime: 'image/jpeg', thumb: '', at: 'x', by: 'Parent', parent: true }, o = v.doc('orders/o1');
  await yes(o.get()); await yes(o.update({ payProof: [e] })); await no(o.update({ payProof: [e] })); await no(o.update({ payProof: [] })); await no(o.update({ payProof: [e, e, e] })); await no(o.update({ payProof: [e, Object.assign({}, e, { mime: 'text/html' })] }));
  await yes(o.update({ payProof: [e, e] })); await no(o.update({ status: 'paid' })); await no(o.update({ total: 0 })); await no(o.delete()); await no(v.doc('orders/done').update({ payProof: [e] }));
});
test('enquiry: accepted when right, refused when wrong', async () => {
  await yes(v.collection('enquiries').add(ask())); await bad('enquiries', ask, [{ parentName: '' }, { phone: '12' }, { message: 'x'.repeat(1001) }, { status: 'closed' }, { createdAt: new Date() }, { x: 1 }]);
});
test('form answers: only while the form is open', async () => {
  const a = formId => v.collection('formResponses').add({ formId, answers: { a: '1' }, ref: 'F1', createdAt: now() }); await yes(a('open')); await no(a('shut')); await no(a('late')); await no(a('missing')); await no(v.collection('formResponses').get());
});
test('inventory: right fields only, in your own name', async () => {
  const item = x => Object.assign({ name: 'Belt', section: 'general', category: 'Belt', stock: 1, threshold: 0, priceSen: 100, uom: 'pcs', createdAt: 'a', updatedAt: 'a', by: 'x', byUid: 'uni' }, x), c = r.db('uni').collection('inventoryItems'), d = c.doc('i');
  await yes(d.set(item())); await yes(d.update({ stock: 5 })); await no(d.update({ stock: -1 })); await no(d.update({ stock: 1.5 })); await no(d.update({ createdAt: 'b' })); await no(c.add(item({ byUid: 'owner' }))); await no(c.add(item({ section: 'x' }))); await no(c.add(item({ extra: 1 }))); await no(v.collection('inventoryItems').add(item()));
  const see = Object.assign(only({ read: ['inv'] })); await r.put({ 'staff/see': see }); await yes(r.db('see').doc('inventoryItems/i').get()); await no(r.db('see').doc('inventoryItems/i').update({ stock: 9, byUid: 'see' })); await yes(d.delete());
});

test('website status: anyone can read it, only the Owner can change it', async () => {
  const S = { on: true, kind: 'maint', title: 'Maintenance', text: '', until: '', phone: '', at: 'x', by: 'Owner' };
  await onlyFor(['owner'], ['owner', 'admin', 'pc', 'sq1', 'cs', 'web', 'uni', 'nothing', 'revoked', null], u => r.db(u).doc('config/status').set(S), 'close the website');
  await yes(r.db(null).doc('config/status').get()); const o = r.db('owner').doc('config/status');
  await no(o.set({ ...S, extra: 1 })); await no(o.set({ ...S, on: 'yes' })); await no(o.delete()); await yes(o.set({ on: false, at: 'x', by: 'Owner' }));
});
