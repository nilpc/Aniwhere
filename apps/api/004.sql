ALTER TABLE episode_media
  ADD COLUMN IF NOT EXISTS intro_start integer,
  ADD COLUMN IF NOT EXISTS intro_end integer,
  ADD COLUMN IF NOT EXISTS credits_start integer,
  ADD COLUMN IF NOT EXISTS thumbnails text;
