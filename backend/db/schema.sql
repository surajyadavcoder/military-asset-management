-- Military Asset Management System - Schema
-- Run against a fresh database. Idempotent via DROP IF EXISTS for dev convenience.

DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS expenditures CASCADE;
DROP TABLE IF EXISTS assignments CASCADE;
DROP TABLE IF EXISTS asset_transfers CASCADE;
DROP TABLE IF EXISTS purchases CASCADE;
DROP TABLE IF EXISTS equipment_types CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS bases CASCADE;

CREATE TABLE bases (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  location VARCHAR(150),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'BASE_COMMANDER', 'LOGISTICS_OFFICER')),
  base_id INTEGER REFERENCES bases(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_users_base_id ON users(base_id);
CREATE INDEX idx_users_role ON users(role);

-- BASE_COMMANDER must be tied to exactly one base.
ALTER TABLE users ADD CONSTRAINT chk_commander_has_base
  CHECK (role != 'BASE_COMMANDER' OR base_id IS NOT NULL);

CREATE TABLE equipment_types (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  category VARCHAR(50) NOT NULL,
  unit VARCHAR(20) NOT NULL DEFAULT 'unit',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE purchases (
  id SERIAL PRIMARY KEY,
  base_id INTEGER NOT NULL REFERENCES bases(id) ON DELETE RESTRICT,
  equipment_type_id INTEGER NOT NULL REFERENCES equipment_types(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  purchase_date DATE NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_purchases_base ON purchases(base_id);
CREATE INDEX idx_purchases_equipment ON purchases(equipment_type_id);
CREATE INDEX idx_purchases_date ON purchases(purchase_date);

CREATE TABLE asset_transfers (
  id SERIAL PRIMARY KEY,
  source_base_id INTEGER NOT NULL REFERENCES bases(id) ON DELETE RESTRICT,
  destination_base_id INTEGER NOT NULL REFERENCES bases(id) ON DELETE RESTRICT,
  equipment_type_id INTEGER NOT NULL REFERENCES equipment_types(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED', 'CANCELLED')),
  transfer_date DATE NOT NULL,
  initiated_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  received_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_diff_bases CHECK (source_base_id != destination_base_id)
);
CREATE INDEX idx_transfers_source ON asset_transfers(source_base_id);
CREATE INDEX idx_transfers_dest ON asset_transfers(destination_base_id);
CREATE INDEX idx_transfers_equipment ON asset_transfers(equipment_type_id);
CREATE INDEX idx_transfers_status ON asset_transfers(status);

CREATE TABLE assignments (
  id SERIAL PRIMARY KEY,
  base_id INTEGER NOT NULL REFERENCES bases(id) ON DELETE RESTRICT,
  equipment_type_id INTEGER NOT NULL REFERENCES equipment_types(id) ON DELETE RESTRICT,
  personnel_name VARCHAR(150) NOT NULL,
  personnel_details VARCHAR(255),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'ASSIGNED' CHECK (status IN ('ASSIGNED', 'RETURNED')),
  assigned_date DATE NOT NULL,
  returned_date DATE,
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_assignments_base ON assignments(base_id);
CREATE INDEX idx_assignments_equipment ON assignments(equipment_type_id);
CREATE INDEX idx_assignments_status ON assignments(status);

CREATE TABLE expenditures (
  id SERIAL PRIMARY KEY,
  base_id INTEGER NOT NULL REFERENCES bases(id) ON DELETE RESTRICT,
  equipment_type_id INTEGER NOT NULL REFERENCES equipment_types(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  expenditure_date DATE NOT NULL,
  reason VARCHAR(255) NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_expenditures_base ON expenditures(base_id);
CREATE INDEX idx_expenditures_equipment ON expenditures(equipment_type_id);
CREATE INDEX idx_expenditures_date ON expenditures(expenditure_date);

CREATE TABLE audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity VARCHAR(50) NOT NULL,
  entity_id INTEGER,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_user ON audit_logs(user_id);
CREATE INDEX idx_audit_entity ON audit_logs(entity, entity_id);
CREATE INDEX idx_audit_created ON audit_logs(created_at);
