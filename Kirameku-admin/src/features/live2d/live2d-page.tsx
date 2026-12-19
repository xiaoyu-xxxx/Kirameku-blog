import { useEffect, useRef, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { FileInput } from "@/components/admin/file-input"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { Loading, NoResults, Page, RequestError } from "@/components/admin/page"
import { api } from "@/lib/api"
import { LivePreviewController, skinModelJsonUrl } from "./preview-capture"

type Skin = {
  id: number
  model_id: number
  rel_path: string
  entry_json?: string
  cubism_family?: string
  label: string
  sort: number
  enabled: boolean
  preview_url?: string
  preview_kind?: string
}
type Model = {
  id: number
  slug: string
  name: string
  sort: number
  enabled: boolean
  default_skin_id: number | null
  package_size: number
  file_count: number
  source: string
  skin_count: number
  preview_url?: string
}
type Detail = Model & { skins: Skin[] }
type Defaults = {
  default_model_id: number | null
  default_skin_id: number | null
}
type ImportResult = {
  models: number
  skins: number
  skipped: boolean
  message: string
}
type Edit =
  | { type: "model"; model: Model }
  | { type: "skin"; skin: Skin }
  | { type: "upload" }
  | { type: "append"; model: Model }
type Dangerous =
  | { type: "model"; model: Model }
  | { type: "cache"; skin: Skin }
  | { type: "import" }

const endpoint = "/api/live2d"
const key = ["live2d"]
let stageQueue: Promise<void> = Promise.resolve()

function Preview({ skin }: { skin: Skin }) {
  const container = useRef<HTMLDivElement>(null)
  const controller = useRef<LivePreviewController | null>(null)
  const active = useRef<AbortController | null>(null)
  const [result, setResult] = useState<"loading" | "ready" | "error">("loading")
  const [attempt, setAttempt] = useState(0)
  const client = useQueryClient()
  const url = skinModelJsonUrl(skin.rel_path, skin.entry_json)
  useEffect(() => {
    const host = container.current
    if (!host) return
    const abort = new AbortController()
    active.current = abort
    let instance: LivePreviewController | undefined
    const load = stageQueue.then(async () => {
      if (abort.signal.aborted) return
      instance = new LivePreviewController()
      controller.current = instance
      instance.mount(host)
      try {
        await instance.load({ modelJsonUrl: url, signal: abort.signal })
        if (!abort.signal.aborted) setResult("ready")
      } catch {
        if (!abort.signal.aborted) setResult("error")
      }
    })
    stageQueue = load.catch(() => undefined)
    return () => {
      abort.abort()
      controller.current = null
      stageQueue = stageQueue.then(() => {
        instance?.destroy()
      })
    }
  }, [attempt, url])

  const capture = useMutation({
    mutationFn: async () => {
      const signal = active.current?.signal
      const blob = await controller.current?.snapshot(signal)
      if (!blob || signal?.aborted) throw new Error("预览尚未就绪。")
      const body = new FormData()
      body.set("file", blob, `preview-${skin.id}.png`)
      return api(`${endpoint}/skins/${skin.id}/preview-cache`, {
        method: "POST",
        body,
        signal,
      })
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  })

  return (
    <div className="grid gap-3">
      <div className="relative min-h-72 overflow-hidden rounded-lg border md:h-[clamp(320px,55vh,640px)]">
        <div
          ref={container}
          className="absolute inset-0"
          aria-label={`${skin.label} 模型预览`}
        />
        {result === "loading" && (
          <p
            role="status"
            className="relative p-3 text-sm text-muted-foreground"
          >
            正在加载模型…
          </p>
        )}
        {result === "error" && (
          <div className="relative flex h-full flex-col items-center justify-center gap-2 p-3">
            {skin.preview_url && (
              <img
                className="max-h-52 object-contain"
                src={skin.preview_url}
                alt={`${skin.label} 缓存预览`}
              />
            )}
            <p className="text-sm text-muted-foreground">实时预览加载失败</p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setResult("loading")
                setAttempt((value) => value + 1)
              }}
            >
              重试
            </Button>
          </div>
        )}
      </div>
      <Button
        className="w-fit"
        variant="outline"
        disabled={result !== "ready" || capture.isPending}
        onClick={() => capture.mutate()}
      >
        {capture.isPending ? "生成中…" : "生成预览并保存"}
      </Button>
      {capture.isSuccess && (
        <p role="status" className="text-sm text-muted-foreground">
          预览缓存已更新
        </p>
      )}
      {capture.isError && <RequestError error={capture.error} />}
    </div>
  )
}

