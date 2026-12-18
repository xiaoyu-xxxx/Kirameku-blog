const key = "kirameku-admin.session"

export type Session = { accessToken: string; expiresAt: number }
export type Profile = {
  username: string
  nickname: string
  avatar: string
  email: string
  description: string
  roles: string[]
  permissions: string[]
}

export function parseExpiry(value: string) {
  const hasTimezone = /(?:z|[+-]\d{2}:?\d{2})$/i.test(value)
  return Date.parse(hasTimezone ? value : `${value}Z`)
}

export function loadSession(): Session | null {
  for (const storage of [sessionStorage, localStorage]) {
    try {
      const value = JSON.parse(storage.getItem(key) ?? "null") as Session | null
      if (
        value &&
        typeof value.accessToken === "string" &&
        value.expiresAt > Date.now()
      )
        return value
      storage.removeItem(key)
    } catch {
      // The current in-memory session can still work if storage is unavailable.
    }
  }
  return null
}

export function saveSession(value: Session | null, remember = false) {
  for (const storage of [sessionStorage, localStorage]) {
    try {
      storage.removeItem(key)
      if (value && storage === (remember ? localStorage : sessionStorage))
        storage.setItem(key, JSON.stringify(value))
    } catch {
      // Persistent login is optional.
    }
  }
}
