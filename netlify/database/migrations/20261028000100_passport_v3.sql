-- Migration additive : ne modifie et ne supprime aucune table existante.
CREATE TABLE IF NOT EXISTS walyah_passport_v3 (
  id text PRIMARY KEY CHECK (id = 'cdl'),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  document jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text NOT NULL
);
CREATE TABLE IF NOT EXISTS walyah_passport_v3_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  revision integer NOT NULL,
  actor_id text NOT NULL,
  actor_email text NOT NULL,
  actor_role text NOT NULL,
  description text NOT NULL,
  changed_ids jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS walyah_passport_v3_audit_revision_idx
  ON walyah_passport_v3_audit(revision);

CREATE TABLE IF NOT EXISTS walyah_passport_v3_versions (
  revision integer PRIMARY KEY,
  document jsonb NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now(),
  archived_by text NOT NULL
);
