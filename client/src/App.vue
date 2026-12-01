<script setup>
import { ref, onMounted, computed } from 'vue'
import { listNotes, createNote, updateNote, deleteNote } from './api'

const notes = ref([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')

const form = ref({ title: '', content: '' })
const editingId = ref(null)

const isEditing = computed(() => editingId.value !== null)
const formTitle = computed(() => (isEditing.value ? 'Edit note' : 'New note'))

function setError(e) {
  error.value = e && e.message ? e.message : String(e)
}

async function loadNotes() {
  loading.value = true
  error.value = ''
  try {
    notes.value = await listNotes()
  } catch (e) {
    setError(e)
  } finally {
    loading.value = false
  }
}

function resetForm() {
  form.value = { title: '', content: '' }
  editingId.value = null
}

async function onSubmit() {
  error.value = ''
  const title = form.value.title.trim()
  if (!title) {
    error.value = 'Title is required'
    return
  }

  saving.value = true
  try {
    const payload = { title, content: form.value.content }
    if (isEditing.value) {
      await updateNote(editingId.value, payload)
    } else {
      await createNote(payload)
    }
    resetForm()
    await loadNotes()
  } catch (e) {
    setError(e)
  } finally {
    saving.value = false
  }
}

function startEdit(note) {
  editingId.value = note.id
  form.value = { title: note.title, content: note.content }
  error.value = ''
}

async function removeNote(note) {
  const ok = window.confirm(`Delete "${note.title}"? This cannot be undone.`)
  if (!ok) return
  error.value = ''
  try {
    await deleteNote(note.id)
    if (editingId.value === note.id) resetForm()
    await loadNotes()
  } catch (e) {
    setError(e)
  }
}

function formatDate(s) {
  if (!s) return ''
  return s.replace('T', ' ').replace('Z', ' UTC')
}

onMounted(loadNotes)
</script>

<template>
  <div class="app">
    <header class="app-header">
      <h1>SFMS</h1>
      <p class="subtitle">Simple File Management System</p>
    </header>

    <section class="card form-card">
      <h2>{{ formTitle }}</h2>

      <div v-if="error" class="banner error" role="alert">
        {{ error }}
        <button class="link" type="button" @click="error = ''">dismiss</button>
      </div>

      <form @submit.prevent="onSubmit">
        <label class="field">
          <span>Title</span>
          <input
            v-model="form.title"
            type="text"
            maxlength="200"
            placeholder="Note title"
            :disabled="saving"
          />
        </label>

        <label class="field">
          <span>Content</span>
          <textarea
            v-model="form.content"
            rows="5"
            maxlength="10000"
            placeholder="Write something..."
            :disabled="saving"
          ></textarea>
        </label>

        <div class="actions">
          <button class="btn primary" type="submit" :disabled="saving">
            {{ saving ? 'Saving…' : isEditing ? 'Save changes' : 'Create note' }}
          </button>
          <button
            v-if="isEditing"
            class="btn"
            type="button"
            :disabled="saving"
            @click="resetForm"
          >
            Cancel
          </button>
        </div>
      </form>
    </section>

    <section class="list-section">
      <div class="list-header">
        <h2>Notes</h2>
        <button class="btn small" type="button" :disabled="loading" @click="loadNotes">
          {{ loading ? 'Loading…' : 'Refresh' }}
        </button>
      </div>

      <p v-if="loading && notes.length === 0" class="muted">Loading notes…</p>
      <p v-else-if="!loading && notes.length === 0" class="muted">
        No notes yet. Create your first note above.
      </p>

      <ul v-else class="note-grid">
        <li v-for="note in notes" :key="note.id" class="card note-card">
          <h3 class="note-title">{{ note.title }}</h3>
          <p class="note-content">{{ note.content || '—' }}</p>
          <p class="note-meta">
            Created {{ formatDate(note.created_at) }}
            <span v-if="note.updated_at !== note.created_at">
              · Updated {{ formatDate(note.updated_at) }}
            </span>
          </p>
          <div class="actions">
            <button class="btn small" type="button" @click="startEdit(note)">
              Edit
            </button>
            <button class="btn small danger" type="button" @click="removeNote(note)">
              Delete
            </button>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>