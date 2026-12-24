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
    const { baseId, equipmentTypeId, status, page = 1, pageSize = 20 } = req.query;
    const effectiveBaseId = req.user.role === 'BASE_COMMANDER' ? req.user.baseId : baseId;
    if (effectiveBaseId) assertBaseAccess(req.user, effectiveBaseId);

    const where = {};
    if (effectiveBaseId) where.baseId = Number(effectiveBaseId);
    if (equipmentTypeId) where.equipmentTypeId = Number(equipmentTypeId);
    if (status) where.status = status;

    const limit = Math.min(Number(pageSize) || 20, 100);
    const offset = (Math.max(Number(page) || 1, 1) - 1) * limit;

    const [rows, total] = await Promise.all([
      prisma.assignment.findMany({
        where,
        include: { base: true, equipmentType: true, creator: true },
        orderBy: [{ assignedDate: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: offset,
      }),
      prisma.assignment.count({ where }),
    ]);

    res.json({
      data: rows.map((a) => ({
        id: a.id,
        base_id: a.baseId,
        base_name: a.base.name,
        equipment_type_id: a.equipmentTypeId,
        equipment_name: a.equipmentType.name,
        personnel_name: a.personnelName,
        personnel_details: a.personnelDetails,
        quantity: a.quantity,
        status: a.status,
        assigned_date: a.assignedDate,
        returned_date: a.returnedDate,
        created_by: a.createdBy,
        created_by_name: a.creator.name,
        created_at: a.createdAt,
      })),
      page: Number(page),
      pageSize: limit,
      total,
    });
  })
);

const assignSchema = z.object({
  baseId: z.number().int().positive(),
  equipmentTypeId: z.number().int().positive(),
  personnelName: z.string().min(2).max(150),
  personnelDetails: z.string().max(255).optional(),
  quantity: z.number().int().positive(),
  assignedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'assignedDate must be YYYY-MM-DD'),
});

router.post(
  '/',
  requireRole('ADMIN', 'BASE_COMMANDER'),
  asyncHandler(async (req, res) => {
    const parsed = assignSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'Invalid request body', parsed.error.flatten());
    const { baseId, equipmentTypeId, personnelName, personnelDetails, quantity, assignedDate } = parsed.data;

    assertBaseAccess(req.user, baseId);

    const created = await prisma.$transaction(async (tx) => {
      const available = await currentAvailableStock(baseId, equipmentTypeId, tx);
      if (available < quantity) {
        throw new ApiError(400, `Insufficient available stock (available: ${available}, requested: ${quantity})`);
      }
      const assignment = await tx.assignment.create({
        data: {
          baseId,
          equipmentTypeId,
          personnelName,
          personnelDetails: personnelDetails || null,
          quantity,
          assignedDate: new Date(assignedDate),
          createdBy: req.user.id,
        },
      });
      await recordAudit(tx, {
        userId: req.user.id,
        action: 'ASSIGNMENT_CREATED',
        entity: 'Assignment',
        entityId: assignment.id,
        details: assignment,
      });
      return assignment;
    });

    res.status(201).json(created);
  })
);

const returnSchema = z.object({
  returnedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'returnedDate must be YYYY-MM-DD'),
});

router.post(
  '/:id/return',
  requireRole('ADMIN', 'BASE_COMMANDER'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const parsed = returnSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'Invalid request body', parsed.error.flatten());

    const updated = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw`SELECT * FROM assignments WHERE id = ${id} FOR UPDATE`;
      const assignment = locked[0];
      if (!assignment) throw new ApiError(404, 'Assignment not found');
      if (assignment.status !== 'ASSIGNED') {
        throw new ApiError(400, 'Only ASSIGNED assignments can be returned');
      }
      assertBaseAccess(req.user, assignment.base_id);

      const returnedDate = parsed.data.returnedDate;
      const assignedDateStr = new Date(assignment.assigned_date).toISOString().slice(0, 10);
      if (returnedDate < assignedDateStr) {
        throw new ApiError(400, 'returnedDate cannot be before assignedDate');
      }

      const result = await tx.assignment.update({
        where: { id },
        data: { status: 'RETURNED', returnedDate: new Date(returnedDate) },
      });
      await recordAudit(tx, {
        userId: req.user.id,
        action: 'ASSIGNMENT_RETURNED',
        entity: 'Assignment',
        entityId: id,
        details: result,
      });
      return result;
    });

    res.json(updated);
  })
);

module.exports = router;
