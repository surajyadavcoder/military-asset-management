# Project Documentation — Military Asset Management System

## 1. Overview

This system lets administrators, base commanders, and logistics officers track military equipment
(fictional) across multiple bases: purchasing it, transferring it between bases, assigning it to
personnel, and recording its expenditure, with a dashboard that reconciles all of this into a
single stock figure per base/equipment pair, and a full audit trail of who did what and when.

## 2. Assumptions and Limitations

- **Opening stock baseline.** The system has no separate "opening balance" ledger/table. Stock for
  any base/equipment pair is computed as a running total from the first ever transaction for that
  pair; i.e., stock is assumed to be exactly 0 immediately before the first purchase, transfer,
  assignment, or expenditure involving that pair. This matches the assignment's instruction that
  "Opening Balance" and "Closing Balance" be derived from the transaction log rather than stored
  separately, and keeps the model self-consistent (no possibility of the ledger and the opening
  balance disagreeing).
- **Transfers only move stock once `COMPLETED`.** A `PENDING` transfer does not debit the source
  base's stock, but *does* count against the source base's "available-to-commit" stock when a new
  transfer is initiated (we sum existing `PENDING` outgoing transfers and refuse to let committed +
  new exceed current available stock). This prevents a base from promising the same equipment to
  two different destinations at once, while still allowing the stock figure itself to reflect
  reality (nothing is removed until the receiving base confirms).
- **Transfer confirmation is a second stock check.** When a transfer is confirmed, the backend
  re-validates that the source base still has enough stock (in case other expenditures/assignments
  happened in the interim) before flipping it to `COMPLETED` inside the same DB transaction.
- **Assignments reduce "available" stock while outstanding.** An assignment with status `ASSIGNED`
  is subtracted from available stock. Returning it (status → `RETURNED`, with a `returnedDate`)
  releases that quantity back to available stock **as of the return date** — i.e., historical
  "stock as of date X" queries correctly show the item as still assigned for any date between
  `assignedDate` and `returnedDate`, and available again from `returnedDate` onward.
- **Expenditures are permanent.** They reduce stock and are never reversed.
- **No negative stock.** Every mutating endpoint (transfer initiate, transfer confirm, assignment
  create, expenditure create) checks current available stock inside a DB transaction before
  writing, and the whole operation rolls back if the check fails.
- **Historical integrity.** Nothing is ever overwritten to reflect a later state — a returned
  assignment keeps its original row with a `RETURNED` status and a `returnedDate`; a cancelled
  transfer keeps its row with `CANCELLED` status. The full history is always queryable.
- **Logistics officers are not tied to one base** in this model (per the brief, they handle
  purchase/transfer operations which are often cross-base), so their access is scoped by what
  *operations* they're allowed to perform, not by a fixed base. Base commanders are always scoped
  to exactly one base (enforced by a DB check constraint: `role != 'BASE_COMMANDER' OR base_id IS
  NOT NULL`).
- **Limitation:** the "Opening Balance" shown on the dashboard for a date range is the computed
  stock as of `startDate - 1 day`; this is a derived number for display, not a stored fact, so very
  old date ranges (long before any data exists) correctly show 0 rather than an error.
- **Limitation:** deployment (Vercel/Render) could not be executed from this environment, since
  doing so requires the user's own hosting accounts and credentials. Full, exact deployment
  instructions are provided below instead — see "Deployment".

## 3. Tech Stack and Architecture

- **Frontend:** React 19 (Vite), React Router v6, Axios, Tailwind CSS v4, react-hot-toast. A single
  `AuthContext` holds the logged-in user and JWT; an Axios interceptor attaches the token to every
  request and redirects to `/login` on a 401.
- **Backend:** Express app (`src/app.js`) wiring together one router per resource. Each router:
  validates input with Zod, enforces RBAC via `requireRole`/`assertBaseAccess` middleware/helpers,
  executes its writes inside `prisma.$transaction(async (tx) => ...)`, and records an audit log
  entry as part of the same transaction so audit records can never be silently dropped by a later
  failure.
- **Database access:** Prisma ORM (`@prisma/client`) for all CRUD operations; the cross-table
  stock-aggregation queries in `inventoryService.js` use `prisma.$queryRaw` (parameterized, safe
  from injection) since that reporting logic is clearer as a few UNIONed SQL CTEs than as nested
  Prisma query-builder calls. All relational constraints (foreign keys, `CHECK`s, uniqueness) are
  declared in `prisma/schema.prisma` and its generated migration, and enforced by Postgres itself,
  not just application code. This has been run end-to-end against a real PostgreSQL database
  (Neon): migrations applied, demo data seeded, and all 35 automated tests passing.
