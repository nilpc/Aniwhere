CREATE TABLE IF NOT EXISTS episode_media (
  episode_key text PRIMARY KEY,
  title_id integer NOT NULL,
  season smallint NOT NULL,
  number smallint NOT NULL,
  duration_seconds integer NOT NULL CHECK (duration_seconds > 0),
  manifest text NOT NULL,
  captions text NOT NULL,
  published boolean NOT NULL DEFAULT false,
  UNIQUE (title_id, season, number),
  FOREIGN KEY (title_id, season, number)
    REFERENCES episodes(title_id, season, number) ON DELETE CASCADE
);
