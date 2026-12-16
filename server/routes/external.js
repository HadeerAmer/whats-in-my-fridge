// GET /api/external/search?ingredient=chicken         (one ingredient)
// GET /api/external/search?ingredient=chicken,rice    (up to 3, merged and de-duplicated)
// GET /api/external/lookup/:externalId                (full details, stored as source = 'mealdb')
const express = require('express');
const mealdb = require('../services/mealdb');
const { getRecipeFull } = require('../utils/recipes');
const { str } = require('../utils/validation');
const { httpError } = require('../utils/http');

const router = express.Router();

router.get('/search', async (req, res) => {
  const terms = str(req.query.ingredient).split(',').map((s) => s.trim()).filter((s) => /^[a-zA-Z][a-zA-Z\s'-]{0,39}$/.test(s));
  if (terms.length === 0) {
    throw httpError(400, 'Please provide an ingredient.', { ingredient: 'Ingredient is required (letters only).' });
  }
  const result = await mealdb.searchByIngredients(terms);
  res.json({ recipes: result.recipes, externalStatus: result.status, searched: result.searched });
});

router.get('/lookup/:externalId', async (req, res) => {
  const result = await mealdb.importMeal(req.params.externalId);
  if (!result.id) {
    if (result.status === 'unavailable') throw httpError(503, 'Extra recipes are offline right now.');
    throw httpError(404, 'Recipe not found on TheMealDB.');
  }
  res.json({ recipe: getRecipeFull(result.id), externalStatus: result.status });
});

module.exports = router;
