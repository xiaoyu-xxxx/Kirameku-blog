import { useEffect, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { Loading, NoResults, Page, RequestError } from "@/components/admin/page"
import { PageNavigation } from "@/components/admin/page-navigation"
import { api, apiPath } from "@/lib/api"

type User = {
  id: number
  login: string
  github_id: number
  avatar: string
  bio: string
  created_at: string
  is_banned: boolean
  banned_at: string | null
  ban_reason: string
  comment_count: number
  message_count: number
}
type Activity = {
  id: number
  content: string
  status: string
  created_at: string
}
type Detail = User & {
  recent_comments: Activity[]
  recent_messages: Activity[]
}
const endpoint = "/api/github-users/admin"
const size = 20

export default function GithubUsersPage() {
  const [params, setParams] = useSearchParams()
  const text = params.get("q") ?? ""
  const filter = params.get("banned") ?? ""
  const pageValue = Number(params.get("page"))
  const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1
  const [detailId, setDetailId] = useState<number | null>(null)
  const [action, setAction] = useState<User | null>(null)
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ["github-users", { text, filter, page }],
    queryFn: ({ signal }) =>
      api<{ items: User[]; total: number }>(
        apiPath(endpoint, {
          q: text,
          is_banned:
            filter === "yes" ? true : filter === "no" ? false : undefined,
          page,
          size,
        }),
        { signal }
      ),
  })
  const detail = useQuery({
    queryKey: ["github-users", "detail", detailId],
    queryFn: ({ signal }) => api<Detail>(`${endpoint}/${detailId}`, { signal }),
    enabled: detailId !== null,
  })
  const last = query.data && Math.max(1, Math.ceil(query.data.total / size))
  useEffect(() => {
    if (last !== undefined && page > last)
      setParams(
        { q: text, banned: filter, page: String(last) },
        { replace: true }
      )
  }, [last, page, setParams, text, filter])
  const update = useMutation({
    mutationFn: ({ user, reason }: { user: User; reason: string }) =>
      api(`${endpoint}/${user.id}/${user.is_banned ? "unban" : "ban"}`, {
        method: "PUT",
        ...(user.is_banned ? {} : { body: { reason } }),
      }),
    onSuccess: () => {
      setAction(null)
      return client.invalidateQueries({ queryKey: ["github-users"] })
    },
  })

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setParams({ q: String(form.get("q") ?? "").trim(), banned: filter })
  }

  return (
    <Page title="前台用户">
      <form
        key={text}
        className="flex flex-wrap items-center gap-2"
        onSubmit={submitSearch}
      >
        <Input
          className="w-48"
          aria-label="搜索 GitHub 用户"
          placeholder="GitHub 用户名"
          name="q"
          defaultValue={text}
        />
        <Button type="submit" variant="outline">
          搜索
        </Button>
        <NativeSelect
          aria-label="禁用状态"
          value={filter}
          onChange={(event) =>
            setParams({ q: text, banned: event.target.value })
          }
        >
          <NativeSelectOption value="">全部用户</NativeSelectOption>
          <NativeSelectOption value="no">正常</NativeSelectOption>
          <NativeSelectOption value="yes">已禁用</NativeSelectOption>
        </NativeSelect>
      </form>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          {query.data.items.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {["用户", "状态", "评论", "留言", "注册时间", "操作"].map(
                    (label) => (
                      <TableHead key={label}>{label}</TableHead>
                    )
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      {user.login}
                      <p className="text-xs text-muted-foreground">
                        #{user.github_id}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={user.is_banned ? "destructive" : "secondary"}
                      >
                        {user.is_banned ? "已禁用" : "正常"}
                      </Badge>
                    </TableCell>
                    <TableCell>{user.comment_count}</TableCell>
                    <TableCell>{user.message_count}</TableCell>
                    <TableCell>
                      {user.created_at?.replace("T", " ").slice(0, 19)}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDetailId(user.id)}
                      >
                        详情
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          update.reset()
                          setAction(user)
                        }}
                      >
                        {user.is_banned ? "解禁" : "禁用"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <NoResults title="没有符合条件的用户" />
          )}
          <PageNavigation
            page={page}
            size={size}
            total={query.data.total}
            onChange={(next) =>
              setParams({ q: text, banned: filter, page: String(next) })
            }
          />
        </>
      )}
      <Dialog
        open={detailId !== null}
        onOpenChange={(open) => {
          if (!open) setDetailId(null)
        }}
      >
        <DialogContent className="max-h-[85svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>用户详情</DialogTitle>
            <DialogDescription>{detail.data?.login}</DialogDescription>
          </DialogHeader>
          {detail.isPending ? (
            <Loading />
          ) : detail.isError ? (
            <RequestError
              error={detail.error}
              retry={() => void detail.refetch()}
            />
          ) : (
            <div className="grid gap-3 text-sm">
              {!!detail.data.bio && <p>{detail.data.bio}</p>}
              {detail.data.is_banned && (
                <p>禁用原因 · {detail.data.ban_reason || "未填写"}</p>
              )}
              {[
                { label: "近期评论", entries: detail.data.recent_comments },
                { label: "近期留言", entries: detail.data.recent_messages },
              ].map((group) => (
                <section key={group.label} className="grid gap-2">
                  <h2 className="font-semibold">{group.label}</h2>
                  {group.entries.length ? (
                    <ul className="grid gap-2">
                      {group.entries.map((entry) => (
                        <li
                          className="border-b pb-2 break-words whitespace-pre-wrap"
                          key={entry.id}
                        >
                          {entry.content}
                          <p className="text-xs text-muted-foreground">
                            {entry.created_at?.replace("T", " ").slice(0, 19)} ·{" "}
                            {entry.status}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground">暂无记录</p>
                  )}
                </section>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!action}
        onOpenChange={(open) => {
          if (!open && !update.isPending) setAction(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action?.is_banned ? "解禁用户" : "禁用用户"}
            </DialogTitle>
            <DialogDescription>{action?.login}</DialogDescription>
          </DialogHeader>
          {action && (
            <form
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault()
                if (!update.isPending)
                  update.mutate({
                    user: action,
                    reason: String(
                      new FormData(event.currentTarget).get("reason") ?? ""
                    ).trim(),
                  })
              }}
            >
              {!action.is_banned && (
                <Field>
                  <FieldLabel htmlFor="ban-reason">原因</FieldLabel>
                  <Textarea id="ban-reason" name="reason" />
                </Field>
              )}
              {update.isError && <RequestError error={update.error} />}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={update.isPending}
                  onClick={() => setAction(null)}
                >
                  取消
                </Button>
                <Button
                  type="submit"
                  disabled={update.isPending}
                  variant={action.is_banned ? "default" : "destructive"}
                >
                  确认{action.is_banned ? "解禁" : "禁用"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Page>
  )
}
