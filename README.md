# SFMS — Simple File Management System

A minimal full-stack notes manager with CRUD (create, read, update, delete).

**Live demo:** [<https://sfms-l0oj.onrender.com/>](https://sfms-l0oj.onrender.com/)
**Repository:** [<https://github.com/yapmk/SFMS.git>](https://github.com/yapmk/SFMS.git)

## Tech Stack

- **Frontend:** Vue 3 + Vite (Composition API, `<script setup>`)
- **Backend:** Node.js + Express (REST API)
- **Database:** SQLite (via Turso / libSQL, hosted)
- **Deployment:** Render (single web service serving API + built frontend)

## Features

- Create a note with title and content
- List all notes (newest first, responsive card grid)
- Edit an existing note (form toggles into edit mode with Cancel)
- Delete a note with a confirmation prompt
- Input validation (required title, length limits)
- Loading, empty, and error states in the UI
- Responsive layout (single column under 480px)

## Architecture

Single-service deployment: Express serves both `/api/*` and the built Vue app
from `client/dist`. The database is Turso (hosted libSQL, SQLite-compatible),
so notes persist across redeploys and cold starts — Render's free tier has an
ephemeral disk, so a local SQLite file would reset on every restart.

    Browser ──► Render (Express)
                  ├── /api/*  ──► Turso (libSQL / SQLite)
                  └── /*      ──► client/dist (built Vue app)

## API

| Method | Path             | Description        |
|--------|------------------|--------------------|
| GET    | `/api/health`    | Health check       |
| GET    | `/api/notes`     | List all notes     |
| GET    | `/api/notes/:id` | Get one note       |
| POST   | `/api/notes`     | Create a note      |
| PUT    | `/api/notes/:id` | Update a note      |
| DELETE | `/api/notes/:id` | Delete a note      |

**Note shape:** `{ id, title, content, created_at, updated_at }`

## Local Setup

Prerequisites: Node.js 22+, a free [Turso](https://turso.tech) account.

1. Clone and install:
   ```bash
   git clone <YOUR_GITHUB_REPO_URL>
   cd SFMS
   npm --prefix client install
   npm --prefix server install