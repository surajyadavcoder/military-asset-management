require('dotenv').config();
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const DEMO_PASSWORD = 'Password123!';

async function seed() {
  console.log('Clearing existing data...');
  await prisma.auditLog.deleteMany();
  await prisma.expenditure.deleteMany();
  await prisma.assignment.deleteMany();
  await prisma.assetTransfer.deleteMany();
  await prisma.purchase.deleteMany();
  await prisma.equipmentType.deleteMany();
  await prisma.user.deleteMany();
  await prisma.base.deleteMany();
  // Reset auto-increment sequences so ids restart at 1, matching the raw-SQL seed's behavior.
  await prisma.$executeRawUnsafe(
    `TRUNCATE audit_logs, expenditures, assignments, asset_transfers, purchases, equipment_types, users, bases RESTART IDENTITY CASCADE`
  );

  console.log('Seeding bases...');
  const mumbai = await prisma.base.create({ data: { name: 'Mumbai Base', location: 'Maharashtra, India' } });
  const pune = await prisma.base.create({ data: { name: 'Pune Base', location: 'Maharashtra, India' } });
  const delhi = await prisma.base.create({ data: { name: 'Delhi Base', location: 'Delhi, India' } });

  console.log('Seeding equipment types...');
  const rifle = await prisma.equipmentType.create({ data: { name: 'Assault Rifle (Fictional M-5)', category: 'Weapon', unit: 'unit' } });
  const vehicle = await prisma.equipmentType.create({ data: { name: 'Armored Transport Vehicle', category: 'Vehicle', unit: 'unit' } });
  const nvg = await prisma.equipmentType.create({ data: { name: 'Night Vision Goggles', category: 'Optics', unit: 'unit' } });
  const radio = await prisma.equipmentType.create({ data: { name: 'Field Radio Unit', category: 'Communications', unit: 'unit' } });
  const armor = await prisma.equipmentType.create({ data: { name: 'Body Armor Vest', category: 'Protective Gear', unit: 'unit' } });
  const ammo = await prisma.equipmentType.create({ data: { name: 'Ammunition Crate (5.56mm, fictional)', category: 'Ammunition', unit: 'crate' } });
  const medkit = await prisma.equipmentType.create({ data: { name: 'Field Medical Kit', category: 'Medical', unit: 'kit' } });
  const generator = await prisma.equipmentType.create({ data: { name: 'Portable Generator', category: 'Support Equipment', unit: 'unit' } });

  console.log('Seeding users...');
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const createUser = (name, email, role, baseId) =>
    prisma.user.create({ data: { name, email, passwordHash, role, baseId: baseId || null } });

  const admin = await createUser('Aditi Sharma', 'admin@military-assets.local', 'ADMIN', null);
  const cmdMumbai = await createUser('Col. Raghav Menon', 'commander.mumbai@military-assets.local', 'BASE_COMMANDER', mumbai.id);
  const cmdPune = await createUser('Col. Isha Kapoor', 'commander.pune@military-assets.local', 'BASE_COMMANDER', pune.id);
  const cmdDelhi = await createUser('Col. Arjun Verma', 'commander.delhi@military-assets.local', 'BASE_COMMANDER', delhi.id);
  const logi1 = await createUser('Neha Joshi', 'logistics1@military-assets.local', 'LOGISTICS_OFFICER', null);
  const logi2 = await createUser('Rohan Das', 'logistics2@military-assets.local', 'LOGISTICS_OFFICER', null);

  console.log('Seeding purchases...');
  const purchases = [
    [mumbai.id, rifle.id, 50, '2026-09-01', admin.id],
    [mumbai.id, ammo.id, 200, '2026-09-02', logi1.id],
    [mumbai.id, armor.id, 40, '2026-09-05', cmdMumbai.id],
    [pune.id, vehicle.id, 5, '2026-09-03', logi1.id],
    [pune.id, radio.id, 30, '2026-09-10', cmdPune.id],
    [delhi.id, nvg.id, 20, '2026-09-04', logi2.id],
    [delhi.id, medkit.id, 25, '2026-09-12', cmdDelhi.id],
    [mumbai.id, generator.id, 6, '2026-10-01', admin.id],
    [pune.id, ammo.id, 150, '2026-10-05', logi2.id],
    [delhi.id, rifle.id, 35, '2026-10-06', admin.id],
  ];
  for (const [baseId, equipmentTypeId, quantity, purchaseDate, createdBy] of purchases) {
    const p = await prisma.purchase.create({
      data: { baseId, equipmentTypeId, quantity, purchaseDate: new Date(purchaseDate), createdBy },
    });
    await prisma.auditLog.create({
      data: { userId: createdBy, action: 'PURCHASE_CREATED', entity: 'Purchase', entityId: p.id, details: { baseId, equipmentTypeId, quantity } },
    });
  }

  console.log('Seeding transfers...');
  const t1 = await prisma.assetTransfer.create({
    data: {
      sourceBaseId: mumbai.id, destinationBaseId: pune.id, equipmentTypeId: rifle.id, quantity: 10,
      status: 'COMPLETED', transferDate: new Date('2026-09-15'), initiatedBy: logi1.id, receivedBy: cmdPune.id, confirmedAt: new Date(),
    },
  });
  const t2 = await prisma.assetTransfer.create({
    data: {
      sourceBaseId: delhi.id, destinationBaseId: mumbai.id, equipmentTypeId: nvg.id, quantity: 5,
      status: 'PENDING', transferDate: new Date('2026-10-10'), initiatedBy: cmdDelhi.id,
    },
  });
  const t3 = await prisma.assetTransfer.create({
    data: {
      sourceBaseId: pune.id, destinationBaseId: delhi.id, equipmentTypeId: vehicle.id, quantity: 1,
      status: 'CANCELLED', transferDate: new Date('2026-09-20'), initiatedBy: cmdPune.id,
    },
  });
  for (const [id, action] of [[t1.id, 'TRANSFER_CONFIRMED'], [t2.id, 'TRANSFER_INITIATED'], [t3.id, 'TRANSFER_CANCELLED']]) {
    await prisma.auditLog.create({ data: { userId: admin.id, action, entity: 'AssetTransfer', entityId: id } });
  }

  console.log('Seeding assignments...');
  const assignmentDefs = [
    [mumbai.id, rifle.id, 'Hav. Sanjay Rathod', 'Infantry Section A', 15, '2026-09-20', cmdMumbai.id],
    [mumbai.id, armor.id, 'Hav. Deepak Pillai', 'Infantry Section A', 10, '2026-09-21', cmdMumbai.id],
    [pune.id, radio.id, 'Nk. Vivek Shetty', 'Signals Unit', 8, '2026-09-25', cmdPune.id],
    [delhi.id, nvg.id, 'Nk. Farhan Ali', 'Recon Platoon', 6, '2026-09-28', cmdDelhi.id],
  ];
  const createdAssignments = [];
  for (const [baseId, equipmentTypeId, personnelName, personnelDetails, quantity, assignedDate, createdBy] of assignmentDefs) {
    const a = await prisma.assignment.create({
      data: { baseId, equipmentTypeId, personnelName, personnelDetails, quantity, assignedDate: new Date(assignedDate), createdBy },
    });
    createdAssignments.push(a);
    await prisma.auditLog.create({ data: { userId: createdBy, action: 'ASSIGNMENT_CREATED', entity: 'Assignment', entityId: a.id } });
  }
  // Return one assignment to demonstrate the return flow.
  const returned = await prisma.assignment.update({
    where: { id: createdAssignments[1].id },
    data: { status: 'RETURNED', returnedDate: new Date('2026-10-15') },
  });
  await prisma.auditLog.create({ data: { userId: cmdMumbai.id, action: 'ASSIGNMENT_RETURNED', entity: 'Assignment', entityId: returned.id } });

  console.log('Seeding expenditures...');
  const expenditureDefs = [
    [mumbai.id, ammo.id, 60, '2026-10-02', 'Live-fire training exercise', cmdMumbai.id],
    [pune.id, ammo.id, 40, '2026-10-08', 'Range qualification', cmdPune.id],
    [delhi.id, medkit.id, 5, '2026-10-11', 'Field exercise consumption', cmdDelhi.id],
  ];
  for (const [baseId, equipmentTypeId, quantity, expenditureDate, reason, createdBy] of expenditureDefs) {
    const e = await prisma.expenditure.create({
      data: { baseId, equipmentTypeId, quantity, expenditureDate: new Date(expenditureDate), reason, createdBy },
    });
    await prisma.auditLog.create({ data: { userId: createdBy, action: 'EXPENDITURE_CREATED', entity: 'Expenditure', entityId: e.id } });
  }

  console.log('\nSeed complete.');
  console.log('Demo credentials (password for all: ' + DEMO_PASSWORD + '):');
  console.log('  ADMIN:              admin@military-assets.local');
  console.log('  BASE_COMMANDER:      commander.mumbai@military-assets.local (Mumbai Base)');
  console.log('  BASE_COMMANDER:      commander.pune@military-assets.local (Pune Base)');
  console.log('  BASE_COMMANDER:      commander.delhi@military-assets.local (Delhi Base)');
  console.log('  LOGISTICS_OFFICER:   logistics1@military-assets.local');
  console.log('  LOGISTICS_OFFICER:   logistics2@military-assets.local');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
