CREATE TABLE IF NOT EXISTS walyah_passport_v3_employee_photos (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type = 'image/jpeg'),
  byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 524288),
  width INTEGER NOT NULL CHECK (width > 0 AND width <= 640),
  height INTEGER NOT NULL CHECK (height > 0 AND height <= 640),
  sha256 TEXT NOT NULL,
  file_bytes BYTEA NOT NULL,
  uploaded_by TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS walyah_passport_v3_employee_photos_employee_idx ON walyah_passport_v3_employee_photos(employee_id);
