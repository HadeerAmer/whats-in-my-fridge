// Small validation helpers shared by the routes. Each validator returns an object of
// field -> message. An empty object means the input is valid.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UNITS = ['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'piece', 'clove', 'slice', 'can', 'pinch', 'bunch', 'pack'];
const CATEGORIES = ['Breakfast', 'Chicken', 'Beef', 'Seafood', 'Vegetarian', 'Pasta', 'Soup', 'Salad', 'Dessert'];
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

const str = (v) => (typeof v === 'string' ? v.trim() : '');

function isValidEmail(email) {
  return EMAIL_RE.test(str(email));
}

// Today's date as YYYY-MM-DD in local time.
function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function validateRegister(body) {
  const errors = {};
  const name = str(body.name);
  if (name.length < 2 || name.length > 50) errors.name = 'Name must be 2–50 characters.';
  if (!str(body.email)) errors.email = 'Email is required.';
  else if (!isValidEmail(body.email)) errors.email = 'Please enter a valid email address.';
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Password must be at least 8 characters and include a letter and a number.';
  }
  if (body.confirmPassword !== undefined && body.confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  return errors;
}

function validateLogin(body) {
  const errors = {};
  if (!str(body.email)) errors.email = 'Email is required.';
  else if (!isValidEmail(body.email)) errors.email = 'Please enter a valid email address.';
  if (!body.password) errors.password = 'Password is required.';
  return errors;
}

function validatePantryItem(body) {
  const errors = {};
  const ingredient = str(body.ingredient);
  if (!ingredient) errors.ingredient = 'Ingredient is required.';
  else if (ingredient.length > 40 || !/^[a-zA-Z][a-zA-Z\s'-]*$/.test(ingredient)) {
    errors.ingredient = 'Use letters only (max 40 characters).';
  }
  const quantity = Number(body.quantity);
  if (body.quantity === '' || body.quantity === null || body.quantity === undefined || !Number.isFinite(quantity) || quantity <= 0) {
    errors.quantity = 'Quantity must be a number greater than zero.';
  }
  if (!UNITS.includes(body.unit)) errors.unit = 'Please choose a unit.';
  if (body.expiryDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.expiryDate) || Number.isNaN(Date.parse(body.expiryDate))) {
      errors.expiryDate = 'Please enter a valid date.';
    } else if (body.expiryDate < todayISO()) {
      errors.expiryDate = 'Expiry date cannot be in the past.';
    }
  }
  return errors;
}

function validateRecipe(body) {
  const errors = {};
  const title = str(body.title);
  if (title.length < 3 || title.length > 100) errors.title = 'Title must be 3–100 characters.';
  if (str(body.description).length > 500) errors.description = 'Description must be at most 500 characters.';
  if (!CATEGORIES.includes(body.category)) errors.category = 'Please choose a category.';
  const prep = Number(body.prepTime);
  if (!Number.isInteger(prep) || prep < 1 || prep > 600) errors.prepTime = 'Preparation time must be 1–600 minutes.';
  if (!DIFFICULTIES.includes(body.difficulty)) errors.difficulty = 'Please choose a difficulty.';
  const servings = Number(body.servings);
  if (!Number.isInteger(servings) || servings < 1 || servings > 20) errors.servings = 'Servings must be 1–20.';

  const rows = Array.isArray(body.ingredients) ? body.ingredients : [];
  const filled = rows.filter((r) => r && str(r.name));
  if (filled.length < 2) {
    errors.ingredients = 'Add at least two ingredients.';
  } else {
    const seen = new Set();
    for (const r of filled) {
      const n = str(r.name).toLowerCase();
      if (n.length > 40 || !/^[a-z][a-z\s'-]*$/.test(n)) { errors.ingredients = `"${r.name}" is not a valid ingredient name.`; break; }
      if (seen.has(n)) { errors.ingredients = `"${r.name}" is listed twice.`; break; }
      seen.add(n);
      if (r.quantity !== '' && r.quantity !== null && r.quantity !== undefined) {
        const q = Number(r.quantity);
        if (!Number.isFinite(q) || q <= 0) { errors.ingredients = `Quantity for "${r.name}" must be greater than zero.`; break; }
      }
      if (r.unit && !UNITS.includes(r.unit)) { errors.ingredients = `Unit for "${r.name}" is not valid.`; break; }
    }
  }

  if (str(body.instructions).length < 20) errors.instructions = 'Instructions must be at least 20 characters.';
  const image = str(body.imageUrl);
  if (!/^https?:\/\/\S+$/i.test(image)) errors.imageUrl = 'Image URL must start with http:// or https://';
  return errors;
}

function validateContact(body) {
  const errors = {};
  if (!str(body.name)) errors.name = 'Name is required.';
  else if (str(body.name).length > 100) errors.name = 'Name is too long.';
  if (!str(body.email)) errors.email = 'Email is required.';
  else if (!isValidEmail(body.email)) errors.email = 'Please enter a valid email address.';
  if (!str(body.subject)) errors.subject = 'Subject is required.';
  else if (str(body.subject).length > 150) errors.subject = 'Subject must be at most 150 characters.';
  const msg = str(body.message);
  if (!msg) errors.message = 'Message is required.';
  else if (msg.length < 10 || msg.length > 1000) errors.message = 'Message must be 10–1000 characters.';
  return errors;
}

module.exports = {
  UNITS,
  CATEGORIES,
  DIFFICULTIES,
  str,
  todayISO,
  isValidEmail,
  validateRegister,
  validateLogin,
  validatePantryItem,
  validateRecipe,
  validateContact,
};
