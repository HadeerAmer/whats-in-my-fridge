// GET /api/ingredients?q=tom   (autocomplete, public)
// GET/POST /api/pantry, DELETE /api/pantry/:id   (logged-in user's own fridge)
const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { validatePantryItem, str } = require('../utils/validation');
const { httpError, assertValid, parseId } = require('../utils/http');
const { findOrCreateIngredient, findIngredient, displayName } = require('../utils/ingredients');

const ingredientsRouter = express.Router();
const pantryRouter = express.Router();

ingredientsRouter.get('/', (req, res) => {
  const q = str(req.query.q).toLowerCase();
  if (!q) {
    const rows = db.prepare('SELECT id, name, category FROM ingredients ORDER BY name LIMIT 200').all();
    return res.json({ ingredients: rows });
  }
  // Names starting with the query come first, then names containing it.
  const rows = db.prepare(`
    SELECT id, name, category FROM ingredients
    WHERE name LIKE ? ESCAPE '\\'
    ORDER BY CASE WHEN name LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END, length(name), name
    LIMIT 10
  `).all(`%${q.replace(/[%_\\]/g, '\\$&')}%`, `${q.replace(/[%_\\]/g, '\\$&')}%`);
  res.json({ ingredients: rows });
});

pantryRouter.use(requireAuth);

const listPantry = db.prepare(`
  SELECT p.id, p.ingredient_id, i.name, i.category, p.quantity, p.unit, p.expiry_date
  FROM pantry_items p JOIN ingredients i ON i.id = p.ingredient_id
  WHERE p.user_id = ?
  ORDER BY p.expiry_date IS NULL, p.expiry_date, i.name
`);

const toItem = (r) => ({
  id: r.id,
  ingredientId: r.ingredient_id,
  name: r.name,
  displayName: displayName(r.name),
  category: r.category,
  quantity: r.quantity,
  unit: r.unit,
  expiryDate: r.expiry_date,
});

pantryRouter.get('/', (req, res) => {
  res.json({ items: listPantry.all(req.user.id).map(toItem) });
});

pantryRouter.post('/', (req, res) => {
  assertValid(validatePantryItem(req.body));
  const name = str(req.body.ingredient);

  // Check for duplicates before creating a new ingredient row.
  const known = findIngredient(name);
  if (known && db.prepare('SELECT 1 FROM pantry_items WHERE user_id = ? AND ingredient_id = ?').get(req.user.id, known.id)) {
    throw httpError(409, `${displayName(known.name)} is already in your fridge.`, { ingredient: 'This ingredient is already in your fridge.' });
  }
  const ingredient = known || findOrCreateIngredient(name);
  const info = db.prepare('INSERT INTO pantry_items (user_id, ingredient_id, quantity, unit, expiry_date) VALUES (?, ?, ?, ?, ?)')
    .run(req.user.id, ingredient.id, Number(req.body.quantity), req.body.unit, req.body.expiryDate || null);

  const item = listPantry.all(req.user.id).find((r) => r.id === Number(info.lastInsertRowid));
  res.status(201).json({ item: toItem(item) });
});

pantryRouter.delete('/:id', (req, res) => {
  const id = parseId(req.params.id, 'Fridge item');
  const item = db.prepare('SELECT user_id FROM pantry_items WHERE id = ?').get(id);
  if (!item) throw httpError(404, 'Fridge item not found.');
  if (item.user_id !== req.user.id) throw httpError(403, 'You can only change your own fridge.');
  db.prepare('DELETE FROM pantry_items WHERE id = ?').run(id);
  res.json({ message: 'Item removed.' });
});

module.exports = { ingredientsRouter, pantryRouter };
