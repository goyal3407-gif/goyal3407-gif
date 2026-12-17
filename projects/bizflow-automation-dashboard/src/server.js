'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { automateLead, pipelineMetrics, STAGES } = require('./engine');

const leads = [
  automateLead({ name: 'Demo Retail Co', email: 'owner@demoretail.example', company: 'Demo Retail', phone: '9999999999', budget: 120000, source: 'referral' }),
  automateLead({ name: 'Sample Clinic', email: 'admin@sampleclinic.example', company: 'Sample Clinic', budget: 60000, source: 'website' }),
  automateLead({ name: 'Test Traders', email: 'hi@testtraders.example', budget: 20000, source: 'ads' }),
];
leads[0].stage = 'proposal';

function send(res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/') {
    return send(res, 200, fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8'), 'text/html');
  }
  if (req.method === 'GET' && url.pathname === '/api/leads') return send(res, 200, leads);
  if (req.method === 'GET' && url.pathname === '/api/metrics') return send(res, 200, pipelineMetrics(leads));
  if (req.method === 'POST' && url.pathname === '/api/leads') {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      try {
        const lead = automateLead(JSON.parse(raw || '{}'));
        leads.push(lead);
        send(res, 201, lead);
      } catch (e) { send(res, 400, { error: e.message }); }
    });
    return undefined;
  }
  if (req.method === 'PATCH' && url.pathname.startsWith('/api/leads/')) {
    const id = decodeURIComponent(url.pathname.split('/').pop());
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const { stage } = JSON.parse(raw || '{}');
      const lead = leads.find((l) => l.id === id);
      if (!lead) return send(res, 404, { error: 'lead not found' });
      if (!STAGES.includes(stage)) return send(res, 400, { error: 'invalid stage' });
      lead.stage = stage;
      return send(res, 200, lead);
    });
    return undefined;
  }
  return send(res, 404, { error: 'not found' });
});

if (require.main === module) {
  const port = process.env.PORT || 4173;
  server.listen(port, () => console.log(`BizFlow dashboard: http://localhost:${port}`));
}
module.exports = server;
