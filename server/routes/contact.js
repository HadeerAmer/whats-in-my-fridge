// POST /api/contact { name, email, subject, message }
const express = require('express');
const db = require('../db');
const { validateContact, str } = require('../utils/validation');
const { assertValid } = require('../utils/http');

const router = express.Router();

router.post('/', (req, res) => {
  assertValid(validateContact(req.body));
  const info = db.prepare('INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)')
    .run(str(req.body.name), str(req.body.email).toLowerCase(), str(req.body.subject), str(req.body.message));
  res.status(201).json({ message: 'Thanks for your message! We will get back to you soon.', id: Number(info.lastInsertRowid) });
});

module.exports = router;
