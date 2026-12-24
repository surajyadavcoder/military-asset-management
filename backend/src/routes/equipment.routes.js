const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { recordAudit } = require('../utils/audit');

const router = express.Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const types = await prisma.equipmentType.findMany({ orderBy: { name: 'asc' } });
    res.json(types);
  })
);

const equipmentSchema = z.object({
  name: z.string().min(2).max(100),
  category: z.string().min(2).max(50),
  unit: z.string().max(20).optional(),
});

router.post(
  '/',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const parsed = equipmentSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'Invalid request body', parsed.error.flatten());
    const { name, category, unit } = parsed.data;

    const equipmentType = await prisma.equipmentType.create({
      data: { name, category, unit: unit || 'unit' },
    });
    await recordAudit(prisma, {
      userId: req.user.id,
      action: 'EQUIPMENT_TYPE_CREATED',
      entity: 'EquipmentType',
      entityId: equipmentType.id,
      details: { name },
    });
    res.status(201).json(equipmentType);
  })
);

module.exports = router;
