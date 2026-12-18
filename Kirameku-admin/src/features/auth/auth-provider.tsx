import { useCallback, useLayoutEffect, useState, type ReactNode } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { configureSession } from "@/lib/api"
import { loadSession, saveSession, type Session } from "./session"
import { AuthContext } from "./use-auth"

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(loadSession)
  const [expired, setExpired] = useState(false)
  const client = useQueryClient()

  const end = useCallback(
    (timedOut: boolean) => {
      configureSession()
      client.clear()
      saveSession(null)
      setExpired(timedOut)
      setSession(null)
    },
    [client]
  )

  useLayoutEffect(() => {
    configureSession(session?.accessToken, () => end(true))
    if (!session) return
    let timeout: number
    const checkExpiry = () => {
      window.clearTimeout(timeout)
      const remaining = session.expiresAt - Date.now()
      if (remaining <= 0) end(true)
      else
        timeout = window.setTimeout(
          checkExpiry,
          Math.min(remaining, 2_147_483_647)
        )
    }
    checkExpiry()
    window.addEventListener("focus", checkExpiry)
    return () => {
      window.removeEventListener("focus", checkExpiry)
      window.clearTimeout(timeout)
    }
  }, [session, end])

  function login(next: Session, remember: boolean) {
    client.clear()
    saveSession(next, remember)
    configureSession(next.accessToken, () => end(true))
    setExpired(false)
    setSession(next)
  }

  return (
    <AuthContext.Provider
      value={{ session, login, logout: () => end(false), expired }}
    >
      {children}
    </AuthContext.Provider>
  )
}
