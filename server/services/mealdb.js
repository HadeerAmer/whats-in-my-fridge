// TheMealDB integration (https://www.themealdb.com/api.php), free test key "1".
// All requests to TheMealDB go through this file. React never calls the API directly.
//
// Every request goes through cachedFetch():
//   1. A cached response younger than 24 hours comes straight from api_cache   -> status 'cached'
//   2. Otherwise the API is called with a 4-second timeout and the result cached -> status 'ok'
//   3. If the API call fails, an older cached response is used if there is one  -> status 'cached'
//   4. If there is no cache either, the result is empty                       -> status 'unavailable'
// API failures are logged and never thrown, so the app keeps working offline.
const db = require('../db');
const { findOrCreateIngredient } = require('../utils/ingredients');

const BASE_URL = (process.env.MEALDB_BASE_URL || 'https://www.themealdb.com/api/json/v1/1/').replace(/\/?$/, '/');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const TIMEOUT_MS = 4000;

const getCache = db.prepare('SELECT response_json, fetched_at FROM api_cache WHERE query_key = ?');
const putCache = db.prepare(`
  INSERT INTO api_cache (query_key, response_json, fetched_at) VALUES (?, ?, ?)
  ON CONFLICT(query_key) DO UPDATE SET response_json = excluded.response_json, fetched_at = excluded.fetched_at
`);

async function cachedFetch(queryKey, pathAndQuery) {
  const cached = getCache.get(queryKey);
  if (cached && Date.now() - cached.fetched_at < CACHE_TTL_MS) {
    return { data: JSON.parse(cached.response_json), status: 'cached' };
  }
  try {
    const res = await fetch(BASE_URL + pathAndQuery, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`TheMealDB responded with HTTP ${res.status}`);
    const data = await res.json();
    putCache.run(queryKey, JSON.stringify(data), Date.now());
    return { data, status: 'ok' };
  } catch (err) {
    console.warn(`[mealdb] ${queryKey} failed: ${err.name === 'TimeoutError' ? 'timed out after 4s' : err.message}`);
    if (cached) return { data: JSON.parse(cached.response_json), status: 'cached' };
    return { data: null, status: 'unavailable' };
  }
}

// Combines several request statuses into one overall status.
function combineStatus(statuses) {
  if (statuses.length === 0) return 'ok';
  if (statuses.every((s) => s === 'unavailable')) return 'unavailable';
  if (statuses.every((s) => s === 'ok')) return 'ok';
  return 'cached';
}

const findStored = db.prepare("SELECT id FROM recipes WHERE source = 'mealdb' AND external_id = ?");

// Short summary shape returned by filter.php -> our recipe card shape.
function normalizeSummary(meal) {
  const stored = findStored.get(String(meal.idMeal));
  return {
    id: stored ? stored.id : null,
    externalId: String(meal.idMeal),
    detailsId: `mealdb-${meal.idMeal}`, // used in the URL /recipes/mealdb-52772
    title: meal.strMeal,
    imageUrl: meal.strMealThumb,
    source: 'mealdb',
    sourceLabel: 'From TheMealDB',
    prepTime: null,
    category: null,
  };
}

// filter.php?i=chicken — one ingredient per request.
async function filterRequest(name) {
  const { data, status } = await cachedFetch(`filter:${name}`, `filter.php?i=${encodeURIComponent(name.replace(/\s+/g, '_'))}`);
  return { meals: data && Array.isArray(data.meals) ? data.meals : [], status };
}

// "potato" <-> "potatoes", "egg" <-> "eggs" (TheMealDB is picky about the exact form).
function otherForm(name) {
  if (name.endsWith('oes')) return name.slice(0, -2);
  if (name.endsWith('s')) return name.slice(0, -1);
  return /(o|s|x|ch|sh)$/.test(name) ? `${name}es` : `${name}s`;
}

async function searchByIngredient(ingredient) {
  const name = String(ingredient).toLowerCase().trim();
  let { meals, status } = await filterRequest(name);
  if (meals.length === 0 && status !== 'unavailable') {
    const retry = await filterRequest(otherForm(name));
    if (retry.meals.length > 0) ({ meals, status } = retry);
  }
  return { recipes: meals.map(normalizeSummary), status };
}

