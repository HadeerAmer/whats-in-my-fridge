// Recipe matching algorithm.
//
//   match % = (required ingredients the user has / total required ingredients) × 100
//
// - Optional ingredients never count against the user (they are left out of the total).
// - Staples the user ticked (salt, pepper, oil, ...) count as available.
// - Ingredient names are compared with canonical() so "Tomatoes" matches "tomato".
// - Results are sorted by match % (high → low), then preparation time (short → long).
const db = require('../db');
const { canonical, displayName, STAPLES } = require('../utils/ingredients');
const { toSummary } = require('../utils/recipes');

// Scores one recipe. `available` is a Set of canonical ingredient names.
function scoreRecipe(ingredients, available) {
  const required = ingredients.filter((i) => !i.is_optional);
  const optional = ingredients.filter((i) => i.is_optional);
  const has = (i) => available.has(canonical(i.name));

  const haveRequired = required.filter(has);
  const missing = required.filter((i) => !has(i));
  const matchPercentage = required.length === 0 ? 100 : Math.round((haveRequired.length / required.length) * 100);

  return {
    matchPercentage,
    requiredCount: required.length,
    haveCount: haveRequired.length,
    usedIngredients: [...haveRequired, ...optional.filter(has)].map((i) => displayName(i.name)),
    missingIngredients: missing.map((i) => displayName(i.name)),
    missingOptional: optional.filter((i) => !has(i)).map((i) => displayName(i.name)),
    // True when at least one non-staple ingredient matched (stops "salt only" matches).
    hasRealMatch: ingredients.some((i) => has(i) && !STAPLES.includes(i.name)),
  };
}

/**
 * Finds local recipes (seed + community) for a list of ingredient names.
 * options: { maxTime, minMatch, category, staples, limit }
 */
function matchLocalRecipes(ingredientNames, options = {}) {
  const { maxTime = null, minMatch = 0, category = null, staples = [], limit = 30 } = options;

  const available = new Set(ingredientNames.map(canonical));
  for (const s of staples) if (STAPLES.includes(s)) available.add(canonical(s));

  // 1. Candidate recipes, filtered by category and preparation time in SQL.
  const where = ["r.source IN ('seed', 'user')"];
  const params = [];
  if (category) { where.push('r.category = ?'); params.push(category); }
  if (maxTime) { where.push('r.prep_time_min <= ?'); params.push(maxTime); }
  const recipes = db.prepare(`
    SELECT r.*, u.name AS author_name FROM recipes r LEFT JOIN users u ON u.id = r.author_id
    WHERE ${where.join(' AND ')}
  `).all(...params);
  if (recipes.length === 0) return [];

  // 2. All their ingredients in one query, grouped by recipe id.
  const ids = recipes.map((r) => r.id);
  const rows = db.prepare(`
    SELECT ri.recipe_id, i.name, ri.is_optional
    FROM recipe_ingredients ri JOIN ingredients i ON i.id = ri.ingredient_id
    WHERE ri.recipe_id IN (${ids.map(() => '?').join(',')})
  `).all(...ids);
  const byRecipe = new Map(ids.map((id) => [id, []]));
  for (const row of rows) byRecipe.get(row.recipe_id).push(row);

  // 3. Score, filter, sort, take the top results.
  return recipes
    .map((r) => ({ ...toSummary(r), ...scoreRecipe(byRecipe.get(r.id), available) }))
    .filter((r) => r.hasRealMatch && r.matchPercentage >= minMatch)
    .sort((a, b) => b.matchPercentage - a.matchPercentage || (a.prepTime ?? 9999) - (b.prepTime ?? 9999))
    .slice(0, limit)
    .map(({ hasRealMatch, ...rest }) => rest);
}

module.exports = { scoreRecipe, matchLocalRecipes };
