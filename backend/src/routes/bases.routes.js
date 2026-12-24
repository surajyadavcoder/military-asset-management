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
    // Everyone can see the list of bases (needed for dropdowns); base
    // commanders are still restricted elsewhere from acting outside theirs.
    const bases = await prisma.base.findMany({
      select: { id: true, name: true, location: true, createdAt: true },
      orderBy: { name: 'asc' },
    });
    res.json(bases.map((b) => ({ ...b, created_at: b.createdAt })));
  })
);

const baseSchema = z.object({
  name: z.string().min(2).max(100),
  location: z.string().max(150).optional(),
});

router.post(
  '/',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const parsed = baseSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'Invalid request body', parsed.error.flatten());
    const { name, location } = parsed.data;

    const base = await prisma.base.create({
      data: { name, location: location || null },
    });
    await recordAudit(prisma, {
      userId: req.user.id,
      action: 'BASE_CREATED',
      entity: 'Base',
      entityId: base.id,
      details: { name },
    });
    res.status(201).json(base);
  })
);

module.exports = router;
