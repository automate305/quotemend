# QuoteMend

QuoteMend helps HVAC owner/operators recover revenue from open estimates. It prioritizes the estimates most likely to close, prepares timely follow-up, and escalates only the customer decisions that need the owner.

Live demo: [quotemend.vercel.app](https://quotemend.vercel.app)

## Current product

The first release is a polished, interactive product prototype built around realistic seed data. It includes:

- a prioritized revenue-rescue queue;
- a visible recoverable-pipeline summary;
- follow-up review and approval;
- customer-reply triage;
- recovered-revenue and ROI reporting; and
- a ServiceTitan-style connected-source experience.

The integrations and revenue figures in the current release are demonstrative. No customer data is connected yet.

## Product direction

The initial wedge is deliberately narrow: turn unsold HVAC estimates into booked work without asking an owner to live inside their field-service software.

Planned integration order:

1. ServiceTitan
2. Housecall Pro
3. Jobber
4. FieldEdge

The next implementation phase will introduce a PostgreSQL domain layer for customers, estimates, follow-up sequences, messages, dispositions, and integration sync events. Connectors can then replace seed-data adapters without rewriting the product interface.

## Stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS 4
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

The production Vercel project is `quotemend`. Once this repository is connected to Vercel, changes to the production branch can be deployed through the normal Git workflow.
