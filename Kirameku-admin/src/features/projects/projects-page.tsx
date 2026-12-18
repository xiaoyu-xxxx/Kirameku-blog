import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import { api } from "@/lib/api"
import { compressImage } from "@/lib/images"

const endpoint = "/api/projects"
const key = ["projects"]
const links = {
  link_github: "GitHub",
  link_gitee: "Gitee",
  link_live: "演示",
  link_docs: "文档",
}
const statuses: Record<string, string> = {
  developing: "开发中",
  active: "已上线",
  archived: "已归档",
  planned: "计划中",
}
type Project = Record<keyof typeof links, string> & {
  id: number
  name: string
  slug: string
  description: string
  long_description: string
  cover_image: string
  tech_stack: string[]
  status: string
  status_label: string
  is_featured: boolean
  sort: number
}

function externalHref(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : undefined
  } catch {
    return undefined
  }
}

function ProjectForm({
  project,
  onClose,
}: {
  project: Project | null
  onClose: () => void
}) {
  const client = useQueryClient()
  const [cover, setCover] = useState(project?.cover_image ?? "")
  const [featured, setFeatured] = useState(project?.is_featured ?? false)
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const body = new FormData()
      body.set("file", await compressImage(file, 1200, 0.85))
      return api<{ url: string }>("/api/upload/image", { method: "POST", body })
    },
    onSuccess: (result) => setCover(result.url),
  })
  const save = useMutation({
    mutationFn: (fields: FormData) =>
      api(project ? `${endpoint}/${project.id}` : endpoint, {
        method: project ? "PUT" : "POST",
        body: {
          ...Object.fromEntries(fields),
          sort: Number(fields.get("sort")),
          cover_image: cover,
          is_featured: featured,
          tech_stack: [
            ...new Set(
              String(fields.get("tech_stack") ?? "")
                .split(/[,，、]/)
                .map((value) => value.trim())
                .filter(Boolean)
            ),
          ],
        },
      }),
    onSuccess: () => {
      onClose()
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
        <div className="grid gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="project-name">名称</FieldLabel>
            <Input
              id="project-name"
              name="name"
              defaultValue={project?.name}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="project-slug">URL 别名</FieldLabel>
            <Input
              id="project-slug"
              name="slug"
              defaultValue={project?.slug}
              required
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="project-description">简介</FieldLabel>
          <Textarea
            id="project-description"
            name="description"
            defaultValue={project?.description}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="project-long">详细介绍</FieldLabel>
          <Textarea
            id="project-long"
            name="long_description"
            defaultValue={project?.long_description}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="project-cover">封面 URL</FieldLabel>
            <Input
              id="project-cover"
              value={cover}
              onChange={(event) => setCover(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="project-upload">上传封面</FieldLabel>
            <Input
              id="project-upload"
              type="file"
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
        <Field>
          <FieldLabel htmlFor="project-stack">技术栈（逗号分隔）</FieldLabel>
          <Input
            id="project-stack"
            name="tech_stack"
            defaultValue={project?.tech_stack.join("，")}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(links) as (keyof typeof links)[]).map((field) => (
            <Field key={field}>
              <FieldLabel htmlFor={field}>{links[field]}</FieldLabel>
              <Input id={field} name={field} defaultValue={project?.[field]} />
            </Field>
          ))}
          <Field>
            <FieldLabel htmlFor="project-status">状态</FieldLabel>
            <NativeSelect
              id="project-status"
              name="status"
              defaultValue={project?.status ?? "developing"}
            >
              {project && !Object.hasOwn(statuses, project.status) && (
                <NativeSelectOption value={project.status}>
                  {project.status}
                </NativeSelectOption>
              )}
              {Object.entries(statuses).map(([value, label]) => (
                <NativeSelectOption key={value} value={value}>
                  {label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="project-status-label">状态文案</FieldLabel>
            <Input
              id="project-status-label"
              name="status_label"
              defaultValue={project?.status_label}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="project-sort">排序</FieldLabel>
            <Input
              id="project-sort"
              name="sort"
              type="number"
              defaultValue={project?.sort ?? 0}
            />
          </Field>
          <Field orientation="horizontal">
            <Checkbox
              id="project-featured"
              checked={featured}
              onCheckedChange={setFeatured}
            />
            <FieldLabel htmlFor="project-featured">推荐项目</FieldLabel>
          </Field>
        </div>
        {(save.isError || upload.isError) && (
          <RequestError error={save.error ?? upload.error} />
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={save.isPending || upload.isPending}
            onClick={onClose}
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

export default function ProjectsPage() {
  const [edit, setEdit] = useState<Project | "new" | null>(null)
  const [deletion, setDeletion] = useState<Project | null>(null)
  const client = useQueryClient()
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api<Project[]>(endpoint, { signal }),
  })
  const remove = useMutation({
    mutationFn: (id: number) => api(`${endpoint}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeletion(null)
      return client.invalidateQueries({ queryKey: key })
    },
  })
  return (
    <Page
      title="项目管理"
      actions={<Button onClick={() => setEdit("new")}>新增项目</Button>}
    >
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : !query.data.length ? (
        <NoResults title="暂无项目" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {["名称", "状态", "技术栈", "链接", "排序", "操作"].map(
                (label) => (
                  <TableHead key={label}>{label}</TableHead>
                )
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data.map((project) => (
              <TableRow key={project.id}>
                <TableCell>
                  {project.name}
                  <p className="text-xs text-muted-foreground">
                    {project.slug}
                    {project.is_featured && " · 推荐"}
                  </p>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">
                    {project.status_label ||
                      statuses[project.status] ||
                      project.status}
                  </Badge>
                </TableCell>
                <TableCell>{project.tech_stack.join("、") || "—"}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(links) as (keyof typeof links)[]).map(
                      (field) => {
                        const href = externalHref(project[field])
                        return (
                          href && (
                            <a
                              key={field}
                              href={href}
                              className="underline"
                              target="_blank"
                              rel="noreferrer"
                            >
                              {links[field]}
                            </a>
                          )
                        )
                      }
                    )}
                  </div>
                </TableCell>
                <TableCell>{project.sort}</TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setEdit(project)}
                  >
                    编辑
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      remove.reset()
                      setDeletion(project)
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
          if (!open) setEdit(null)
        }}
      >
        <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {edit === "new" ? "新增项目" : "编辑项目"}
            </DialogTitle>
            <DialogDescription>设置项目信息、展示状态和链接</DialogDescription>
          </DialogHeader>
          {edit && (
            <ProjectForm
              project={edit === "new" ? null : edit}
              onClose={() => setEdit(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={!!deletion}
        onClose={() => setDeletion(null)}
        title="删除项目"
        pending={remove.isPending}
        error={remove.error}
        action={() => {
          if (deletion) remove.mutate(deletion.id)
        }}
      >
        确认删除「{deletion?.name}」？此操作无法撤销。
      </ConfirmAction>
    </Page>
  )
}
