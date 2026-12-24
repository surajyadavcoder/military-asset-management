const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { authenticate } = require('../middleware/auth');
const { requireRole, assertBaseAccess } = require('../middleware/rbac');
const { recordAudit } = require('../utils/audit');
const { currentAvailableStock } = require('../services/inventoryService');

const router = express.Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { baseId, equipmentTypeId, page = 1, pageSize = 20 } = req.query;
    const effectiveBaseId = req.user.role === 'BASE_COMMANDER' ? req.user.baseId : baseId;
    if (effectiveBaseId) assertBaseAccess(req.user, effectiveBaseId);

    const where = {};
    if (effectiveBaseId) where.baseId = Number(effectiveBaseId);
    if (equipmentTypeId) where.equipmentTypeId = Number(equipmentTypeId);

    const limit = Math.min(Number(pageSize) || 20, 100);
    const offset = (Math.max(Number(page) || 1, 1) - 1) * limit;

    const [rows, total] = await Promise.all([
      prisma.expenditure.findMany({
        where,
        include: { base: true, equipmentType: true, creator: true },
        orderBy: [{ expenditureDate: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: offset,
      }),
      prisma.expenditure.count({ where }),
    ]);

    res.json({
      data: rows.map((e) => ({
        id: e.id,
        base_id: e.baseId,
        base_name: e.base.name,
        equipment_type_id: e.equipmentTypeId,
        equipment_name: e.equipmentType.name,
        quantity: e.quantity,
        expenditure_date: e.expenditureDate,
        reason: e.reason,
        created_by: e.createdBy,
        created_by_name: e.creator.name,
        created_at: e.createdAt,
      })),
      page: Number(page),
      pageSize: limit,
      total,
    });
  })
);

const expenditureSchema = z.object({
  baseId: z.number().int().positive(),
  equipmentTypeId: z.number().int().positive(),
  quantity: z.number().int().positive(),
  expenditureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expenditureDate must be YYYY-MM-DD'),
  reason: z.string().min(2).max(255),
});

router.post(
  '/',
  requireRole('ADMIN', 'BASE_COMMANDER'),
  asyncHandler(async (req, res) => {
    const parsed = expenditureSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'Invalid request body', parsed.error.flatten());
    const { baseId, equipmentTypeId, quantity, expenditureDate, reason } = parsed.data;

    assertBaseAccess(req.user, baseId);

    const created = await prisma.$transaction(async (tx) => {
      const available = await currentAvailableStock(baseId, equipmentTypeId, tx);
      if (available < quantity) {
        throw new ApiError(400, `Insufficient available stock (available: ${available}, requested: ${quantity})`);
      }
      const expenditure = await tx.expenditure.create({
        data: {
          baseId,
          equipmentTypeId,
          quantity,
          expenditureDate: new Date(expenditureDate),
          reason,
          createdBy: req.user.id,
        },
      });
      await recordAudit(tx, {
        userId: req.user.id,
        action: 'EXPENDITURE_CREATED',
        entity: 'Expenditure',
        entityId: expenditure.id,
        details: expenditure,
      });
      return expenditure;
    });

    res.status(201).json(created);
  })
);

module.exports = router;
