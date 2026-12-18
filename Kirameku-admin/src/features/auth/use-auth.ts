import { createContext, useContext } from "react"
import type { Session } from "./session"

export const AuthContext = createContext<{
  session: Session | null
  login: (session: Session, remember: boolean) => void
  logout: () => void
  expired: boolean
} | null>(null)

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error("Missing authentication provider")
  return value
}
