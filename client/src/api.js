const BASE = '/api'

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  })

  if (res.status === 204) return null

  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }

  if (!res.ok) {
    const msg = (data && data.error) || `Request failed (${res.status})`
    throw new Error(msg)
  }

  return data
}

export const listNotes = () => request('/notes')
export const getNote = (id) => request(`/notes/${id}`)
export const createNote = (note) =>
  request('/notes', { method: 'POST', body: JSON.stringify(note) })
export const updateNote = (id, note) =>
  request(`/notes/${id}`, { method: 'PUT', body: JSON.stringify(note) })
export const deleteNote = (id) =>
  request(`/notes/${id}`, { method: 'DELETE' })