'use strict';
/**
 * Invoice automation core: GST-correct totals, due-date status and
 * follow-up reminder scheduling. Pure functions, fully unit-tested.
 * Money is handled in paise internally to avoid float drift.
 */

function toPaise(rupees) { return Math.round(Number(rupees) * 100); }
function toRupees(paise) { return Math.round(paise) / 100; }

function buildInvoice({ client, items, gstRate = 18, issuedOn, dueInDays = 15 }) {
  if (!client || !Array.isArray(items) || !items.length) {
    throw new Error('client and at least one item are required');
  }
  const lines = items.map((item) => {
    const qty = Number(item.qty) || 1;
    const ratePaise = toPaise(item.rate);
    return { description: item.description, qty, rate: toRupees(ratePaise),
             amount: toRupees(ratePaise * qty) };
  });
  const subtotalPaise = lines.reduce((a, l) => a + toPaise(l.amount), 0);
  const gstPaise = Math.round((subtotalPaise * gstRate) / 100);
  const issued = issuedOn ? new Date(issuedOn) : new Date();
  const due = new Date(issued);
  due.setDate(due.getDate() + dueInDays);
  return {
    client,
    items: lines,
    subtotal: toRupees(subtotalPaise),
    gstRate,
    gst: toRupees(gstPaise),
    total: toRupees(subtotalPaise + gstPaise),
    issuedOn: issued.toISOString().slice(0, 10),
    dueOn: due.toISOString().slice(0, 10),
    status: 'unpaid',
  };
}

function invoiceStatus(invoice, today = new Date()) {
  if (invoice.status === 'paid') return 'paid';
  const due = new Date(invoice.dueOn);
  const days = Math.floor((today - due) / 86400000);
  if (days > 0) return 'overdue';
  if (days >= -3) return 'due-soon';
  return 'unpaid';
}

/** Reminder plan: gentle nudge before due, firm follow-ups after. */
function reminderSchedule(invoice) {
  const due = new Date(invoice.dueOn);
  const at = (offset) => {
    const d = new Date(due);
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  return [
    { on: at(-3), tone: 'gentle', message: `Friendly reminder: invoice for ${invoice.client} is due on ${invoice.dueOn}.` },
    { on: at(0), tone: 'standard', message: `Invoice for ${invoice.client} (Rs ${invoice.total}) is due today.` },
    { on: at(7), tone: 'firm', message: `Invoice for ${invoice.client} is 7 days overdue. Please arrange payment.` },
    { on: at(15), tone: 'escalation', message: `Invoice for ${invoice.client} is 15 days overdue and needs immediate attention.` },
  ];
}

function receivablesSummary(invoices, today = new Date()) {
  const summary = { total: invoices.length, paid: 0, unpaid: 0, overdue: 0,
                    outstanding: 0, collected: 0 };
  for (const inv of invoices) {
    const status = invoiceStatus(inv, today);
    if (status === 'paid') { summary.paid += 1; summary.collected += inv.total; }
    else {
      summary.unpaid += 1;
      summary.outstanding += inv.total;
      if (status === 'overdue') summary.overdue += 1;
    }
  }
  summary.outstanding = toRupees(toPaise(summary.outstanding));
  summary.collected = toRupees(toPaise(summary.collected));
  return summary;
}

function toCsv(invoices) {
  const rows = [['client', 'issuedOn', 'dueOn', 'subtotal', 'gst', 'total', 'status']];
  for (const inv of invoices) {
    rows.push([inv.client, inv.issuedOn, inv.dueOn, inv.subtotal, inv.gst, inv.total, inv.status]);
  }
  return rows.map((r) => r.join(',')).join('\n');
}

module.exports = { buildInvoice, invoiceStatus, reminderSchedule, receivablesSummary, toCsv };
