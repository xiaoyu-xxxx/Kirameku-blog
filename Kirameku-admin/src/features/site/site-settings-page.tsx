import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { Loading, NoResults, Page, RequestError } from "@/components/admin/page"
import { api, errorText } from "@/lib/api"

type Setting = {
  id: number
  key: string
  value: unknown
  label: string
  group: string
  input_type: string
  description: string
  sort: number
}
const types = { text: "文本", number: "数字", boolean: "布尔值", json: "JSON" }
const groupNames: Record<string, string> = {
  basic: "基本信息",
  social: "社交链接",
  music: "音乐",
  content: "内容文案",
}
const endpoint = "/api/site-settings"
const queryKey = ["site-settings"]

function displayValue(row: Setting) {
  if (row.input_type === "boolean")
    return String(row.value === true || row.value === "true")
  if (row.input_type === "json")
    return JSON.stringify(row.value ?? null, null, 2)
  return String(row.value ?? "")
}

function serialize(raw: string, inputType: string) {
  if (inputType === "boolean") return raw === "true" ? "true" : "false"
  if (inputType === "number") {
    if (!raw.trim() || !Number.isFinite(Number(raw)))
      throw new Error("请输入有效数字。")
    return String(Number(raw))
  }
  if (inputType === "json") return JSON.stringify(JSON.parse(raw))
  return JSON.stringify(raw)
}

