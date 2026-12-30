-- Brouillons personnels de saisie, distincts des bilans PMS et de leurs historiques.
CREATE TABLE IF NOT EXISTS walyah_passport_v3_pms_working_drafts (
  owner_id TEXT NOT NULL,
  employee_id TEXT NOT NULL,
  review_id TEXT NOT NULL,
  base_updated_at TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, employee_id, review_id)
);
CREATE INDEX IF NOT EXISTS walyah_pms_working_employee_idx ON walyah_passport_v3_pms_working_drafts(employee_id);
