// GET /api/recipes?search=&category=&maxTime=&page=&limit=   (browse local + community recipes)
// GET /api/recipes/featured                                  (random picks for the Home page)
// GET /api/recipes/:id          numeric id, or "mealdb-52772" to open a TheMealDB recipe
const express = require('express');
const db = require('../db');
const { optionalAuth } = require('../middleware/auth');
const { toSummary, getRecipeFull } = require('../utils/recipes');
const { canonical } = require('../utils/ingredients');
const { str, CATEGORIES } = require('../utils/validation');
const { httpError } = require('../utils/http');
const mealdb = require('../services/mealdb');

const router = express.Router();

router.get('/', (req, res) => {
  const search = str(req.query.search).toLowerCase().slice(0, 60);
  const category = CATEGORIES.includes(req.query.category) ? req.query.category : null;
  const maxTime = Number(req.query.maxTime) > 0 ? Number(req.query.maxTime) : null;
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 48);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

  const where = ["r.source IN ('seed', 'user')"];
  const params = [];
  if (search) {
    // Matches the title, the description or any ingredient name.
    const like = `%${search.replace(/[%_\\]/g, '\\$&')}%`;
    where.push(`(lower(r.title) LIKE ? ESCAPE '\\' OR lower(r.description) LIKE ? ESCAPE '\\' OR EXISTS (
      SELECT 1 FROM recipe_ingredients ri JOIN ingredients i ON i.id = ri.ingredient_id
      WHERE ri.recipe_id = r.id AND i.name LIKE ? ESCAPE '\\'))`);
    params.push(like, like, like);
  }
  if (category) { where.push('r.category = ?'); params.push(category); }
  if (maxTime) { where.push('r.prep_time_min <= ?'); params.push(maxTime); }
  const whereSql = where.join(' AND ');

  const total = db.prepare(`SELECT COUNT(*) AS n FROM recipes r WHERE ${whereSql}`).get(...params).n;
  const rows = db.prepare(`
    SELECT r.*, u.name AS author_name FROM recipes r LEFT JOIN users u ON u.id = r.author_id
    WHERE ${whereSql}
    ORDER BY r.title COLLATE NOCASE
    LIMIT ? OFFSET ?
  `).all(...params, limit, (page - 1) * limit);

  res.json({ recipes: rows.map(toSummary), total, page, totalPages: Math.max(1, Math.ceil(total / limit)) });
});

router.get('/featured', (req, res) => {
  const rows = db.prepare(`
    SELECT r.*, NULL AS author_name FROM recipes r WHERE r.source = 'seed' ORDER BY RANDOM() LIMIT 6
  `).all();
  res.json({ recipes: rows.map(toSummary) });
});

router.get('/:id', optionalAuth, async (req, res) => {
  let id;
  const external = /^mealdb-(\d+)$/.exec(req.params.id);
  if (external) {
    // TheMealDB recipe: load full details (cached) and store it in our recipes table.
    const result = await mealdb.importMeal(external[1]);
    if (!result.id) {
      if (result.status === 'unavailable') {
        throw httpError(503, 'Extra recipes are offline right now. Please try this recipe again later.');
      }
      throw httpError(404, 'Recipe not found.');
    }
    id = result.id;
  } else {
    id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw httpError(404, 'Recipe not found.');
  }

  const recipe = getRecipeFull(id);
  if (!recipe) throw httpError(404, 'Recipe not found.');

  // For logged-in users: which ingredients are in their fridge, what is missing, and is it saved?
  if (req.user) {
    const pantry = new Set(db.prepare(`
      SELECT i.name FROM pantry_items p JOIN ingredients i ON i.id = p.ingredient_id WHERE p.user_id = ?
    `).all(req.user.id).map((r) => canonical(r.name)));
    recipe.ingredients = recipe.ingredients.map((i) => ({ ...i, inFridge: pantry.has(canonical(i.name)) }));
    recipe.missingIngredients = recipe.ingredients.filter((i) => !i.isOptional && !i.inFridge).map((i) => i.displayName);
    recipe.isSaved = !!db.prepare('SELECT 1 FROM saved_recipes WHERE user_id = ? AND recipe_id = ?').get(req.user.id, id);
    recipe.isOwner = recipe.authorId === req.user.id;
  }
  res.json({ recipe });
});

module.exports = router;
