-- Lernzimmer: схема базы (Neon Postgres). Применяется при каждой сборке на Vercel (scripts/db-sync.ts),
-- поэтому только идемпотентные команды; каждая команда отделена строкой "-- ;".

-- Контент (заливается из src/data при сборке; источник правды — git)
CREATE TABLE IF NOT EXISTS lz_texts (
  id         text PRIMARY KEY,
  pos        integer NOT NULL,
  source     text NOT NULL DEFAULT 'git',  -- откуда глава: git (src/data) или будущая публикация через API
  hash       text NOT NULL,
  meta       jsonb NOT NULL,
  data       jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- ;
CREATE TABLE IF NOT EXISTS lz_content (
  key        text PRIMARY KEY,
  hash       text NOT NULL,
  data       jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- ;
-- Люди и их прогресс. Входа по паролю нет: у каждого человека личный ключ, в базе хранится только его sha256.
CREATE TABLE IF NOT EXISTS lz_users (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_hash   text NOT NULL UNIQUE,
  name       text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  seen_at    timestamptz NOT NULL DEFAULT now()
);
-- ;
-- Документы прогресса — те же, что ключи localStorage: read, vprog, vset, drills, words.
CREATE TABLE IF NOT EXISTS lz_progress (
  user_id    uuid NOT NULL REFERENCES lz_users(id) ON DELETE CASCADE,
  key        text NOT NULL,
  data       jsonb NOT NULL,
  rev        integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);
-- ;
-- Выборы в интерактивных историях — для Claude, чтобы писать следующую главу.
CREATE OR REPLACE VIEW lz_story_choices AS
  SELECT u.id AS user_id, u.name, t.key AS text_id, c.key AS choice_id, c.value #>> '{}' AS option, p.updated_at
  FROM lz_progress p
  JOIN lz_users u ON u.id = p.user_id
  CROSS JOIN LATERAL jsonb_each(COALESCE(p.data -> 'ch', '{}'::jsonb)) AS t
  CROSS JOIN LATERAL jsonb_each(t.value) AS c
  WHERE p.key = 'read' AND jsonb_typeof(t.value) = 'object';
