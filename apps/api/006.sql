ALTER TABLE episode_media
  ADD COLUMN IF NOT EXISTS assets text[],
  ADD COLUMN IF NOT EXISTS preview text,
  ADD COLUMN IF NOT EXISTS has_audio boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS publication_jobs (
  episode_key text PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 1,
  status text NOT NULL CHECK (status IN ('processing','failed','published','withdrawn')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
