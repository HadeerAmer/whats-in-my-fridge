// Front-end validation. The same rules are checked again on the server (server/utils/validation.js).
// Each function returns { field: message }. An empty object means valid.

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INGREDIENT_RE = /^[a-zA-Z][a-zA-Z\s'-]*$/;

export function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function validateRegister(v) {
  const e = {};
  const name = v.name.trim();
  if (name.length < 2 || name.length > 50) e.name = 'Name must be 2–50 characters.';
  if (!v.email.trim()) e.email = 'Email is required.';
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'Please enter a valid email address.';
  if (v.password.length < 8 || !/[A-Za-z]/.test(v.password) || !/\d/.test(v.password)) {
    e.password = 'Password must be at least 8 characters and include a letter and a number.';
  }
  if (!v.confirmPassword) e.confirmPassword = 'Please confirm your password.';
  else if (v.confirmPassword !== v.password) e.confirmPassword = 'Passwords do not match.';
  return e;
}

export function validateLogin(v) {
  const e = {};
  if (!v.email.trim()) e.email = 'Email is required.';
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'Please enter a valid email address.';
  if (!v.password) e.password = 'Password is required.';
  return e;
}

export function validatePantryItem(v, existingNames = []) {
  const e = {};
  const name = v.ingredient.trim();
  if (!name) e.ingredient = 'Ingredient is required.';
  else if (name.length > 40 || !INGREDIENT_RE.test(name)) e.ingredient = 'Use letters only (max 40 characters).';
  else if (existingNames.includes(name.toLowerCase())) e.ingredient = 'This ingredient is already in your fridge.';
  const q = Number(v.quantity);
  if (v.quantity === '' || !Number.isFinite(q) || q <= 0) e.quantity = 'Quantity must be a number greater than zero.';
  if (!v.unit) e.unit = 'Please choose a unit.';
  if (v.expiryDate && v.expiryDate < todayISO()) e.expiryDate = 'Expiry date cannot be in the past.';
  return e;
}

export function validateRecipe(v) {
  const e = {};
  const title = v.title.trim();
  if (title.length < 3 || title.length > 100) e.title = 'Title must be 3–100 characters.';
  if (v.description.trim().length > 500) e.description = 'Description must be at most 500 characters.';
  if (!v.category) e.category = 'Please choose a category.';
  const prep = Number(v.prepTime);
  if (v.prepTime === '' || !Number.isInteger(prep) || prep < 1 || prep > 600) e.prepTime = 'Preparation time must be 1–600 minutes.';
  if (!v.difficulty) e.difficulty = 'Please choose a difficulty.';
  const servings = Number(v.servings);
  if (v.servings === '' || !Number.isInteger(servings) || servings < 1 || servings > 20) e.servings = 'Servings must be 1–20.';

  const filled = v.ingredients.filter((r) => r.name.trim());
  if (filled.length < 2) {
    e.ingredients = 'Add at least two ingredients.';
  } else {
    const seen = new Set();
    for (const r of filled) {
      const n = r.name.trim().toLowerCase();
      if (n.length > 40 || !INGREDIENT_RE.test(n)) { e.ingredients = `"${r.name}" is not a valid ingredient name (letters only).`; break; }
      if (seen.has(n)) { e.ingredients = `"${r.name}" is listed twice.`; break; }
      seen.add(n);
      if (r.quantity !== '' && !(Number(r.quantity) > 0)) { e.ingredients = `Quantity for "${r.name}" must be greater than zero.`; break; }
    }
  }
  if (v.instructions.trim().length < 20) e.instructions = 'Instructions must be at least 20 characters.';
  if (!/^https?:\/\/\S+$/i.test(v.imageUrl.trim())) e.imageUrl = 'Image URL must start with http:// or https://';
  return e;
}

export function validateContact(v) {
  const e = {};
  if (!v.name.trim()) e.name = 'Name is required.';
  if (!v.email.trim()) e.email = 'Email is required.';
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'Please enter a valid email address.';
  if (!v.subject.trim()) e.subject = 'Subject is required.';
  const len = v.message.trim().length;
  if (!len) e.message = 'Message is required.';
  else if (len < 10 || len > 1000) e.message = 'Message must be 10–1000 characters.';
  return e;
}
