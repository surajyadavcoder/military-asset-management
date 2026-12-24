const ApiError = require('../utils/ApiError');

/** Restrict a route to a fixed set of roles. */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action'));
    }
    return next();
  };
}

/**
 * Resolve the base_id a non-admin user is allowed to touch and enforce it.
 * - ADMIN: unrestricted, may pass any base_id (or none, for "all bases" views).
 * - BASE_COMMANDER: locked to their own base_id. Any request specifying a
 *   different base_id (via query, body or param) is rejected.
 * - LOGISTICS_OFFICER: not tied to one base in this model, but still subject
 *   to whatever explicit base_id checks individual routes apply.
 *
 * Call this inside route handlers (it does not short-circuit automatically
 * because the "requested" base_id can be in query, body, or a resource
 * already loaded from the DB).
 */
function assertBaseAccess(user, requestedBaseId) {
  if (user.role === 'ADMIN') return;
  if (user.role === 'BASE_COMMANDER') {
    if (requestedBaseId != null && Number(requestedBaseId) !== Number(user.baseId)) {
      throw new ApiError(403, 'Base commanders may only access their assigned base');
    }
  }
  // LOGISTICS_OFFICER: no base restriction by default in this model.
}

module.exports = { requireRole, assertBaseAccess };
