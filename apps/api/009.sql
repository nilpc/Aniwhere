-- Stable deletion identifier survives a restore without identifying a later registration.
ALTER TABLE viewers ADD COLUMN IF NOT EXISTS erasure_id uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS viewer_erasure_id ON viewers(erasure_id);