export default function SiteSettingsPage() {
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [report, setReport] = useState<{
    saved: number
    failed?: string
    pending: number
  }>()
  const [newOpen, setNewOpen] = useState(false)
  const [newType, setNewType] = useState("text")
  const [deletion, setDeletion] = useState<Setting | null>(null)
  const client = useQueryClient()
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => api<Setting[]>(`${endpoint}/list`, { signal }),
  })
  const changes = (query.data ?? []).filter(
    (row) =>
      drafts[row.id] !== undefined && drafts[row.id] !== displayValue(row)
  )

  const save = useMutation({
    mutationFn: async (items: Setting[]) => {
      const updates = items.map((row) => {
        try {
          return {
            row,
            raw: drafts[row.id],
            value: serialize(drafts[row.id], row.input_type),
          }
        } catch {
          throw new Error(`「${row.label || row.key}」的值不符合其输入类型。`)
        }
      })
      const saved: typeof updates = []
      let failed: string | undefined
      for (const item of updates) {
        try {
          await api(`${endpoint}/${item.row.id}`, {
            method: "PUT",
            body: { value: item.value },
          })
          saved.push(item)
        } catch (error) {
          failed = `「${item.row.label || item.row.key}」保存失败。 ${errorText(error)}`
          break
        }
      }
      return {
        saved,
        failed,
        pending: updates.length - saved.length - (failed ? 1 : 0),
      }
    },
    onSuccess: (result) => {
      const savedValues = new Map(
        result.saved.map((item) => [item.row.id, item.value])
      )
      client.setQueryData<Setting[]>(queryKey, (current) =>
        current?.map((row) => {
          const value = savedValues.get(row.id)
          return value === undefined
            ? row
            : { ...row, value: JSON.parse(value) as unknown }
        })
      )
      setDrafts((current) => {
        const next = { ...current }
        for (const item of result.saved)
          if (next[item.row.id] === item.raw) delete next[item.row.id]
        return next
      })
      setReport({
        saved: result.saved.length,
        failed: result.failed,
        pending: result.pending,
      })
    },
  })
  const create = useMutation({
    mutationFn: (fields: FormData) => {
      const key = String(fields.get("key") ?? "").trim()
      if (!key) throw new Error("请输入配置键。")
      return api(endpoint, {
        method: "POST",
        body: {
          key,
          label: fields.get("label"),
          group: String(fields.get("group")).trim() || "basic",
          input_type: newType,
          description: fields.get("description"),
          sort: Number(fields.get("sort")),
          value: serialize(String(fields.get("value") ?? "false"), newType),
        },
      })
    },
    onSuccess: () => {
      setNewOpen(false)
      return client.invalidateQueries({ queryKey })
    },
  })
  const remove = useMutation({
    mutationFn: (id: number) => api(`${endpoint}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeletion(null)
      return client.invalidateQueries({ queryKey })
    },
  })

  function submitNew(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!create.isPending) create.mutate(new FormData(event.currentTarget))
  }

  const groups = new Map<string, Setting[]>()
  for (const row of query.data ?? []) {
    const group = groups.get(row.group) ?? []
    group.push(row)
    groups.set(row.group, group)
  }
  return (
    <Page
      title="站点设置"
      actions={
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={save.isPending}
            onClick={() => {
              setNewType("text")
              create.reset()
              setNewOpen(true)
            }}
          >
            新增设置
          </Button>
          <Button
            disabled={!changes.length || save.isPending}
            onClick={() => {
              setReport(undefined)
              save.mutate(changes)
            }}
          >
            {save.isPending ? "保存中…" : `保存修改（${changes.length}）`}
          </Button>
        </div>
      }
    >
      {report && (
        <Alert
          role="status"
          variant={report.failed ? "destructive" : "default"}
        >
          <AlertDescription>
            已保存 {report.saved} 项。
            {report.failed &&
              `${report.failed} 尚有 ${report.pending} 项未提交，可保留输入后重试。`}
          </AlertDescription>
        </Alert>
      )}
      {save.isError && <RequestError error={save.error} />}
      {query.isPending ? (
        <Loading />
      ) : query.isError && !query.data ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : !groups.size ? (
        <NoResults title="暂无站点设置" />
      ) : (
        <div className="grid max-w-3xl gap-6">
          {[...groups].map(([group, rows]) => (
            <section key={group} className="grid gap-3">
              <h2 className="text-sm font-semibold">
                {groupNames[group] ?? group}
              </h2>
              {rows.map((row) => {
                const id = `setting-${row.id}`
                const value = drafts[row.id] ?? displayValue(row)
                const update = (raw: string) =>
                  setDrafts((current) => ({ ...current, [row.id]: raw }))
                return (
                  <Field key={row.id}>
                    <div className="flex items-center justify-between gap-2">
                      <FieldLabel htmlFor={id}>
                        {row.label || row.key}
                      </FieldLabel>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={save.isPending}
                        onClick={() => {
                          remove.reset()
                          setDeletion(row)
                        }}
                      >
                        删除
                      </Button>
                    </div>
                    {row.input_type === "boolean" ? (
                      <Checkbox
                        id={id}
                        disabled={save.isPending}
                        checked={value === "true"}
                        onCheckedChange={(checked) => update(String(checked))}
                      />
                    ) : row.input_type === "json" ? (
                      <Textarea
                        id={id}
                        rows={5}
                        value={value}
                        disabled={save.isPending}
                        onChange={(event) => update(event.target.value)}
                      />
                    ) : (
                      <Input
                        id={id}
                        type={row.input_type === "number" ? "number" : "text"}
                        step="any"
                        value={value}
                        disabled={save.isPending}
                        onChange={(event) => update(event.target.value)}
                      />
                    )}
                    <FieldDescription>
                      {row.key}
                      {row.description && ` · ${row.description}`}
                    </FieldDescription>
                  </Field>
                )
              })}
            </section>
          ))}
        </div>
      )}
      <Dialog
        open={newOpen}
        onOpenChange={(open) => {
          if (!create.isPending) setNewOpen(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新增站点设置</DialogTitle>
            <DialogDescription>设置键、显示名称和数据类型</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitNew}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="new-key">设置键</FieldLabel>
                <Input id="new-key" name="key" required />
              </Field>
              <Field>
                <FieldLabel htmlFor="new-label">显示名称</FieldLabel>
                <Input id="new-label" name="label" />
              </Field>
              <Field>
                <FieldLabel htmlFor="new-group">分组</FieldLabel>
                <Input id="new-group" name="group" defaultValue="basic" />
              </Field>
              <Field>
                <FieldLabel htmlFor="new-type">数据类型</FieldLabel>
                <NativeSelect
                  id="new-type"
                  value={newType}
                  onChange={(event) => setNewType(event.target.value)}
                >
                  {Object.entries(types).map(([value, label]) => (
                    <NativeSelectOption key={value} value={value}>
                      {label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="new-value">初始值</FieldLabel>
                {newType === "boolean" ? (
                  <NativeSelect id="new-value" name="value">
                    <NativeSelectOption value="false">否</NativeSelectOption>
                    <NativeSelectOption value="true">是</NativeSelectOption>
                  </NativeSelect>
                ) : (
                  <Input
                    key={newType}
                    id="new-value"
                    name="value"
                    type={newType === "number" ? "number" : "text"}
                    step="any"
                    required={newType !== "text"}
                  />
                )}
              </Field>
              <Field>
                <FieldLabel htmlFor="new-sort">排序</FieldLabel>
                <Input
                  id="new-sort"
                  name="sort"
                  type="number"
                  defaultValue={0}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="new-description">描述</FieldLabel>
                <Input id="new-description" name="description" />
              </Field>
              {create.isError && <RequestError error={create.error} />}
              <DialogFooter>
                <Button
                  variant="outline"
                  type="button"
                  disabled={create.isPending}
                  onClick={() => setNewOpen(false)}
                >
                  取消
                </Button>
                <Button type="submit" disabled={create.isPending}>
                  新增
                </Button>
              </DialogFooter>
            </FieldGroup>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={!!deletion}
        onClose={() => setDeletion(null)}
        title="删除站点设置"
        action={() => {
          if (deletion) remove.mutate(deletion.id)
        }}
        pending={remove.isPending}
        error={remove.error}
      >
        删除「{deletion?.label || deletion?.key}」会影响配置读取。
      </ConfirmAction>
    </Page>
  )
}
