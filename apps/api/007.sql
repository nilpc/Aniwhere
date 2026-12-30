CREATE TABLE IF NOT EXISTS auth_limits (
  bucket text PRIMARY KEY,
  hits integer NOT NULL,
  resets_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_expiry ON auth_limits(resets_at);

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='aniwhere_app') THEN
    CREATE ROLE aniwhere_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='aniwhere_publish') THEN
    CREATE ROLE aniwhere_publish LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='aniwhere_backup') THEN
    CREATE ROLE aniwhere_backup LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
END $$;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO aniwhere_app,aniwhere_publish;
GRANT SELECT ON titles,episodes,episode_media,publication_jobs TO aniwhere_app;
GRANT SELECT,INSERT ON viewers TO aniwhere_app;
GRANT USAGE ON SEQUENCE viewers_id_seq TO aniwhere_app;
GRANT SELECT,INSERT,UPDATE ON profiles,episode_progress TO aniwhere_app;
GRANT SELECT,INSERT,DELETE ON viewer_sessions,playback_sessions TO aniwhere_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON auth_limits TO aniwhere_app;
GRANT SELECT ON titles,episodes TO aniwhere_publish;
GRANT UPDATE(published) ON titles TO aniwhere_publish;
GRANT SELECT,INSERT,UPDATE ON episode_media,publication_jobs TO aniwhere_publish;
GRANT SELECT(episode_key),DELETE ON playback_sessions TO aniwhere_publish;
