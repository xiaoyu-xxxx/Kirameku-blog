import { useEffect, useRef, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useBlocker, useLocation, useNavigate, useParams } from "react-router"
import Vditor from "vditor"
import "vditor/dist/index.css"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { FileInput } from "@/components/admin/file-input"
import { OptionSelect, statusOptions } from "@/components/admin/option-select"
import { Textarea } from "@/components/ui/textarea"
import { Loading, NoResults, Page, RequestError } from "@/components/admin/page"
import { api } from "@/lib/api"
import { postStatus, type Post } from "./post"
import type { Taxonomy } from "@/features/taxonomy/taxonomy-page"

type Detail = Post & { content: string; category_id?: number | null }

function Markdown({
  initial,
  onInput,
  editor,
}: {
  initial: string
  onInput: (text: string) => void
  editor: React.RefObject<Vditor | null>
}) {
  const container = useRef<HTMLDivElement>(null)
  const input = useRef(onInput)
  useEffect(() => {
    input.current = onInput
  }, [onInput])
  useEffect(() => {
    if (!container.current) return
    const host = document.createElement("div")
    container.current.replaceChildren(host)
    let disposed = false
    // The editor loads its parser asynchronously. StrictMode can clean up
    // before initialization, and destroy requires a fully mounted instance.
    const start = window.setTimeout(() => {
      const instance = new Vditor(host, {
        value: initial,
        mode: "ir",
        lang: "zh_CN",
        minHeight: 380,
        cache: { enable: false },
        cdn: `${window.location.origin}${import.meta.env.BASE_URL}vendor/vditor`,
        after: () => {
          if (disposed) instance.destroy()
          else editor.current = instance
        },
        input: (text) => {
          if (!disposed) input.current(text)
        },
        preview: { markdown: { sanitize: true } },
      })
    }, 0)
    return () => {
      disposed = true
      window.clearTimeout(start)
      editor.current?.destroy()
      editor.current = null
      host.remove()
    }
  }, [editor, initial])

  return (
    <div
      ref={container}
      className="min-w-0"
      role="group"
      aria-labelledby="markdown-label"
    />
  )
}

