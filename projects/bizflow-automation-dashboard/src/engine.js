'use strict';
/**
 * BizFlow automation engine.
 * Pure business logic (no I/O) so every rule is unit-testable.
 * A lead enters, gets scored, assigned and scheduled for follow-up
 * by declarative rules instead of manual spreadsheet work.
 */

const STAGES = ['new', 'qualified', 'contacted', 'proposal', 'won', 'lost'];

function scoreLead(lead) {
  let score = 0;
  if (lead.budget >= 100000) score += 40;
  else if (lead.budget >= 50000) score += 25;
  else if (lead.budget > 0) score += 10;
  if (lead.company) score += 20;
  if (lead.phone) score += 15;
  if (lead.source === 'referral') score += 25;
  else if (lead.source === 'website') score += 15;
  else if (lead.source === 'ads') score += 10;
  return Math.min(score, 100);
}

function assignOwner(lead, owners) {
  if (!owners.length) return null;
  // Deterministic round-robin by name hash: same lead always lands
  // with the same owner, so re-running automation never reshuffles work.
  let h = 0;
  for (const ch of String(lead.email || lead.name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return owners[h % owners.length];
}

function nextFollowUp(score, from = new Date()) {
  const days = score >= 70 ? 1 : score >= 40 ? 3 : 7;
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function automateLead(input, owners = ['Asha', 'Rohan', 'Priya']) {
  if (!input || !input.name || !input.email) {
    throw new Error('name and email are required');
  }
  const score = scoreLead(input);
  return {
    id: input.id || `lead-${Math.abs(hash(input.email))}`,
    name: input.name,
    email: input.email,
    company: input.company || '',
    source: input.source || 'website',
    budget: Number(input.budget) || 0,
    score,
    stage: score >= 40 ? 'qualified' : 'new',
    owner: assignOwner(input, owners),
    followUpOn: nextFollowUp(score),
    createdAt: new Date().toISOString(),
  };
}

function hash(s) {
  let h = 0;
  for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return h;
}

function pipelineMetrics(leads) {
  const byStage = Object.fromEntries(STAGES.map((s) => [s, 0]));
  let pipelineValue = 0;
  let wonValue = 0;
  for (const lead of leads) {
    if (byStage[lead.stage] !== undefined) byStage[lead.stage] += 1;
    if (lead.stage === 'won') wonValue += lead.budget;
    else if (lead.stage !== 'lost') pipelineValue += lead.budget;
  }
  const closed = byStage.won + byStage.lost;
  return {
    totalLeads: leads.length,
    byStage,
    pipelineValue,
    wonValue,
    conversionRate: closed ? Math.round((byStage.won / closed) * 100) : 0,
    avgScore: leads.length
      ? Math.round(leads.reduce((a, l) => a + l.score, 0) / leads.length)
      : 0,
  };
}

module.exports = { STAGES, scoreLead, assignOwner, nextFollowUp, automateLead, pipelineMetrics };