function ModelEditor({
  editor,
  busy,
  error,
  close,
  save,
}: {
  editor: Edit
  busy: boolean
  error: unknown
  close: () => void
  save: (data: FormData, enabled: boolean) => void
}) {
  const [enabled, setEnabled] = useState(
    editor.type === "model"
      ? editor.model.enabled
      : editor.type === "skin"
        ? editor.skin.enabled
        : editor.type === "upload"
  )
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!busy) save(new FormData(event.currentTarget), enabled)
  }
  return (
    <form onSubmit={submit}>
      <FieldGroup>
        {editor.type === "model" && (
          <Field>
            <FieldLabel htmlFor="live-name">模型名称</FieldLabel>
            <Input
              id="live-name"
              name="name"
              defaultValue={editor.model.name}
              required
            />
          </Field>
        )}
        {editor.type === "skin" && (
          <Field>
            <FieldLabel htmlFor="live-label">皮肤名称</FieldLabel>
            <Input
              id="live-label"
              name="label"
              defaultValue={editor.skin.label}
            />
          </Field>
        )}
        {(editor.type === "skin" || editor.type === "model") && (
          <Field>
            <FieldLabel htmlFor="live-sort">排序</FieldLabel>
            <Input
              id="live-sort"
              type="number"
              name="sort"
              defaultValue={
                editor.type === "model" ? editor.model.sort : editor.skin.sort
              }
            />
          </Field>
        )}
        {editor.type === "upload" && (
          <>
            <Field>
              <FieldLabel htmlFor="live-upload-name">模型名称</FieldLabel>
              <Input id="live-upload-name" name="name" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="live-slug">模型标识</FieldLabel>
              <Input id="live-slug" name="slug" required />
            </Field>
          </>
        )}
        {(editor.type === "upload" || editor.type === "append") && (
          <Field>
            <FieldLabel htmlFor="live-file">ZIP 文件</FieldLabel>
            <FileInput
              id="live-file"
              name="file"
              accept=".zip,application/zip"
              required
            />
          </Field>
        )}
        <Field orientation="horizontal">
          <Checkbox
            id="live-enabled"
            checked={enabled}
            onCheckedChange={setEnabled}
          />
          <FieldLabel htmlFor="live-enabled">
            {editor.type === "append" ? "设为模型默认皮肤" : "启用"}
          </FieldLabel>
        </Field>
        {!!error && <RequestError error={error} />}
        <DialogFooter>
          <Button
            variant="outline"
            type="button"
            disabled={busy}
            onClick={close}
          >
            取消
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "处理中…" : "保存"}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}

