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
import { api } from "@/lib/api"

type Demo = {
  id: number
  name: string
  slug: string
  entry_path: string
  entry_query: string
  base_url: string
  status: number
  package_size: number
  file_count: number
  remark: string
  public_url: string
}
type Embed = { url: string; snippet: string; sandbox: string }
const endpoint = "/api/demo-cases"
const key = ["demo-cases"]

function safeUrl(value: string) {
  try {
    const url = new URL(value, window.location.origin)
    return /^(https?):$/.test(url.protocol) && value ? url.href : undefined
  } catch {
    return undefined
  }
}

export default function DemosPage() {
  const [edit, setEdit] = useState<Demo | "new" | null>(null)
  const [removeItem, setRemoveItem] = useState<Demo | null>(null)
  const [pack, setPack] = useState<Demo | null>(null)
  const [preview, setPreview] = useState<Demo | null>(null)
  const [renderPreview, setRenderPreview] = useState(false)
  const [copied, setCopied] = useState(false)
  const client = useQueryClient()
  const demos = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api<Demo[]>(endpoint, { signal }),
  })
  const embed = useQuery({
    queryKey: [...key, "embed", preview?.id],
    queryFn: ({ signal }) =>
      api<Embed>(`${endpoint}/${preview?.id}/iframe-snippet`, { signal }),
    enabled: !!preview,
  })
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const row = edit === "new" ? null : edit
      return api(row ? `${endpoint}/${row.id}` : endpoint, {
        method: row ? "PUT" : "POST",
        body: {
          ...Object.fromEntries(form),
          status: Number(form.get("status")),
        },
      })
    },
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
  const upload = useMutation({
    mutationFn: ({ id, body }: { id: number; body: FormData }) =>
      api(`${endpoint}/${id}/upload`, { method: "POST", body }),
    onSuccess: () => {
      setPack(null)
      return client.invalidateQueries({ queryKey: key })
    },
  })
  const copy = useMutation({
    mutationFn: (value: string) => navigator.clipboard.writeText(value),
    onSuccess: () => setCopied(true),
  })
  const row = edit === "new" ? null : edit

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!save.isPending) save.mutate(new FormData(event.currentTarget))
  }

  return (
    <Page
      title="案例 Demo"
      actions={
        <Button
          onClick={() => {
            save.reset()
            setEdit("new")
          }}
        >
          新增案例
        </Button>
      }
    >
      {demos.isPending ? (
        <Loading />
      ) : demos.isError ? (
        <RequestError error={demos.error} retry={() => void demos.refetch()} />
      ) : !demos.data.length ? (
        <NoResults title="暂无案例" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {[
                "名称",
                "入口",
                "状态",
                "包大小",
                "文件数",
                "公开地址",
                "操作",
              ].map((label) => (
                <TableHead key={label}>{label}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {demos.data.map((item) => (
              <TableRow key={item.id}>
                <TableCell>
                  {item.name}
                  <p className="text-xs text-muted-foreground">{item.slug}</p>
                </TableCell>
                <TableCell>
                  {item.entry_path}
                  {item.entry_query &&
                    `?${item.entry_query.replace(/^\?/, "")}`}
                </TableCell>
                <TableCell>{item.status === 1 ? "启用" : "停用"}</TableCell>
                <TableCell>
                  {(item.package_size / 1024).toFixed(1)} KB
                </TableCell>
                <TableCell>{item.file_count}</TableCell>
                <TableCell>
                  {safeUrl(item.public_url) ? (
                    <a
                      className="underline"
                      target="_blank"
                      rel="noreferrer"
                      href={safeUrl(item.public_url)}
                    >
                      打开
                    </a>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      save.reset()
                      setEdit(item)
                    }}
                  >
                    编辑
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      upload.reset()
                      setPack(item)
                    }}
                  >
                    上传 ZIP
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setCopied(false)
                      copy.reset()
                      setRenderPreview(false)
                      setPreview(item)
                    }}
                  >
                    嵌入代码
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      remove.reset()
                      setRemoveItem(item)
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
          if (!open && !save.isPending) setEdit(null)
        }}
      >
        <DialogContent className="max-h-[85svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{row ? "编辑案例" : "新增案例"}</DialogTitle>
            <DialogDescription>配置静态包的公开入口</DialogDescription>
          </DialogHeader>
          {edit && (
            <form onSubmit={submit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="demo-name">名称</FieldLabel>
                  <Input
                    id="demo-name"
                    name="name"
                    maxLength={100}
                    defaultValue={row?.name}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-slug">URL 别名</FieldLabel>
                  <Input
                    id="demo-slug"
                    name="slug"
                    maxLength={80}
                    defaultValue={row?.slug}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-entry">入口路径</FieldLabel>
                  <Input
                    id="demo-entry"
                    name="entry_path"
                    maxLength={200}
                    defaultValue={row?.entry_path ?? "index.html"}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-query">入口参数</FieldLabel>
                  <Input
                    id="demo-query"
                    name="entry_query"
                    maxLength={200}
                    defaultValue={row?.entry_query}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-base">基础 URL</FieldLabel>
                  <Input
                    id="demo-base"
                    name="base_url"
                    maxLength={300}
                    defaultValue={row?.base_url}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-status">状态</FieldLabel>
                  <NativeSelect
                    id="demo-status"
                    name="status"
                    defaultValue={row?.status ?? 1}
                  >
                    <NativeSelectOption value={1}>启用</NativeSelectOption>
                    <NativeSelectOption value={0}>停用</NativeSelectOption>
                  </NativeSelect>
                </Field>
                <Field>
                  <FieldLabel htmlFor="demo-note">备注</FieldLabel>
                  <Textarea
                    id="demo-note"
                    name="remark"
                    maxLength={500}
                    defaultValue={row?.remark}
                  />
                </Field>
                {save.isError && <RequestError error={save.error} />}
                <DialogFooter>
                  <Button
                    variant="outline"
                    type="button"
                    disabled={save.isPending}
                    onClick={() => setEdit(null)}
                  >
                    取消
                  </Button>
                  <Button type="submit" disabled={save.isPending}>
                    保存
                  </Button>
                </DialogFooter>
              </FieldGroup>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!pack}
        onOpenChange={(open) => {
          if (!open && !upload.isPending) setPack(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>上传 ZIP</DialogTitle>
            <DialogDescription>
              上传会替换「{pack?.name}」的案例包。
            </DialogDescription>
          </DialogHeader>
          {pack && (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (!upload.isPending)
                  upload.mutate({
                    id: pack.id,
                    body: new FormData(event.currentTarget),
                  })
              }}
            >
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="demo-package">ZIP 文件</FieldLabel>
                  <Input
                    id="demo-package"
                    type="file"
                    accept=".zip,application/zip"
                    name="file"
                    required
                  />
                </Field>
                {upload.isError && <RequestError error={upload.error} />}
                <DialogFooter>
                  <Button type="submit" disabled={upload.isPending}>
                    {upload.isPending ? "上传中…" : "确认上传"}
                  </Button>
                </DialogFooter>
              </FieldGroup>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!preview}
        onOpenChange={(open) => {
          if (!open) setPreview(null)
        }}
      >
        <DialogContent className="max-h-[85svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>案例嵌入代码</DialogTitle>
            <DialogDescription>{preview?.name}</DialogDescription>
          </DialogHeader>
          {embed.isPending ? (
            <Loading />
          ) : embed.isError ? (
            <RequestError
              error={embed.error}
              retry={() => void embed.refetch()}
            />
          ) : (
            <>
              <Textarea
                aria-label="iframe 代码"
                value={embed.data.snippet}
                readOnly
              />
              {copy.isError && <RequestError error={copy.error} />}
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => copy.mutate(embed.data.snippet)}>
                  {copied ? "已复制" : "复制代码"}
                </Button>
                {safeUrl(embed.data.url) && (
                  <Button
                    variant="outline"
                    onClick={() => setRenderPreview((value) => !value)}
                  >
                    {renderPreview ? "关闭预览" : "加载预览"}
                  </Button>
                )}
              </div>
              {renderPreview && safeUrl(embed.data.url) && (
                <iframe
                  className="h-64 w-full rounded-md border"
                  title="案例预览"
                  sandbox="allow-scripts allow-forms"
                  src={safeUrl(embed.data.url)}
                />
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={!!removeItem}
        onClose={() => setRemoveItem(null)}
        title="删除案例"
        action={() => {
          if (removeItem) remove.mutate(removeItem.id)
        }}
        pending={remove.isPending}
        error={remove.error}
      >
        删除「{removeItem?.name}」会同时移除其案例资源。
      </ConfirmAction>
    </Page>
  )
}
