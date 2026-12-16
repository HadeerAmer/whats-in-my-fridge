// Shared helpers for reading recipes and shaping them for the API.
const db = require('../db');
const { displayName } = require('./ingredients');

const SOURCE_LABELS = { seed: 'Our Kitchen', user: 'Community', mealdb: 'From TheMealDB' };

// Row from `recipes` (+ optional author_name) -> API object used by recipe cards.
function toSummary(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    prepTime: row.prep_time_min,
    difficulty: row.difficulty,
    servings: row.servings,
    imageUrl: row.image_url,
    source: row.source,
    sourceLabel: SOURCE_LABELS[row.source],
    externalId: row.external_id,
    authorId: row.author_id,
    authorName: row.author_name || null,
    createdAt: row.created_at,
  };
}

const ingredientsStmt = db.prepare(`
  SELECT ri.ingredient_id, i.name, ri.quantity, ri.unit, ri.quantity_note, ri.is_optional
  FROM recipe_ingredients ri
  JOIN ingredients i ON i.id = ri.ingredient_id
  WHERE ri.recipe_id = ?
  ORDER BY ri.is_optional, ri.rowid
`);

function formatQuantity(r) {
  if (r.quantity_note) return r.quantity_note;
  if (r.quantity == null) return '';
  const q = Number.isInteger(r.quantity) ? r.quantity : Math.round(r.quantity * 100) / 100;
  return r.unit ? `${q} ${r.unit}` : String(q);
}

function getIngredients(recipeId) {
  return ingredientsStmt.all(recipeId).map((r) => ({
    ingredientId: r.ingredient_id,
    name: r.name,
    displayName: displayName(r.name),
    quantity: r.quantity,
    unit: r.unit,
    quantityText: formatQuantity(r),
    isOptional: !!r.is_optional,
  }));
}

const recipeStmt = db.prepare(`
  SELECT r.*, u.name AS author_name
  FROM recipes r LEFT JOIN users u ON u.id = r.author_id
  WHERE r.id = ?
`);

// Full recipe (summary + instructions as steps + ingredients) or null.
function getRecipeFull(id) {
  const row = recipeStmt.get(id);
  if (!row) return null;
  return {
    ...toSummary(row),
    instructions: row.instructions,
    steps: row.instructions.split(/\r?\n/).map((s) => s.trim()).filter(Boolean),
    ingredients: getIngredients(id),
  };
}

module.exports = { SOURCE_LABELS, toSummary, getIngredients, getRecipeFull };
