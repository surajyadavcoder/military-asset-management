# API Documentation

Base URL (local): `http://localhost:4000/api`

All endpoints except `POST /auth/login` and `GET /health` require:

```
Authorization: Bearer <JWT>
```

Dates are plain `YYYY-MM-DD` strings. All list endpoints return `{ data: [...], page, pageSize,
total }` and accept `page` / `pageSize` query params (default 1 / 20, max 100).

---

## Auth

### POST /auth/login
No auth required.

**Request**
```json
{ "email": "admin@military-assets.local", "password": "Password123!" }
```

**Response `200`**
```json
{
  "token": "eyJhbGciOi...",
  "user": { "id": 1, "name": "Aditi Sharma", "email": "admin@military-assets.local", "role": "ADMIN", "baseId": null }
}
```

**Response `401`** — invalid email or password.

### GET /auth/me
Returns the authenticated user's profile (never includes the password hash).

**Response `200`**
```json
{ "id": 1, "name": "Aditi Sharma", "email": "admin@military-assets.local", "role": "ADMIN", "base_id": null, "base_name": null }
```

---

## Users *(ADMIN only)*

### GET /users
List all users.

### POST /users
**Request**
```json
{ "name": "New Officer", "email": "new.officer@military-assets.local", "password": "SomePassword1", "role": "LOGISTICS_OFFICER", "baseId": null }
```
`role` ∈ `ADMIN | BASE_COMMANDER | LOGISTICS_OFFICER`. `baseId` is required when `role` is
`BASE_COMMANDER`.

**Response `201`** — created user (no password hash).

### PATCH /users/:id
Partial update — any of `name`, `role`, `baseId`, `isActive`.

**Request**
```json
{ "isActive": false }
```

---

## Bases

### GET /bases
List all bases (any authenticated role, used for dropdowns).

### POST /bases *(ADMIN only)*
```json
{ "name": "Chennai Base", "location": "Tamil Nadu, India" }
```

---

## Equipment Types

### GET /equipment-types
List all equipment types.

### POST /equipment-types *(ADMIN only)*
```json
{ "name": "Portable Radar Unit", "category": "Surveillance", "unit": "unit" }
```

---

## Purchases

### GET /purchases
Query params: `baseId`, `equipmentTypeId`, `startDate`, `endDate`, `page`, `pageSize`.
Base commanders are automatically scoped to their own base; passing a different `baseId` returns
`403`.

**Response `200`**
```json
{
  "data": [
    { "id": 12, "base_id": 1, "base_name": "Mumbai Base", "equipment_type_id": 1,
      "equipment_name": "Assault Rifle (Fictional M-5)", "quantity": 50,
      "purchase_date": "2026-09-01", "created_by": 1, "created_by_name": "Aditi Sharma",
      "created_at": "2026-09-01T10:00:00.000Z" }
  ],
  "page": 1, "pageSize": 20, "total": 1
}
```

### POST /purchases
*(ADMIN, BASE_COMMANDER — own base only, LOGISTICS_OFFICER)*

**Request**
```json
{ "baseId": 1, "equipmentTypeId": 1, "quantity": 25, "purchaseDate": "2026-12-01" }
```

**Response `201`** — the created purchase row.
**Response `400`** — validation error (e.g. non-positive quantity, malformed date).
**Response `403`** — a base commander tried to purchase for a base that isn't theirs.

---

## Transfers

### GET /transfers
Query params: `baseId` (matches either source or destination), `equipmentTypeId`, `status`
(`PENDING|COMPLETED|CANCELLED`), `page`, `pageSize`.

### POST /transfers
*(ADMIN, BASE_COMMANDER — source base must be their own, LOGISTICS_OFFICER)*

**Request**
```json
{ "sourceBaseId": 1, "destinationBaseId": 2, "equipmentTypeId": 8, "quantity": 10, "transferDate": "2026-12-05" }
```

**Response `201`**
```json
{ "id": 42, "source_base_id": 1, "destination_base_id": 2, "equipment_type_id": 8, "quantity": 10,
  "status": "PENDING", "transfer_date": "2026-12-05", "initiated_by": 1, "received_by": null,
  "confirmed_at": null, "created_at": "2026-12-05T09:00:00.000Z" }
```

