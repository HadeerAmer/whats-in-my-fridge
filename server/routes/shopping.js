// Shopping list for the logged-in user.
// GET    /api/shopping
// POST   /api/shopping            { ingredient: "eggs" }            -> add one item
//                                  { ingredients: ["eggs", "milk"] } -> add several (e.g. a recipe's missing items)
//                                  { recipeId: 12 }                  -> add the recipe's ingredients missing from the fridge
// PATCH  /api/shopping/:id        { isBought: true }
// DELETE /api/shopping/:id
// DELETE /api/shopping?bought=true   -> clear all bought items
const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { str } = require('../utils/validation');
const { httpError, parseId } = require('../utils/http');
const { findIngredient, findOrCreateIngredient, displayName, canonical } = require('../utils/ingredients');

const router = express.Router();
router.use(requireAuth);

const NAME_RE = /^[a-zA-Z][a-zA-Z\s'-]{0,39}$/;

const listStmt = db.prepare(`
  SELECT s.id, s.ingredient_id, i.name, i.category, s.is_bought
  FROM shopping_list s JOIN ingredients i ON i.id = s.ingredient_id
  WHERE s.user_id = ?
  ORDER BY s.is_bought, i.name
`);
const toItem = (r) => ({ id: r.id, ingredientId: r.ingredient_id, name: r.name, displayName: displayName(r.name), category: r.category, isBought: !!r.is_bought });

router.get('/', (req, res) => {
  res.json({ items: listStmt.all(req.user.id).map(toItem) });
});

// Adds one ingredient. Returns 'added', 'restored' (was bought, now needed again) or 'exists'.
function addItem(userId, name) {
  const ingredient = findIngredient(name) || findOrCreateIngredient(name);
  const existing = db.prepare('SELECT id, is_bought FROM shopping_list WHERE user_id = ? AND ingredient_id = ?').get(userId, ingredient.id);
  if (existing) {
    if (!existing.is_bought) return { result: 'exists', name: ingredient.name };
    db.prepare('UPDATE shopping_list SET is_bought = 0 WHERE id = ?').run(existing.id);
    return { result: 'restored', name: ingredient.name };
  }
  db.prepare('INSERT INTO shopping_list (user_id, ingredient_id) VALUES (?, ?)').run(userId, ingredient.id);
  return { result: 'added', name: ingredient.name };
}

// Required ingredients of a recipe that are not in the user's fridge.
function missingFromRecipe(userId, recipeId) {
  const recipe = db.prepare('SELECT id FROM recipes WHERE id = ?').get(recipeId);
  if (!recipe) throw httpError(404, 'Recipe not found.');
  const pantry = new Set(db.prepare(`
    SELECT i.name FROM pantry_items p JOIN ingredients i ON i.id = p.ingredient_id WHERE p.user_id = ?
  `).all(userId).map((r) => canonical(r.name)));
  return db.prepare(`
    SELECT i.name FROM recipe_ingredients ri JOIN ingredients i ON i.id = ri.ingredient_id
    WHERE ri.recipe_id = ? AND ri.is_optional = 0
  `).all(recipeId).map((r) => r.name).filter((n) => !pantry.has(canonical(n)));
}

router.post('/', (req, res) => {
  const body = req.body || {};

  // Single item (the "Add item" form on the Shopping List page).
  if (body.ingredient !== undefined) {
    const name = str(body.ingredient);
    if (!name) throw httpError(400, 'Please fix the highlighted fields.', { ingredient: 'Ingredient is required.' });
    if (!NAME_RE.test(name)) throw httpError(400, 'Please fix the highlighted fields.', { ingredient: 'Use letters only (max 40 characters).' });
    const { result } = addItem(req.user.id, name);
    if (result === 'exists') {
      throw httpError(409, 'This item is already on your shopping list.', { ingredient: 'Already on your list.' });
    }
    return res.status(201).json({ added: [name], skipped: [], items: listStmt.all(req.user.id).map(toItem) });
  }

  // Several items at once (missing ingredients of a recipe).
  let names;
  if (body.recipeId !== undefined) names = missingFromRecipe(req.user.id, parseId(body.recipeId, 'Recipe'));
  else if (Array.isArray(body.ingredients)) names = body.ingredients.filter((n) => typeof n === 'string').map((n) => n.trim()).filter((n) => NAME_RE.test(n)).slice(0, 50);
  else throw httpError(400, 'Send an ingredient, a list of ingredients or a recipeId.');

  const added = [];
  const skipped = [];
  db.transaction(() => {
    for (const n of names) {
      const r = addItem(req.user.id, n);
      (r.result === 'exists' ? skipped : added).push(displayName(r.name));
    }
  })();
  res.status(added.length ? 201 : 200).json({ added, skipped, items: listStmt.all(req.user.id).map(toItem) });
});

// Loads an item and checks it belongs to the current user.
function ownedItem(req) {
  const id = parseId(req.params.id, 'Shopping item');
  const item = db.prepare('SELECT * FROM shopping_list WHERE id = ?').get(id);
  if (!item) throw httpError(404, 'Shopping item not found.');
  if (item.user_id !== req.user.id) throw httpError(403, 'You can only change your own shopping list.');
  return item;
}

router.patch('/:id', (req, res) => {
  const item = ownedItem(req);
  if (typeof req.body?.isBought !== 'boolean') throw httpError(400, 'isBought must be true or false.');
  db.prepare('UPDATE shopping_list SET is_bought = ? WHERE id = ?').run(req.body.isBought ? 1 : 0, item.id);
  const row = listStmt.all(req.user.id).find((r) => r.id === item.id);
  res.json({ item: toItem(row) });
});

router.delete('/:id', (req, res) => {
  const item = ownedItem(req);
  db.prepare('DELETE FROM shopping_list WHERE id = ?').run(item.id);
  res.json({ message: 'Item removed.' });
});

router.delete('/', (req, res) => {
  if (req.query.bought !== 'true') throw httpError(400, 'Use ?bought=true to clear bought items.');
  const info = db.prepare('DELETE FROM shopping_list WHERE user_id = ? AND is_bought = 1').run(req.user.id);
  res.json({ message: `Removed ${info.changes} bought item(s).`, removed: info.changes });
});

module.exports = router;
