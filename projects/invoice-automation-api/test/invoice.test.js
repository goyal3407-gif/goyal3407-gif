'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { buildInvoice, invoiceStatus, reminderSchedule, receivablesSummary, toCsv } = require('../src/invoice');

test('GST totals are exact', () => {
  const inv = buildInvoice({ client: 'Acme', items: [{ description: 'Work', qty: 2, rate: 15000 }], issuedOn: '2026-12-01' });
  assert.strictEqual(inv.subtotal, 30000);
  assert.strictEqual(inv.gst, 5400);
  assert.strictEqual(inv.total, 35400);
  assert.strictEqual(inv.dueOn, '2026-12-16');
});

test('status moves unpaid -> due-soon -> overdue', () => {
  const inv = buildInvoice({ client: 'Acme', items: [{ description: 'Work', rate: 1000 }], issuedOn: '2026-12-01' });
  assert.strictEqual(invoiceStatus(inv, new Date('2026-12-05')), 'unpaid');
  assert.strictEqual(invoiceStatus(inv, new Date('2026-12-15')), 'due-soon');
  assert.strictEqual(invoiceStatus(inv, new Date('2026-12-20')), 'overdue');
  assert.strictEqual(invoiceStatus({ ...inv, status: 'paid' }, new Date('2026-12-20')), 'paid');
});

test('reminder schedule escalates around due date', () => {
  const inv = buildInvoice({ client: 'Acme', items: [{ description: 'Work', rate: 1000 }], issuedOn: '2026-12-01' });
  const plan = reminderSchedule(inv);
  assert.strictEqual(plan.length, 4);
  assert.strictEqual(plan[0].on, '2026-12-13');
  assert.strictEqual(plan[3].tone, 'escalation');
});

test('receivables summary and CSV export', () => {
  const a = buildInvoice({ client: 'A', items: [{ description: 'W', rate: 10000 }], issuedOn: '2026-11-01' });
  const b = { ...buildInvoice({ client: 'B', items: [{ description: 'W', rate: 20000 }], issuedOn: '2026-12-10' }), status: 'paid' };
  const s = receivablesSummary([a, b], new Date('2026-12-17'));
  assert.strictEqual(s.overdue, 1);
  assert.strictEqual(s.collected, 23600);
  assert.ok(toCsv([a, b]).startsWith('client,issuedOn'));
});
