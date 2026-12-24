const express = require('express');
const bcrypt = require('bcrypt');
const { z } = require('zod');
const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { recordAudit } = require('../utils/audit');

const router = express.Router();
router.use(authenticate, requireRole('ADMIN'));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        baseId: true,
        isActive: true,
        createdAt: true,
        base: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(
      users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        base_id: u.baseId,
        base_name: u.base?.name || null,
        is_active: u.isActive,
        created_at: u.createdAt,
      }))
    );
  })
);

const createUserSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(['ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER']),
  baseId: z.number().int().positive().nullable().optional(),
});

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'Invalid request body', parsed.error.flatten());
    const { name, email, password, role, baseId } = parsed.data;

    if (role === 'BASE_COMMANDER' && !baseId) {
      throw new ApiError(400, 'Base commanders must be assigned to a base');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { name, email, passwordHash, role, baseId: baseId || null },
      });
      await recordAudit(tx, {
        userId: req.user.id,
        action: 'USER_CREATED',
        entity: 'User',
        entityId: created.id,
        details: { email, role, baseId: baseId || null },
      });
      return created;
    });

    res.status(201).json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      base_id: user.baseId,
      is_active: user.isActive,
      created_at: user.createdAt,
    });
  })
);

const updateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.enum(['ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER']).optional(),
  baseId: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional(),
});

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'Invalid request body', parsed.error.flatten());
    const userId = Number(req.params.id);
    const { name, role, baseId, isActive } = parsed.data;

    if (role === 'BASE_COMMANDER' && baseId === null) {
      throw new ApiError(400, 'Base commanders must be assigned to a base');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { id: userId } });
      if (!existing) throw new ApiError(404, 'User not found');

      const data = {};
      if (name !== undefined) data.name = name;
      if (role !== undefined) data.role = role;
      if (baseId !== undefined) data.baseId = baseId;
      if (isActive !== undefined) data.isActive = isActive;

      const result = await tx.user.update({ where: { id: userId }, data });

      await recordAudit(tx, {
        userId: req.user.id,
        action: 'USER_UPDATED',
        entity: 'User',
        entityId: userId,
        details: { before: { role: existing.role, baseId: existing.baseId }, after: result },
      });
      return result;
    });

    res.json({
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      base_id: updated.baseId,
      is_active: updated.isActive,
      created_at: updated.createdAt,
    });
  })
);

module.exports = router;
