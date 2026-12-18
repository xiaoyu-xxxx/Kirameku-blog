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
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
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
import { api } from "@/lib/api"

export type Taxonomy = {
  id: number
  name: string
  slug: string
  post_count?: number
  description?: string
  sort?: number
  created_at?: string
  updated_at?: string
}
type Values = {
  name: string
  slug: string
  description?: string
  sort?: number
}

export function TaxonomyPage({ kind }: { kind: "categories" | "tags" }) {
  const endpoint = `/api/${kind}`
  const category = kind === "categories"
  const label = category ? "分类" : "标签"
  const [edit, setEdit] = useState<Taxonomy | "new" | null>(null)
  const [deletion, setDeletion] = useState<Taxonomy | null>(null)
  const [errors, setErrors] = useState<{ name?: string; slug?: string }>({})
  const client = useQueryClient()
  const data = useQuery({
    queryKey: [kind],
    queryFn: ({ signal }) => api<Taxonomy[]>(endpoint, { signal }),
  })
  const save = useMutation({
    mutationFn: ({ id, values }: { id?: number; values: Values }) =>
      api(id === undefined ? endpoint : `${endpoint}/${id}`, {
        method: id === undefined ? "POST" : "PUT",
        body: values,
      }),
    onSuccess: () => {
      setEdit(null)
      return client.invalidateQueries({ queryKey: [kind] })
    },
  })
  const remove = useMutation({
    mutationFn: (id: number) => api(`${endpoint}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeletion(null)
      return client.invalidateQueries({ queryKey: [kind] })
    },
  })
  const current = edit === "new" ? null : edit

  function open(value: Taxonomy | "new") {
    setErrors({})
    save.reset()
    setEdit(value)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (save.isPending) return
    const values = new FormData(event.currentTarget)
    const name = String(values.get("name")).trim()
    const slug = String(values.get("slug")).trim()
    if (!name || !slug) {
      setErrors({
        name: name ? undefined : "请输入名称",
        slug: slug ? undefined : "请输入别名",
      })
      event.currentTarget
        .querySelector<HTMLInputElement>(
          name ? "#taxonomy-slug" : "#taxonomy-name"
        )
        ?.focus()
      return
    }
    save.mutate({
      id: current?.id,
      values: {
        name,
        slug,
        ...(category && {
          description: String(values.get("description") ?? ""),
          sort: Number(values.get("sort") ?? 0),
        }),
      },
    })
  }

  return (
    <Page
      title={`${label}管理`}
      actions={<Button onClick={() => open("new")}>新增{label}</Button>}
    >
      {data.isPending ? (
        <Loading />
      ) : data.isError ? (
        <RequestError error={data.error} retry={() => void data.refetch()} />
      ) : data.data.length === 0 ? (
        <NoResults title={`暂无${label}`} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>名称</TableHead>
              <TableHead>别名</TableHead>
              <TableHead>文章数</TableHead>
              {category && (
                <>
                  <TableHead>描述</TableHead>
                  <TableHead>排序</TableHead>
                </>
              )}
              <TableHead>创建时间</TableHead>
              <TableHead>修改时间</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.data.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  {row.name}
                  <p className="text-xs text-muted-foreground">#{row.id}</p>
                </TableCell>
                <TableCell>{row.slug}</TableCell>
                <TableCell>{row.post_count ?? "—"}</TableCell>
                {category && (
                  <>
                    <TableCell className="max-w-64 min-w-32 whitespace-normal">
                      {row.description || "—"}
                    </TableCell>
                    <TableCell>{row.sort}</TableCell>
                  </>
                )}
                <TableCell>
                  {row.created_at?.replace("T", " ").slice(0, 19) ?? "—"}
                </TableCell>
                <TableCell>
                  {row.updated_at?.replace("T", " ").slice(0, 19) ?? "—"}
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="sm" onClick={() => open(row)}>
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
      <Dialog
        open={edit !== null}
        onOpenChange={(value) => {
          if (!value && !save.isPending) setEdit(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {current ? "编辑" : "新增"}
              {label}
            </DialogTitle>
            <DialogDescription>填写{label}名称和 URL 别名</DialogDescription>
          </DialogHeader>
          {edit && (
            <form onSubmit={submit}>
              <FieldGroup>
                <Field data-invalid={!!errors.name}>
                  <FieldLabel htmlFor="taxonomy-name">名称</FieldLabel>
                  <Input
                    aria-invalid={!!errors.name}
                    id="taxonomy-name"
                    name="name"
                    defaultValue={current?.name}
                  />
                  <FieldError>{errors.name}</FieldError>
                </Field>
                <Field data-invalid={!!errors.slug}>
                  <FieldLabel htmlFor="taxonomy-slug">URL 别名</FieldLabel>
                  <Input
                    aria-invalid={!!errors.slug}
                    id="taxonomy-slug"
                    name="slug"
                    defaultValue={current?.slug}
                  />
                  <FieldError>{errors.slug}</FieldError>
                </Field>
                {category && (
                  <>
                    <Field>
                      <FieldLabel htmlFor="taxonomy-description">
                        描述
                      </FieldLabel>
                      <Textarea
                        id="taxonomy-description"
                        name="description"
                        defaultValue={current?.description}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="taxonomy-sort">排序</FieldLabel>
                      <Input
                        id="taxonomy-sort"
                        name="sort"
                        type="number"
                        min={0}
                        max={9999}
                        step={1}
                        defaultValue={current?.sort ?? 0}
                      />
                    </Field>
                  </>
                )}
                {save.isError && <RequestError error={save.error} />}
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={save.isPending}
                    onClick={() => setEdit(null)}
                  >
                    取消
                  </Button>
                  <Button type="submit" disabled={save.isPending}>
                    {save.isPending ? "保存中…" : "保存"}
                  </Button>
                </DialogFooter>
              </FieldGroup>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={!!deletion}
        onClose={() => setDeletion(null)}
        action={() => {
          if (deletion) remove.mutate(deletion.id)
        }}
        title={`删除${label}`}
        pending={remove.isPending}
        error={remove.error}
      >
        确认删除「{deletion?.name}」？此操作无法撤销。
      </ConfirmAction>
    </Page>
  )
}

export default function CategoriesPage() {
  return <TaxonomyPage kind="categories" />
}
