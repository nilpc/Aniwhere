ALTER TABLE titles ADD COLUMN IF NOT EXISTS rights_until timestamptz;
CREATE OR REPLACE VIEW available_titles AS
  SELECT id,title,genre,type,story,published FROM titles
  WHERE published AND (current_setting('aniwhere.mode',true)='local' OR rights_until>now());
CREATE OR REPLACE VIEW available_media AS
  SELECT * FROM episode_media
  WHERE published AND (current_setting('aniwhere.mode',true)='local' OR assets IS NOT NULL);
GRANT SELECT ON available_titles,available_media TO aniwhere_app;
GRANT USAGE ON SCHEMA public TO aniwhere_backup;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO aniwhere_backup;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO aniwhere_backup;
