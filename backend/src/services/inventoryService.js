const prisma = require('../config/prisma');
const { Prisma } = require('@prisma/client');

/**
 * Inventory model / assumptions (see docs/PROJECT_DOCUMENTATION.md for full detail):
 *
 *   Net Movement  = Purchases + TransferIn(completed) - TransferOut(completed)
 *   Closing Stock = Opening Stock + Net Movement - Assigned(outstanding) - Expended
 *
 * - "Opening stock" for any date D is defined recursively as the cumulative
 *   stock computed from the beginning of time up to (D - 1 day). There is no
 *   separate opening-balance ledger; the system assumes 0 stock before the
 *   first recorded transaction for a given base/equipment pair.
 * - A transfer only affects stock once its status is COMPLETED. PENDING
 *   transfers reduce neither side's stock; CANCELLED transfers never did.
 * - "Assigned (outstanding)" counts assignment quantity where status is
 *   still ASSIGNED as of date D (assigned_date <= D and, if later returned,
 *   returned_date > D). Returning an assignment releases that quantity back
 *   to available stock as of its returned_date.
 * - Expenditures permanently remove stock as of their expenditure_date.
 * - All of this is computed by SQL aggregation (not stored/cached), so the
 *   numbers are always derived straight from the transactional tables. This
 *   cross-table "stock as of date" aggregation is intentionally implemented
 *   with Prisma's tagged-template `$queryRaw` (fully parameterized, SQL
 *   injection safe) rather than Prisma Client's query builder: it needs
 *   several UNIONed aggregates joined together, which is clearer and more
 *   efficient as a single SQL statement than as multiple round trips.
 */

function normalizeFilters({ baseIds, equipmentTypeId }) {
  return {
    baseIds: baseIds && baseIds.length ? baseIds : null,
    equipmentTypeId: equipmentTypeId || null,
  };
}

/**
 * Cumulative stock for each base/equipment pair as of `asOfDate` (inclusive),
 * restricted to the given base id list / equipment type if provided.
 * Returns a Map keyed by `${baseId}:${equipmentTypeId}` -> row.
 */