**Response `400`** — same source/destination base, or insufficient available stock at source
(message includes the exact available quantity).

### POST /transfers/:id/confirm
Marks a `PENDING` transfer `COMPLETED`, setting `received_by` to the confirming user. Re-validates
source stock at confirmation time.

**Response `200`** — updated transfer. **Response `400`** if not currently `PENDING` or stock is no
longer sufficient.

### POST /transfers/:id/cancel
Marks a `PENDING` transfer `CANCELLED`. No stock is moved (pending transfers never affected stock).

---

## Assignments

### GET /assignments
Query params: `baseId`, `equipmentTypeId`, `status` (`ASSIGNED|RETURNED`), `page`, `pageSize`.

### POST /assignments
*(ADMIN, BASE_COMMANDER — own base only)*

**Request**
```json
{ "baseId": 3, "equipmentTypeId": 7, "personnelName": "Capt. A. Verma", "personnelDetails": "Recon Platoon", "quantity": 2, "assignedDate": "2026-12-05" }
```

**Response `201`** — created assignment, `status: "ASSIGNED"`.
**Response `400`** — insufficient available stock.

### POST /assignments/:id/return
**Request**
```json
{ "returnedDate": "2026-12-10" }
```

**Response `200`** — `status: "RETURNED"`, `returned_date` set. **Response `400`** if already
returned, or if `returnedDate` is before `assignedDate`.

---

## Expenditures

### GET /expenditures
Query params: `baseId`, `equipmentTypeId`, `page`, `pageSize`.

### POST /expenditures
*(ADMIN, BASE_COMMANDER — own base only)*

**Request**
```json
{ "baseId": 2, "equipmentTypeId": 6, "quantity": 40, "expenditureDate": "2026-12-05", "reason": "Range qualification" }
```

**Response `201`** — created expenditure. **Response `400`** — insufficient stock or missing
`reason`.

---

## Dashboard

### GET /dashboard
Query params: `startDate`, `endDate` *(required)*, `baseId` *(optional; forced to the caller's own
base for BASE_COMMANDER)*, `equipmentTypeId` *(optional)*.

**Response `200`**
```json
{
  "startDate": "2026-09-01", "endDate": "2026-10-20",
  "openingBalance": 0, "closingBalance": 427, "netMovement": 561,
  "totalPurchases": 561, "transferIn": 10, "transferOut": 10,
  "assignedOutstanding": 29, "assignedDelta": 4, "totalExpended": 105
}
```

**Response `400`** — missing `startDate`/`endDate`.

---

## Audit Logs *(ADMIN only)*

### GET /audit-logs
Query params: `entity` (e.g. `Purchase`, `AssetTransfer`, `Assignment`, `Expenditure`, `User`),
`userId`, `page`, `pageSize`.

**Response `200`**
```json
{
  "data": [
    { "id": 101, "action": "PURCHASE_CREATED", "entity": "Purchase", "entity_id": 12,
      "details": { "baseId": 1, "equipmentTypeId": 1, "quantity": 50 },
      "created_at": "2026-09-01T10:00:00.000Z", "user_name": "Aditi Sharma",
      "user_email": "admin@military-assets.local" }
  ],
  "page": 1, "pageSize": 25, "total": 1
}
```

---

## Health

### GET /health
No auth required.

```json
{ "status": "ok", "timestamp": "2026-12-21T12:00:00.000Z" }
```

---

## Common Error Shape

```json
{ "error": "Human-readable message", "details": { "...": "optional Zod flatten() output" } }
```

| Status | Meaning |
|---|---|
| 400 | Validation error, business-rule violation (insufficient stock, same base, etc.) |
| 401 | Missing/invalid/expired token, or bad login credentials |
| 403 | Authenticated but not permitted (wrong role or wrong base) |
| 404 | Resource not found |
| 409 | Unique constraint violation |
| 500 | Unexpected server error (logged server-side, generic message returned to client) |
