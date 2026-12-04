const API_URL = import.meta.env.VITE_API_URL || '/api'
const TOKEN_KEY = 'wallkihealth-api-token-v1'
const SESSION_KEY = 'wallkihealth-api-session-v1'
const LEGACY_TOKEN_KEY = 'astrovital-api-token-v1'
const LEGACY_SESSION_KEY = 'astrovital-api-session-v1'

export function getToken() { return localStorage.getItem(TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY) }
export function getCachedSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || localStorage.getItem(LEGACY_SESSION_KEY)) } catch { return null }
}

export function storeSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(SESSION_KEY, JSON.stringify(user))
  localStorage.removeItem(LEGACY_TOKEN_KEY)
  localStorage.removeItem(LEGACY_SESSION_KEY)
}

export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(SESSION_KEY)
  localStorage.removeItem(LEGACY_TOKEN_KEY)
  localStorage.removeItem(LEGACY_SESSION_KEY)
}

export async function api(path, options = {}) {
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let response
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers })
  } catch {
    throw new Error('No se pudo conectar con el servidor Flask. Comprueba que esté iniciado en el puerto 5000.')
  }
  if (response.status === 204) return null
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación.')
  return data
}

export const recordsApi = {
  list: () => api('/records'),
  save: record => api('/records', { method: 'POST', body: JSON.stringify(record) }),
  update: (id, record) => api(`/records/${id}`, { method: 'PATCH', body: JSON.stringify(record) }),
  remove: id => api(`/records/${id}`, { method: 'DELETE' }),
}

export const guidanceApi = {
  list: () => api('/guidance'),
  markRead: id => api(`/guidance/${id}/read`, { method: 'PATCH' }),
  chat: (message, crewId = '', language = 'es') => api('/guidance/chat', { method: 'POST', body: JSON.stringify({ message, crewId, language }) }),
}

export const institutionApi = {
  getPublic: () => api('/public/institution'),
  get: () => api('/institution'),
  save: institution => api('/institution', { method: 'PUT', body: JSON.stringify(institution) }),
}

export const medicalCareApi = {
  list: () => api('/medical-care'),
  create: entry => api('/medical-care', { method: 'POST', body: JSON.stringify(entry) }),
}

export const crewApi = {
  list: () => api('/crew'),
  create: member => api('/crew', { method: 'POST', body: JSON.stringify(member) }),
  update: (id, member) => api(`/crew/${id}`, { method: 'PATCH', body: JSON.stringify(member) }),
  remove: id => api(`/crew/${id}`, { method: 'DELETE' }),
}

export async function migrateLocalData(userId) {
  const marker = `wallkihealth-sqlite-migrated-v1:${userId}`
  if (localStorage.getItem(marker)) return
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) || fallback } catch { return fallback }
  }
  await api('/migrate', {
    method: 'POST',
    body: JSON.stringify({
      users: read('wallkihealth-users-v1', read('astrovital-users-v1', [])),
      records: read('wallkihealth-records-v1', read('astrovital-records-v1', [])),
      institution: read('wallkihealth-institution-v1', read('astrovital-institution-v1', null)),
      medicalCare: read('wallkihealth-medical-care-v1', read('astrovital-medical-care-v1', [])),
    }),
  })
  localStorage.setItem(marker, new Date().toISOString())
}
