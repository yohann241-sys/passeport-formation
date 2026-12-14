CREATE TABLE IF NOT EXISTS walyah_passport_v3_certificates (
  id TEXT PRIMARY KEY,
  record_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 3145728),
  sha256 TEXT NOT NULL,
  file_bytes BYTEA NOT NULL,
  uploaded_by TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS walyah_passport_v3_certificates_record_idx ON walyah_passport_v3_certificates(record_id);
