import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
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
import { Textarea } from "@/components/ui/textarea"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { Loading, NoResults, Page, RequestError } from "@/components/admin/page"
import { api, apiPath } from "@/lib/api"
import { compressImage } from "@/lib/images"

type Category = {
  id: number
  name: string
  icon: string
  description: string
  sort: number
}
type Site = Category & { category_id: number; url: string; platforms: string[] }
function isSiteRecord(record: Category | Site): record is Site {
  return "url" in record
}
const root = "/api/bookmarks"
const key = ["bookmarks"]
const platforms = [
  "Windows",
  "macOS",
  "Linux",
  "Android",
  "iOS",
  "Web",
  "Chrome",
  "Firefox",
  "Edge",
  "Safari",
  "Chrome插件",
  "油猴脚本",
  "Docker",
  "命令行",
]

function Rows({
  kind,
  categories,
  category,
}: {
  kind: "categories" | "sites"
  categories: Category[]
  category?: Category
}) {
  const isSite = kind === "sites"
  const endpoint = `${root}/${kind}`
  const [edit, setEdit] = useState<Category | Site | "new" | null>(null)
  const [icon, setIcon] = useState("")
  const [removeItem, setRemoveItem] = useState<Category | null>(null)
  const client = useQueryClient()
  const query = useQuery({
    queryKey: [...key, kind, category?.id],
    queryFn: ({ signal }) =>
      api<(Category | Site)[]>(
        apiPath(endpoint, { category_id: category?.id }),
        { signal }
      ),
    enabled: isSite && !!category,
  })
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const body = new FormData()
      const svg =
        file.type === "image/svg+xml" ||
        file.name.toLowerCase().endsWith(".svg")
      body.set("file", svg ? file : await compressImage(file, 800, 0.8))
      return api<{ url: string }>("/api/upload/image", { method: "POST", body })
    },
    onSuccess: (result) => setIcon(result.url),
  })
  const item = edit === "new" ? null : edit
  const site = item && isSiteRecord(item) ? item : null
  const save = useMutation({
    mutationFn: (form: FormData) =>
      api(item ? `${endpoint}/${item.id}` : endpoint, {
        method: item ? "PUT" : "POST",
        body: {
          name: String(form.get("name")).trim(),
          icon,
          description: form.get("description"),
          sort: Number(form.get("sort")),
          ...(isSite && {
            url: form.get("url"),
            category_id: Number(form.get("category_id")),
            platforms: [
              ...new Set(
                String(form.get("platforms"))
                  .split(/[,，、]/)
                  .map((value) => value.trim())
                  .filter(Boolean)
              ),
            ],
          }),
        },
      }),
    onSuccess: () => {
      setEdit(null)
      return client.invalidateQueries({ queryKey: key })
    },
  })
  const remove = useMutation({
    mutationFn: (id: number) => api(`${endpoint}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setRemoveItem(null)
      return client.invalidateQueries({ queryKey: key })
    },
  })
  function open(next: Category | Site | "new") {
    save.reset()
    upload.reset()
    setIcon(next === "new" ? "" : next.icon)
    setEdit(next)
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!save.isPending && !upload.isPending)
      save.mutate(new FormData(event.currentTarget))
  }
  const rows = isSite ? (query.data ?? []) : categories
  const label = isSite ? "站点" : "收藏分类"
  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">
          {category ? `${category.name} · 站点` : "收藏分类"}
        </h2>
        <Button
          variant={isSite ? "default" : "outline"}
          size="sm"
          onClick={() => open("new")}
        >
          新增{label}
        </Button>
      </div>
      {isSite && query.isPending ? (
        <Loading />
      ) : isSite && query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : !rows.length ? (
        <NoResults title={`暂无${label}`} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>名称</TableHead>
              {isSite && (
                <>
                  <TableHead>地址</TableHead>
                  <TableHead>平台</TableHead>
                </>
              )}
              <TableHead>说明</TableHead>
              <TableHead>排序</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((value) => (
              <TableRow key={value.id}>
                <TableCell>{value.name}</TableCell>
                {isSiteRecord(value) && (
                  <>
                    <TableCell className="max-w-64 break-all whitespace-normal">
                      {value.url}
                    </TableCell>
                    <TableCell>{value.platforms.join("、") || "—"}</TableCell>
                  </>
                )}
                <TableCell className="max-w-64 whitespace-normal">
                  {value.description || "—"}
                </TableCell>
                <TableCell>{value.sort}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="sm" onClick={() => open(value)}>
                    编辑
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      remove.reset()
                      setRemoveItem(value)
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
      <Dialog
        open={!!edit}
        onOpenChange={(open) => {
          if (!open && !save.isPending && !upload.isPending) setEdit(null)
        }}
      >
        <DialogContent className="max-h-[85svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {item ? "编辑" : "新增"}
              {label}
            </DialogTitle>
            <DialogDescription>配置收藏内容在博客中的展示</DialogDescription>
          </DialogHeader>
          {edit && (
            <form onSubmit={submit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="bookmark-name">名称</FieldLabel>
                  <Input
                    id="bookmark-name"
                    name="name"
                    defaultValue={item?.name}
                    required
                  />
                </Field>
                {isSite && (
                  <>
                    <Field>
                      <FieldLabel htmlFor="bookmark-category">
                        所属分类
                      </FieldLabel>
                      <NativeSelect
                        id="bookmark-category"
                        name="category_id"
                        defaultValue={site?.category_id ?? category?.id}
                      >
                        {categories.map((row) => (
                          <NativeSelectOption key={row.id} value={row.id}>
                            {row.name}
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="bookmark-url">链接</FieldLabel>
                      <Input
                        id="bookmark-url"
                        name="url"
                        type="url"
                        defaultValue={site?.url}
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="bookmark-platforms">
                        适用平台（逗号分隔）
                      </FieldLabel>
                      <Input
                        id="bookmark-platforms"
                        name="platforms"
                        defaultValue={site?.platforms.join("，")}
                      />
                      <p className="text-xs text-muted-foreground">
                        {platforms.join("、")}
                      </p>
                    </Field>
                  </>
                )}
                <Field>
                  <FieldLabel htmlFor="bookmark-icon">图标 URL</FieldLabel>
                  <Input
                    id="bookmark-icon"
                    value={icon}
                    onChange={(event) => setIcon(event.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="bookmark-file">上传图标</FieldLabel>
                  <Input
                    id="bookmark-file"
                    type="file"
                    accept="image/*,.svg"
                    disabled={upload.isPending}
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) upload.mutate(file)
                      event.target.value = ""
                    }}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="bookmark-description">说明</FieldLabel>
                  <Textarea
                    id="bookmark-description"
                    name="description"
                    defaultValue={item?.description}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="bookmark-sort">排序</FieldLabel>
                  <Input
                    id="bookmark-sort"
                    name="sort"
                    type="number"
                    defaultValue={item?.sort ?? 0}
                  />
                </Field>
                {(save.isError || upload.isError) && (
                  <RequestError error={save.error ?? upload.error} />
                )}
                <DialogFooter>
                  <Button
                    variant="outline"
                    type="button"
                    disabled={save.isPending || upload.isPending}
                    onClick={() => setEdit(null)}
                  >
                    取消
                  </Button>
                  <Button
                    type="submit"
                    disabled={save.isPending || upload.isPending}
                  >
                    保存
                  </Button>
                </DialogFooter>
              </FieldGroup>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={!!removeItem}
        onClose={() => setRemoveItem(null)}
        title={`删除${label}`}
        pending={remove.isPending}
        error={remove.error}
        action={() => {
          if (removeItem) remove.mutate(removeItem.id)
        }}
      >
        确认删除「{removeItem?.name}」？{!isSite && "同时影响该分类下的站点。"}
      </ConfirmAction>
    </section>
  )
}

export default function BookmarksPage() {
  const [selected, setSelected] = useState<number>()
  const categories = useQuery({
    queryKey: [...key, "categories", undefined],
    queryFn: ({ signal }) => api<Category[]>(`${root}/categories`, { signal }),
  })
  const current =
    categories.data?.find((row) => row.id === selected) ?? categories.data?.[0]
  return (
    <Page title="收藏夹">
      {categories.isPending ? (
        <Loading />
      ) : categories.isError ? (
        <RequestError
          error={categories.error}
          retry={() => void categories.refetch()}
        />
      ) : (
        <>
          <Rows kind="categories" categories={categories.data} />
          {!!categories.data.length && (
            <div className="grid gap-3 border-t pt-4">
              <NativeSelect
                aria-label="选择收藏分类"
                value={current?.id}
                onChange={(event) => setSelected(Number(event.target.value))}
              >
                {categories.data.map((row) => (
                  <NativeSelectOption key={row.id} value={row.id}>
                    {row.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {current && (
                <Rows
                  key={current.id}
                  kind="sites"
                  category={current}
                  categories={categories.data}
                />
              )}
            </div>
          )}
        </>
      )}
    </Page>
  )
}
