import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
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

type Config = {
  id: number
  key: string
  value: string
  description: string
  updated_at: string
}
type External = {
  id: number
  key: string
  name: string
  base_url: string
  path: string
  method: string
  enabled: boolean
  params: unknown
  description: string
  sort: number
  updated_at: string
}
type RecordItem = Config | External
const methods = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]

function RecordsPage({ external }: { external: boolean }) {
  const title = external ? "外部 API" : "站点配置"
  const endpoint = external ? "/api/external-apis" : "/api/site-config"
  const [edit, setEdit] = useState<RecordItem | "new" | null>(null)
  const [removal, setRemoval] = useState<RecordItem | null>(null)
  const [enabled, setEnabled] = useState(true)
  const client = useQueryClient()
  const queryKey = [endpoint]
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => api<RecordItem[]>(`${endpoint}/list`, { signal }),
  })

  function path(row: RecordItem) {
    return `${endpoint}/${external ? row.id : encodeURIComponent(row.key)}`
  }

  const save = useMutation({
    mutationFn: (form: FormData) => {
      const key = String(form.get("key") ?? "").trim()
      if (!key) throw new Error("请输入配置键。")
      const description = String(form.get("description") ?? "")
      let body: Record<string, unknown> = {
        key,
        description,
        value: form.get("value") ?? "",
      }
      if (external) {
        const params = String(form.get("params") ?? "{}")
        try {
          JSON.parse(params)
        } catch {
          throw new Error("参数必须是有效 JSON。")
        }
        body = {
          key,
          description,
          enabled,
          params,
          name: String(form.get("name")).trim(),
          base_url: String(form.get("base-url")).trim(),
          path: form.get("path"),
          method: form.get("method"),
          sort: Number(form.get("sort")),
        }
      } else if (edit && edit !== "new") {
        delete body.key
      }
      return api(edit && edit !== "new" ? path(edit) : endpoint, {
        method: edit && edit !== "new" ? "PUT" : "POST",
        body,
      })
    },
    onSuccess: () => {
      setEdit(null)
      return client.invalidateQueries({ queryKey })
    },
  })
  const remove = useMutation({
    mutationFn: (row: RecordItem) => api(path(row), { method: "DELETE" }),
    onSuccess: () => {
      setRemoval(null)
      return client.invalidateQueries({ queryKey })
    },
  })
  const row = edit === "new" ? null : edit
  const externalRow = row && "name" in row ? row : null
  const configRow = row && "value" in row ? row : null

  function open(next: RecordItem | "new") {
    setEnabled(next === "new" || !("enabled" in next) || next.enabled)
    save.reset()
    setEdit(next)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!save.isPending) save.mutate(new FormData(event.currentTarget))
  }

  return (
    <Page
      title={title}
      actions={<Button onClick={() => open("new")}>新增</Button>}
    >
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : !query.data.length ? (
        <NoResults />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>键</TableHead>
              {external && (
                <>
                  <TableHead>名称</TableHead>
                  <TableHead>请求</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>排序</TableHead>
                </>
              )}
              <TableHead>说明</TableHead>
              <TableHead>更新时间</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{item.key}</TableCell>
                {"name" in item && (
                  <>
                    <TableCell>{item.name}</TableCell>
                    <TableCell className="max-w-72 break-all whitespace-normal">
                      {item.method} {item.base_url}
                      {item.path}
                    </TableCell>
                    <TableCell>{item.enabled ? "启用" : "停用"}</TableCell>
                    <TableCell>{item.sort}</TableCell>
                  </>
                )}
                <TableCell className="max-w-64 whitespace-normal">
                  {item.description || "—"}
                </TableCell>
                <TableCell>
                  {item.updated_at?.replace("T", " ").slice(0, 19)}
                </TableCell>
                <TableCell>
                  <Button variant="ghost" size="sm" onClick={() => open(item)}>
                    编辑
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      remove.reset()
                      setRemoval(item)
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
        onOpenChange={(open) => {
          if (!open && !save.isPending) setEdit(null)
        }}
      >
        <DialogContent className="max-h-[85svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {row ? "编辑" : "新增"}
              {title}
            </DialogTitle>
            <DialogDescription>修改会影响博客相关功能。</DialogDescription>
          </DialogHeader>
          {edit && (
            <form onSubmit={submit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="record-key">配置键</FieldLabel>
                  <Input
                    id="record-key"
                    name="key"
                    defaultValue={row?.key}
                    readOnly={!external && !!row}
                    required
                  />
                </Field>
                {external ? (
                  <>
                    <Field>
                      <FieldLabel htmlFor="external-name">名称</FieldLabel>
                      <Input
                        id="external-name"
                        name="name"
                        defaultValue={externalRow?.name}
                        required
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="external-url">基础 URL</FieldLabel>
                      <Input
                        id="external-url"
                        name="base-url"
                        defaultValue={externalRow?.base_url}
                        type="url"
                        required
                      />
                    </Field>
                    <div className="flex flex-wrap gap-3">
                      <Field className="w-fit">
                        <FieldLabel htmlFor="external-method">方法</FieldLabel>
                        <NativeSelect
                          id="external-method"
                          name="method"
                          defaultValue={externalRow?.method ?? "GET"}
                        >
                          {[
                            ...new Set([
                              ...methods,
                              ...(externalRow ? [externalRow.method] : []),
                            ]),
                          ].map((method) => (
                            <NativeSelectOption key={method} value={method}>
                              {method}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </Field>
                      <Field className="min-w-32 flex-1">
                        <FieldLabel htmlFor="external-path">路径</FieldLabel>
                        <Input
                          id="external-path"
                          name="path"
                          defaultValue={externalRow?.path}
                        />
                      </Field>
                    </div>
                    <Field>
                      <FieldLabel htmlFor="external-params">
                        JSON 参数
                      </FieldLabel>
                      <Textarea
                        id="external-params"
                        name="params"
                        defaultValue={
                          typeof externalRow?.params === "string"
                            ? externalRow.params
                            : JSON.stringify(externalRow?.params ?? {}, null, 2)
                        }
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="external-sort">排序</FieldLabel>
                      <Input
                        id="external-sort"
                        name="sort"
                        type="number"
                        defaultValue={externalRow?.sort ?? 0}
                      />
                    </Field>
                    <Field orientation="horizontal">
                      <Checkbox
                        id="external-enabled"
                        checked={enabled}
                        onCheckedChange={setEnabled}
                      />
                      <FieldLabel htmlFor="external-enabled">启用</FieldLabel>
                    </Field>
                  </>
                ) : (
                  <Field>
                    <FieldLabel htmlFor="config-value">值</FieldLabel>
                    <Textarea
                      id="config-value"
                      name="value"
                      defaultValue={configRow?.value}
                    />
                  </Field>
                )}
                <Field>
                  <FieldLabel htmlFor="record-description">说明</FieldLabel>
                  <Input
                    id="record-description"
                    name="description"
                    defaultValue={row?.description}
                  />
                </Field>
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
                    保存
                  </Button>
                </DialogFooter>
              </FieldGroup>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={!!removal}
        onClose={() => setRemoval(null)}
        pending={remove.isPending}
        error={remove.error}
        title={`删除${title}`}
        action={() => {
          if (removal) remove.mutate(removal)
        }}
      >
        确认删除「{removal?.key}」？此操作可能影响博客相关功能。
      </ConfirmAction>
    </Page>
  )
}

export function ExternalApisPage() {
  return <RecordsPage external />
}

export function SiteConfigPage() {
  return <RecordsPage external={false} />
}
