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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { Loading, NoResults, Page, RequestError } from "@/components/admin/page"
import { PageNavigation } from "@/components/admin/page-navigation"
import { ReviewPage } from "@/features/moderation/review-page"
import { api, apiPath } from "@/lib/api"
import { compressImage } from "@/lib/images"

type Chatter = {
  id: number
  content: string
  images: string[]
  mood: string
  status: string
  likes: number
  comments_count: number
  created_at: string
  updated_at: string
}
const key = ["chatters"]
const endpoint = "/api/chatters"
const size = 20

function Editor({
  entry,
  close,
}: {
  entry: Chatter | null
  close: () => void
}) {
  const [images, setImages] = useState(entry?.images.join("\n") ?? "")
  const client = useQueryClient()
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files) {
        const body = new FormData()
        body.set("file", await compressImage(file, 1200, 0.85))
        const result = await api<{ url: string }>("/api/upload/image", {
          method: "POST",
          body,
        })
        setImages((current) =>
          [current.trim(), result.url].filter(Boolean).join("\n")
        )
      }
    },
  })
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const content = String(form.get("content")).trim()
      if (!content) throw new Error("请输入正文。")
      return api(entry ? `${endpoint}/${entry.id}` : endpoint, {
        method: entry ? "PUT" : "POST",
        body: {
          content,
          mood: form.get("mood"),
          status: form.get("status"),
          images: images
            .split(/\r?\n/)
            .map((image) => image.trim())
            .filter(Boolean),
        },
      })
    },
    onSuccess: () => {
      close()
      return client.invalidateQueries({ queryKey: key })
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!save.isPending && !upload.isPending)
      save.mutate(new FormData(event.currentTarget))
  }
  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="chatter-body">正文</FieldLabel>
          <Textarea
            id="chatter-body"
            name="content"
            rows={6}
            defaultValue={entry?.content}
            required
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="chatter-mood">心情</FieldLabel>
          <Input id="chatter-mood" name="mood" defaultValue={entry?.mood} />
        </Field>
        <Field>
          <FieldLabel htmlFor="chatter-images">图片 URL（每行一个）</FieldLabel>
          <Textarea
            id="chatter-images"
            value={images}
            onChange={(event) => setImages(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="chatter-upload">上传图片</FieldLabel>
          <Input
            id="chatter-upload"
            type="file"
            accept="image/*"
            multiple
            disabled={upload.isPending}
            onChange={(event) => {
              const selected = Array.from(event.target.files ?? [])
              if (selected.length) upload.mutate(selected)
              event.target.value = ""
            }}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="chatter-status">状态</FieldLabel>
          <NativeSelect
            id="chatter-status"
            name="status"
            defaultValue={entry?.status ?? "draft"}
          >
            {entry && !["draft", "published"].includes(entry.status) && (
              <NativeSelectOption value={entry.status}>
                {entry.status}
              </NativeSelectOption>
            )}
            <NativeSelectOption value="draft">草稿</NativeSelectOption>
            <NativeSelectOption value="published">已发布</NativeSelectOption>
          </NativeSelect>
        </Field>
        {(save.isError || upload.isError) && (
          <RequestError error={save.error ?? upload.error} />
        )}
        <DialogFooter>
          <Button
            variant="outline"
            type="button"
            disabled={save.isPending || upload.isPending}
            onClick={close}
          >
            取消
          </Button>
          <Button type="submit" disabled={save.isPending || upload.isPending}>
            保存
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}

function ChatterList() {
  const [params, setParams] = useSearchParams()
  const rawStatus = params.get("status")
  const status =
    rawStatus === "published" || rawStatus === "draft" ? rawStatus : ""
  const pageParam = Number(params.get("page"))
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1
  const [edit, setEdit] = useState<Chatter | "new" | null>(null)
  const [deletion, setDeletion] = useState<Chatter | null>(null)
  const query = useQuery({
    queryKey: [...key, { status, page }],
    queryFn: async ({ signal }) => {
      const [items, { count }] = await Promise.all([
        api<Chatter[]>(apiPath(`${endpoint}/admin`, { page, size, status }), {
          signal,
        }),
        api<{ count: number }>(apiPath(`${endpoint}/count`, { status }), {
          signal,
        }),
      ])
      return { items, count }
    },
  })
  const last = query.data && Math.max(1, Math.ceil(query.data.count / size))
  useEffect(() => {
    if (last !== undefined && page > last)
      setParams({ page: String(last), status }, { replace: true })
  }, [last, page, setParams, status])
  const client = useQueryClient()
  const remove = useMutation({
    mutationFn: (id: number) => api(`${endpoint}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeletion(null)
      return client.invalidateQueries({ queryKey: key })
    },
  })
  return (
    <Page
      title="说说列表"
      actions={<Button onClick={() => setEdit("new")}>新增说说</Button>}
    >
      <NativeSelect
        aria-label="说说状态"
        value={status}
        onChange={(event) => setParams({ status: event.target.value })}
      >
        <NativeSelectOption value="">全部状态</NativeSelectOption>
        <NativeSelectOption value="published">已发布</NativeSelectOption>
        <NativeSelectOption value="draft">草稿</NativeSelectOption>
      </NativeSelect>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          {!query.data.items.length ? (
            <NoResults title="暂无说说" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {[
                    "正文",
                    "心情",
                    "图片",
                    "点赞",
                    "评论",
                    "状态",
                    "更新时间",
                    "操作",
                  ].map((label) => (
                    <TableHead key={label}>{label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="max-w-md min-w-40 break-words whitespace-pre-wrap">
                      {row.content}
                    </TableCell>
                    <TableCell>{row.mood || "—"}</TableCell>
                    <TableCell>{row.images.length}</TableCell>
                    <TableCell>{row.likes}</TableCell>
                    <TableCell>{row.comments_count}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {row.status === "published"
                          ? "已发布"
                          : row.status === "draft"
                            ? "草稿"
                            : row.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {row.updated_at?.replace("T", " ").slice(0, 19)}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEdit(row)}
                      >
                        编辑
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          remove.reset()
                          setDeletion(row)
                        }}
                      >
                        删除
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <PageNavigation
            page={page}
            size={size}
            total={query.data.count}
            onChange={(next) => setParams({ page: String(next), status })}
          />
        </>
      )}
      <Dialog
        open={!!edit}
        onOpenChange={(open) => {
          if (!open) setEdit(null)
        }}
      >
        <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {edit === "new" ? "新增说说" : "编辑说说"}
            </DialogTitle>
            <DialogDescription>编辑说说内容、图片与发布状态</DialogDescription>
          </DialogHeader>
          {edit && (
            <Editor
              entry={edit === "new" ? null : edit}
              close={() => setEdit(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmAction
        title="删除说说"
        open={!!deletion}
        onClose={() => setDeletion(null)}
        pending={remove.isPending}
        error={remove.error}
        action={() => {
          if (deletion) remove.mutate(deletion.id)
        }}
      >
        确认删除说说 #{deletion?.id}？此操作无法撤销。
      </ConfirmAction>
    </Page>
  )
}

export default function ChatterPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get("tab") === "comments" ? "comments" : "chatter"
  return (
    <div className="grid gap-3">
      <Tabs
        value={tab}
        onValueChange={(value) =>
          setParams(value === "comments" ? { tab: "comments" } : {})
        }
      >
        <TabsList aria-label="说说管理">
          <TabsTrigger value="chatter">说说</TabsTrigger>
          <TabsTrigger value="comments">评论</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "comments" ? (
        <ReviewPage resource="chatter-comments" />
      ) : (
        <ChatterList />
      )}
    </div>
  )
}