- **Inventory logic:** centralized in `backend/src/services/inventoryService.js` so the dashboard
  endpoint and every stock-check (transfer/assignment/expenditure validation) share one
  implementation of "what is available right now" / "what was the stock as of date X".

## 4. Database Schema and Relationships

| Table | Key columns | Relationships |
|---|---|---|
| `bases` | id, name, location | referenced by users, purchases, transfers (x2), assignments, expenditures |
| `users` | id, email (unique), password_hash, role, base_id | `base_id → bases.id`; `CHECK` requires base_id when role = BASE_COMMANDER |
| `equipment_types` | id, name (unique), category, unit | referenced by purchases, transfers, assignments, expenditures |
| `purchases` | id, base_id, equipment_type_id, quantity, purchase_date, created_by | FKs to bases, equipment_types, users |
| `asset_transfers` | id, source_base_id, destination_base_id, equipment_type_id, quantity, status, transfer_date, initiated_by, received_by, confirmed_at | `CHECK (source_base_id != destination_base_id)`; status ∈ {PENDING, COMPLETED, CANCELLED} |
| `assignments` | id, base_id, equipment_type_id, personnel_name, personnel_details, quantity, status, assigned_date, returned_date, created_by | status ∈ {ASSIGNED, RETURNED} |
| `expenditures` | id, base_id, equipment_type_id, quantity, expenditure_date, reason, created_by | |
| `audit_logs` | id, user_id, action, entity, entity_id, details (jsonb), created_at | `user_id → users.id ON DELETE SET NULL` so logs survive user deletion |

Indexes are declared on every foreign key and on commonly filtered columns (dates, status) — see
`backend/db/schema.sql` for the full DDL.

## 5. RBAC Explanation

Three roles, enforced **only** on the backend (the frontend also hides irrelevant nav items/buttons,
but that is a UX convenience, not the security boundary):

- **ADMIN** — unrestricted. Can manage users, bases, equipment types, and view/act on every base's
  transactions.
- **BASE_COMMANDER** — tied to exactly one `base_id`. Every route that reads or writes
  base-scoped data calls `assertBaseAccess(user, requestedBaseId)`, which throws a 403 if the
  commander's `base_id` doesn't match the base being requested/acted on. This is checked against the
  *requested* base, not just hidden in the UI, so a crafted API request with a different `baseId`
  is still rejected server-side. Commanders can manage assignments/expenditures/transfers only for
  their own base, and can confirm/cancel transfers where their base is the source or destination
  as appropriate.
