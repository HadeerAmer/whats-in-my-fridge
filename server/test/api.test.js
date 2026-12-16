// End-to-end API test. Starts the real server on a temporary database and exercises every route.
// Run with:  npm test   (from the server folder; needs internet for the TheMealDB part)
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert/strict');

const SERVER_DIR = path.join(__dirname, '..');
const TMP_DB = path.join(os.tmpdir(), `fridge-test-${Date.now()}.db`);
const ONLINE_PORT = 5055;
const OFFLINE_PORT = 5056;

let passed = 0;
const failures = [];

function startServer(port, extraEnv = {}) {
  const child = spawn(process.execPath, ['index.js'], {
    cwd: SERVER_DIR,
    env: { ...process.env, PORT: String(port), DB_PATH: TMP_DB, JWT_SECRET: 'test-secret', ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stderr.on('data', () => {}); // TheMealDB warnings are expected in the offline test
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('server did not start')), 15000);
    child.stdout.on('data', (d) => {
      if (String(d).includes('API server running')) { clearTimeout(timer); resolve(child); }
    });
    child.on('exit', (code) => reject(new Error(`server exited with ${code}`)));
  });
}

function client(port) {
  return async function request(method, url, { body, token } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`http://localhost:${port}/api${url}`, { method, headers, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, body: json, raw: text };
  };
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failures.push(name);
    console.log(`  ✗ ${name}\n      ${err.message.split('\n').join('\n      ')}`);
  }
}

