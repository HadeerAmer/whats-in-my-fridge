# What's in My Fridge?

A full-stack web application that finds recipes you can cook with the ingredients you already have.
It shows a **match percentage** for every recipe, lists the **missing ingredients**, and lets you add
them to a **shopping list** in one click. It also includes a personal fridge, saved recipes, a
community where users share recipes, and extra recipes from **TheMealDB**.

- **Frontend:** React 19 + Vite, React Router, Axios, Bootstrap 5, Bootstrap Icons
- **Backend:** Node.js + Express 5 (REST API), JWT auth, bcryptjs, dotenv, built-in `fetch`
- **Database:** SQLite (`server/fridge.db`) via better-sqlite3
- **External API:** TheMealDB (free test key `1`) with a 24-hour database cache and offline fallback

---

## 1. Requirements

| Software | Version |
|---|---|
| Node.js | 20 or newer (tested on Node 26) |
| npm | comes with Node.js |
| Internet | optional — only needed for TheMealDB extras and recipe photos |

No database server is needed. SQLite is a single file that is created automatically.

## 2. Installation

```bash
# 1) Backend
cd fridge-app/server
npm install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
#    then open .env and set JWT_SECRET to a long random string, e.g. the output of:
#    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npm run seed                  # creates fridge.db with 110 ingredients, 32 recipes and a demo account

# 2) Frontend (in a second terminal)
cd fridge-app/client
npm install
```

> `npm run seed` **resets** the database (all users and data are deleted). If you skip it,
> the server seeds an empty database automatically the first time it starts.

## 3. Running the app (two terminals)

```bash
# Terminal 1 — API on http://localhost:5000
cd fridge-app/server
npm run dev        # auto-restarts on code changes (or: npm start)

# Terminal 2 — React app on http://localhost:5173
cd fridge-app/client
npm run dev
```

Open **http://localhost:5173**. Vite forwards every `/api/...` request to the Express server
(see `client/vite.config.js`), so the browser never talks to SQLite or TheMealDB directly.

**Demo account:** `demo@fridge.app` / `Demo1234` (already has six items in its fridge and one community recipe).

Optional production-style run: `cd client && npm run build`. Then `cd ../server && npm start`
serves the built React app and the API together on http://localhost:5000.

## 4. Environment variables (`server/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5000` | API port |
| `JWT_SECRET` | *(required)* | Secret used to sign login tokens. If it is missing, a temporary one is generated and logins stop working after a restart |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |
| `DB_PATH` | `fridge.db` | SQLite file, relative to `server/` |
| `MEALDB_BASE_URL` | `https://www.themealdb.com/api/json/v1/1/` | TheMealDB base URL. Set it to a bad URL to try offline mode |

`.env` and `fridge.db` are in `.gitignore` and must never be committed.

## 5. Tests

```bash
cd fridge-app/server
npm test
```

This starts the real server on a **temporary** database and runs 57 end-to-end checks: auth,
validation, permissions (403s), pantry, the matching maths, shopping list, saved recipes, community
CRUD, the contact form, TheMealDB search/caching, and the offline fallback (a second server is pointed
at an unreachable TheMealDB URL). The TheMealDB "online" checks need internet access.

---

## 6. Pages (12)

| # | Page | Route | Login |
|---|---|---|---|
| 1 | Home — hero, ingredient search with chips, featured recipes | `/` | – |
| 2 | Register | `/register` | – |
| 3 | Login | `/login` | – |
| 4 | My Fridge — add (autocomplete), list, delete, expiry badges | `/fridge` | ✔ |
| 5 | What Can I Cook? — the matcher (main feature) | `/cook` | optional |
| 6 | Shopping List — add, tick as bought, delete, clear bought | `/shopping` | ✔ |
| 7 | Browse Recipes — search, category, max time, load more | `/recipes` | – |
| 8 | Recipe Details (local or TheMealDB `mealdb-<id>`) | `/recipes/:id` | – |
| 9 | Saved Recipes | `/saved` | ✔ |
| 10 | Share a Recipe (also used for editing: `/share/:id/edit`) | `/share` | ✔ |
| 11 | Community — "All Recipes" / "My Recipes" tabs | `/community` | My Recipes ✔ |
| 12 | About & Contact | `/about` | – |

