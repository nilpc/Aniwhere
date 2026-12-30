CREATE TABLE IF NOT EXISTS viewers (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username text UNIQUE NOT NULL,
  password_hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS viewer_sessions (
  digest text PRIMARY KEY,
  viewer_id integer NOT NULL REFERENCES viewers ON DELETE CASCADE,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days'
);
CREATE INDEX IF NOT EXISTS session_expiry ON viewer_sessions(expires_at);
CREATE TABLE IF NOT EXISTS profiles (
  viewer_id integer NOT NULL REFERENCES viewers ON DELETE CASCADE,
  slot smallint NOT NULL CHECK (slot BETWEEN 0 AND 2),
  revision integer NOT NULL DEFAULT 0,
  state jsonb NOT NULL DEFAULT '{}',
  PRIMARY KEY(viewer_id,slot)
);
CREATE TABLE IF NOT EXISTS episodes (
  title_id integer REFERENCES titles ON DELETE CASCADE,
  season smallint NOT NULL CHECK (season > 0),
  number smallint NOT NULL CHECK (number > 0),
  name text NOT NULL,
  PRIMARY KEY(title_id,season,number)
);
