const express = require('express');
const { authenticate } = require('../middleware/auth');
const { assertBaseAccess } = require('../middleware/rbac');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { dashboardSummary } = require('../services/inventoryService');

const router = express.Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { startDate, endDate, baseId, equipmentTypeId } = req.query;
    if (!startDate || !endDate) {
      throw new ApiError(400, 'startDate and endDate query params are required (YYYY-MM-DD)');
    }

    let baseIds;
    if (req.user.role === 'BASE_COMMANDER') {
      baseIds = [req.user.baseId];
    } else if (baseId) {
      assertBaseAccess(req.user, baseId);
      baseIds = [Number(baseId)];
    }

    const summary = await dashboardSummary({
      startDate,
      endDate,
      baseIds,
      equipmentTypeId: equipmentTypeId ? Number(equipmentTypeId) : null,
    });

    res.json(summary);
  })
);

module.exports = router;