async function cumulativeStockAsOf(asOfDate, { baseIds, equipmentTypeId }) {
  const baseFilter = baseIds ? Prisma.sql`AND base_id = ANY(${baseIds})` : Prisma.empty;
  const baseFilterDest = baseIds ? Prisma.sql`AND destination_base_id = ANY(${baseIds})` : Prisma.empty;
  const baseFilterSrc = baseIds ? Prisma.sql`AND source_base_id = ANY(${baseIds})` : Prisma.empty;
  const equipFilter = equipmentTypeId ? Prisma.sql`AND equipment_type_id = ${equipmentTypeId}` : Prisma.empty;

  const rows = await prisma.$queryRaw`
    WITH purchased AS (
      SELECT base_id, equipment_type_id, COALESCE(SUM(quantity), 0) AS qty
      FROM purchases
      WHERE purchase_date <= ${asOfDate}::date ${baseFilter} ${equipFilter}
      GROUP BY base_id, equipment_type_id
    ),
    transferred_in AS (
      SELECT destination_base_id AS base_id, equipment_type_id, COALESCE(SUM(quantity), 0) AS qty
      FROM asset_transfers
      WHERE status = 'COMPLETED' AND transfer_date <= ${asOfDate}::date
        ${baseFilterDest} ${equipFilter}
      GROUP BY destination_base_id, equipment_type_id
    ),
    transferred_out AS (
      SELECT source_base_id AS base_id, equipment_type_id, COALESCE(SUM(quantity), 0) AS qty
      FROM asset_transfers
      WHERE status = 'COMPLETED' AND transfer_date <= ${asOfDate}::date
        ${baseFilterSrc} ${equipFilter}
      GROUP BY source_base_id, equipment_type_id
    ),
    assigned_outstanding AS (
      SELECT base_id, equipment_type_id, COALESCE(SUM(quantity), 0) AS qty
      FROM assignments
      WHERE assigned_date <= ${asOfDate}::date
        AND (status = 'ASSIGNED' OR (status = 'RETURNED' AND returned_date > ${asOfDate}::date))
        ${baseFilter} ${equipFilter}
      GROUP BY base_id, equipment_type_id
    ),
    expended AS (
      SELECT base_id, equipment_type_id, COALESCE(SUM(quantity), 0) AS qty
      FROM expenditures
      WHERE expenditure_date <= ${asOfDate}::date ${baseFilter} ${equipFilter}
      GROUP BY base_id, equipment_type_id
    ),
    keys AS (
      SELECT base_id, equipment_type_id FROM purchased
      UNION SELECT base_id, equipment_type_id FROM transferred_in
      UNION SELECT base_id, equipment_type_id FROM transferred_out
      UNION SELECT base_id, equipment_type_id FROM assigned_outstanding
      UNION SELECT base_id, equipment_type_id FROM expended
    )
    SELECT
      k.base_id,
      k.equipment_type_id,
      COALESCE(p.qty, 0) AS purchased,
      COALESCE(ti.qty, 0) AS transferred_in,
      COALESCE(tout.qty, 0) AS transferred_out,
      COALESCE(a.qty, 0) AS assigned_outstanding,
      COALESCE(e.qty, 0) AS expended,
      (COALESCE(p.qty,0) + COALESCE(ti.qty,0) - COALESCE(tout.qty,0) - COALESCE(a.qty,0) - COALESCE(e.qty,0)) AS stock
    FROM keys k
    LEFT JOIN purchased p ON p.base_id = k.base_id AND p.equipment_type_id = k.equipment_type_id
    LEFT JOIN transferred_in ti ON ti.base_id = k.base_id AND ti.equipment_type_id = k.equipment_type_id
    LEFT JOIN transferred_out tout ON tout.base_id = k.base_id AND tout.equipment_type_id = k.equipment_type_id
    LEFT JOIN assigned_outstanding a ON a.base_id = k.base_id AND a.equipment_type_id = k.equipment_type_id
    LEFT JOIN expended e ON e.base_id = k.base_id AND e.equipment_type_id = k.equipment_type_id
  `;

  const map = new Map();
  for (const row of rows) {
    map.set(`${row.base_id}:${row.equipment_type_id}`, row);
  }
  return map;
}

/**
 * Current available stock for one base/equipment pair (used to validate
 * transfers, assignments, expenditures do not exceed available quantity).
 * `tx` may be the shared prisma client or an active `$transaction` client.
 */
async function currentAvailableStock(baseId, equipmentTypeId, tx = prisma) {
  // Serialise stock checks per base/equipment until the transaction ends, so parallel requests cannot overdraw.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${Number(baseId)}::int, ${Number(equipmentTypeId)}::int)`;
  const rows = await tx.$queryRaw`
    SELECT
      COALESCE((SELECT SUM(quantity) FROM purchases WHERE base_id = ${baseId} AND equipment_type_id = ${equipmentTypeId}), 0)
      + COALESCE((SELECT SUM(quantity) FROM asset_transfers WHERE destination_base_id = ${baseId} AND equipment_type_id = ${equipmentTypeId} AND status = 'COMPLETED'), 0)
      - COALESCE((SELECT SUM(quantity) FROM asset_transfers WHERE source_base_id = ${baseId} AND equipment_type_id = ${equipmentTypeId} AND status = 'COMPLETED'), 0)
      - COALESCE((SELECT SUM(quantity) FROM assignments WHERE base_id = ${baseId} AND equipment_type_id = ${equipmentTypeId} AND status = 'ASSIGNED'), 0)
      - COALESCE((SELECT SUM(quantity) FROM expenditures WHERE base_id = ${baseId} AND equipment_type_id = ${equipmentTypeId}), 0)
      AS available
  `;
  return Number(rows[0].available);
}

