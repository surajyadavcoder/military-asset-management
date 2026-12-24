# Video Walkthrough Script (3–5 minutes)

**Setup before recording:** backend running on :4000 (seeded), frontend running on :5173, four
browser profiles/tabs ready (or one tab, logging out/in between roles).

---

### 1. Project Overview (30s)
"This is a Military Asset Management System — a full-stack app for tracking equipment purchases,
transfers between bases, assignments to personnel, and expenditures, across three fictional bases:
Mumbai, Pune, and Delhi. It's built with React and Vite on the frontend, Node/Express and
PostgreSQL on the backend, with JWT authentication and full role-based access control enforced
server-side."

### 2. System Architecture (30–45s)
Briefly show the folder structure (`backend/`, `frontend/`, `docs/`). "The backend exposes a REST
API with one router per resource — purchases, transfers, assignments, expenditures, users, bases,
equipment types, dashboard, and audit logs. Every write happens inside a database transaction, and
every important action — a purchase, a transfer, an assignment — automatically writes an audit log
entry in that same transaction, so audit records can never silently go missing. Database schema is
in `db/schema.sql`: eight tables with foreign keys, check constraints, and indexes."

### 3. Login with Different Roles (45s)
- Log in as `admin@military-assets.local`. Point out the sidebar shows every section including
  User Management and Audit Logs.
- Log out, log in as `commander.mumbai@military-assets.local`. Point out the sidebar is missing
  User Management/Audit Logs, and that Purchases/Transfers are now implicitly scoped to Mumbai
  Base only.
- Mention: "This isn't just hidden UI — if you hit the API directly asking for another base's
  data as this commander, the backend returns a 403. I'll show that in the terminal briefly." (cut
  to a quick curl demo returning 403, if time allows)

### 4. Dashboard and Filters (45s)
As admin: show the dashboard, change the date range and base filter, point out the 8 metric cards
(Opening/Closing Balance, Net Movement, Purchases, Transfer In/Out, Assigned, Expended). Click
"Net Movement" to open the breakdown modal showing Purchases + Transfer In − Transfer Out.

### 5. Purchase Flow (30s)
Go to Purchases, fill the form (base, equipment, quantity, date), submit, show it appear instantly
in the history table below with a toast confirmation.

### 6. Transfer Flow (45s)
Go to Transfers, initiate a transfer from Mumbai to Pune. Show it listed as `PENDING`. Switch to
(or mention) the Pune commander would see a "Confirm" button; click Confirm (as admin, who can
confirm any transfer) and show the status flip to `COMPLETED`, then flip back to the Dashboard to
show stock moved between bases. Optionally demonstrate the insufficient-stock error by requesting
an unrealistic quantity.

### 7. Assignment and Expenditure (30s)
Assign a piece of equipment to a named (fictional) soldier on the Assignments page; show it reduce
available stock on the dashboard. Return it and show stock restored. Record an Expenditure with a
reason and show it in history.

### 8. Audit Logs (20s)
As admin, open Audit Logs, filter by entity (e.g. "Purchase"), and point out every action just
performed in this walkthrough is already recorded with user, action, entity, and timestamp.

### 9. Database Design and Tricky Implementation Details (30–45s)
"The trickiest part was the inventory formula: Net Movement = Purchases + Transfer In − Transfer
Out, and Closing Balance = Opening Balance + Net Movement − Assigned − Expended. Transfers only
affect stock once they're confirmed — a pending transfer doesn't move stock yet, but it does count
against the source base's available stock so you can't double-promise the same equipment to two
destinations. All of this is computed live from the transaction tables with SQL aggregation rather
than a cached running total, so it's always correct, and it's covered by 35 automated tests,
including a formula-correctness test that cross-checks the dashboard's math against hand-calculated
expected values."

### Closing (10s)
"That's the full application — thanks for watching."
