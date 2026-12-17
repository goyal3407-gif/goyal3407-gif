'use strict';
const http = require('http');
const { buildInvoice, reminderSchedule, receivablesSummary, toCsv } = require('./invoice');

const invoices = [
  buildInvoice({ client: 'Demo Retail Co', items: [{ description: 'Website development', qty: 1, rate: 50000 }], issuedOn: '2026-12-01' }),
  buildInvoice({ client: 'Sample Clinic', items: [{ description: 'Automation setup', qty: 2, rate: 15000 }], issuedOn: '2026-12-10' }),
];

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/api/invoices') return send(res, 200, invoices);
  if (req.method === 'GET' && url.pathname === '/api/summary') return send(res, 200, receivablesSummary(invoices));
  if (req.method === 'GET' && url.pathname === '/api/export.csv') return send(res, 200, toCsv(invoices), 'text/csv');
  if (req.method === 'POST' && url.pathname === '/api/invoices') {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      try {
        const invoice = buildInvoice(JSON.parse(raw || '{}'));
        invoices.push(invoice);
        send(res, 201, { invoice, reminders: reminderSchedule(invoice) });
      } catch (e) { send(res, 400, { error: e.message }); }
    });
    return undefined;
  }
  return send(res, 404, { error: 'not found' });
});

if (require.main === module) {
  const port = process.env.PORT || 4175;
  server.listen(port, () => console.log(`Invoice Automation API: http://localhost:${port}`));
}
module.exports = server;
