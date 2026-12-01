const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const fs = require('fs');
const express = require('express');
const cors = require('cors');
const { client, initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// ---- helpers ----
const SELECT_COLS = 'id, title, content, created_at, updated_at';

function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function validateNote(body) {
  const { title, content } = body || {};
  const t = typeof title === 'string' ? title.trim() : '';
  const c = typeof content === 'string' ? content : '';
  if (!t) return { error: 'Title is required' };
  if (t.length > 200) return { error: 'Title too long (max 200)' };
  if (c.length > 10000) return { error: 'Content too long (max 10000)' };
  return { title: t, content: c };
}

// Wrap async handlers so thrown errors reach the central error handler.
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// ---- routes ----

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/notes', wrap(async (_req, res) => {
  const result = await client.execute(
    `SELECT ${SELECT_COLS} FROM notes ORDER BY id DESC`
  );
  res.json(result.rows);
}));

app.get('/api/notes/:id', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id' });

  const result = await client.execute({
    sql: `SELECT ${SELECT_COLS} FROM notes WHERE id = ?`,
    args: [id]
  });
  const note = result.rows[0];
  if (!note) return res.status(404).json({ error: 'Note not found' });
  res.json(note);
}));

app.post('/api/notes', wrap(async (req, res) => {
  const v = validateNote(req.body);
  if (v.error) return res.status(400).json({ error: v.error });

  const result = await client.execute({
    sql: 'INSERT INTO notes (title, content) VALUES (?, ?)',
    args: [v.title, v.content]
  });
  const id = Number(result.lastInsertRowid);

  const created = await client.execute({
    sql: `SELECT ${SELECT_COLS} FROM notes WHERE id = ?`,
    args: [id]
  });
  res.status(201).json(created.rows[0]);
}));

app.put('/api/notes/:id', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id' });

  const exists = await client.execute({
    sql: 'SELECT id FROM notes WHERE id = ?',
    args: [id]
  });
  if (exists.rows.length === 0) return res.status(404).json({ error: 'Note not found' });

  const v = validateNote(req.body);
  if (v.error) return res.status(400).json({ error: v.error });

  await client.execute({
    sql: "UPDATE notes SET title = ?, content = ?, updated_at = datetime('now') WHERE id = ?",
    args: [v.title, v.content, id]
  });

  const updated = await client.execute({
    sql: `SELECT ${SELECT_COLS} FROM notes WHERE id = ?`,
    args: [id]
  });
  res.json(updated.rows[0]);
}));

app.delete('/api/notes/:id', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id' });

  const result = await client.execute({
    sql: 'DELETE FROM notes WHERE id = ?',
    args: [id]
  });
  if (result.rowsAffected === 0) return res.status(404).json({ error: 'Note not found' });
  res.status(204).end();
}));

// 404 for unknown /api paths (must sit above static + error handler)
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Serve the built Vue app if present (single-service / production mode)
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  console.log(`Serving client from ${clientDist}`);
} else {
  console.log('No client/dist found — API-only mode');
}

// central error handler (incl. malformed JSON)
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  res.status(500).json({ error: 'Internal server error' });
});

initDb()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`SFMS listening on http://localhost:${PORT}`);
    });
  })
  .catch((e) => {
    console.error('Failed to init DB:', e);
    process.exit(1);
  });