- **LOGISTICS_OFFICER** — can create purchases and initiate/confirm/cancel transfers (per the
  brief's "permitted purchase and transfer operations"), but cannot manage users, assignments, or
  expenditures, and cannot view the admin-only Audit Logs page.

Password hashes are never included in any API response (verified by an automated test). All
protected routes require a valid JWT (`Authorization: Bearer <token>`), verified by the
`authenticate` middleware, which short-circuits with 401 on a missing/invalid/expired token.

## 6. Inventory Calculation Logic

See the large comment block at the top of `backend/src/services/inventoryService.js` for the
authoritative, in-code version of this; summarized:

```
Net Movement   = Purchases + TransferIn(COMPLETED) − TransferOut(COMPLETED)
Closing Stock  = Opening Stock + Net Movement − AssignedDelta − Expended
```

`AssignedDelta` is the **change** in outstanding-assigned quantity *during the selected period*
(new assignments made minus items returned, within `[startDate, endDate]`) — not the all-time
outstanding total. The dashboard's "Assigned Assets" card shows the all-time outstanding total as
its headline number (useful on its own — "how much is currently out with personnel"), with the
period's delta as a small subtitle (e.g. "+4 this period"), since that delta, not the headline
total, is the number the Closing Balance formula actually subtracts. Both are returned by the
`/api/dashboard` endpoint as `assignedOutstanding` and `assignedDelta` respectively.

`cumulativeStockAsOf(date, filters)` computes this per base/equipment pair using five CTEs
(purchased, transferred_in, transferred_out, assigned_outstanding, expended), each aggregating up
to and including the given date, then combines them. `dashboardSummary({startDate, endDate, ...})`
calls this twice — once for `startDate - 1 day` (opening) and once for `endDate` (closing) — and
separately aggregates the *period-scoped* purchases/transfers/expenditures for display (so a
one-year dashboard doesn't show a "Total Purchases" number that secretly includes purchases from
five years ago). `currentAvailableStock(baseId, equipmentTypeId, client)` is the always-live,
all-history version used to gate transfers/assignments/expenditures against overdraft.

## 7. API Logging Explanation

- **HTTP access logging:** `morgan('combined')` logs every request (method, path, status, response
  time, IP, user agent) to stdout in non-test environments — suitable for piping to a log
  aggregator in production.
- **Rate limiting:** `express-rate-limit` caps each client to 1000 requests per 15-minute window on
  all `/api/*` routes, a basic abuse/DoS guard.
- **Audit logging (business-level):** every mutating action (purchase, transfer
  initiate/confirm/cancel, assignment create/return, expenditure, user create/update, login) writes
  a row to `audit_logs` with the acting user, action name, entity type + id, a JSON `details`
  payload, and a timestamp — **inside the same DB transaction as the mutation itself**, so a
  successful write is guaranteed to have a corresponding audit entry (if the audit insert fails,
  the whole transaction rolls back rather than silently losing the record).
- **Error logging:** the centralized error handler (`src/middleware/errorHandler.js`) maps known
  Postgres error codes (unique/check/FK violations) to clean 4xx responses, and logs anything
  unexpected to stderr before returning a generic 500 (so internals are never leaked to the
  client).

## 8. Setup Instructions

See the root `README.md` → "Local Setup" for the full step-by-step. Summary:
`createdb` → `npm run db:migrate` → `npm run db:seed` → `npm run dev` (backend) and `npm install` →
`npm run dev` (frontend).

## 9. API Endpoints

Full request/response examples are in `docs/API_DOCUMENTATION.md`. Endpoint list:

- `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id` *(admin only)*
- `GET /api/bases`, `POST /api/bases` *(admin only)*
- `GET /api/equipment-types`, `POST /api/equipment-types` *(admin only)*
- `GET /api/purchases`, `POST /api/purchases`
- `GET /api/transfers`, `POST /api/transfers`, `POST /api/transfers/:id/confirm`,
  `POST /api/transfers/:id/cancel`
- `GET /api/assignments`, `POST /api/assignments`, `POST /api/assignments/:id/return`
- `GET /api/expenditures`, `POST /api/expenditures`
- `GET /api/dashboard`
- `GET /api/audit-logs` *(admin only)*
- `GET /health` *(unauthenticated health check)*

## 10. Demo Login Credentials

See root `README.md` → "Demo Credentials". Password for every seeded account: `Password123!`.

## 11. Deployment

### Database (any managed PostgreSQL — Render, Supabase, Neon, RDS, etc.)
1. Provision a Postgres instance and note its connection string.
2. Run `psql "$DATABASE_URL" -f backend/db/schema.sql` against it.
3. Run `DATABASE_URL=... node backend/db/seed.js` once to load demo data (optional in production).

### Backend → Render
1. Create a new **Web Service**, root directory `backend/`.
2. Build command: `npm install`. Start command: `npm start` (runs `node src/server.js`).
3. Environment variables: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `FRONTEND_ORIGIN` (set to
   the deployed Vercel URL), `NODE_ENV=production`, `PORT` (Render sets this automatically — the
   app already reads `process.env.PORT`).
4. Health check path: `/health`.
5. `render.yaml` (optional, for Infrastructure-as-Code) is provided in `backend/render.yaml`.

### Frontend → Vercel
1. Import the repo, set the project root to `frontend/`.
2. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
3. Environment variable: `VITE_API_BASE_URL` = `https://<your-render-backend>.onrender.com/api`.
4. `frontend/vercel.json` (provided) adds the SPA rewrite rule so client-side routes
   (e.g. `/dashboard`) don't 404 on refresh.

### CORS
The backend's CORS origin is controlled by `FRONTEND_ORIGIN`; set it to the exact deployed frontend
URL (no trailing slash) once known.

### Health Check
`GET /health` → `{ "status": "ok", "timestamp": "..." }`, used by Render/Vercel/uptime monitors.

### Production Build Scripts
- Backend: no build step required (plain Node/Express); `npm start` runs it directly.
- Frontend: `npm run build` produces static assets in `frontend/dist/`, served by Vercel.

### What was NOT done (honestly)
Actual deployment to live Vercel/Render accounts was not performed from this environment, since it
requires the user's own cloud accounts, API tokens, and DNS/domain decisions. Everything above is
written so the exact steps can be followed end-to-end with no guesswork.