function EditForm({ post }: { post: Detail | undefined }) {
  const [title, setTitle] = useState(post?.title ?? "")
  const [slug, setSlug] = useState(post?.slug ?? "")
  const [description, setDescription] = useState(post?.description ?? "")
  const [cover, setCover] = useState(post?.cover ?? "")
  const [category, setCategory] = useState("unchanged")
  const [pinned, setPinned] = useState(post?.is_pinned ?? false)
  const [dirty, setDirty] = useState(false)
  const [confirmExtract, setConfirmExtract] = useState(false)
  const [url, setUrl] = useState("")
  const [useJina, setUseJina] = useState(false)
  const [error, setError] = useState("")
  const [initialContent] = useState(post?.content ?? "")
  const content = useRef(initialContent)
  const editor = useRef<Vditor | null>(null)
  const navigate = useNavigate()
  const { search } = useLocation()
  const listUrl = "/post/index" + search
  const client = useQueryClient()
  const allowNavigation = useRef(false)
  const blocker = useBlocker(() => dirty && !allowNavigation.current)
  useEffect(() => {
    if (!dirty) return
    const handler = (event: BeforeUnloadEvent) => {
      if (!allowNavigation.current) {
        event.preventDefault()
        event.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [dirty])

  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: ({ signal }) => api<Taxonomy[]>("/api/categories", { signal }),
  })
  const tags = useQuery({
    queryKey: ["tags"],
    queryFn: ({ signal }) => api<Taxonomy[]>("/api/tags", { signal }),
  })
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api(post ? `/api/posts/${post.id}` : "/api/posts", {
        method: post ? "PUT" : "POST",
        body,
      }),
    onSuccess: () => {
      allowNavigation.current = true
      setDirty(false)
      void client.invalidateQueries({ queryKey: ["posts"] })
      void client.invalidateQueries({ queryKey: ["dashboard"] })
      if (post) client.removeQueries({ queryKey: ["post", String(post.id)] })
      void navigate(listUrl)
    },
  })
  const upload = useMutation({
    mutationFn: (file: File) => {
      const body = new FormData()
      body.set("file", file)
      return api<{ url: string }>("/api/upload/image", { method: "POST", body })
    },
    onSuccess: (result) => {
      setCover(result.url)
      setDirty(true)
    },
  })
  const extract = useMutation({
    mutationFn: () =>
      api<{
        title: string
        description: string
        content: string
        cover: string
      }>("/api/posts/extract", {
        method: "POST",
        body: { url, useJina },
      }),
    onSuccess: (result) => {
      if (result.title) setTitle(result.title)
      if (result.description) setDescription(result.description)
      if (result.cover) setCover(result.cover)
      if (result.content) {
        content.current = result.content
        editor.current?.setValue(result.content)
      }
      setDirty(true)
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (
      save.isPending ||
      upload.isPending ||
      extract.isPending ||
      !editor.current
    ) {
      if (!editor.current) setError("Markdown 编辑器尚未就绪，请稍后重试。")
      return
    }
    if (!title.trim() || !slug.trim()) {
      setError("请输入标题和 URL 别名。")
      return
    }
    setError("")
    const fields = new FormData(event.currentTarget)
    save.mutate({
      title: title.trim(),
      slug: slug.trim(),
      description,
      cover,
      content: content.current,
      tags: [
        ...new Set(
          String(fields.get("tags"))
            .split(/[,，、]/)
            .map((tag) => tag.trim())
            .filter(Boolean)
        ),
      ],
      status: fields.get("status"),
      is_pinned: pinned,
      word_count: Number(fields.get("word_count")),
      reading_time: Number(fields.get("reading_time")),
      ...(category === "unchanged"
        ? {}
        : { category_id: category === "none" ? null : Number(category) }),
    })
  }

  return (
    <Page title={post ? "编辑文章" : "写文章"}>
      <AlertDialog
        open={blocker.state === "blocked"}
        onOpenChange={(open) => {
          if (!open && blocker.state === "blocked") blocker.reset()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>离开编辑页？</AlertDialogTitle>
            <AlertDialogDescription>当前修改尚未保存。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>继续编辑</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => blocker.proceed?.()}
            >
              放弃修改
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ConfirmAction
        open={confirmExtract}
        onClose={() => setConfirmExtract(false)}
        title="覆盖当前文章内容？"
        confirmLabel="继续提取"
        pending={extract.isPending}
        action={() => {
          setConfirmExtract(false)
          extract.mutate()
        }}
      >
        提取结果可能替换当前标题、摘要、封面和正文。保存文章后才会写入站点。
      </ConfirmAction>
      <form
        onSubmit={submit}
        onChange={() => setDirty(true)}
        className="grid min-w-0 gap-4"
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="extract-url">提取文章 URL</FieldLabel>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id="extract-url"
                className="max-w-lg"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
              />
              <Field orientation="horizontal" className="w-fit">
                <Checkbox
                  id="extract-jina"
                  checked={useJina}
                  onCheckedChange={setUseJina}
                />
                <FieldLabel htmlFor="extract-jina">使用 Jina</FieldLabel>
              </Field>
              <Button
                type="button"
                variant="outline"
                disabled={!url.trim() || extract.isPending}
                onClick={() => {
                  if (!editor.current) {
                    setError("Markdown 编辑器尚未就绪，请稍后重试。")
                    return
                  }
                  setError("")
                  if (content.current || title || description || cover)
                    setConfirmExtract(true)
                  else extract.mutate()
                }}
              >
                {extract.isPending ? "提取中…" : "提取"}
              </Button>
            </div>
          </Field>
          {extract.isError && <RequestError error={extract.error} />}
          <div className="grid gap-4 lg:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="post-title">标题</FieldLabel>
              <Input
                id="post-title"
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="post-slug">URL 别名</FieldLabel>
              <Input
                id="post-slug"
                required
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
              />
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="post-description">摘要</FieldLabel>
            <Textarea
              id="post-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </Field>
          <div className="grid gap-4 lg:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="post-cover">封面 URL</FieldLabel>
              <Input
                id="post-cover"
                value={cover}
                onChange={(event) => setCover(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="post-cover-file">上传封面</FieldLabel>
              <FileInput
                id="post-cover-file"
                accept="image/*"
                disabled={upload.isPending}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) upload.mutate(file)
                  event.target.value = ""
                }}
              />
            </Field>
          </div>
          {upload.isError && <RequestError error={upload.error} />}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field>
              <FieldLabel htmlFor="post-category">分类</FieldLabel>
              <OptionSelect
                id="post-category"
                value={category}
                onValueChange={(next) => {
                  setCategory(next)
                  setDirty(true)
                }}
                disabled={categories.isPending || categories.isError}
                separateAfter={post ? 2 : 1}
                options={[
                  {
                    value: "unchanged",
                    label: post?.category
                      ? `保留原分类 · ${post.category}`
                      : "未分类",
                  },
                  ...(post ? [{ value: "none", label: "清空分类" }] : []),
                  ...(categories.data ?? []).map((item) => ({
                    value: String(item.id),
                    label: item.name,
                  })),
                ]}
              />
              {categories.isError && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void categories.refetch()}
                >
                  重新加载分类
                </Button>
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor="post-tags">标签（逗号分隔）</FieldLabel>
              <Input
                id="post-tags"
                name="tags"
                defaultValue={post?.tags.join("，")}
              />
              {!!tags.data?.length && (
                <p className="text-xs text-muted-foreground">
                  已建标签 · {tags.data.map((tag) => tag.name).join("、")}
                </p>
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor="post-status">状态</FieldLabel>
              <OptionSelect
                id="post-status"
                name="status"
                defaultValue={post?.status ?? "draft"}
                onValueChange={() => setDirty(true)}
                options={statusOptions(postStatus, post?.status)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="post-word-count">字数</FieldLabel>
              <Input
                id="post-word-count"
                name="word_count"
                type="number"
                min={0}
                defaultValue={post?.word_count ?? 0}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="post-reading-time">
                阅读时长（分钟）
              </FieldLabel>
              <Input
                id="post-reading-time"
                name="reading_time"
                type="number"
                min={0}
                defaultValue={post?.reading_time ?? 0}
              />
            </Field>
            <Field orientation="horizontal">
              <Checkbox
                id="post-pinned"
                checked={pinned}
                onCheckedChange={(value) => {
                  setPinned(value)
                  setDirty(true)
                }}
              />
              <FieldLabel htmlFor="post-pinned">置顶</FieldLabel>
            </Field>
          </div>
          <Field>
            <p className="text-sm font-medium" id="markdown-label">
              正文
            </p>
            <Markdown
              initial={initialContent}
              editor={editor}
              onInput={(text) => {
                content.current = text
                setDirty(true)
              }}
            />
          </Field>
          {error && <RequestError error={new Error(error)} />}
          {save.isError && <RequestError error={save.error} />}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void navigate(listUrl)}
            >
              返回列表
            </Button>
            <Button
              type="submit"
              disabled={save.isPending || upload.isPending || extract.isPending}
            >
              {save.isPending ? "保存中…" : "保存文章"}
            </Button>
          </div>
        </FieldGroup>
      </form>
    </Page>
  )
}

export default function PostEditPage() {
  const { id } = useParams()
  const valid =
    id === undefined ||
    (/^\d+$/.test(id) && Number.isSafeInteger(Number(id)) && Number(id) > 0)
  const query = useQuery({
    queryKey: ["post", id],
    enabled: !!id && valid,
    queryFn: ({ signal }) => api<Detail>(`/api/posts/detail/${id}`, { signal }),
  })
  if (!valid) return <NoResults title="文章地址无效" />
  if (id && query.isPending) return <Loading />
  if (query.isError)
    return (
      <RequestError error={query.error} retry={() => void query.refetch()} />
    )
  return <EditForm key={id ?? "new"} post={query.data} />
}
