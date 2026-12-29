CREATE TABLE IF NOT EXISTS titles (
id integer PRIMARY KEY,
title text NOT NULL,
genre text NOT NULL,
type text NOT NULL,
story text NOT NULL,
published boolean NOT NULL DEFAULT true
);