/**
 * Dashboard summary for a date range, optionally filtered by base(s) and
 * equipment type. Aggregates opening/closing balance and the period's
 * movement figures.
 */
async function dashboardSummary({ startDate, endDate, baseIds, equipmentTypeId }) {
  const filters = normalizeFilters({ baseIds, equipmentTypeId });

  const dayBefore = new Date(startDate);
  dayBefore.setDate(dayBefore.getDate() - 1);

  const [openingMap, closingMap] = await Promise.all([
    cumulativeStockAsOf(dayBefore.toISOString().slice(0, 10), filters),
    cumulativeStockAsOf(endDate, filters),
  ]);

  const sumStock = (map) => {
    let total = 0;
    for (const row of map.values()) total += Number(row.stock);
    return total;
  };

  const openingBalance = sumStock(openingMap);
  const closingBalance = sumStock(closingMap);

  const baseFilter = filters.baseIds ? Prisma.sql`AND base_id = ANY(${filters.baseIds})` : Prisma.empty;
  const baseFilterDest = filters.baseIds ? Prisma.sql`AND destination_base_id = ANY(${filters.baseIds})` : Prisma.empty;
  const baseFilterSrc = filters.baseIds ? Prisma.sql`AND source_base_id = ANY(${filters.baseIds})` : Prisma.empty;
  const equipFilter = filters.equipmentTypeId ? Prisma.sql`AND equipment_type_id = ${filters.equipmentTypeId}` : Prisma.empty;

  const periodRows = await prisma.$queryRaw`
    SELECT
      (SELECT COALESCE(SUM(quantity),0) FROM purchases
        WHERE purchase_date BETWEEN ${startDate}::date AND ${endDate}::date ${baseFilter} ${equipFilter}) AS total_purchases,
      (SELECT COALESCE(SUM(quantity),0) FROM asset_transfers
        WHERE status = 'COMPLETED' AND transfer_date BETWEEN ${startDate}::date AND ${endDate}::date
        ${baseFilterDest} ${equipFilter}) AS transfer_in,
      (SELECT COALESCE(SUM(quantity),0) FROM asset_transfers
        WHERE status = 'COMPLETED' AND transfer_date BETWEEN ${startDate}::date AND ${endDate}::date
        ${baseFilterSrc} ${equipFilter}) AS transfer_out,
      (SELECT COALESCE(SUM(quantity),0) FROM expenditures
        WHERE expenditure_date BETWEEN ${startDate}::date AND ${endDate}::date ${baseFilter} ${equipFilter}) AS total_expended
  `;
  const period = periodRows[0];

  const totalPurchases = Number(period.total_purchases);
  const transferIn = Number(period.transfer_in);
  const transferOut = Number(period.transfer_out);
  const totalExpended = Number(period.total_expended);
  const netMovement = totalPurchases + transferIn - transferOut;

  let assignedOutstanding = 0;
  for (const row of closingMap.values()) assignedOutstanding += Number(row.assigned_outstanding);

  // Assigned outstanding at the *start* of the period, so the UI can show how much
  // changed during the period itself (new assignments minus returns), rather than
  // only the all-time outstanding total. This is what the Closing Balance formula
  // actually subtracts for this period:
  //   Closing = Opening + Net Movement - assignedDelta - Expended
  let assignedOutstandingAtStart = 0;
  for (const row of openingMap.values()) assignedOutstandingAtStart += Number(row.assigned_outstanding);
  const assignedDelta = assignedOutstanding - assignedOutstandingAtStart;

  return {
    startDate,
    endDate,
    openingBalance,
    closingBalance,
    netMovement,
    totalPurchases,
    transferIn,
    transferOut,
    assignedOutstanding,
    assignedDelta,
    totalExpended,
  };
}

module.exports = {
  cumulativeStockAsOf,
  currentAvailableStock,
  dashboardSummary,
};
