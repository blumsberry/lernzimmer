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
-- ;
-- 20.12.2026: публикация глав через коннектор Claude (MCP)
ALTER TABLE lz_texts ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'git';
-- ;
ALTER TABLE lz_texts ADD COLUMN IF NOT EXISTS rev integer NOT NULL DEFAULT 1;
-- ;
-- исходники главы в формате приложения (текст и упражнения) — их читают и правят чаты
ALTER TABLE lz_texts ADD COLUMN IF NOT EXISTS src_text text;
-- ;
ALTER TABLE lz_texts ADD COLUMN IF NOT EXISTS src_ex text;
-- ;
-- история версий глав, опубликованных через коннектор (для отката)
CREATE TABLE IF NOT EXISTS lz_text_revisions (
  id         text NOT NULL,
  rev        integer NOT NULL,
  data       jsonb,
  src_text   text,
  src_ex     text,
  src_gloss  text,
  deleted    boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id, rev)
);
-- ;
-- дополнения глоссария к главам из коннектора (идут после файлов gloss*.txt из git)
CREATE TABLE IF NOT EXISTS lz_gloss_extra (
  text_id    text PRIMARY KEY,
  lines      text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- ;
-- кто может публиковать главы (owner)
ALTER TABLE lz_users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT '';
-- ;
-- OAuth для коннектора: коды, токены доступа и обновления (в базе только sha256)
CREATE TABLE IF NOT EXISTS lz_oauth (
  digest       text PRIMARY KEY,
  kind         text NOT NULL,
  client       text NOT NULL,
  user_id      uuid REFERENCES lz_users(id) ON DELETE CASCADE,
  redirect_uri text,
  challenge    text,
  expires      timestamptz NOT NULL
);
-- ;
-- 21.12.2026: звонок автопилоту Claude после сюжетного выбора (api/_lib/notify.ts): по записи на выбор
CREATE TABLE IF NOT EXISTS lz_notify (
  key     text PRIMARY KEY,           -- <id главы>:<буква сюжетного выбора>
  user_id uuid,
  code    text,                       -- «Eingeschneit 2 → B · bb»
  ok      boolean,                    -- звонок принят
  status  integer,                    -- HTTP-ответ
  tries   integer NOT NULL DEFAULT 1,
  at      timestamptz NOT NULL DEFAULT now()
);
-- ;
-- 21.12.2026: настройки владелицы, которые задаются из приложения (⚙️ → Автопилот): fire_url, fire_token
CREATE TABLE IF NOT EXISTS lz_settings (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
