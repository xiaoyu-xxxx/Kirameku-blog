export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

let session: { token: string; onUnauthorized: () => void } | undefined

export function configureSession(token?: string, onUnauthorized?: () => void) {
  session = token && onUnauthorized ? { token, onUnauthorized } : undefined
}

export function apiPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value))
  }
  return query.size ? `${path}?${query}` : path
}

type RequestOptions = {
  method?: string
  body?: unknown
  signal?: AbortSignal
  public?: boolean
}

export async function api<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const active = options.public ? undefined : session
  const headers = new Headers({ Accept: "application/json" })
  if (active) headers.set("Authorization", `Bearer ${active.token}`)
  const multipart = options.body instanceof FormData
  if (options.body !== undefined && !multipart)
    headers.set("Content-Type", "application/json")
  const response = await fetch(path, {
    method: options.method,
    headers,
    signal: options.signal,
    body: multipart ? (options.body as FormData) : JSON.stringify(options.body),
  })
  if (response.status === 401 && active && active === session)
    active.onUnauthorized()
  if (response.status === 204) return undefined as T

  const payload: unknown = await response.json().catch(() => undefined)
  const envelope =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : undefined
  if (
    !response.ok ||
    (typeof envelope?.code === "number" && envelope.code !== 0)
  ) {
    const detail = envelope?.detail ?? envelope?.message
    const fallback =
      response.status === 403
        ? "当前账号没有访问权限"
        : `请求失败（${response.status}）`
    throw new ApiError(
      response.status,
      typeof detail === "string" ? detail : fallback
    )
  }
  if (payload === undefined)
    throw new ApiError(response.status, "服务返回了无效的数据")
  return payload as T
}

export function errorText(error: unknown) {
  if (error instanceof ApiError) return error.message
  if (error instanceof TypeError) return "无法连接服务，请检查网络后重试。"
  return error instanceof Error ? error.message : "操作失败，请重试。"
}
