# Military Asset Management System

A full-stack asset management system for tracking equipment purchases, inter-base transfers,
personnel assignments, and expenditures across multiple military bases, with role-based access
control and full audit logging.

> All bases, personnel, and equipment in this project are **fictional**. No real military data
> is used.

## Tech Stack

**Frontend:** React 19 + Vite, React Router, Axios, Tailwind CSS v4, Recharts (installed, ready for
chart extensions), react-hot-toast for notifications.

**Backend:** Node.js + Express, **Prisma ORM** (`@prisma/client` + `prisma migrate`), JWT auth,
bcrypt password hashing, Zod request validation, role-based access-control middleware.

**Database:** PostgreSQL 16.

**Testing:** Jest + Supertest (35 integration tests).

## Live Demo

- App: https://military-asset-management-ten-xi.vercel.app
- API health: https://military-asset-management-1x5p.onrender.com/health
- Login: admin@military-assets.local / Password123!
- The free backend may take about a minute to wake up on the first request.

## Features

- JWT authentication with three roles: `ADMIN`, `BASE_COMMANDER`, `LOGISTICS_OFFICER`.
- Base-level data isolation enforced in backend middleware (not just hidden UI).
- Dashboard with Opening/Closing Balance, Net Movement, Purchases, Transfer In/Out, Assigned,
  Expended — filterable by date range, base, and equipment type. Clicking "Net Movement" opens a
  breakdown modal.
- Purchases, Transfers (initiate/confirm/cancel), Assignments (assign/return), Expenditures — each
  with a form, validation, and a filterable history table.
- Admin-only User Management (create/update users, assign roles and bases) and Audit Logs (every
  mutating action is recorded with who/what/when/details).
- Stock validation prevents negative inventory: transfers, assignments, and expenditures are
  rejected if they would exceed currently available stock, computed live from the transactional
  tables (see `docs/PROJECT_DOCUMENTATION.md` for the exact formula and assumptions).

## Project Structure

```
military-asset-mgmt/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma        # Full relational schema (models, relations, enums)
│   │   └── migrations/
│   │       └── 00000000000000_init/migration.sql  # hand-authored initial migration
│   ├── db/
│   │   ├── schema.sql          # Reference copy of the same schema as plain SQL (docs/compat)
│   │   ├── dumps/               # pg_dump of the seeded demo database
│   │   └── seed.js             # Demo data seed script (uses Prisma Client)
│   ├── src/
│   │   ├── config/prisma.js    # Shared PrismaClient singleton
│   │   ├── middleware/         # auth (JWT), rbac, centralized error handler
│   │   ├── routes/             # one router per resource (Prisma Client calls)
│   │   ├── services/
│   │   │   └── inventoryService.js  # stock/dashboard calc via prisma.$queryRaw
│   │   ├── utils/               # ApiError, audit logger, asyncHandler
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/                   # Jest + Supertest integration tests (35 tests)
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/client.js        # Axios instance with JWT interceptor
│   │   ├── context/AuthContext.jsx
│   │   ├── components/          # Sidebar, Layout, reusable UI kit
│   │   ├── hooks/useReferenceData.js
│   │   ├── pages/                # Login, Dashboard, Purchases, Transfers, Assignments,
│   │   │                          # Expenditures, Users, AuditLogs
│   │   └── App.jsx
│   ├── .env.example
│   └── package.json
└── docs/
    ├── PROJECT_DOCUMENTATION.md
    └── API_DOCUMENTATION.md
```

## Local Setup

### Prerequisites
- Node.js 18+
- PostgreSQL 14+ running locally (or accessible via connection string)

### 1. Database

```bash
createdb military_asset_mgmt
createdb military_asset_mgmt_test   # for running tests
```

### 2. Backend

```bash
cd backend
cp .env.example .env     # edit DATABASE_URL / JWT_SECRET as needed
npm install               # also runs "prisma generate" via postinstall
npm run db:migrate       # applies prisma/migrations/00000000000000_init
npm run db:seed          # loads demo bases, users, and transactions (via Prisma Client)
npm run dev              # starts the API on http://localhost:4000
```

If `npm install`'s `postinstall` step (`prisma generate`) fails or is skipped for any reason, run it
manually before starting the server: `npx prisma generate`.

Run the test suite (uses `TEST_DATABASE_URL` from `.env` — it runs `prisma migrate deploy` against
that database automatically before the suite, then seeds it):

```bash
npm test
```

Useful extras: `npx prisma studio` opens a local GUI browser for the database.

### 3. Frontend

```bash
cd frontend
cp .env.example .env     # set VITE_API_BASE_URL if not using the default
npm install
npm run dev               # starts Vite dev server on http://localhost:5173
```

Open http://localhost:5173 and log in with one of the demo accounts below.

## Environment Variables

**backend/.env**

| Variable | Description |
|---|---|
| `PORT` | API port (default 4000) |
| `NODE_ENV` | `development`, `test`, or `production` |
| `DATABASE_URL` | PostgreSQL connection string |
| `TEST_DATABASE_URL` | Separate database used only by the Jest suite |
| `JWT_SECRET` | Secret used to sign JWTs — set a long random value in production |
| `JWT_EXPIRES_IN` | Token lifetime (default `8h`) |
| `FRONTEND_ORIGIN` | Allowed CORS origin |

**frontend/.env**

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | Base URL of the backend API, e.g. `http://localhost:4000/api` |

## Demo Credentials

All demo accounts share the password: **`Password123!`**

| Role | Email | Base |
|---|---|---|
| ADMIN | `admin@military-assets.local` | — (all bases) |
| BASE_COMMANDER | `commander.mumbai@military-assets.local` | Mumbai Base |
| BASE_COMMANDER | `commander.pune@military-assets.local` | Pune Base |
| BASE_COMMANDER | `commander.delhi@military-assets.local` | Delhi Base |
| LOGISTICS_OFFICER | `logistics1@military-assets.local` | — |
| LOGISTICS_OFFICER | `logistics2@military-assets.local` | — |

No credentials are hardcoded in application code — they only exist in the seed script's output
and this document, as requested.

## Deployment

See `docs/PROJECT_DOCUMENTATION.md` → "Deployment" for full Vercel/Render/Postgres instructions,
required environment variables, and CORS/health-check notes. A health check endpoint is available
at `GET /health`.

## Test Results

All 8 test suites (35/35 tests) pass with Prisma 5.22 on PostgreSQL (Neon).

Covers: login/auth, RBAC permissions, base-level data isolation, purchase creation, transfer
initiate/confirm/cancel, insufficient-stock prevention (transfers, assignments, expenditures),
assignment + return flow, expenditure recording, dashboard calculation correctness (cross-checked
against the documented formula), and audit log creation.
