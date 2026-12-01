const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const db = require('./db');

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

// ---- routes ----

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/notes', (_req, res) => {
  const notes = db
    .prepare(`SELECT ${SELECT_COLS} FROM notes ORDER BY id DESC`)
    .all();
  res.json(notes);
});

app.get('/api/notes/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id' });

  const note = db
    .prepare(`SELECT ${SELECT_COLS} FROM notes WHERE id = ?`)
    .get(id);
  if (!note) return res.status(404).json({ error: 'Note not found' });
  res.json(note);
});

app.post('/api/notes', (req, res) => {
  const v = validateNote(req.body);
  if (v.error) return res.status(400).json({ error: v.error });

  const info = db
    .prepare('INSERT INTO notes (title, content) VALUES (?, ?)')
    .run(v.title, v.content);

  const note = db
    .prepare(`SELECT ${SELECT_COLS} FROM notes WHERE id = ?`)
    .get(info.lastInsertRowid);
  res.status(201).json(note);
});

app.put('/api/notes/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id' });

  const exists = db.prepare('SELECT id FROM notes WHERE id = ?').get(id);
  if (!exists) return res.status(404).json({ error: 'Note not found' });

  const v = validateNote(req.body);
  if (v.error) return res.status(400).json({ error: v.error });

  db.prepare(
    "UPDATE notes SET title = ?, content = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(v.title, v.content, id);

  const note = db
    .prepare(`SELECT ${SELECT_COLS} FROM notes WHERE id = ?`)
    .get(id);
  res.json(note);
});

app.delete('/api/notes/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id' });

  const info = db.prepare('DELETE FROM notes WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Note not found' });
  res.status(204).end();
});

// 404 for unknown /api paths (must stay above static serving)
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Serve the built Vue app if client/dist exists (production / single-service mode).
// No catch-all route here on purpose — the app has no Vue Router, so only `/` is a
// client route. If you add vue-router later, add a SPA fallback after this block.
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  console.log(`Serving client from ${clientDist}`);
} else {
  console.log('No client/dist found — API-only mode (run `npm run build` to enable UI)');
}

// central error handler (incl. malformed JSON)
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`SFMS listening on http://localhost:${PORT}`);
});