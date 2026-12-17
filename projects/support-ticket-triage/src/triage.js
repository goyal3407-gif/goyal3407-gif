'use strict';
/**
 * Support ticket triage automation: classifies incoming tickets by
 * category, priority and SLA deadline so a small team never misses
 * an urgent customer issue. Pure functions, unit-tested.
 */

const RULES = [
  { category: 'billing', priority: 'high', keywords: ['payment', 'invoice', 'refund', 'charged', 'billing'] },
  { category: 'outage', priority: 'critical', keywords: ['down', 'not working', 'error 500', 'crash', 'broken'] },
  { category: 'account', priority: 'medium', keywords: ['login', 'password', 'otp', 'sign in', 'locked'] },
  { category: 'feature', priority: 'low', keywords: ['feature', 'request', 'suggestion', 'add option'] },
];

const SLA_HOURS = { critical: 1, high: 4, medium: 24, low: 72 };
const TEAMS = { billing: 'finance', outage: 'engineering', account: 'support', feature: 'product', general: 'support' };

function classify(text) {
  const lower = String(text || '').toLowerCase();
  for (const rule of RULES) {
    if (rule.keywords.some((k) => lower.includes(k))) return rule;
  }
  return { category: 'general', priority: 'medium' };
}

function triageTicket({ customer, subject, message }, now = new Date()) {
  if (!customer || !message) throw new Error('customer and message are required');
  const { category, priority } = classify(`${subject || ''} ${message}`);
  const slaDeadline = new Date(now.getTime() + SLA_HOURS[priority] * 3600000);
  return {
    customer,
    subject: subject || '(no subject)',
    category,
    priority,
    assignedTeam: TEAMS[category],
    slaHours: SLA_HOURS[priority],
    slaDeadline: slaDeadline.toISOString(),
    autoReply: `Thanks ${customer}, your ${category} ticket is with our ${TEAMS[category]} team. ` +
               `Expected first response within ${SLA_HOURS[priority]} hour(s).`,
    status: 'open',
    createdAt: now.toISOString(),
  };
}

function slaBreaches(tickets, now = new Date()) {
  return tickets.filter((t) => t.status === 'open' && new Date(t.slaDeadline) < now);
}

function queueSummary(tickets) {
  const byPriority = { critical: 0, high: 0, medium: 0, low: 0 };
  const byTeam = {};
  for (const t of tickets) {
    if (t.status !== 'open') continue;
    byPriority[t.priority] += 1;
    byTeam[t.assignedTeam] = (byTeam[t.assignedTeam] || 0) + 1;
  }
  return { open: tickets.filter((t) => t.status === 'open').length, byPriority, byTeam };
}

module.exports = { classify, triageTicket, slaBreaches, queueSummary, SLA_HOURS };
