-- What's in My Fridge? — SQLite schema (9 tables)
-- Run automatically by db.js on start-up (CREATE ... IF NOT EXISTS is idempotent).

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT    NOT NULL,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Ingredient names are always stored in lowercase (enforced by the CHECK).
CREATE TABLE IF NOT EXISTS ingredients (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  name     TEXT NOT NULL UNIQUE CHECK (name = lower(name)),
  category TEXT NOT NULL DEFAULT 'Other'
);

CREATE TABLE IF NOT EXISTS pantry_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  quantity      REAL    NOT NULL CHECK (quantity > 0),
  unit          TEXT    NOT NULL,
  expiry_date   TEXT,                       -- ISO date YYYY-MM-DD, optional
  UNIQUE (user_id, ingredient_id)           -- no duplicate ingredients per fridge
);

CREATE TABLE IF NOT EXISTS shopping_list (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  is_bought     INTEGER NOT NULL DEFAULT 0 CHECK (is_bought IN (0, 1)),
  UNIQUE (user_id, ingredient_id)
);

CREATE TABLE IF NOT EXISTS recipes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  title         TEXT    NOT NULL,
  description   TEXT,
  instructions  TEXT    NOT NULL,           -- one step per line
  prep_time_min INTEGER,                    -- NULL for TheMealDB recipes (not provided by the API)
  difficulty    TEXT,
  category      TEXT,
  servings      INTEGER,
  image_url     TEXT,
  source        TEXT    NOT NULL CHECK (source IN ('seed', 'user', 'mealdb')),
  external_id   TEXT,                       -- TheMealDB idMeal
  author_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,  -- NULL for seed / mealdb
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- quantity + unit are numeric/structured so quantity-aware matching can be added later.
-- quantity_note keeps free-text measures from TheMealDB ("to taste", "1 handful").
CREATE TABLE IF NOT EXISTS recipe_ingredients (
  recipe_id     INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
  quantity      REAL,
  unit          TEXT,
  quantity_note TEXT,
  is_optional   INTEGER NOT NULL DEFAULT 0 CHECK (is_optional IN (0, 1)),
  PRIMARY KEY (recipe_id, ingredient_id)
);

CREATE TABLE IF NOT EXISTS saved_recipes (
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  saved_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, recipe_id)
);

CREATE TABLE IF NOT EXISTS api_cache (
  query_key     TEXT PRIMARY KEY,           -- e.g. "filter:chicken", "lookup:52772"
  response_json TEXT NOT NULL,
  fetched_at    INTEGER NOT NULL            -- Unix time in milliseconds
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  subject    TEXT NOT NULL,
  message    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pantry_user       ON pantry_items(user_id);
CREATE INDEX IF NOT EXISTS idx_shopping_user     ON shopping_list(user_id);
CREATE INDEX IF NOT EXISTS idx_recipes_source    ON recipes(source);
CREATE INDEX IF NOT EXISTS idx_recipes_category  ON recipes(category);
CREATE INDEX IF NOT EXISTS idx_recipes_author    ON recipes(author_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_recipes_external ON recipes(source, external_id) WHERE external_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ri_ingredient     ON recipe_ingredients(ingredient_id);
