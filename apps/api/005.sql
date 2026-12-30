ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS subtitle_language text NOT NULL DEFAULT 'off' CHECK (subtitle_language IN ('off','en')),
  ADD COLUMN IF NOT EXISTS episode_autoplay boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS settings_revision integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS episode_progress (
  viewer_id integer NOT NULL,
  slot smallint NOT NULL,
  episode_key text NOT NULL REFERENCES episode_media ON DELETE CASCADE,
  position double precision NOT NULL DEFAULT 0 CHECK (position >= 0),
  completed boolean NOT NULL DEFAULT false,
  revision integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(viewer_id,slot,episode_key),
  FOREIGN KEY(viewer_id,slot) REFERENCES profiles ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS playback_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_digest text NOT NULL REFERENCES viewer_sessions ON DELETE CASCADE,
  slot smallint NOT NULL CHECK (slot BETWEEN 0 AND 2),
  episode_key text NOT NULL REFERENCES episode_media ON DELETE CASCADE,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '2 hours'
);
CREATE INDEX IF NOT EXISTS playback_session_login ON playback_sessions(session_digest);
CREATE INDEX IF NOT EXISTS playback_expiry ON playback_sessions(expires_at);
