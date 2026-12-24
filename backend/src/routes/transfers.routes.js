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

    const where = {};
    if (effectiveBaseId) {
      where.OR = [{ sourceBaseId: Number(effectiveBaseId) }, { destinationBaseId: Number(effectiveBaseId) }];
    }
    if (equipmentTypeId) where.equipmentTypeId = Number(equipmentTypeId);
    if (status) where.status = status;

    const limit = Math.min(Number(pageSize) || 20, 100);
    const offset = (Math.max(Number(page) || 1, 1) - 1) * limit;

    const [rows, total] = await Promise.all([
      prisma.assetTransfer.findMany({
        where,
        include: { sourceBase: true, destinationBase: true, equipmentType: true, initiator: true, receiver: true },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.assetTransfer.count({ where }),
    ]);

    res.json({
      data: rows.map((t) => ({
        id: t.id,
        source_base_id: t.sourceBaseId,
        source_base_name: t.sourceBase.name,
        destination_base_id: t.destinationBaseId,
        destination_base_name: t.destinationBase.name,
        equipment_type_id: t.equipmentTypeId,
        equipment_name: t.equipmentType.name,
        quantity: t.quantity,
        status: t.status,
        transfer_date: t.transferDate,
        initiated_by: t.initiatedBy,
        initiated_by_name: t.initiator.name,
        received_by: t.receivedBy,
        received_by_name: t.receiver?.name || null,
        confirmed_at: t.confirmedAt,
        created_at: t.createdAt,
      })),
      page: Number(page),
      pageSize: limit,
      total,
    });
  })
);

const transferSchema = z.object({
  sourceBaseId: z.number().int().positive(),
  destinationBaseId: z.number().int().positive(),
  equipmentTypeId: z.number().int().positive(),
  quantity: z.number().int().positive(),
  transferDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'transferDate must be YYYY-MM-DD'),
});

router.post(
  '/',
  requireRole('ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER'),
  asyncHandler(async (req, res) => {
    const parsed = transferSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'Invalid request body', parsed.error.flatten());
    const { sourceBaseId, destinationBaseId, equipmentTypeId, quantity, transferDate } = parsed.data;

    if (sourceBaseId === destinationBaseId) {
      throw new ApiError(400, 'Source and destination bases must differ');
    }
    // Base commanders may only initiate transfers out of their own base.
    assertBaseAccess(req.user, sourceBaseId);

    const created = await prisma.$transaction(async (tx) => {
      const pendingAgg = await tx.assetTransfer.aggregate({
        where: { sourceBaseId, equipmentTypeId, status: 'PENDING' },
        _sum: { quantity: true },
      });
      const alreadyPending = pendingAgg._sum.quantity || 0;

      const available = await currentAvailableStock(sourceBaseId, equipmentTypeId, tx);
      if (available - alreadyPending < quantity) {
        throw new ApiError(
          400,
          `Insufficient available stock at source base (available: ${available - alreadyPending}, requested: ${quantity})`
        );
      }

      const transfer = await tx.assetTransfer.create({
        data: {
          sourceBaseId,
          destinationBaseId,
          equipmentTypeId,
          quantity,
          status: 'PENDING',
          transferDate: new Date(transferDate),
          initiatedBy: req.user.id,
        },
      });
      await recordAudit(tx, {
        userId: req.user.id,
        action: 'TRANSFER_INITIATED',
        entity: 'AssetTransfer',
        entityId: transfer.id,
        details: transfer,
      });
      return transfer;
    });

    res.status(201).json(created);
  })
);

router.post(
  '/:id/confirm',
  requireRole('ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await prisma.$transaction(async (tx) => {
      // Row-level lock on the transfer being confirmed, since Prisma's query
      // builder has no FOR UPDATE equivalent.
      const locked = await tx.$queryRaw`SELECT * FROM asset_transfers WHERE id = ${id} FOR UPDATE`;
      const transfer = locked[0];
      if (!transfer) throw new ApiError(404, 'Transfer not found');
      if (transfer.status !== 'PENDING') {
        throw new ApiError(400, `Only PENDING transfers can be confirmed (current status: ${transfer.status})`);
      }
      // The receiving base confirms receipt; admins can confirm any transfer.
      assertBaseAccess(req.user, transfer.destination_base_id);

      const available = await currentAvailableStock(transfer.source_base_id, transfer.equipment_type_id, tx);
      if (available < transfer.quantity) {
        throw new ApiError(400, 'Source base no longer has sufficient stock to complete this transfer');
      }

      const result = await tx.assetTransfer.update({
        where: { id },
        data: { status: 'COMPLETED', receivedBy: req.user.id, confirmedAt: new Date() },
      });
      await recordAudit(tx, {
        userId: req.user.id,
        action: 'TRANSFER_CONFIRMED',
        entity: 'AssetTransfer',
        entityId: id,
        details: result,
      });
      return result;
    });
    res.json(updated);
  })
);

router.post(
  '/:id/cancel',
  requireRole('ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw`SELECT * FROM asset_transfers WHERE id = ${id} FOR UPDATE`;
      const transfer = locked[0];
      if (!transfer) throw new ApiError(404, 'Transfer not found');
      if (transfer.status !== 'PENDING') {
        throw new ApiError(400, `Only PENDING transfers can be cancelled (current status: ${transfer.status})`);
      }
      assertBaseAccess(req.user, transfer.source_base_id);

      const result = await tx.assetTransfer.update({ where: { id }, data: { status: 'CANCELLED' } });
      await recordAudit(tx, {
        userId: req.user.id,
        action: 'TRANSFER_CANCELLED',
        entity: 'AssetTransfer',
        entityId: id,
        details: result,
      });
      return result;
    });
    res.json(updated);
  })
);

module.exports = router;
