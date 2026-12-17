'use strict';
const http = require('http');
const { triageTicket, queueSummary, slaBreaches } = require('./triage');

const tickets = [
  triageTicket({ customer: 'Demo Retail', subject: 'Payment failed', message: 'Card charged but order not confirmed' }),
  triageTicket({ customer: 'Sample Clinic', subject: 'Login issue', message: 'OTP not arriving, cannot sign in' }),
];

function send(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/api/tickets') return send(res, 200, tickets);
  if (req.method === 'GET' && url.pathname === '/api/summary') {
    return send(res, 200, { ...queueSummary(tickets), breaches: slaBreaches(tickets).length });
  }
  if (req.method === 'POST' && url.pathname === '/api/tickets') {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      try {
        const ticket = triageTicket(JSON.parse(raw || '{}'));
        tickets.push(ticket);
        send(res, 201, ticket);
      } catch (e) { send(res, 400, { error: e.message }); }
    });
    return undefined;
  }
  return send(res, 404, { error: 'not found' });
});

if (require.main === module) {
  const port = process.env.PORT || 4176;
  server.listen(port, () => console.log(`Support Ticket Triage: http://localhost:${port}`));
}
module.exports = server;
