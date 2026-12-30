# PaperTrail

PaperTrail is an order-tracking app for a document services team. Staff can manage police certificate, apostille and fingerprint orders against working-day SLAs, while customers can look up their own order status using a reference and email address.

## Live Demo

**[Open PaperTrail](https://papertrail-7yty.onrender.com/)**

## Features

- **Operations dashboard (`/`)** — order list, SLA due dates, Late / At risk / On track / Delivered status, filters and summary cards.
- **Order management** — advance an order one stage at a time, place it on hold with a required reason, and resume it to its previous stage.
- **Activity history (`/activity`)** — chronological record of changes, including staff name, timestamp and notes.
- **Priority queue (`/queue`)** — ranked top 10 open orders, with an explanation for each ranking.
- **Customer tracking (`/status`)** — reference and email lookup. Customers see their order progress without internal notes, staff names or activity history.

## Tech Stack

Next.js 15, React 19, TypeScript, Tailwind CSS 4, SQLite and Prisma 7 with the `better-sqlite3` driver adapter. Tests use Node's built-in test runner.

## Setup

**Requires Node.js 24.**

Install dependencies:

```bash
npm install
```

Create your local environment file:

```powershell
Copy-Item .env.example .env
```

Initialize the database and start the app:

```bash
npm run setup
npm run dev
```

Open http://localhost:3000.

`npm run setup` generates the Prisma client, applies migrations and imports the 12 sample orders. The seed operation is safe to rerun and does not overwrite existing orders.

The `.env.example` file provides the local SQLite database configuration. The actual `.env` file and generated database are excluded from Git.

## Tests and Checks

```bash
npm test
npm run lint
npx tsc --noEmit --typeRoots ./node_modules/@types
```

**Latest verification:** 97 tests passed, lint passed and TypeScript checking passed on Node 24.

## Assumptions and Decisions

- The reference date is fixed at **2027-01-11**, configured in `src/lib/config.ts`.
- Working days are Monday–Friday. Public holidays are not excluded.
- The received date is not counted; Day 1 is the next working day.
- SLAs: Police certificate — 10 working days; Apostille — 7; Fingerprint — 3.
- **At risk** means due today or within the next two working days. Delivered orders are never Late.
- Holds do not pause the SLA.
- Due dates and priorities are calculated rather than stored. Dates use `YYYY-MM-DD` strings to avoid timezone shifts.
- Stages move forward one step at a time. `stageSince` uses the configured reference date; history timestamps use real time.
- Staff identify themselves through an "Acting as" name; authentication is not implemented.
- Customer lookup normalizes email by trimming whitespace and comparing case-insensitively. Unknown references and incorrect emails return the same message.
- Supplied sample data is preserved, including its existing inconsistencies and missing values.

## Part 2: Top-10 Priority Queue

The queue excludes Delivered orders and uses the following ranking rules:

1. Late, then At risk, then On track.
2. Earlier SLA due date.
3. On-hold orders first, then orders at earlier workflow stages.
4. Older received date.
5. Order reference for deterministic ordering.

Each result includes a short explanation, such as the number of working days overdue and whether the order is on hold.

**A case where the ranking could be wrong:** The queue does not currently use the customer's `neededBy` date. PT-1011 has an SLA due date of January 22, so it falls outside the top 10 even though the customer needs it by January 14.

**Question for the operations lead:** If a customer's `neededBy` date is earlier than the SLA due date, should customer urgency override the SLA-based ranking?

## What I Learned About Prisma

Prisma was new to me. I learned how to define models and relations in the schema, generate the client, apply migrations, seed SQLite data and use transactions to keep order updates and history entries consistent. I also worked with Prisma's SQLite driver adapter and learned that native dependencies must match the Node.js runtime.

## AI Usage and Verification

I used Antigravity with Claude models to plan implementation steps, generate code and tests, and review changes. I gave the assistant small, constrained tasks and reviewed the resulting code rather than accepting changes blindly.

I independently checked the important business rules, including working-day calculations, SLA boundaries, stage transitions, hold/resume behavior and priority ordering. I also ran the test suite, lint and TypeScript checks after implementation steps.

**A mistake I caught:** An earlier assistant response suggested Node 26 was suitable for the Prisma setup. I checked the runtime requirements, switched to Node 24 and rebuilt the native SQLite driver for the correct runtime.

## Limitations and Possible Next Steps

- No authentication or role-based access; staff names are free text and APIs are not protected.
- Customer lookup has no rate limiting.
- Public holidays are not considered.
- Existing sample orders have no historical activity.
- The dashboard loads order history, while the global activity page displays only the latest 200 changes.
- Automated tests cover business logic and APIs, but not full browser interactions.
- The stage sequence is defined in more than one place and could be centralized.
- For production, I would add authentication, authorization, audit protections, pagination and a configurable holiday calendar.

## Time Spent

Approximately **4–5 hours**, including implementation, testing and review.
