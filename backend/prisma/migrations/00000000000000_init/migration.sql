-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER');
CREATE TYPE "TransferStatus" AS ENUM ('PENDING', 'COMPLETED', 'CANCELLED');
CREATE TYPE "AssignmentStatus" AS ENUM ('ASSIGNED', 'RETURNED');

-- CreateTable
CREATE TABLE "bases" (
  "id" SERIAL PRIMARY KEY,
  "name" TEXT NOT NULL UNIQUE,
  "location" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "users" (
  "id" SERIAL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "password_hash" TEXT NOT NULL,
  "role" "Role" NOT NULL,
  "base_id" INTEGER,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "users_base_id_fkey" FOREIGN KEY ("base_id") REFERENCES "bases"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "users_base_id_idx" ON "users"("base_id");
CREATE INDEX "users_role_idx" ON "users"("role");
ALTER TABLE "users" ADD CONSTRAINT "chk_commander_has_base"
  CHECK (role != 'BASE_COMMANDER' OR base_id IS NOT NULL);

CREATE TABLE "equipment_types" (
  "id" SERIAL PRIMARY KEY,
  "name" TEXT NOT NULL UNIQUE,
  "category" TEXT NOT NULL,
  "unit" TEXT NOT NULL DEFAULT 'unit',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "purchases" (
  "id" SERIAL PRIMARY KEY,
  "base_id" INTEGER NOT NULL,
  "equipment_type_id" INTEGER NOT NULL,
  "quantity" INTEGER NOT NULL,
  "purchase_date" DATE NOT NULL,
  "created_by" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "purchases_base_id_fkey" FOREIGN KEY ("base_id") REFERENCES "bases"("id"),
  CONSTRAINT "purchases_equipment_type_id_fkey" FOREIGN KEY ("equipment_type_id") REFERENCES "equipment_types"("id"),
  CONSTRAINT "purchases_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id"),
  CONSTRAINT "chk_purchase_qty" CHECK ("quantity" > 0)
);
CREATE INDEX "purchases_base_id_idx" ON "purchases"("base_id");
CREATE INDEX "purchases_equipment_type_id_idx" ON "purchases"("equipment_type_id");
CREATE INDEX "purchases_purchase_date_idx" ON "purchases"("purchase_date");

CREATE TABLE "asset_transfers" (
  "id" SERIAL PRIMARY KEY,
  "source_base_id" INTEGER NOT NULL,
  "destination_base_id" INTEGER NOT NULL,
  "equipment_type_id" INTEGER NOT NULL,
  "quantity" INTEGER NOT NULL,
  "status" "TransferStatus" NOT NULL DEFAULT 'PENDING',
  "transfer_date" DATE NOT NULL,
  "initiated_by" INTEGER NOT NULL,
  "received_by" INTEGER,
  "confirmed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "asset_transfers_source_base_id_fkey" FOREIGN KEY ("source_base_id") REFERENCES "bases"("id"),
  CONSTRAINT "asset_transfers_destination_base_id_fkey" FOREIGN KEY ("destination_base_id") REFERENCES "bases"("id"),
  CONSTRAINT "asset_transfers_equipment_type_id_fkey" FOREIGN KEY ("equipment_type_id") REFERENCES "equipment_types"("id"),
  CONSTRAINT "asset_transfers_initiated_by_fkey" FOREIGN KEY ("initiated_by") REFERENCES "users"("id"),
  CONSTRAINT "asset_transfers_received_by_fkey" FOREIGN KEY ("received_by") REFERENCES "users"("id") ON DELETE SET NULL,
  CONSTRAINT "chk_transfer_qty" CHECK ("quantity" > 0),
  CONSTRAINT "chk_diff_bases" CHECK ("source_base_id" != "destination_base_id")
);
CREATE INDEX "asset_transfers_source_base_id_idx" ON "asset_transfers"("source_base_id");
CREATE INDEX "asset_transfers_destination_base_id_idx" ON "asset_transfers"("destination_base_id");
CREATE INDEX "asset_transfers_equipment_type_id_idx" ON "asset_transfers"("equipment_type_id");
CREATE INDEX "asset_transfers_status_idx" ON "asset_transfers"("status");

CREATE TABLE "assignments" (
  "id" SERIAL PRIMARY KEY,
  "base_id" INTEGER NOT NULL,
  "equipment_type_id" INTEGER NOT NULL,
  "personnel_name" TEXT NOT NULL,
  "personnel_details" TEXT,
  "quantity" INTEGER NOT NULL,
  "status" "AssignmentStatus" NOT NULL DEFAULT 'ASSIGNED',
  "assigned_date" DATE NOT NULL,
  "returned_date" DATE,
  "created_by" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "assignments_base_id_fkey" FOREIGN KEY ("base_id") REFERENCES "bases"("id"),
  CONSTRAINT "assignments_equipment_type_id_fkey" FOREIGN KEY ("equipment_type_id") REFERENCES "equipment_types"("id"),
  CONSTRAINT "assignments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id"),
  CONSTRAINT "chk_assignment_qty" CHECK ("quantity" > 0)
);
CREATE INDEX "assignments_base_id_idx" ON "assignments"("base_id");
CREATE INDEX "assignments_equipment_type_id_idx" ON "assignments"("equipment_type_id");
CREATE INDEX "assignments_status_idx" ON "assignments"("status");

CREATE TABLE "expenditures" (
  "id" SERIAL PRIMARY KEY,
  "base_id" INTEGER NOT NULL,
  "equipment_type_id" INTEGER NOT NULL,
  "quantity" INTEGER NOT NULL,
  "expenditure_date" DATE NOT NULL,
  "reason" TEXT NOT NULL,
  "created_by" INTEGER NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "expenditures_base_id_fkey" FOREIGN KEY ("base_id") REFERENCES "bases"("id"),
  CONSTRAINT "expenditures_equipment_type_id_fkey" FOREIGN KEY ("equipment_type_id") REFERENCES "equipment_types"("id"),
  CONSTRAINT "expenditures_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id"),
  CONSTRAINT "chk_expenditure_qty" CHECK ("quantity" > 0)
);
CREATE INDEX "expenditures_base_id_idx" ON "expenditures"("base_id");
CREATE INDEX "expenditures_equipment_type_id_idx" ON "expenditures"("equipment_type_id");
CREATE INDEX "expenditures_expenditure_date_idx" ON "expenditures"("expenditure_date");

CREATE TABLE "audit_logs" (
  "id" SERIAL PRIMARY KEY,
  "user_id" INTEGER,
  "action" TEXT NOT NULL,
  "entity" TEXT NOT NULL,
  "entity_id" INTEGER,
  "details" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL
);
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");
CREATE INDEX "audit_logs_entity_entity_id_idx" ON "audit_logs"("entity", "entity_id");
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");
