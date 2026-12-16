// Resets the database and fills it with ~110 ingredients, 32 recipes and a demo account.
// Usage:  npm run seed      (WARNING: deletes all existing data in fridge.db)
require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const db = require('./db');
const ingredientGroups = require('./data/ingredients.json');
const recipes = require('./data/recipes.json');

const DEMO_USER = { name: 'Demo User', email: 'demo@fridge.app', password: 'Demo1234' };

// A sample community recipe so the Community page is not empty on a fresh install.
const DEMO_COMMUNITY_RECIPE = {
  title: 'Tomato & Egg Stir-Fry',
  description: 'My go-to student dinner: soft scrambled eggs in a sweet and tangy tomato sauce.',
  category: 'Vegetarian', prepTime: 15, difficulty: 'Easy', servings: 2,
  image: 'https://www.themealdb.com/images/media/meals/rwvw8q1765660071.jpg',
  ingredients: [['egg', 4, 'piece'], ['tomato', 3, 'piece'], ['spring onion', 2, 'piece'], ['sugar', 1, 'tsp'], ['soy sauce', 1, 'tsp'], ['vegetable oil', 2, 'tbsp'], ['rice', 200, 'g', true]],
  steps: ['Beat the eggs with a pinch of salt.', 'Scramble the eggs softly in 1 tablespoon of oil, then remove them from the pan.', 'Fry the tomato wedges in the rest of the oil until they release their juice.', 'Add the sugar and soy sauce, then return the eggs and stir gently.', 'Top with spring onion and serve over rice.'],
};

function seed() {
  const ingredientIds = new Map();
  const insertIngredient = db.prepare('INSERT INTO ingredients (name, category) VALUES (?, ?)');
  const insertRecipe = db.prepare(`
    INSERT INTO recipes (title, description, instructions, prep_time_min, difficulty, category, servings, image_url, source, author_id)
    VALUES (@title, @description, @instructions, @prepTime, @difficulty, @category, @servings, @image, @source, @authorId)
  `);
  const insertRecipeIngredient = db.prepare(`
    INSERT INTO recipe_ingredients (recipe_id, ingredient_id, quantity, unit, is_optional) VALUES (?, ?, ?, ?, ?)
  `);

  function addRecipe(r, source, authorId) {
    const info = insertRecipe.run({
      title: r.title,
      description: r.description,
      instructions: r.steps.join('\n'),
      prepTime: r.prepTime,
      difficulty: r.difficulty,
      category: r.category,
      servings: r.servings,
      image: r.image,
      source,
      authorId,
    });
    for (const [name, qty, unit, optional] of r.ingredients) {
      const id = ingredientIds.get(name);
      if (!id) throw new Error(`Recipe "${r.title}" uses unknown ingredient "${name}"`);
      insertRecipeIngredient.run(info.lastInsertRowid, id, qty, unit, optional ? 1 : 0);
    }
  }

  const run = db.transaction(() => {
    // Wipe everything (children first) and reset AUTOINCREMENT counters.
    for (const table of ['saved_recipes', 'recipe_ingredients', 'shopping_list', 'pantry_items', 'recipes', 'ingredients', 'users', 'api_cache', 'contact_messages']) {
      db.prepare(`DELETE FROM ${table}`).run();
    }
    db.prepare('DELETE FROM sqlite_sequence').run();

    for (const [category, names] of Object.entries(ingredientGroups)) {
      for (const name of names) {
        const info = insertIngredient.run(name.toLowerCase(), category);
        ingredientIds.set(name, Number(info.lastInsertRowid));
      }
    }

    for (const r of recipes) addRecipe(r, 'seed', null);

    // Demo account with a few fridge items, so the app can be tried immediately.
    const hash = bcrypt.hashSync(DEMO_USER.password, 10);
    const user = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(DEMO_USER.name, DEMO_USER.email, hash);
    const userId = Number(user.lastInsertRowid);
    const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
    const pantry = [['chicken', 500, 'g', inDays(3)], ['rice', 1, 'kg', null], ['tomato', 4, 'piece', inDays(5)], ['onion', 3, 'piece', null], ['egg', 6, 'piece', inDays(10)], ['garlic', 1, 'piece', null]];
    const insertPantry = db.prepare('INSERT INTO pantry_items (user_id, ingredient_id, quantity, unit, expiry_date) VALUES (?, ?, ?, ?, ?)');
    for (const [name, qty, unit, expiry] of pantry) insertPantry.run(userId, ingredientIds.get(name), qty, unit, expiry);

    addRecipe(DEMO_COMMUNITY_RECIPE, 'user', userId);
  });

  run();
  const count = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
  return { ingredients: count('ingredients'), recipes: count("recipes WHERE source = 'seed'"), users: count('users') };
}

module.exports = { seed, DEMO_USER };

if (require.main === module) {
  const result = seed();
  console.log(`Seeded ${result.ingredients} ingredients, ${result.recipes} recipes and the demo account (${DEMO_USER.email} / ${DEMO_USER.password}).`);
}
