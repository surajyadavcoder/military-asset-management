/**
 * Record an audit log entry. `executor` is either the shared `prisma` client
 * or a `tx` (transaction client) from `prisma.$transaction(async (tx) => ...)`,
 * so this can participate in an ongoing transaction and never silently be
 * skipped if the surrounding transaction commits.
 */
async function recordAudit(executor, { userId, action, entity, entityId, details }) {
  await executor.auditLog.create({
    data: {
      userId: userId || null,
      action,
      entity,
      entityId: entityId || null,
      details: details ? JSON.parse(JSON.stringify(details)) : undefined,
    },
  });
}

module.exports = { recordAudit };
