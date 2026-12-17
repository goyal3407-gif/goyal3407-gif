'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { scoreLead, automateLead, pipelineMetrics, assignOwner } = require('../src/engine');

test('referral lead with budget scores highest', () => {
  const hot = scoreLead({ budget: 150000, company: 'X', phone: '1', source: 'referral' });
  const cold = scoreLead({ budget: 0, source: 'ads' });
  assert.ok(hot > cold);
  assert.ok(hot <= 100);
});

test('automation qualifies, assigns and schedules follow-up', () => {
  const lead = automateLead({ name: 'A', email: 'a@example.com', company: 'Acme', phone: '9', budget: 80000, source: 'website' });
  assert.strictEqual(lead.stage, 'qualified');
  assert.ok(lead.owner);
  assert.match(lead.followUpOn, /^\d{4}-\d{2}-\d{2}$/);
});

test('assignment is deterministic', () => {
  const lead = { name: 'A', email: 'a@example.com' };
  assert.strictEqual(assignOwner(lead, ['X', 'Y', 'Z']), assignOwner(lead, ['X', 'Y', 'Z']));
});

test('metrics aggregate pipeline and conversion', () => {
  const leads = [
    { stage: 'won', budget: 50000, score: 90 },
    { stage: 'lost', budget: 30000, score: 20 },
    { stage: 'proposal', budget: 70000, score: 80 },
  ];
  const m = pipelineMetrics(leads);
  assert.strictEqual(m.pipelineValue, 70000);
  assert.strictEqual(m.wonValue, 50000);
  assert.strictEqual(m.conversionRate, 50);
});

test('invalid lead is rejected', () => {
  assert.throws(() => automateLead({ name: 'No Email' }), /required/);
});
