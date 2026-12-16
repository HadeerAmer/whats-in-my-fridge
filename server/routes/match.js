// POST /api/match — the main "What can I cook?" endpoint.
// Body: { ingredients: string[], maxTime, minMatch, category, includeExternal, staples: string[] }
const express = require('express');
const db = require('../db');
const { optionalAuth } = require('../middleware/auth');
const { matchLocalRecipes } = require('../services/matcher');
const mealdb = require('../services/mealdb');
const { STAPLES, normalizeName } = require('../utils/ingredients');
const { CATEGORIES } = require('../utils/validation');
const { httpError } = require('../utils/http');

const router = express.Router();
const EXTERNAL_THRESHOLD = 10; // ask TheMealDB only when fewer local recipes match
const STRONG_MATCH = 50;       // % needed for a local recipe to count towards that threshold

router.post('/', optionalAuth, async (req, res) => {
  const body = req.body || {};
  let ingredients = Array.isArray(body.ingredients)
    ? [...new Set(body.ingredients.filter((i) => typeof i === 'string').map(normalizeName).filter(Boolean))].slice(0, 50)
    : [];

  // No ingredients sent + logged in -> use the user's fridge (soonest-expiring first).
  let usedPantry = false;
  if (ingredients.length === 0 && req.user) {
    ingredients = db.prepare(`
      SELECT i.name FROM pantry_items p JOIN ingredients i ON i.id = p.ingredient_id
      WHERE p.user_id = ? ORDER BY p.expiry_date IS NULL, p.expiry_date, i.name
    `).all(req.user.id).map((r) => r.name);
    usedPantry = ingredients.length > 0;
  }
  if (ingredients.length === 0) {
    throw httpError(400, 'Add at least one ingredient to search.', {
      ingredients: req.user ? 'Add ingredients here or to your fridge first.' : 'Add at least one ingredient.',
    });
  }

  const maxTime = Number(body.maxTime) > 0 ? Math.min(Number(body.maxTime), 600) : null;
  const minMatch = Math.max(0, Math.min(100, Number(body.minMatch) || 0));
  const category = CATEGORIES.includes(body.category) ? body.category : null;
  const staples = Array.isArray(body.staples) ? body.staples.filter((s) => STAPLES.includes(s)) : [];
  const includeExternal = body.includeExternal === true || body.includeExternal === 'true';

  const local = matchLocalRecipes(ingredients, { maxTime, minMatch, category, staples, limit: 30 });

  // TheMealDB is only asked when enabled and fewer than 10 local recipes match well.
  // A "match" here means at least 50% (or the user's minimum, if higher), because almost
  // every recipe shares at least one ingredient with the user.
  const goodMatches = local.filter((r) => r.matchPercentage >= Math.max(minMatch, STRONG_MATCH)).length;
  let external = [];
  let externalStatus = null;
  let externalNote = null;
  if (!includeExternal) {
    externalNote = 'disabled';
  } else if (goodMatches >= EXTERNAL_THRESHOLD) {
    externalNote = 'enough_local';
  } else {
    const searchTerms = ingredients.filter((i) => !STAPLES.includes(i)).slice(0, 3);
    const result = await mealdb.searchByIngredients(searchTerms.length ? searchTerms : ingredients, 12);
    external = result.recipes;
    externalStatus = result.status;
  }

  res.json({ local, external, externalStatus, externalNote, ingredients, usedPantry });
});

module.exports = router;
