'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { triageTicket, slaBreaches, queueSummary } = require('../src/triage');

test('billing ticket routes to finance with high priority', () => {
  const t = triageTicket({ customer: 'A', subject: 'Refund', message: 'I was charged twice, need refund' });
  assert.strictEqual(t.category, 'billing');
  assert.strictEqual(t.assignedTeam, 'finance');
  assert.strictEqual(t.slaHours, 4);
});

test('outage is critical with 1h SLA', () => {
  const t = triageTicket({ customer: 'B', message: 'Site is down, error 500 everywhere' });
  assert.strictEqual(t.priority, 'critical');
  assert.strictEqual(t.slaHours, 1);
});

test('unknown issue falls back to general support', () => {
  const t = triageTicket({ customer: 'C', message: 'Hello, need some help' });
  assert.strictEqual(t.category, 'general');
  assert.ok(t.autoReply.includes('C'));
});

test('SLA breach detection and queue summary', () => {
  const old = triageTicket({ customer: 'D', message: 'payment issue' }, new Date('2026-12-01T00:00:00Z'));
  assert.strictEqual(slaBreaches([old], new Date('2026-12-17')).length, 1);
  const s = queueSummary([old]);
  assert.strictEqual(s.open, 1);
  assert.strictEqual(s.byPriority.high, 1);
});
