# BizFlow — Business Automation Dashboard
Lead pipeline automation for small businesses: incoming leads are scored
(budget, company, contact, source), assigned to an owner deterministically,
staged, and scheduled for follow-up — no manual spreadsheet triage.
## Run
npm start        # dashboard + API on http://localhost:4173
npm test         # unit tests (node:test, zero dependencies)
## API
GET /api/leads · POST /api/leads (auto-scores/assigns) · PATCH /api/leads/:id (stage) · GET /api/metrics
## Design
Pure rules engine (src/engine.js) separated from HTTP layer, so business
rules are unit-tested without a server. Zero runtime dependencies.
