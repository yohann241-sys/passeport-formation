CREATE TABLE IF NOT EXISTS walyah_attendance_ink (
 id uuid PRIMARY KEY,
 strokes jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
