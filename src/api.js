// Fetch helper that sends the login token and logs out on expired sessions

export function getToken() {
  try {
    return localStorage.getItem('token')
  } catch {
    return null
  }
}

export function clearSession() {
  try {
    localStorage.removeItem('user')
    localStorage.removeItem('token')
  } catch {
    // ignore
  }
}

export async function authFetch(url, options = {}) {
  const token = getToken()
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  })
  if (res.status === 401) {
    clearSession()
    window.location.href = '/login'
  }
  return res
}

// --- Admin area: separate token (12 h), kept only for this browser tab ---

export function getAdminToken() {
  try {
    return sessionStorage.getItem('adminToken')
  } catch {
    return null
  }
}

export function setAdminToken(token) {
  try {
    if (token) sessionStorage.setItem('adminToken', token)
    else sessionStorage.removeItem('adminToken')
  } catch {
    // ignore
  }
}

// Sends user token (if any) and admin token. Throws on errors; 401 ends the admin session.
export async function adminFetch(url, options = {}) {
  const token = getToken()
  const adminToken = getAdminToken()
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(adminToken ? { 'X-Admin-Token': adminToken } : {})
    }
  })
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) setAdminToken(null)
  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`)
    err.status = res.status
    throw err
  }
  return data
}
