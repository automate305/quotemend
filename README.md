# QuoteMend

QuoteMend helps HVAC owner/operators recover revenue from open estimates. It prioritizes the estimates most likely to close, prepares timely follow-up, and escalates only the customer decisions that need the owner.

Live demo: [quotemend.vercel.app](https://quotemend.vercel.app)

## Current product

The public route is a polished, interactive product demo built around realistic seed data. It includes:

- a prioritized revenue-rescue queue;
- a visible recoverable-pipeline summary;
- follow-up review and approval;
- customer-reply triage;
- recovered-revenue and ROI reporting; and
- a ServiceTitan-style connected-source experience.

The protected `/pilot` route is the operational Google Sheets workflow. It uses Google OAuth, imports private spreadsheet rows into PostgreSQL, ranks estimates, and can send owner-approved SMS through Twilio.

The pilot measurement layer records a shop-specific historical close-rate baseline and gross margin, then reports recovered revenue, attributed gross profit, time to first follow-up, opt-out rate, wins above baseline expectation, and owner minutes per recovered job. A win is attributed only when a QuoteMend outbound message predates the recorded won disposition.

Every owner approval, save, rejection, and message edit is stored as an append-only workspace-private audit event. This provides the evidence for pilot reporting and captures tone preferences without exposing one shop’s message history to another.

## Product direction

The initial wedge is deliberately narrow: turn unsold HVAC estimates into booked work without asking an owner to live inside their field-service software.

Connector order:

1. Google Sheets
2. ServiceTitan
3. Housecall Pro
4. Jobber
5. FieldEdge

The PostgreSQL domain layer includes customers, estimates, follow-up sequences, messages, dispositions, pilot baselines, approval events, workspaces, and integration sync records. Future field-service connectors can replace the Sheets adapter without rewriting the product interface.

## Operational pilot setup

Copy `.env.example` to `.env.local` and configure:

- `DATABASE_URL` — PostgreSQL connection string;
- `AUTH_SECRET` — Auth.js session secret;
- `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` — Google OAuth credentials;
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER` — optional until real SMS is enabled.

Create the database tables:

```bash
npm run db:migrate
```

In Google Cloud Console, enable the Google Sheets API and add these OAuth redirect URIs:

```text
http://localhost:3000/api/auth/callback/google
https://quotemend.vercel.app/api/auth/callback/google
```

The Google OAuth request is read-only and asks for `spreadsheets.readonly`. The signed-in owner must already have access to the spreadsheet.

For Twilio, configure the incoming-message webhook as:

```text
https://quotemend.vercel.app/api/webhooks/twilio/inbound
```

The webhook validates Twilio signatures, records replies, and enforces STOP/START opt-out state. Outbound sending is limited to 8 AM–8 PM in the workspace timezone.

### Sheet columns

Required:

- Customer Name
- Estimate Amount

Recommended:

- Phone
- Email
- Estimate Date
- Job Description
- Status
- Last Contact Date
- Financing Interest
- Salesperson
- Estimate ID

A starter file is available at [`docs/quotemend-estimate-template.csv`](docs/quotemend-estimate-template.csv).

## Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS 4
- Auth.js
- PostgreSQL + Drizzle ORM
- Google Sheets API
- Twilio Programmable Messaging
- Vercel

## Local development

Requires Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification

```bash
npm run lint
npm test
```

`npm test` creates a production build and verifies the rendered QuoteMend experience and branded social card.

## Deployment

The production Vercel project is `quotemend`. The public demo remains available when pilot credentials are absent; `/pilot` shows a setup checklist until the operational environment variables are configured.
