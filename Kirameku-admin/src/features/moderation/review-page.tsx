import { Fragment, useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { Check, X, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  StatusFilter,
  RecordStatus,
  DeleteButton,
} from "@/components/admin/records"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { Loading, NoResults, Page, RequestError } from "@/components/admin/page"
import { PageNavigation } from "@/components/admin/page-navigation"
import { ApiError, api, apiPath } from "@/lib/api"

type Entry = {
  id: number
  post_id?: number
  chatter_id?: number
  status: string
  content: string
  ip?: string
  created_at: string
  likes?: number
  github_user?: { login: string } | null
  replies?: Entry[]
}
const states: Record<string, string> = {
  pending: "待审核",
  approved: "已通过",
  rejected: "已拒绝",
}
const size = 20

function replyCount(entry: Entry): number {
  return (
    entry.replies?.reduce((total, reply) => total + 1 + replyCount(reply), 0) ??
    0
  )
}

export function ReviewPage({
  resource,
}: {
  resource: "comments" | "messages" | "chatter-comments"
}) {
  const chatter = resource === "chatter-comments"
  const comments = resource !== "messages"
  const title = chatter ? "说说评论" : comments ? "评论管理" : "留言管理"
  const endpoint = chatter ? "/api/chatters/comments" : `/api/${resource}`
  const [params, setParams] = useSearchParams()
  const filter = params.get("status") ?? ""
  const status = Object.hasOwn(states, filter) ? filter : ""
  const requested = Number(params.get("page"))
  const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1
  const [expanded, setExpanded] = useState<number[]>([])
  const [selected, setSelected] = useState<Entry | null>(null)
  const client = useQueryClient()

  const query = useQuery({
    queryKey: [resource, { status, page }],
    queryFn: async ({ signal }) => {
      const [items, count] = await Promise.all([
        api<Entry[]>(apiPath(`${endpoint}/admin`, { page, size, status }), {
          signal,
        }),
        chatter
          ? Promise.resolve(undefined)
          : api<{ count: number }>(
              apiPath(`${endpoint}/admin/count`, { status }),
              {
                signal,
              }
            ).catch((error: unknown) => {
              if (
                comments &&
                error instanceof ApiError &&
                [404, 405].includes(error.status)
              )
                return undefined
              throw error
            }),
      ])
      return { items, count: count?.count }
    },
  })
  const last =
    query.data?.count === undefined
      ? undefined
      : Math.max(1, Math.ceil(query.data.count / size))
  useEffect(() => {
    if (last !== undefined && page > last)
      setParams({ status, page: String(last) }, { replace: true })
  }, [last, page, setParams, status])

  function changePage(next: number, nextStatus = status) {
    setExpanded([])
    setParams({
      page: String(next),
      ...(chatter && { tab: "comments" }),
      ...(nextStatus && { status: nextStatus }),
    })
  }

  const update = useMutation({
    mutationFn: ({ id, status: next }: { id: number; status: string }) =>
      api(`${endpoint}/${id}/status`, {
        method: "PUT",
        body: { status: next },
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: [resource] }),
  })
  const remove = useMutation({
    mutationFn: (id: number) => api(`${endpoint}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setSelected(null)
      void client.invalidateQueries({ queryKey: ["dashboard"] })
      return client.invalidateQueries({ queryKey: [resource] })
    },
  })

  function actions(entry: Entry) {
    const busy = update.isPending || remove.isPending
    return (
      <div className="row-actions">
        {entry.status !== "approved" && (
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => update.mutate({ id: entry.id, status: "approved" })}
          >
            <Check data-icon="inline-start" />
            通过
          </Button>
        )}
        {entry.status !== "rejected" && (
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => update.mutate({ id: entry.id, status: "rejected" })}
          >
            <X data-icon="inline-start" />
            拒绝
          </Button>
        )}
        <DeleteButton
          disabled={busy}
          onClick={() => {
            remove.reset()
            setSelected(entry)
          }}
        />
      </div>
    )
  }

  function reply(entry: Entry) {
    return (
      <li key={entry.id} className="grid gap-1 border-l pl-3">
        <div className="flex flex-wrap items-center gap-2">
          <span>{entry.github_user?.login || "访客"}</span>
          <span className="text-xs text-muted-foreground">
            {entry.created_at?.replace("T", " ").slice(0, 19)}
          </span>
          <RecordStatus value={entry.status}>
            {states[entry.status] ?? entry.status}
          </RecordStatus>
        </div>
        <p className="break-words whitespace-pre-wrap">{entry.content}</p>
        <div>{actions(entry)}</div>
        {!!entry.replies?.length && (
          <ul className="grid gap-2">{entry.replies.map(reply)}</ul>
        )}
      </li>
    )
  }

  return (
    <Page title={title}>
      <StatusFilter
        label="审核状态"
        options={states}
        value={status}
        onChange={(value) => changePage(1, value)}
      />
      {update.isError && <RequestError error={update.error} />}
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          {!query.data.items.length ? (
            <NoResults title="本页暂无记录" />
          ) : (
            <Table className="records review-table">
              <TableHeader>
                <TableRow>
                  {["用户 / 来源", "内容", "状态", "时间 / IP", "操作"].map(
                    (label) => (
                      <TableHead key={label}>{label}</TableHead>
                    )
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((entry) => {
                  const open = expanded.includes(entry.id)
                  const replies = replyCount(entry)
                  return (
                    <Fragment key={entry.id}>
                      <TableRow className="record-line" data-expanded={open}>
                        <TableCell className="review-user">
                          <span className="font-medium">
                            {entry.github_user?.login || "访客"}
                          </span>
                          <small>
                            #{entry.id} ·{" "}
                            {comments
                              ? chatter
                                ? "说说 #" + (entry.chatter_id ?? "—")
                                : "文章 #" + (entry.post_id ?? "—")
                              : (entry.likes ?? 0) + " 赞"}
                          </small>
                        </TableCell>
                        <TableCell className="record-main">
                          <div className="max-h-40 overflow-auto wrap-anywhere whitespace-pre-wrap">
                            {entry.content}
                          </div>
                          {replies > 0 && (
                            <Button
                              size="xs"
                              variant="link"
                              aria-expanded={open}
                              onClick={() =>
                                setExpanded((current) =>
                                  open
                                    ? current.filter((id) => id !== entry.id)
                                    : [...current, entry.id]
                                )
                              }
                            >
                              <ChevronDown
                                data-icon="inline-start"
                                className={open ? "rotate-180" : undefined}
                              />
                              {open ? "收起" : `展开 ${replies} 条`}
                            </Button>
                          )}
                        </TableCell>
                        <TableCell className="record-state">
                          <RecordStatus value={entry.status}>
                            {states[entry.status] ?? entry.status}
                          </RecordStatus>
                        </TableCell>
                        <TableCell className="record-time">
                          <time dateTime={entry.created_at}>
                            {entry.created_at?.replace("T", " ").slice(0, 19)}
                          </time>
                          <small>{entry.ip || "—"}</small>
                        </TableCell>
                        <TableCell className="record-buttons">
                          {actions(entry)}
                        </TableCell>
                      </TableRow>
                      {open && !!entry.replies?.length && (
                        <TableRow className="record-details">
                          <TableCell colSpan={5}>
                            <ul className="grid gap-2 whitespace-normal">
                              {entry.replies.map(reply)}
                            </ul>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  )
                })}
              </TableBody>
            </Table>
          )}
          <PageNavigation
            page={page}
            size={size}
            total={query.data.count}
            hasMore={query.data.items.length === size}
            onChange={changePage}
          />
        </>
      )}
      <ConfirmAction
        open={!!selected}
        onClose={() => setSelected(null)}
        action={() => {
          if (selected) remove.mutate(selected.id)
        }}
        title={comments ? "删除评论" : "删除留言"}
        pending={remove.isPending}
        error={remove.error}
      >
        确认删除记录 #{selected?.id}？此操作无法撤销。
      </ConfirmAction>
    </Page>
  )
}
