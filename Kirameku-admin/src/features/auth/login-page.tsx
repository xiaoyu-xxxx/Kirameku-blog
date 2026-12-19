import { useEffect, useRef, useState, type FormEvent } from "react"
import { Navigate, useLocation } from "react-router"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { api, errorText } from "@/lib/api"
import { parseExpiry } from "./session"
import { useAuth } from "./use-auth"

function createCode() {
  const alphabet = "2346789ABCDEFGHJKLMNPQRTUVWXYZ"
  return Array.from(
    crypto.getRandomValues(new Uint8Array(5)),
    (value) => alphabet[value % alphabet.length]
  ).join("")
}

export default function LoginPage() {
  const auth = useAuth()
  const location = useLocation()
  const intended = (location.state as { from?: string } | null)?.from
  const destination =
    intended?.startsWith("/") &&
    !intended.startsWith("//") &&
    !intended.startsWith("/login")
      ? intended
      : "/dashboard/index"
  const [code, setCode] = useState(createCode)
  const [verification, setVerification] = useState("")
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const busy = useRef(false)

  useEffect(() => {
    const context = canvas.current?.getContext("2d")
    if (!context) return
    const style = getComputedStyle(document.documentElement)
    context.clearRect(0, 0, 120, 36)
    context.fillStyle = style.getPropertyValue("--muted").trim()
    context.fillRect(0, 0, 120, 36)
    context.fillStyle = style.getPropertyValue("--foreground").trim()
    context.font = "600 18px monospace"
    for (const [index, character] of [...code].entries()) {
      context.save()
      context.translate(10 + index * 21, 25)
      context.rotate(index % 2 ? -0.12 : 0.12)
      context.fillText(character, 0, 0)
      context.restore()
    }
  }, [code])

  function refreshCode() {
    setCode(createCode())
    setVerification("")
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    const data = new FormData(event.currentTarget)
    const username = String(data.get("username") ?? "").trim()
    if (!username) {
      setError("请输入用户名。")
      return
    }
    if (verification.trim().toUpperCase() !== code) {
      setError("图形验证码不正确。")
      return
    }
    setError("")
    busy.current = true
    setPending(true)
    try {
      const { data: result } = await api<{
        data: { accessToken: string; expires: string }
      }>("/api/auth/login", {
        method: "POST",
        public: true,
        body: { username, password: data.get("password") },
      })
      const expiresAt = parseExpiry(result.expires)
      if (
        !result.accessToken ||
        !Number.isFinite(expiresAt) ||
        expiresAt <= Date.now()
      ) {
        throw new Error("服务返回的会话已失效，请重试。")
      }
      auth.login({ accessToken: result.accessToken, expiresAt }, remember)
    } catch (cause) {
      setError(errorText(cause))
      refreshCode()
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  if (auth.session) return <Navigate to={destination} replace />

  return (
    <main className="login-page grid min-h-svh place-items-center px-4 py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>登录 Kirameku 管理端</h1>
          </CardTitle>
          <CardDescription>使用管理账号登录</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit}>
            <FieldGroup>
              {(error || auth.expired) && (
                <Alert variant="destructive">
                  <AlertDescription>
                    {error || "登录已过期，请重新登录。"}
                  </AlertDescription>
                </Alert>
              )}
              <Field>
                <FieldLabel htmlFor="username">用户名</FieldLabel>
                <Input
                  id="username"
                  name="username"
                  autoComplete="username"
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">密码</FieldLabel>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="verification">图形验证码</FieldLabel>
                <div className="flex items-center gap-2">
                  <Input
                    id="verification"
                    value={verification}
                    onChange={(event) => setVerification(event.target.value)}
                    autoComplete="off"
                    maxLength={5}
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={refreshCode}
                    aria-label={`验证码 ${code.split("").join(" ")}，点击更换`}
                  >
                    <canvas
                      ref={canvas}
                      width={120}
                      height={36}
                      className="h-full w-auto"
                      aria-hidden
                    />
                  </Button>
                </div>
              </Field>
              <Field orientation="horizontal">
                <Checkbox
                  id="remember"
                  checked={remember}
                  onCheckedChange={setRemember}
                />
                <FieldLabel htmlFor="remember">记住登录</FieldLabel>
              </Field>
              <Button type="submit" disabled={pending}>
                {pending && <Spinner data-icon="inline-start" />}登录
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
