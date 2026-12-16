// Community recipes (source = 'user').
// GET    /api/community            all community recipes
// GET    /api/community?mine=true  only the logged-in user's recipes
// POST   /api/community            share a recipe (login required)
// PUT    /api/community/:id        edit your own recipe
// DELETE /api/community/:id        delete your own recipe
const express = require('express');
const db = require('../db');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { validateRecipe, str } = require('../utils/validation');
const { httpError, assertValid, parseId } = require('../utils/http');
const { findOrCreateIngredient } = require('../utils/ingredients');
const { toSummary, getRecipeFull } = require('../utils/recipes');

const router = express.Router();

router.get('/', optionalAuth, (req, res) => {
  const mine = req.query.mine === 'true';
  if (mine && !req.user) throw httpError(401, 'Please log in to see your recipes.');
  const rows = db.prepare(`
    SELECT r.*, u.name AS author_name FROM recipes r JOIN users u ON u.id = r.author_id
    WHERE r.source = 'user' ${mine ? 'AND r.author_id = ?' : ''}
    ORDER BY r.created_at DESC, r.id DESC
  `).all(...(mine ? [req.user.id] : []));
  res.json({ recipes: rows.map(toSummary) });
});

// Turns the validated request body into column values.
function recipeValues(body) {
  return {
    title: str(body.title),
    description: str(body.description) || null,
    instructions: str(body.instructions).split(/\r?\n/).map((s) => s.trim()).filter(Boolean).join('\n'),
    prepTime: Number(body.prepTime),
    difficulty: body.difficulty,
    category: body.category,
    servings: Number(body.servings),
    imageUrl: str(body.imageUrl),
  };
}

// Replaces the ingredient rows of a recipe.
function saveIngredients(recipeId, rows) {
  db.prepare('DELETE FROM recipe_ingredients WHERE recipe_id = ?').run(recipeId);
  const insert = db.prepare('INSERT OR IGNORE INTO recipe_ingredients (recipe_id, ingredient_id, quantity, unit, is_optional) VALUES (?, ?, ?, ?, ?)');
  for (const r of rows.filter((row) => row && str(row.name))) {
    const ingredient = findOrCreateIngredient(str(r.name));
    const qty = r.quantity === '' || r.quantity == null ? null : Number(r.quantity);
    insert.run(recipeId, ingredient.id, qty, qty == null ? null : (r.unit || null), r.isOptional ? 1 : 0);
  }
}

router.post('/', requireAuth, (req, res) => {
  assertValid(validateRecipe(req.body));
  const v = recipeValues(req.body);
  const id = db.transaction(() => {
    const info = db.prepare(`
      INSERT INTO recipes (title, description, instructions, prep_time_min, difficulty, category, servings, image_url, source, author_id)
      VALUES (@title, @description, @instructions, @prepTime, @difficulty, @category, @servings, @imageUrl, 'user', @authorId)
    `).run({ ...v, authorId: req.user.id });
    const newId = Number(info.lastInsertRowid);
    saveIngredients(newId, req.body.ingredients);
    return newId;
  })();
  res.status(201).json({ recipe: getRecipeFull(id) });
});

// Loads a community recipe and checks the current user is its author.
function ownedRecipe(req) {
  const id = parseId(req.params.id, 'Recipe');
  const recipe = db.prepare('SELECT id, author_id, source FROM recipes WHERE id = ?').get(id);
  if (!recipe || recipe.source !== 'user') throw httpError(404, 'Community recipe not found.');
  if (recipe.author_id !== req.user.id) throw httpError(403, 'You can only edit or delete your own recipes.');
  return recipe;
}

router.put('/:id', requireAuth, (req, res) => {
  const recipe = ownedRecipe(req);
  assertValid(validateRecipe(req.body));
  const v = recipeValues(req.body);
  db.transaction(() => {
    db.prepare(`
      UPDATE recipes SET title = @title, description = @description, instructions = @instructions,
        prep_time_min = @prepTime, difficulty = @difficulty, category = @category, servings = @servings, image_url = @imageUrl
      WHERE id = @id
    `).run({ ...v, id: recipe.id });
    saveIngredients(recipe.id, req.body.ingredients);
  })();
  res.json({ recipe: getRecipeFull(recipe.id) });
});

router.delete('/:id', requireAuth, (req, res) => {
  const recipe = ownedRecipe(req);
  db.prepare('DELETE FROM recipes WHERE id = ?').run(recipe.id); // ingredients + saves cascade
  res.json({ message: 'Recipe deleted.' });
});

module.exports = router;