// Searches with the first 2–3 ingredients, merges the results and removes duplicates by meal id.
// Meals that contain more of the searched ingredients are ranked first.
async function searchByIngredients(ingredients, limit = 24) {
  const terms = [...new Set(ingredients.map((i) => String(i).toLowerCase().trim()).filter(Boolean))].slice(0, 3);
  const results = await Promise.all(terms.map((t) => searchByIngredient(t)));

  const byId = new Map();
  results.forEach((result, idx) => {
    for (const recipe of result.recipes) {
      if (!byId.has(recipe.externalId)) byId.set(recipe.externalId, { ...recipe, matchedIngredients: [] });
      byId.get(recipe.externalId).matchedIngredients.push(terms[idx]);
    }
  });

  const recipes = [...byId.values()]
    .sort((a, b) => b.matchedIngredients.length - a.matchedIngredients.length || a.title.localeCompare(b.title))
    .slice(0, limit);
  return { recipes, status: combineStatus(results.map((r) => r.status)), searched: terms };
}

// Splits TheMealDB's instruction text into clean steps (drops "STEP 1" style headings).
function cleanInstructions(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(step\s*\d+[:.)]?|\d+[.)])\s*/i, '').trim())
    .filter((line) => line.length > 1)
    .join('\n');
}

const insertRecipe = db.prepare(`
  INSERT INTO recipes (title, description, instructions, prep_time_min, difficulty, category, servings, image_url, source, external_id, author_id)
  VALUES (?, ?, ?, NULL, NULL, ?, NULL, ?, 'mealdb', ?, NULL)
`);
const insertIngredient = db.prepare(`
  INSERT OR IGNORE INTO recipe_ingredients (recipe_id, ingredient_id, quantity, unit, quantity_note, is_optional)
  VALUES (?, ?, NULL, NULL, ?, 0)
`);

// Saves a full TheMealDB meal into our recipes table (source = 'mealdb') and returns the new id.
const storeMeal = db.transaction((meal) => {
  const existing = findStored.get(String(meal.idMeal));
  if (existing) return existing.id;
  const area = meal.strArea && meal.strArea !== 'Unknown' ? `${meal.strArea} ` : '';
  const description = `A ${area}${(meal.strCategory || 'recipe').toLowerCase()} recipe from TheMealDB community database.`;
  const info = insertRecipe.run(
    meal.strMeal,
    description,
    cleanInstructions(meal.strInstructions) || 'See the original recipe for instructions.',
    meal.strCategory || null,
    meal.strMealThumb || null,
    String(meal.idMeal),
  );
  const recipeId = Number(info.lastInsertRowid);
  for (let i = 1; i <= 20; i++) {
    const name = (meal[`strIngredient${i}`] || '').trim();
    if (!name) continue;
    if (!/^[\p{L}\s'&,-]{2,40}$/u.test(name)) continue; // skip odd entries
    const ingredient = findOrCreateIngredient(name); // maps to our ingredients table when possible
    insertIngredient.run(recipeId, ingredient.id, (meal[`strMeasure${i}`] || '').trim() || null);
  }
  return recipeId;
});

// lookup.php?i=52772 — loads full details and stores them locally.
// Returns { id, status } or { id: null, status } when the meal cannot be loaded.
async function importMeal(externalId) {
  const idStr = String(externalId);
  if (!/^\d{1,10}$/.test(idStr)) return { id: null, status: 'not_found' };
  const stored = findStored.get(idStr);
  if (stored) return { id: stored.id, status: 'stored' };

  const { data, status } = await cachedFetch(`lookup:${idStr}`, `lookup.php?i=${idStr}`);
  if (status === 'unavailable') return { id: null, status };
  const meal = data && Array.isArray(data.meals) ? data.meals[0] : null;
  if (!meal) return { id: null, status: 'not_found' };
  return { id: storeMeal(meal), status };
}

module.exports = { searchByIngredient, searchByIngredients, importMeal, cleanInstructions, CACHE_TTL_MS };
