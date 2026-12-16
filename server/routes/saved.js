// GET /api/saved, POST /api/saved { recipeId }, DELETE /api/saved/:recipeId
const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { toSummary } = require('../utils/recipes');
const { httpError, parseId } = require('../utils/http');

const router = express.Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT r.*, u.name AS author_name, s.saved_at
    FROM saved_recipes s
    JOIN recipes r ON r.id = s.recipe_id
    LEFT JOIN users u ON u.id = r.author_id
    WHERE s.user_id = ?
    ORDER BY s.saved_at DESC, r.id DESC
  `).all(req.user.id);
  res.json({ recipes: rows.map((r) => ({ ...toSummary(r), savedAt: r.saved_at })) });
});

router.post('/', (req, res) => {
  const recipeId = parseId(req.body?.recipeId, 'Recipe');
  if (!db.prepare('SELECT 1 FROM recipes WHERE id = ?').get(recipeId)) throw httpError(404, 'Recipe not found.');
  if (db.prepare('SELECT 1 FROM saved_recipes WHERE user_id = ? AND recipe_id = ?').get(req.user.id, recipeId)) {
    throw httpError(409, 'You have already saved this recipe.');
  }
  db.prepare('INSERT INTO saved_recipes (user_id, recipe_id) VALUES (?, ?)').run(req.user.id, recipeId);
  res.status(201).json({ message: 'Recipe saved.', recipeId });
});

router.delete('/:recipeId', (req, res) => {
  const recipeId = parseId(req.params.recipeId, 'Saved recipe');
  const info = db.prepare('DELETE FROM saved_recipes WHERE user_id = ? AND recipe_id = ?').run(req.user.id, recipeId);
  if (info.changes === 0) throw httpError(404, 'This recipe is not in your saved recipes.');
  res.json({ message: 'Recipe removed from saved.', recipeId });
});

module.exports = router;
