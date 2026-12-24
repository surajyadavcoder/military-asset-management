const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { authenticate } = require('../middleware/auth');
const { requireRole, assertBaseAccess } = require('../middleware/rbac');
const { recordAudit } = require('../utils/audit');

const router = express.Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { baseId, equipmentTypeId, startDate, endDate, page = 1, pageSize = 20 } = req.query;

    if (baseId) assertBaseAccess(req.user, baseId);
    else if (req.user.role === 'BASE_COMMANDER') assertBaseAccess(req.user, req.user.baseId);

    const effectiveBaseId = req.user.role === 'BASE_COMMANDER' ? req.user.baseId : baseId;

    const where = {};
    if (effectiveBaseId) where.baseId = Number(effectiveBaseId);
    if (equipmentTypeId) where.equipmentTypeId = Number(equipmentTypeId);
    if (startDate || endDate) {
      where.purchaseDate = {};
      if (startDate) where.purchaseDate.gte = new Date(startDate);
      if (endDate) where.purchaseDate.lte = new Date(endDate);
    }

    const limit = Math.min(Number(pageSize) || 20, 100);
    const offset = (Math.max(Number(page) || 1, 1) - 1) * limit;

    const [rows, total] = await Promise.all([
      prisma.purchase.findMany({
        where,
        include: { base: true, equipmentType: true, creator: true },
        orderBy: [{ purchaseDate: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: offset,
      }),
      prisma.purchase.count({ where }),
    ]);

    res.json({
      data: rows.map((p) => ({
        id: p.id,
        base_id: p.baseId,
        base_name: p.base.name,
        equipment_type_id: p.equipmentTypeId,
        equipment_name: p.equipmentType.name,
        quantity: p.quantity,
        purchase_date: p.purchaseDate,
        created_by: p.createdBy,
        created_by_name: p.creator.name,
        created_at: p.createdAt,
      })),
      page: Number(page),
      pageSize: limit,
      total,
    });
  })
);

const purchaseSchema = z.object({
  baseId: z.number().int().positive(),
  equipmentTypeId: z.number().int().positive(),
  quantity: z.number().int().positive(),
  purchaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'purchaseDate must be YYYY-MM-DD'),
});

router.post(
  '/',
  requireRole('ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER'),
  asyncHandler(async (req, res) => {
    const parsed = purchaseSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'Invalid request body', parsed.error.flatten());
    const { baseId, equipmentTypeId, quantity, purchaseDate } = parsed.data;

    assertBaseAccess(req.user, baseId);

    const created = await prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.create({
        data: {
          baseId,
          equipmentTypeId,
          quantity,
          purchaseDate: new Date(purchaseDate),
          createdBy: req.user.id,
        },
      });
      await recordAudit(tx, {
        userId: req.user.id,
        action: 'PURCHASE_CREATED',
        entity: 'Purchase',
        entityId: purchase.id,
        details: purchase,
      });
      return purchase;
    });

    res.status(201).json(created);
  })
);

module.exports = router;
