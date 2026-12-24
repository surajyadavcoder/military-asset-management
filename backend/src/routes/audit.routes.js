const express = require('express');
const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const router = express.Router();
router.use(authenticate, requireRole('ADMIN'));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { entity, userId, page = 1, pageSize = 25 } = req.query;
    const where = {};
    if (entity) where.entity = entity;
    if (userId) where.userId = Number(userId);

    const limit = Math.min(Number(pageSize) || 25, 100);
    const offset = (Math.max(Number(page) || 1, 1) - 1) * limit;

    const [rows, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: { user: { select: { name: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.auditLog.count({ where }),
    ]);

    res.json({
      data: rows.map((a) => ({
        id: a.id,
        action: a.action,
        entity: a.entity,
        entity_id: a.entityId,
        details: a.details,
        created_at: a.createdAt,
        user_name: a.user?.name || null,
        user_email: a.user?.email || null,
      })),
      page: Number(page),
      pageSize: limit,
      total,
    });
  })
);

module.exports = router;
