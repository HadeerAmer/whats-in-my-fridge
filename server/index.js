// Express API server for What's in My Fridge?
require('dotenv').config({ quiet: true }); // must run before anything reads process.env
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const db = require('./db');
const { seed } = require('./seed');
const { HttpError } = require('./utils/http');
const { CATEGORIES, UNITS, DIFFICULTIES } = require('./utils/validation');
const { STAPLES } = require('./utils/ingredients');

// First run: fill an empty database automatically.
if (db.prepare('SELECT COUNT(*) AS n FROM recipes').get().n === 0) {
  const r = seed();
  console.log(`[db] Empty database seeded with ${r.recipes} recipes and ${r.ingredients} ingredients.`);
}

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));

// Health check + shared lists used by the forms.
app.get('/api/health', (req, res) => {
  const recipes = db.prepare('SELECT COUNT(*) AS n FROM recipes').get().n;
  res.json({ status: 'ok', database: 'connected', recipes, time: new Date().toISOString() });
});
app.get('/api/meta', (req, res) => {
  res.json({ categories: CATEGORIES, units: UNITS, difficulties: DIFFICULTIES, staples: STAPLES });
});

const { ingredientsRouter, pantryRouter } = require('./routes/pantry');
app.use('/api/auth', require('./routes/auth'));
app.use('/api/ingredients', ingredientsRouter);
app.use('/api/pantry', pantryRouter);
app.use('/api/match', require('./routes/match'));
app.use('/api/shopping', require('./routes/shopping'));
app.use('/api/recipes', require('./routes/recipes'));
app.use('/api/external', require('./routes/external'));
app.use('/api/saved', require('./routes/saved'));
app.use('/api/community', require('./routes/community'));
app.use('/api/contact', require('./routes/contact'));

app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));

// Optional: serve the built React app (npm run build in client/) from the same server.
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// Central error handler: consistent { error, fields } JSON, no stack traces to the client.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json(err.fields ? { error: err.message, fields: err.fields } : { error: err.message });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON in request body.' });
  if (err.type === 'entity.too.large') return res.status(400).json({ error: 'Request body is too large.' });
  console.error('[error]', err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
});

const PORT = Number(process.env.PORT) || 5000;
app.listen(PORT, () => console.log(`API server running on http://localhost:${PORT}`));
