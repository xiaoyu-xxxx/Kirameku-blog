import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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

type Friend = {
  id: number
  name: string
  url: string
  avatar: string
  description: string
  sort: number
  is_approved: boolean
  created_at: string
  updated_at: string
}
const key = ["friend-links"]
const endpoint = "/api/friend-links"

function safeUrl(value: string) {
  try {
    const parsed = new URL(value)
    return ["https:", "http:"].includes(parsed.protocol)
      ? parsed.href
      : undefined
  } catch {
    return undefined
  }
}

function FriendForm({
  item,
  close,
}: {
  item: Friend | null
  close: () => void
}) {
  const [name, setName] = useState(item?.name ?? "")
  const [avatar, setAvatar] = useState(item?.avatar ?? "")
  const [description, setDescription] = useState(item?.description ?? "")
  const [approved, setApproved] = useState(item?.is_approved ?? true)
  const client = useQueryClient()
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const body = new FormData()
      body.set("file", await compressImage(file, 800, 0.8))
      return api<{ url: string }>("/api/upload/image", { method: "POST", body })
    },
    onSuccess: (value) => setAvatar(value.url),
  })
  const save = useMutation({
    mutationFn: (fields: FormData) =>
      api(item ? `${endpoint}/${item.id}` : endpoint, {
        method: item ? "PUT" : "POST",
        body: {
          name: name.trim(),
          url: fields.get("url"),
          avatar,
          description,
          sort: Number(fields.get("sort")),
          is_approved: approved,
        },
      }),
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="friend-name">网站名称</FieldLabel>
            <Input
              id="friend-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="friend-url">网站 URL</FieldLabel>
            <Input
              id="friend-url"
              name="url"
              type="url"
              defaultValue={item?.url}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="friend-avatar">头像 URL</FieldLabel>
            <Input
              id="friend-avatar"
              value={avatar}
              onChange={(event) => setAvatar(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="friend-file">上传头像</FieldLabel>
            <Input
              id="friend-file"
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
          <FieldLabel htmlFor="friend-description">简介</FieldLabel>
          <Textarea
            id="friend-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        <div className="flex flex-wrap items-end gap-3">
          <Field className="w-32">
            <FieldLabel htmlFor="friend-sort">排序</FieldLabel>
            <Input
              id="friend-sort"
              name="sort"
              type="number"
              defaultValue={item?.sort ?? 0}
            />
          </Field>
          <Field orientation="horizontal" className="w-fit">
            <Checkbox
              id="friend-approved"
              checked={approved}
              onCheckedChange={setApproved}
            />
            <FieldLabel htmlFor="friend-approved">已审核</FieldLabel>
          </Field>
        </div>
        <Card aria-label="友链卡片预览">
          <CardHeader>
            <div className="flex items-center gap-3">
              {safeUrl(avatar) && (
                <img
                  src={safeUrl(avatar)}
                  alt=""
                  className="size-8 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              )}
              <CardTitle>{name || "网站名称"}</CardTitle>
            </div>
            <CardDescription>{description || "站点简介"}</CardDescription>
          </CardHeader>
        </Card>
        {(save.isError || upload.isError) && (
          <RequestError error={save.error ?? upload.error} />
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={save.isPending || upload.isPending}
            onClick={close}
          >
            取消
          </Button>
          <Button
            type="submit"
            disabled={!name.trim() || save.isPending || upload.isPending}
          >
            保存
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}

export default function FriendLinksPage() {
  const [status, setStatus] = useState("")
  const [edit, setEdit] = useState<Friend | "new" | null>(null)
  const [deletion, setDeletion] = useState<Friend | null>(null)
  const client = useQueryClient()
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api<Friend[]>(`${endpoint}/admin`, { signal }),
  })
  const update = useMutation({
    mutationFn: (item: Friend) =>
      api(`${endpoint}/${item.id}`, {
        method: "PUT",
        body: { is_approved: !item.is_approved },
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  })
  const remove = useMutation({
    mutationFn: (id: number) => api(`${endpoint}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeletion(null)
      return client.invalidateQueries({ queryKey: key })
    },
  })
  const pending = query.data?.filter((item) => !item.is_approved).length
  const visible = query.data?.filter(
    (item) => !status || item.is_approved === (status === "approved")
  )
  return (
    <Page
      title="友链管理"
      actions={<Button onClick={() => setEdit("new")}>新增友链</Button>}
    >
      <div className="flex items-center gap-2">
        <NativeSelect
          value={status}
          aria-label="审核状态"
          onChange={(event) => setStatus(event.target.value)}
        >
          <NativeSelectOption value="">全部</NativeSelectOption>
          <NativeSelectOption value="approved">已审核</NativeSelectOption>
          <NativeSelectOption value="pending">待审核</NativeSelectOption>
        </NativeSelect>
        {pending !== undefined && (
          <Badge variant="secondary">待审核 {pending}</Badge>
        )}
      </div>
      {update.isError && <RequestError error={update.error} />}
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : !visible?.length ? (
        <NoResults title="没有符合条件的友链" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {["站点", "地址", "简介", "审核", "排序", "操作"].map((label) => (
                <TableHead key={label}>{label}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{item.name}</TableCell>
                <TableCell>
                  {safeUrl(item.url) ? (
                    <a
                      href={safeUrl(item.url)}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      {item.url}
                    </a>
                  ) : (
                    item.url
                  )}
                </TableCell>
                <TableCell className="max-w-72 whitespace-normal">
                  {item.description || "—"}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">
                    {item.is_approved ? "已审核" : "待审核"}
                  </Badge>
                </TableCell>
                <TableCell>{item.sort}</TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={update.isPending}
                    onClick={() => update.mutate(item)}
                  >
                    {item.is_approved ? "撤回审核" : "通过审核"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEdit(item)}
                  >
                    编辑
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      remove.reset()
                      setDeletion(item)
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
              {edit === "new" ? "新增友链" : "编辑友链"}
            </DialogTitle>
            <DialogDescription>编辑网站信息并查看卡片预览</DialogDescription>
          </DialogHeader>
          {edit && (
            <FriendForm
              item={edit === "new" ? null : edit}
              close={() => setEdit(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmAction
        title="删除友链"
        open={!!deletion}
        onClose={() => setDeletion(null)}
        pending={remove.isPending}
        error={remove.error}
        action={() => {
          if (deletion) remove.mutate(deletion.id)
        }}
      >
        确认删除「{deletion?.name}」？
      </ConfirmAction>
    </Page>
  )
}
