# Invoice Automation API
Business automation for freelancers/agencies: GST-correct invoice generation
(money in paise, no float drift), due-date status tracking, escalating
payment-reminder schedules, receivables summary and CSV export.
## Run
npm start        # http://localhost:4175
npm test
## API
POST /api/invoices (returns invoice + reminder plan) · GET /api/invoices
GET /api/summary · GET /api/export.csv