export default function Live2dPage() {
  const [selectedModelId, setSelectedModelId] = useState<number>()
  const [selectedSkinId, setSelectedSkinId] = useState<number>()
  const [editor, setEditor] = useState<Edit | null>(null)
  const [danger, setDanger] = useState<Dangerous | null>(null)
  const [notice, setNotice] = useState("")
  const client = useQueryClient()
  const models = useQuery({
    queryKey: [...key, "models"],
    queryFn: ({ signal }) => api<Model[]>(`${endpoint}/models`, { signal }),
  })
  const defaults = useQuery({
    queryKey: [...key, "defaults"],
    queryFn: ({ signal }) => api<Defaults>(`${endpoint}/defaults`, { signal }),
  })
  const chosen =
    models.data?.find((model) => model.id === selectedModelId) ??
    models.data?.[0]
  const detail = useQuery({
    queryKey: [...key, "model", chosen?.id],
    queryFn: ({ signal }) =>
      api<Detail>(`${endpoint}/models/${chosen?.id}`, { signal }),
    enabled: !!chosen,
  })
  const skins = detail.data?.skins ?? []
  const skin =
    skins.find((candidate) => candidate.id === selectedSkinId) ??
    skins.find((candidate) => detail.data?.default_skin_id === candidate.id) ??
    skins[0]
  const refresh = () => client.invalidateQueries({ queryKey: key })

  const modify = useMutation<
    Model | Skin,
    Error,
    { target: Edit; form: FormData; enabled: boolean }
  >({
    mutationFn: ({
      target,
      form,
      enabled,
    }: {
      target: Edit
      form: FormData
      enabled: boolean
    }) => {
      if (target.type === "skin")
        return api<Skin>(`${endpoint}/skins/${target.skin.id}`, {
          method: "PUT",
          body: {
            label: form.get("label"),
            sort: Number(form.get("sort")),
            enabled,
          },
        })
      if (target.type === "model")
        return api<Model>(`${endpoint}/models/${target.model.id}`, {
          method: "PUT",
          body: {
            name: form.get("name"),
            sort: Number(form.get("sort")),
            enabled,
          },
        })
      form.set(
        target.type === "append" ? "set_as_default" : "enabled",
        String(enabled)
      )
      return api<Detail>(
        target.type === "upload"
          ? `${endpoint}/upload`
          : `${endpoint}/models/${target.model.id}/skins/upload`,
        { method: "POST", body: form }
      )
    },
    onSuccess: (response, variables) => {
      if (variables.target.type === "upload") {
        setSelectedModelId(response.id)
        setSelectedSkinId(undefined)
      }
      setEditor(null)
      return refresh()
    },
  })
  const changeDefault = useMutation({
    mutationFn: ({
      target,
      selected,
      site,
    }: {
      target: Model
      selected: Skin
      site: boolean
    }) =>
      site
        ? api(`${endpoint}/defaults`, {
            method: "PUT",
            body: { default_model_id: target.id, default_skin_id: selected.id },
          })
        : api(`${endpoint}/models/${target.id}`, {
            method: "PUT",
            body: { default_skin_id: selected.id },
          }),
    onSuccess: () => {
      setNotice("默认模型或皮肤已保存")
      return refresh()
    },
  })
  const importModels = useMutation({
    mutationFn: (force: boolean) =>
      api<ImportResult>(`${endpoint}/import?force=${force}`, {
        method: "POST",
      }),
    onSuccess: (value) => {
      setDanger(null)
      setNotice(
        value.message || `已导入 ${value.models} 个模型和 ${value.skins} 套皮肤`
      )
      return refresh()
    },
  })
  const remove = useMutation({
    mutationFn: (target: Exclude<Dangerous, { type: "import" }>) =>
      api(
        target.type === "model"
          ? `${endpoint}/models/${target.model.id}`
          : `${endpoint}/skins/${target.skin.id}/preview-cache`,
        { method: "DELETE" }
      ),
    onSuccess: () => {
      setDanger(null)
      return refresh()
    },
  })

  function openEditor(target: Edit) {
    modify.reset()
    setEditor(target)
  }

  return (
    <Page
      title="看板娘管理"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={importModels.isPending}
            onClick={() => importModels.mutate(false)}
          >
            从本地导入
          </Button>
          <Button
            variant="outline"
            disabled={importModels.isPending}
            onClick={() => {
              importModels.reset()
              setDanger({ type: "import" })
            }}
          >
            强制导入
          </Button>
          <Button onClick={() => openEditor({ type: "upload" })}>
            上传模型 ZIP
          </Button>
        </div>
      }
    >
      {notice && (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      {!danger && importModels.isError && (
        <RequestError error={importModels.error} />
      )}
      {changeDefault.isError && <RequestError error={changeDefault.error} />}
      {defaults.isError && (
        <RequestError
          error={defaults.error}
          retry={() => void defaults.refetch()}
        />
      )}
      {models.isPending ? (
        <Loading />
      ) : models.isError ? (
        <RequestError
          error={models.error}
          retry={() => void models.refetch()}
        />
      ) : !chosen ? (
        <NoResults title="暂无 Live2D 模型" />
      ) : (
        <div className="grid min-w-0 items-start gap-3 min-[1101px]:grid-cols-[minmax(0,6fr)_minmax(0,12fr)_minmax(0,6fr)]">
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>模型</CardTitle>
            </CardHeader>
            <CardContent className="flex max-h-[65vh] flex-col gap-1 overflow-y-auto">
              {models.data?.map((model) => (
                <Button
                  key={model.id}
                  variant={model.id === chosen.id ? "secondary" : "ghost"}
                  aria-pressed={model.id === chosen.id}
                  className="justify-start"
                  onClick={() => {
                    setSelectedModelId(model.id)
                    setSelectedSkinId(undefined)
                  }}
                >
                  <span className="truncate">{model.name}</span>
                  <Badge variant="outline">{model.skin_count}</Badge>
                </Button>
              ))}
              <div className="flex flex-wrap gap-1 border-t pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEditor({ type: "model", model: chosen })}
                >
                  编辑模型
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEditor({ type: "append", model: chosen })}
                >
                  追加皮肤
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    remove.reset()
                    setDanger({ type: "model", model: chosen })
                  }}
                >
                  删除
                </Button>
              </div>
            </CardContent>
          </Card>
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>
                {chosen.name}
                {defaults.data?.default_model_id === chosen.id && " · 全站默认"}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              {detail.isPending ? (
                <Loading />
              ) : detail.isError ? (
                <RequestError
                  error={detail.error}
                  retry={() => void detail.refetch()}
                />
              ) : skin ? (
                <Preview key={skin.id} skin={skin} />
              ) : (
                <NoResults title="模型暂无皮肤" />
              )}
              {skin && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={changeDefault.isPending}
                    onClick={() =>
                      changeDefault.mutate({
                        target: chosen,
                        selected: skin,
                        site: false,
                      })
                    }
                  >
                    设为模型默认
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={changeDefault.isPending}
                    onClick={() =>
                      changeDefault.mutate({
                        target: chosen,
                        selected: skin,
                        site: true,
                      })
                    }
                  >
                    设为全站默认
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>皮肤</CardTitle>
            </CardHeader>
            <CardContent className="flex max-h-[65vh] flex-col gap-1 overflow-y-auto">
              {skins.map((item) => (
                <Button
                  key={item.id}
                  variant={item.id === skin?.id ? "secondary" : "ghost"}
                  aria-pressed={item.id === skin?.id}
                  className="justify-start"
                  onClick={() => setSelectedSkinId(item.id)}
                >
                  <span className="truncate">
                    {item.label || `皮肤 #${item.id}`}
                  </span>
                  {!item.enabled && <Badge variant="outline">停用</Badge>}
                </Button>
              ))}
              {skin && (
                <div className="flex flex-wrap gap-1 border-t pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditor({ type: "skin", skin })}
                  >
                    编辑皮肤
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={skin.preview_kind !== "assembled"}
                    onClick={() => {
                      remove.reset()
                      setDanger({ type: "cache", skin })
                    }}
                  >
                    清理缓存
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
      <Dialog
        open={!!editor}
        onOpenChange={(open) => {
          if (!open && !modify.isPending) setEditor(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editor &&
                {
                  model: "编辑模型",
                  skin: "编辑皮肤",
                  upload: "上传模型",
                  append: "追加皮肤",
                }[editor.type]}
            </DialogTitle>
            <DialogDescription>修改模型设置或从 ZIP 导入资源</DialogDescription>
          </DialogHeader>
          {editor && (
            <ModelEditor
              editor={editor}
              busy={modify.isPending}
              error={modify.error}
              close={() => setEditor(null)}
              save={(form, enabled) =>
                modify.mutate({ target: editor, form, enabled })
              }
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={!!danger}
        onClose={() => setDanger(null)}
        title={
          danger?.type === "import"
            ? "强制导入"
            : danger?.type === "cache"
              ? "清理预览缓存"
              : "删除模型"
        }
        pending={remove.isPending || importModels.isPending}
        error={danger?.type === "import" ? importModels.error : remove.error}
        action={() => {
          if (danger?.type === "import") importModels.mutate(true)
          else if (danger) remove.mutate(danger)
        }}
        confirmLabel={
          danger?.type === "import"
            ? "确认导入"
            : danger?.type === "cache"
              ? "确认清理"
              : "确认删除"
        }
      >
        {danger?.type === "import"
          ? "强制导入可能覆盖已有导入关联。"
          : danger?.type === "cache"
            ? "缓存删除后可重新生成。"
            : `确定删除「${danger?.model.name ?? ""}」？`}
      </ConfirmAction>
    </Page>
  )
}
