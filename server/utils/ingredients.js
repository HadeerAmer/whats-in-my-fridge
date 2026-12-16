// Helpers for turning free-text ingredient names into rows of the `ingredients` table.
const db = require('../db');

// Basic staples the user can tick as "I always have these".
const STAPLES = ['salt', 'black pepper', 'olive oil', 'vegetable oil', 'sugar'];

// Common synonyms (mostly from TheMealDB) mapped onto our own ingredient names.
const ALIASES = {
  pepper: 'black pepper',
  oil: 'olive oil',
  'extra virgin olive oil': 'olive oil',
  'sunflower oil': 'vegetable oil',
  'chicken breast': 'chicken',
  'chicken breasts': 'chicken',
  'chicken thighs': 'chicken',
  'chicken legs': 'chicken',
  'chicken wings': 'chicken',
  'whole chicken': 'chicken',
  'beef mince': 'minced beef',
  'ground beef': 'minced beef',
  'minced meat': 'minced beef',
  'beef brisket': 'beef',
  'stewing beef': 'beef',
  'beef fillet': 'beef',
  'sirloin steak': 'beef',
  'plain flour': 'flour',
  'all purpose flour': 'flour',
  'self-raising flour': 'flour',
  'caster sugar': 'sugar',
  'granulated sugar': 'sugar',
  'dark brown sugar': 'brown sugar',
  'light brown soft sugar': 'brown sugar',
  'free-range eggs': 'egg',
  'egg yolks': 'egg',
  'egg white': 'egg',
  'garlic clove': 'garlic',
  'garlic cloves': 'garlic',
  'red onion': 'onion',
  'red onions': 'onion',
  'white onion': 'onion',
  'shallots': 'onion',
  'spring onions': 'spring onion',
  'scallions': 'spring onion',
  'tomato puree': 'tomato paste',
  'chopped tomatoes': 'canned tomatoes',
  'tinned tomatos': 'canned tomatoes',
  'plum tomatoes': 'tomato',
  'cherry tomatoes': 'tomato',
  prawns: 'shrimp',
  'king prawns': 'shrimp',
  'red pepper': 'bell pepper',
  'green pepper': 'bell pepper',
  'yellow pepper': 'bell pepper',
  'red chilli': 'chili pepper',
  'green chilli': 'chili pepper',
  chilli: 'chili pepper',
  'chilli powder': 'chili powder',
  'basmati rice': 'rice',
  'long grain rice': 'rice',
  'jasmine rice': 'rice',
  'parmesan cheese': 'parmesan',
  'parmigiano-reggiano': 'parmesan',
  'cheddar cheese': 'cheese',
  'double cream': 'cream',
  'heavy cream': 'cream',
  'single cream': 'cream',
  'greek yogurt': 'yogurt',
  'natural yoghurt': 'yogurt',
  yoghurt: 'yogurt',
  cilantro: 'coriander',
  'coriander leaves': 'coriander',
  'fresh basil': 'basil',
  aubergine: 'eggplant',
  courgettes: 'zucchini',
  courgette: 'zucchini',
  'chicken stock cube': 'chicken stock',
  'vegetable stock cube': 'vegetable stock',
  'beef stock cube': 'beef stock',
  'soy sauce': 'soy sauce',
  'dark soy sauce': 'soy sauce',
  'white wine vinegar': 'vinegar',
  'red wine vinegar': 'vinegar',
  'rice vinegar': 'vinegar',
  'cider vinegar': 'vinegar',
  'dijon mustard': 'mustard',
  'english mustard': 'mustard',
  'corn flour': 'cornstarch',
  cornflour: 'cornstarch',
  'lemon juice': 'lemon',
  'lime juice': 'lime',
  'unsalted butter': 'butter',
  'salted butter': 'butter',
  'thai green curry paste': 'curry paste',
  'red curry paste': 'curry paste',
  'green curry paste': 'curry paste',
  'salmon fillets': 'salmon',
  'smoked paprika': 'paprika',
  'ground cumin': 'cumin',
  'cumin seeds': 'cumin',
  'ground cinnamon': 'cinnamon',
  'cinnamon stick': 'cinnamon',
  'kidney beans': 'kidney beans',
  'bay leaves': 'bay leaf',
  'rolled oats': 'oats',
};

// Lowercase, trim and collapse spaces: "  Cherry   Tomatoes " -> "cherry tomatoes"
function normalizeName(name) {
  return String(name || '').toLowerCase().trim().replace(/\s+/g, ' ');
}

// Very small singulariser so "tomatoes" == "tomato" and "eggs" == "egg".
function singular(word) {
  if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 4 && word.endsWith('oes')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

// The key used when comparing two ingredient names.
function canonical(name) {
  let n = normalizeName(name);
  if (ALIASES[n]) n = ALIASES[n];
  return n.split(' ').map(singular).join(' ');
}

const allIngredientsStmt = db.prepare('SELECT id, name, category FROM ingredients');
const insertIngredientStmt = db.prepare('INSERT INTO ingredients (name, category) VALUES (?, ?)');

// Finds an ingredient by name/alias/plural form. Returns the row or undefined.
function findIngredient(name) {
  const key = canonical(name);
  if (!key) return undefined;
  return allIngredientsStmt.all().find((row) => canonical(row.name) === key);
}

// Finds an ingredient, creating it (lowercase, category 'Other') when it does not exist yet.
function findOrCreateIngredient(name, category = 'Other') {
  const existing = findIngredient(name);
  if (existing) return existing;
  let clean = normalizeName(name);
  if (ALIASES[clean]) clean = ALIASES[clean];
  const info = insertIngredientStmt.run(clean, category);
  return { id: Number(info.lastInsertRowid), name: clean, category };
}

// "black pepper" -> "Black pepper" (for display)
function displayName(name) {
  const n = String(name || '');
  return n.charAt(0).toUpperCase() + n.slice(1);
}

module.exports = {
  STAPLES,
  normalizeName,
  canonical,
  findIngredient,
  findOrCreateIngredient,
  displayName,
};