(async () => {
  // Fresh database: seeding happens automatically because it is empty.
  const online = await startServer(ONLINE_PORT);
  const api = client(ONLINE_PORT);
  let alice; let bob; let aliceTomatoId; let recipeId; let communityId; let mealdbRecipeId;

  console.log('\nHealth & auth');
  await test('GET /health reports ok and 33 recipes (32 seed + 1 demo community)', async () => {
    const r = await api('GET', '/health');
    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'ok');
    assert.equal(r.body.recipes, 33);
  });
  await test('register validates every field (400 + fields)', async () => {
    const r = await api('POST', '/auth/register', { body: { name: 'A', email: 'bad', password: 'short', confirmPassword: 'x' } });
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(r.body.fields).sort(), ['confirmPassword', 'email', 'name', 'password']);
  });
  await test('password without a number is rejected', async () => {
    const r = await api('POST', '/auth/register', { body: { name: 'Alice', email: 'a@x.com', password: 'abcdefgh', confirmPassword: 'abcdefgh' } });
    assert.equal(r.status, 400);
    assert.ok(r.body.fields.password);
  });
  await test('register creates the user, returns a token and never the hash', async () => {
    const r = await api('POST', '/auth/register', { body: { name: 'Alice Cook', email: 'Alice@Example.com', password: 'secret123', confirmPassword: 'secret123' } });
    assert.equal(r.status, 201);
    assert.ok(r.body.token);
    assert.equal(r.body.user.email, 'alice@example.com');
    assert.ok(!r.raw.includes('password_hash') && !r.raw.includes('$2'));
    alice = r.body.token;
  });
  await test('duplicate email -> 409 with fields.email', async () => {
    const r = await api('POST', '/auth/register', { body: { name: 'Alice 2', email: 'alice@example.com', password: 'secret123', confirmPassword: 'secret123' } });
    assert.equal(r.status, 409);
    assert.equal(r.body.fields.email, 'Email already used.');
  });
  await test('wrong password -> 401 "Email or password is incorrect."', async () => {
    const r = await api('POST', '/auth/login', { body: { email: 'alice@example.com', password: 'wrongpass1' } });
    assert.equal(r.status, 401);
    assert.equal(r.body.error, 'Email or password is incorrect.');
  });
  await test('login with missing fields -> 400', async () => {
    const r = await api('POST', '/auth/login', { body: { email: '', password: '' } });
    assert.equal(r.status, 400);
    assert.ok(r.body.fields.email && r.body.fields.password);
  });
  await test('login works (case-insensitive email) and /auth/me returns the user', async () => {
    const r = await api('POST', '/auth/login', { body: { email: 'ALICE@example.com', password: 'secret123' } });
    assert.equal(r.status, 200);
    const me = await api('GET', '/auth/me', { token: r.body.token });
    assert.equal(me.status, 200);
    assert.equal(me.body.user.name, 'Alice Cook');
  });
  await test('/auth/me without or with a bad token -> 401', async () => {
    assert.equal((await api('GET', '/auth/me')).status, 401);
    assert.equal((await api('GET', '/auth/me', { token: 'nope' })).status, 401);
  });
  await test('demo account can log in', async () => {
    const r = await api('POST', '/auth/login', { body: { email: 'demo@fridge.app', password: 'Demo1234' } });
    assert.equal(r.status, 200);
  });
  bob = (await api('POST', '/auth/register', { body: { name: 'Bob Baker', email: 'bob@example.com', password: 'bobpass99', confirmPassword: 'bobpass99' } })).body.token;

  console.log('\nIngredients & pantry');
  await test('GET /ingredients?q=tom suggests tomato first', async () => {
    const r = await api('GET', '/ingredients?q=tom');
    assert.equal(r.status, 200);
    assert.equal(r.body.ingredients[0].name, 'tomato');
  });
  await test('pantry requires login', async () => {
    assert.equal((await api('GET', '/pantry')).status, 401);
  });
  await test('pantry validation: quantity, unit, past expiry, empty name', async () => {
    const r = await api('POST', '/pantry', { token: alice, body: { ingredient: '', quantity: 0, unit: 'bucket', expiryDate: '2000-01-01' } });
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(r.body.fields).sort(), ['expiryDate', 'ingredient', 'quantity', 'unit']);
  });
  await test('add tomato to the fridge', async () => {
    const future = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const r = await api('POST', '/pantry', { token: alice, body: { ingredient: 'Tomato', quantity: 4, unit: 'piece', expiryDate: future } });
    assert.equal(r.status, 201);
    assert.equal(r.body.item.name, 'tomato');
    aliceTomatoId = r.body.item.id;
  });
  await test('duplicate ingredient ("Tomatoes") -> 409', async () => {
    const r = await api('POST', '/pantry', { token: alice, body: { ingredient: 'Tomatoes', quantity: 1, unit: 'kg' } });
    assert.equal(r.status, 409);
    assert.ok(r.body.fields.ingredient);
  });
  await test('new unknown ingredient is created in lowercase', async () => {
    const r = await api('POST', '/pantry', { token: alice, body: { ingredient: 'Dragon Fruit', quantity: 1, unit: 'piece' } });
    assert.equal(r.status, 201);
    assert.equal(r.body.item.name, 'dragon fruit');
  });
  await test('users only see their own pantry; other users get 403 on delete', async () => {
    const bobList = await api('GET', '/pantry', { token: bob });
    assert.equal(bobList.body.items.length, 0);
    const r = await api('DELETE', `/pantry/${aliceTomatoId}`, { token: bob });
    assert.equal(r.status, 403);
  });
  await test('delete missing pantry item -> 404', async () => {
    assert.equal((await api('DELETE', '/pantry/99999', { token: alice })).status, 404);
  });
  for (const [name, unit, qty] of [['chicken', 'g', 500], ['rice', 'kg', 1], ['onion', 'piece', 2]]) {
    await api('POST', '/pantry', { token: alice, body: { ingredient: name, quantity: qty, unit } });
  }

  console.log('\nMatching algorithm');
  const STAPLES = ['salt', 'black pepper', 'olive oil', 'vegetable oil', 'sugar'];
  await test('match: sorted by % then prep time, max 30 local results, correct maths', async () => {
    const r = await api('POST', '/match', { body: { ingredients: ['Chicken', 'Rice', 'Tomatoes', 'Onions'], staples: STAPLES, includeExternal: false } });
    assert.equal(r.status, 200);
    const { local } = r.body;
    assert.ok(local.length > 0 && local.length <= 30);
    for (let i = 1; i < local.length; i++) {
      const a = local[i - 1]; const b = local[i];
      assert.ok(a.matchPercentage > b.matchPercentage || (a.matchPercentage === b.matchPercentage && a.prepTime <= b.prepTime), `bad order at ${i}`);
    }
    const friedRice = local.find((x) => x.title === 'Chicken Fried Rice');
    // required: rice chicken egg onion carrot peas garlic soy-sauce vegetable-oil = 9; have rice chicken onion oil = 4
    assert.equal(friedRice.matchPercentage, 44);
    assert.deepEqual(friedRice.missingIngredients.sort(), ['Carrot', 'Egg', 'Garlic', 'Peas', 'Soy sauce']);
    assert.equal(r.body.externalStatus, null);
    assert.equal(r.body.externalNote, 'disabled');
  });
  await test('match: optional ingredients do not count against the user', async () => {
    // French Omelette: required egg, butter, salt, black pepper; optional cheese, parsley
    const r = await api('POST', '/match', { body: { ingredients: ['egg', 'butter'], staples: ['salt', 'black pepper'] } });
    const omelette = r.body.local.find((x) => x.title === 'French Omelette');
    assert.equal(omelette.matchPercentage, 100);
    assert.deepEqual(omelette.missingIngredients, []);
  });
  await test('match: staples only help when ticked', async () => {
    const r = await api('POST', '/match', { body: { ingredients: ['egg', 'butter'], staples: [] } });
    assert.equal(r.body.local.find((x) => x.title === 'French Omelette').matchPercentage, 50);
  });
  await test('match: maxTime, category and minMatch filters are respected', async () => {
    const r = await api('POST', '/match', { body: { ingredients: ['chicken', 'rice', 'onion', 'garlic'], maxTime: 30, category: 'Chicken', minMatch: 30, staples: STAPLES } });
    assert.ok(r.body.local.length > 0);
    for (const x of r.body.local) {
      assert.ok(x.prepTime <= 30); assert.equal(x.category, 'Chicken'); assert.ok(x.matchPercentage >= 30);
    }
  });
  await test('match: logged-in user with no ingredients uses their fridge', async () => {
    const r = await api('POST', '/match', { token: alice, body: { ingredients: [] } });
    assert.equal(r.status, 200);
    assert.equal(r.body.usedPantry, true);
    assert.ok(r.body.ingredients.includes('tomato') && r.body.ingredients.includes('chicken'));
  });
  await test('match: guest with no ingredients -> 400', async () => {
    const r = await api('POST', '/match', { body: { ingredients: [] } });
    assert.equal(r.status, 400);
    assert.ok(r.body.fields.ingredients);
  });

  console.log('\nRecipes');
  await test('browse returns paginated local recipes', async () => {
    const r = await api('GET', '/recipes?limit=12&page=1');
    assert.equal(r.body.total, 33);
    assert.equal(r.body.recipes.length, 12);
    assert.equal(r.body.totalPages, 3);
  });
  await test('browse search matches ingredients, category and time filters', async () => {
    const s = await api('GET', '/recipes?search=chickpeas');
    assert.ok(s.body.recipes.some((x) => x.title === 'Classic Hummus'));
    const c = await api('GET', '/recipes?category=Pasta&maxTime=25');
    assert.ok(c.body.recipes.length > 0);
    assert.ok(c.body.recipes.every((x) => x.category === 'Pasta' && x.prepTime <= 25));
  });
  await test('recipe details include ingredients, steps and per-user fridge info', async () => {
    const list = await api('GET', '/recipes?search=chicken fried rice');
    recipeId = list.body.recipes[0].id;
    const r = await api('GET', `/recipes/${recipeId}`, { token: alice });
    assert.equal(r.status, 200);
    assert.ok(r.body.recipe.steps.length >= 5);
    assert.ok(r.body.recipe.ingredients.find((i) => i.name === 'chicken').inFridge);
    assert.ok(r.body.recipe.missingIngredients.includes('Egg'));
    assert.ok(r.body.recipe.ingredients.some((i) => i.isOptional));
  });
  await test('unknown recipe -> 404', async () => {
    assert.equal((await api('GET', '/recipes/99999')).status, 404);
    assert.equal((await api('GET', '/recipes/abc')).status, 404);
  });

  console.log('\nShopping list');
  let shopId;
  await test('add one item, duplicates -> 409', async () => {
    const r = await api('POST', '/shopping', { token: alice, body: { ingredient: 'Eggs' } });
    assert.equal(r.status, 201);
    shopId = r.body.items.find((i) => i.name === 'egg').id;
    const dup = await api('POST', '/shopping', { token: alice, body: { ingredient: 'egg' } });
    assert.equal(dup.status, 409);
  });
  await test('add missing ingredients of a recipe (skips ones already listed)', async () => {
    const r = await api('POST', '/shopping', { token: alice, body: { recipeId } });
    assert.equal(r.status, 201);
    assert.ok(r.body.added.includes('Carrot'));
    assert.ok(r.body.skipped.includes('Egg'));
    assert.ok(!r.body.items.some((i) => i.name === 'chicken'), 'chicken is in the fridge so not added');
  });
  await test('add a list of ingredients', async () => {
    const r = await api('POST', '/shopping', { token: alice, body: { ingredients: ['milk', 'Carrot'] } });
    assert.deepEqual(r.body.added, ['Milk']);
    assert.deepEqual(r.body.skipped, ['Carrot']);
  });
  await test('mark bought / not bought, other user -> 403', async () => {
    const r = await api('PATCH', `/shopping/${shopId}`, { token: alice, body: { isBought: true } });
    assert.equal(r.status, 200);
    assert.equal(r.body.item.isBought, true);
    assert.equal((await api('PATCH', `/shopping/${shopId}`, { token: bob, body: { isBought: false } })).status, 403);
    assert.equal((await api('PATCH', `/shopping/${shopId}`, { token: alice, body: { isBought: 'yes' } })).status, 400);
  });
  await test('clear bought items and delete an item', async () => {
    const cleared = await api('DELETE', '/shopping?bought=true', { token: alice });
    assert.equal(cleared.body.removed, 1);
    const list = await api('GET', '/shopping', { token: alice });
    const del = await api('DELETE', `/shopping/${list.body.items[0].id}`, { token: alice });
    assert.equal(del.status, 200);
  });

  console.log('\nSaved recipes');
  await test('save, no duplicates, list, unsave', async () => {
    assert.equal((await api('POST', '/saved', { token: alice, body: { recipeId } })).status, 201);
    assert.equal((await api('POST', '/saved', { token: alice, body: { recipeId } })).status, 409);
    const list = await api('GET', '/saved', { token: alice });
    assert.equal(list.body.recipes.length, 1);
    assert.equal((await api('DELETE', `/saved/${recipeId}`, { token: alice })).status, 200);
    assert.equal((await api('DELETE', `/saved/${recipeId}`, { token: alice })).status, 404);
    assert.equal((await api('POST', '/saved', { token: alice, body: { recipeId: 99999 } })).status, 404);
    assert.equal((await api('GET', '/saved')).status, 401);
  });

  console.log('\nCommunity');
  const goodRecipe = {
    title: 'Lemon Garlic Chickpeas', description: 'Quick snack.', category: 'Vegetarian', prepTime: 15, difficulty: 'Easy', servings: 2,
    ingredients: [{ name: 'chickpeas', quantity: 1, unit: 'can' }, { name: 'Lemon', quantity: 1, unit: 'piece' }, { name: 'parsley', quantity: '', unit: '', isOptional: true }],
    instructions: 'Drain the chickpeas.\nFry with garlic and lemon for 5 minutes.', imageUrl: 'https://example.com/chickpeas.jpg',
  };
  await test('share validation returns field errors', async () => {
    const r = await api('POST', '/community', { token: alice, body: { title: 'ab', category: 'X', prepTime: 0, difficulty: 'Easy', servings: 21, ingredients: [{ name: 'egg' }], instructions: 'short', imageUrl: 'ftp://x' } });
    assert.equal(r.status, 400);
    for (const f of ['title', 'category', 'prepTime', 'servings', 'ingredients', 'instructions', 'imageUrl']) assert.ok(r.body.fields[f], `missing ${f}`);
  });
  await test('share requires login', async () => {
    assert.equal((await api('POST', '/community', { body: goodRecipe })).status, 401);
  });
  await test('share a recipe (source=user, author set, optional flag kept)', async () => {
    const r = await api('POST', '/community', { token: alice, body: goodRecipe });
    assert.equal(r.status, 201);
    assert.equal(r.body.recipe.source, 'user');
    assert.equal(r.body.recipe.authorName, 'Alice Cook');
    assert.ok(r.body.recipe.ingredients.find((i) => i.name === 'parsley').isOptional);
    communityId = r.body.recipe.id;
  });
  await test('community lists: all and mine', async () => {
    const all = await api('GET', '/community');
    assert.ok(all.body.recipes.length >= 2);
    const mine = await api('GET', '/community?mine=true', { token: alice });
    assert.deepEqual(mine.body.recipes.map((x) => x.id), [communityId]);
    assert.equal((await api('GET', '/community?mine=true')).status, 401);
  });
  await test('only the author can edit (403 for others)', async () => {
    assert.equal((await api('PUT', `/community/${communityId}`, { token: bob, body: goodRecipe })).status, 403);
    const r = await api('PUT', `/community/${communityId}`, { token: alice, body: { ...goodRecipe, title: 'Crispy Lemon Chickpeas', servings: 3 } });
    assert.equal(r.status, 200);
    assert.equal(r.body.recipe.title, 'Crispy Lemon Chickpeas');
  });
  await test('seed recipes cannot be edited through the community API', async () => {
    assert.equal((await api('PUT', `/community/${recipeId}`, { token: alice, body: goodRecipe })).status, 404);
  });
  await test('community recipes take part in matching', async () => {
    const r = await api('POST', '/match', { body: { ingredients: ['chickpeas', 'lemon'] } });
    assert.ok(r.body.local.some((x) => x.id === communityId && x.matchPercentage === 100));
  });
  await test('only the author can delete (403 for others)', async () => {
    assert.equal((await api('DELETE', `/community/${communityId}`, { token: bob })).status, 403);
    assert.equal((await api('DELETE', `/community/${communityId}`, { token: alice })).status, 200);
    assert.equal((await api('GET', `/recipes/${communityId}`)).status, 404);
  });

  console.log('\nContact');
  await test('contact validation (email, message length)', async () => {
    const r = await api('POST', '/contact', { body: { name: '', email: 'x', subject: '', message: 'short' } });
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(r.body.fields).sort(), ['email', 'message', 'name', 'subject']);
    const long = await api('POST', '/contact', { body: { name: 'A', email: 'a@b.co', subject: 'S', message: 'x'.repeat(1001) } });
    assert.equal(long.status, 400);
  });
  await test('contact message is stored', async () => {
    const r = await api('POST', '/contact', { body: { name: 'Alice', email: 'alice@example.com', subject: 'Hello', message: 'Lovely app, thank you!' } });
    assert.equal(r.status, 201);
    assert.ok(r.body.id > 0);
  });

  console.log('\nErrors');
  await test('invalid JSON -> 400, unknown route -> 404 JSON', async () => {
    const bad = await api('POST', '/contact', { body: '{bad json' });
    assert.equal(bad.status, 400);
    assert.ok(bad.body.error);
    const nf = await api('GET', '/does-not-exist');
    assert.equal(nf.status, 404);
    assert.ok(nf.body.error);
  });

  console.log('\nTheMealDB (online)');
  let externalId;
  await test('external search by ingredient returns normalised recipes', async () => {
    const r = await api('GET', '/external/search?ingredient=chicken');
    assert.equal(r.status, 200);
    assert.ok(['ok', 'cached'].includes(r.body.externalStatus), r.body.externalStatus);
    assert.ok(r.body.recipes.length > 0);
    const first = r.body.recipes[0];
    assert.equal(first.source, 'mealdb');
    assert.ok(first.externalId && first.title && first.imageUrl);
    externalId = first.externalId;
  });
  await test('second identical search is served from the 24h cache', async () => {
    const r = await api('GET', '/external/search?ingredient=chicken');
    assert.equal(r.body.externalStatus, 'cached');
  });
  await test('multi-ingredient search merges and de-duplicates by meal id', async () => {
    const r = await api('GET', '/external/search?ingredient=chicken,rice,potato');
    const ids = r.body.recipes.map((x) => x.externalId);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(r.body.recipes.some((x) => x.matchedIngredients.length >= 2), 'expected an overlap');
  });
  await test('opening an external recipe stores it with source=mealdb and maps ingredients', async () => {
    const r = await api('GET', `/recipes/mealdb-${externalId}`);
    assert.equal(r.status, 200);
    assert.equal(r.body.recipe.source, 'mealdb');
    assert.equal(r.body.recipe.externalId, externalId);
    assert.ok(r.body.recipe.ingredients.length > 0 && r.body.recipe.steps.length > 0);
    mealdbRecipeId = r.body.recipe.id;
    const again = await api('GET', `/recipes/mealdb-${externalId}`);
    assert.equal(again.body.recipe.id, mealdbRecipeId, 'stored only once');
  });
  await test('external recipes can be saved', async () => {
    assert.equal((await api('POST', '/saved', { token: alice, body: { recipeId: mealdbRecipeId } })).status, 201);
  });
  await test('match calls TheMealDB when fewer than 10 strong local matches', async () => {
    const r = await api('POST', '/match', { body: { ingredients: ['salmon', 'potato'], includeExternal: true } });
    assert.ok(['ok', 'cached'].includes(r.body.externalStatus));
    assert.ok(r.body.external.length > 0);
    assert.ok(r.body.local.length >= 0);
  });
  await test('match does not call TheMealDB when there are 10+ strong local matches', async () => {
    const many = ['egg', 'onion', 'garlic', 'tomato', 'potato', 'butter', 'flour', 'milk', 'chicken', 'rice', 'pasta', 'cheese', 'parsley', 'bell pepper', 'cumin', 'paprika', 'lemon', 'soy sauce', 'ginger', 'spring onion', 'canned tomatoes', 'chickpeas', 'parmesan', 'cream', 'baking powder', 'honey'];
    const r = await api('POST', '/match', { body: { ingredients: many, staples: STAPLES, includeExternal: true } });
    assert.equal(r.body.externalNote, 'enough_local');
    assert.equal(r.body.external.length, 0);
  });
  online.kill();

  console.log('\nTheMealDB (offline fallback — API URL points at a closed port)');
  const offline = await startServer(OFFLINE_PORT, { MEALDB_BASE_URL: 'http://127.0.0.1:9/' });
  const off = client(OFFLINE_PORT);
  const Database = require('better-sqlite3');
  const db = new Database(TMP_DB);
  await test('stale cache (older than 24h) is still used when the API is down -> "cached"', async () => {
    db.prepare("UPDATE api_cache SET fetched_at = ? WHERE query_key = 'filter:chicken'").run(Date.now() - 25 * 3600 * 1000);
    const r = await off('GET', '/external/search?ingredient=chicken');
    assert.equal(r.status, 200);
    assert.equal(r.body.externalStatus, 'cached');
    assert.ok(r.body.recipes.length > 0);
  });
  await test('no cache + API down -> empty list, externalStatus "unavailable", no crash', async () => {
    const r = await off('GET', '/external/search?ingredient=zucchini');
    assert.equal(r.status, 200);
    assert.equal(r.body.externalStatus, 'unavailable');
    assert.deepEqual(r.body.recipes, []);
  });
  await test('matching still returns local recipes while TheMealDB is offline', async () => {
    const r = await off('POST', '/match', { body: { ingredients: ['zucchini', 'eggplant'], includeExternal: true } });
    assert.equal(r.status, 200);
    assert.equal(r.body.externalStatus, 'unavailable');
    assert.ok(r.body.local.some((x) => x.title === 'Ratatouille'));
  });
  await test('previously opened external recipe still opens offline (stored locally)', async () => {
    const r = await off('GET', `/recipes/mealdb-${externalId}`);
    assert.equal(r.status, 200);
    assert.equal(r.body.recipe.id, mealdbRecipeId);
  });
  await test('never-opened external recipe offline -> friendly 503', async () => {
    const r = await off('GET', '/recipes/mealdb-52772');
    assert.equal(r.status, 503);
    assert.match(r.body.error, /offline/i);
  });
  db.close();
  offline.kill();

  for (const f of [TMP_DB, `${TMP_DB}-wal`, `${TMP_DB}-shm`]) { try { fs.unlinkSync(f); } catch { /* ignore */ } }
  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) { console.log('Failed:', failures); process.exit(1); }
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
