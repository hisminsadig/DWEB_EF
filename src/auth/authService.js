import { api, clearStoredSession, getCachedSession, getToken, storeSession } from '../api/apiService'

export async function authenticate(email, password) {
  const result = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
  storeSession(result.token, result.user)
  return result.user
}

export async function authenticateWithGoogle(credential, invitationToken = '') {
  const result = await api('/auth/google', { method: 'POST', body: JSON.stringify({ credential, invitationToken }) })
  storeSession(result.token, result.user)
  return result.user
}

export function getSession() { return getToken() ? getCachedSession() : null }

export async function validateSession() {
  if (!getToken()) return null
  try {
    const result = await api('/auth/session')
    return result.user
  } catch {
    clearStoredSession()
    return null
  }
}

export async function closeSession() {
  try { await api('/auth/logout', { method: 'POST' }) } finally { clearStoredSession() }
}

export async function changeOwnPassword(password) {
  const result = await api('/auth/password', { method: 'POST', body: JSON.stringify({ password }) })
  storeSession(getToken(), result.user)
  return result.user
}

export async function getUsers() { return api('/users') }
export async function getGoogleRegistrationStatus() { return api('/auth/google-registration') }
export async function createUser(input) { return api('/users', { method: 'POST', body: JSON.stringify(input) }) }
export async function updateUser(id, input) { return api(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(input) }) }
export async function toggleUserStatus(id) { return api(`/users/${id}/status`, { method: 'PATCH' }) }
export async function resetUserPassword(id, password) { return api(`/users/${id}/password`, { method: 'PATCH', body: JSON.stringify({ password }) }) }
export async function deleteUser(id) { return api(`/users/${id}`, { method: 'DELETE' }) }
export async function getInvitations() { return api('/invitations') }
export async function createInvitation(input) { return api('/invitations', { method: 'POST', body: JSON.stringify(input) }) }
export async function updateInvitation(id, input) { return api(`/invitations/${id}`, { method: 'PATCH', body: JSON.stringify(input) }) }
export async function revokeInvitation(id) { return api(`/invitations/${id}`, { method: 'DELETE' }) }
export async function deleteInvitation(id) { return api(`/invitations/${id}?permanent=1`, { method: 'DELETE' }) }

export const roleLabels = { admin: 'Administrador', doctor: 'Médico', astronaut: 'Tripulante' }