The five validated forms are Register, Login, Add fridge item, Share a recipe and Contact. Each one is
validated in React (`client/src/utils/validation.js`) and again on the server (`server/utils/validation.js`),
and shows field errors with Bootstrap's `is-invalid` / `invalid-feedback`.

## 7. API overview

All responses are JSON. Errors always look like `{ "error": "Message", "fields": { "email": "..." } }`
(`fields` only for validation errors). Status codes used: 200, 201, 400, 401, 403, 404, 409 (duplicate),
500, and 503 (a TheMealDB recipe that is not cached while the API is offline).
🔒 = requires `Authorization: Bearer <token>`.

| Method | Route | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/meta` | Categories, units, difficulties, staples (for the forms) |
| POST | `/api/auth/register` | Create an account → `{ token, user }` |
| POST | `/api/auth/login` | Log in → `{ token, user }` |
| GET | `/api/auth/me` 🔒 | Current user |
| GET | `/api/ingredients?q=tom` | Autocomplete suggestions |
| GET / POST | `/api/pantry` 🔒 | List / add fridge items |
| DELETE | `/api/pantry/:id` 🔒 | Remove a fridge item (only your own) |
| POST | `/api/match` | Match recipes. Body: `ingredients[]`, `maxTime`, `minMatch`, `category`, `includeExternal`, `staples[]` |
| GET | `/api/shopping` 🔒 | Shopping list |
| POST | `/api/shopping` 🔒 | `{ingredient}` or `{ingredients:[...]}` or `{recipeId}` (adds that recipe's missing items) |
| PATCH | `/api/shopping/:id` 🔒 | `{ isBought: true/false }` |
| DELETE | `/api/shopping/:id` 🔒 | Delete an item (`/api/shopping?bought=true` clears bought items) |
| GET | `/api/recipes?search=&category=&maxTime=&page=&limit=` | Browse local + community recipes |
| GET | `/api/recipes/featured` | 6 random recipes for Home |
| GET | `/api/recipes/:id` | Details (`:id` may be `mealdb-52772`). With a token, also returns `inFridge`, `missingIngredients` and `isSaved` |
| GET | `/api/external/search?ingredient=chicken` | TheMealDB search (comma list allowed, max 3) |
| GET | `/api/external/lookup/:externalId` | TheMealDB full details (stored locally) |
| GET / POST | `/api/saved` 🔒 | Saved recipes / save `{ recipeId }` (no duplicates) |
| DELETE | `/api/saved/:recipeId` 🔒 | Un-save |
| GET | `/api/community` (`?mine=true` 🔒) | Community recipes |
| POST | `/api/community` 🔒 | Share a recipe (`source='user'`, `author_id` = you) |
| PUT / DELETE | `/api/community/:id` 🔒 | Edit / delete — author only, otherwise 403 |
| POST | `/api/contact` | Save a contact message |

## 8. How matching works

Implemented in `server/services/matcher.js`:

```
match % = required ingredients the user has / all required ingredients × 100
```

- Optional ingredients are not part of the calculation, so they never lower the score.
- Staples the user ticks (salt, black pepper, olive oil, vegetable oil, sugar) count as available.
- Names are compared in a normalised form, so "Tomatoes" matches "tomato" and "eggs" matches "egg".
- Recipes need at least one real (non-staple) ingredient in common. Results respect `maxTime`, `category`
  and `minMatch`, are sorted by match % and then by preparation time, and only the top 30 are returned.
- A logged-in user who sends no ingredients is matched against their fridge, soonest-expiring items first.
- This version checks whether an ingredient is available, not whether there is enough of it. Pantry items and
  recipe ingredients already store numeric `quantity` + `unit`, so quantity-aware matching can be added later.

## 9. TheMealDB integration

`server/services/mealdb.js` (all calls happen on the server):

- `filter.php?i=<ingredient>` for the user's first 2–3 non-staple ingredients. Results are merged and de-duplicated
  by meal id, and meals that contain more of the ingredients are ranked first. If a name returns nothing, the
  singular/plural form is tried (TheMealDB knows "potatoes" but not "potato").
- `lookup.php?i=<id>` when a TheMealDB recipe is opened. The meal is normalised, its ingredients are mapped onto
  the local `ingredients` table (aliases such as "chicken breast" → chicken, "prawns" → shrimp; unknown names are
  added in lowercase), and it is stored in `recipes` with `source='mealdb'` and its `external_id`.
- Every request goes through `api_cache`. Responses younger than 24 hours are reused. Requests use
  `AbortSignal.timeout(4000)`. If the API fails, an older cached response is used. If there is no cache, the
  result is an empty list with `externalStatus: 'unavailable'`, and the UI shows *"Extra recipes are offline,
  showing our own recipes."* Errors are logged and never crash the server.
- `externalStatus`: `ok` = fresh from the API, `cached` = served from `api_cache` (fresh hit or fallback),
  `unavailable` = no data. It is `null` when TheMealDB was not asked; `externalNote` then says why
  (`disabled` or `enough_local`).

## 10. Design decisions (where the brief was open)

- **"Fewer than 10 local recipes match":** nearly every recipe shares at least one ingredient, so a "match" here
  means at least 50% (or the user's minimum, if that is higher). Otherwise TheMealDB would almost never be asked.
- **TheMealDB recipes have no preparation time, difficulty or servings.** They are stored as `NULL` and shown as
  "Not given" rather than invented. They appear in results, details and saved recipes. Browse and local
  matching only use our own seed and community recipes ("Our Kitchen" / "Community").
- **Expiry date is optional** in My Fridge (many items, like rice, have none). When it is given, it cannot be in the past.
- **Unknown ingredients** typed by users are added to `ingredients` (lowercase, category "Other") so the
  foreign keys stay valid.
- **Duplicates** (email, fridge item, shopping item, saved recipe) return **409 Conflict** with a clear message.
- **Recipe instructions** are stored as text with one step per line and displayed as numbered steps.
- **Token storage:** the JWT is kept in `localStorage` and checked with `/api/auth/me` on page load. This is
  simple and fine for a university project; httpOnly cookies would be the next step for production.
- **Seed photos** are hot-linked from TheMealDB's image CDN. Without internet, cards show a placeholder.

## 11. Database (9 tables)

`users`, `ingredients`, `pantry_items`, `shopping_list`, `recipes`, `recipe_ingredients`, `saved_recipes`,
`api_cache`, `contact_messages`. See `server/schema.sql` for keys, `UNIQUE` constraints
(e.g. `saved_recipes(user_id, recipe_id)`, `pantry_items(user_id, ingredient_id)`), `CHECK`s,
`ON DELETE CASCADE` rules and indexes. All queries use parameters (`?` / `@name`).

The seed data (`server/data/recipes.json`) holds 32 recipes, 8 per team member (field `member`: 1–4),
plus 110 ingredients in `server/data/ingredients.json`.

## 12. Project structure

```
fridge-app/
├── client/                      React + Vite frontend
│   ├── vite.config.js           dev proxy /api → :5000
│   └── src/
│       ├── components/          Navbar, Footer, Layout, RecipeCard, ProtectedRoute, LoadingSpinner,
│       │                        EmptyState, ErrorMessage, FormInput, IngredientInput, Feedback
│       ├── context/             AuthContext, SavedContext, ToastContext
│       ├── pages/               the 12 pages (+ NotFound)
│       ├── services/api.js      Axios instance (adds the JWT)
│       ├── utils/               validation.js, useMeta.js
│       ├── App.jsx, main.jsx, index.css
└── server/                      Express API
    ├── index.js                 app setup, routes, error handler
    ├── db.js, schema.sql, seed.js
    ├── data/                    recipes.json, ingredients.json
    ├── middleware/auth.js       requireAuth / optionalAuth (JWT)
    ├── routes/                  auth, pantry (+ingredients), match, shopping, recipes, saved, community, contact, external
    ├── services/                matcher.js (algorithm), mealdb.js (TheMealDB + cache)
    ├── utils/                   validation, ingredients (normalising/aliases), recipes, http errors
    ├── test/api.test.js         end-to-end API tests
    └── .env.example
```
