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

type Album = {
  id: number
  title: string
  description: string
  cover: string
  photo_count: number
  sort: number
}
type Photo = {
  id: number
  album_id: number
  url: string
  caption: string
  orientation: string
  sort: number
}
const endpoint = "/api/albums"
const key = ["albums"]

function photoSource(value: string) {
  try {
    const url = new URL(value, window.location.origin)
    return value && ["https:", "http:"].includes(url.protocol)
      ? url.href
      : undefined
  } catch {
    return undefined
  }
}

function Photos({ album }: { album: Album }) {
  const [newPhoto, setNewPhoto] = useState(false)
  const [selected, setSelected] = useState<Photo | null>(null)
  const [url, setUrl] = useState("")
  const [orientation, setOrientation] = useState("landscape")
  const client = useQueryClient()
  const photos = useQuery({
    queryKey: [...key, album.id],
    queryFn: ({ signal }) =>
      api<Photo[]>(`${endpoint}/${album.id}/photos`, { signal }),
  })
  const upload = useMutation({
    mutationFn: (file: File) => {
      const body = new FormData()
      body.set("file", file)
      return api<{ url: string; orientation: string }>("/api/upload/image", {
        method: "POST",
        body,
      })
    },
    onSuccess: (value) => {
      setUrl(value.url)
      setOrientation(value.orientation || "landscape")
    },
  })
  const create = useMutation({
    mutationFn: (form: FormData) =>
      api(`${endpoint}/photos`, {
        method: "POST",
        body: {
          album_id: album.id,
          url: url.trim(),
          orientation,
          caption: form.get("caption"),
          sort: Number(form.get("sort")),
        },
      }),
    onSuccess: () => {
      setNewPhoto(false)
      return client.invalidateQueries({ queryKey: key })
    },
  })
  const remove = useMutation({
    mutationFn: (id: number) =>
      api(`${endpoint}/photos/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setSelected(null)
      return client.invalidateQueries({ queryKey: key })
    },
  })

  return (
    <div className="grid gap-3">
      <div>
        <Button
          size="sm"
          onClick={() => {
            setUrl("")
            setOrientation("landscape")
            upload.reset()
            create.reset()
            setNewPhoto(true)
          }}
        >
          添加照片
        </Button>
      </div>
      {photos.isPending ? (
        <Loading />
      ) : photos.isError ? (
        <RequestError
          error={photos.error}
          retry={() => void photos.refetch()}
        />
      ) : !photos.data.length ? (
        <NoResults title="相册暂无照片" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {["照片", "说明", "方向", "排序", "操作"].map((label) => (
                <TableHead key={label}>{label}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {photos.data.map((photo) => (
              <TableRow key={photo.id}>
                <TableCell>
                  {photoSource(photo.url) ? (
                    <a
                      href={photoSource(photo.url)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={photoSource(photo.url)}
                        alt={photo.caption || `照片 #${photo.id}`}
                        className="h-14 w-20 rounded-md object-cover"
                        loading="lazy"
                      />
                    </a>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>{photo.caption || "—"}</TableCell>
                <TableCell>{photo.orientation}</TableCell>
                <TableCell>{photo.sort}</TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      remove.reset()
                      setSelected(photo)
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
        open={newPhoto}
        onOpenChange={(open) => {
          if (!create.isPending && !upload.isPending) setNewPhoto(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>添加照片</DialogTitle>
            <DialogDescription>{album.title}</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (!create.isPending && !upload.isPending && photoSource(url))
                create.mutate(new FormData(event.currentTarget))
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="photo-url">照片 URL</FieldLabel>
                <Input
                  id="photo-url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="photo-file">上传图片</FieldLabel>
                <Input
                  id="photo-file"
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
              <Field>
                <FieldLabel htmlFor="photo-caption">说明</FieldLabel>
                <Input id="photo-caption" name="caption" />
              </Field>
              <Field>
                <FieldLabel htmlFor="photo-orientation">方向</FieldLabel>
                <NativeSelect
                  id="photo-orientation"
                  value={orientation}
                  onChange={(event) => setOrientation(event.target.value)}
                >
                  {Object.entries({
                    landscape: "横图",
                    portrait: "竖图",
                    square: "方图",
                  }).map(([value, label]) => (
                    <NativeSelectOption key={value} value={value}>
                      {label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="photo-sort">排序</FieldLabel>
                <Input
                  id="photo-sort"
                  name="sort"
                  type="number"
                  defaultValue={0}
                />
              </Field>
              {(create.isError || upload.isError) && (
                <RequestError error={create.error ?? upload.error} />
              )}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={create.isPending || upload.isPending}
                  onClick={() => setNewPhoto(false)}
                >
                  取消
                </Button>
                <Button
                  type="submit"
                  disabled={
                    create.isPending || upload.isPending || !photoSource(url)
                  }
                >
                  添加
                </Button>
              </DialogFooter>
            </FieldGroup>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmAction
        title="删除照片"
        open={!!selected}
        onClose={() => setSelected(null)}
        pending={remove.isPending}
        error={remove.error}
        action={() => {
          if (selected) remove.mutate(selected.id)
        }}
      >
        确认删除相册「{album.title}」中的照片 #{selected?.id}？
      </ConfirmAction>
    </div>
  )
}

export default function AlbumsPage() {
  const [edit, setEdit] = useState<Album | "new" | null>(null)
  const [deletion, setDeletion] = useState<Album | null>(null)
  const [album, setAlbum] = useState<Album | null>(null)
  const client = useQueryClient()
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api<Album[]>(endpoint, { signal }),
  })
  const current = edit === "new" ? null : edit
  const save = useMutation({
    mutationFn: (form: FormData) =>
      api(current ? `${endpoint}/${current.id}` : endpoint, {
        method: current ? "PUT" : "POST",
        body: { ...Object.fromEntries(form), sort: Number(form.get("sort")) },
      }),
    onSuccess: () => {
      setEdit(null)
      return client.invalidateQueries({ queryKey: key })
    },
  })
  const remove = useMutation({
    mutationFn: (id: number) => api(`${endpoint}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeletion(null)
      return client.invalidateQueries({ queryKey: key })
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!save.isPending) save.mutate(new FormData(event.currentTarget))
  }
  return (
    <Page
      title="相册管理"
      actions={
        <Button
          onClick={() => {
            save.reset()
            setEdit("new")
          }}
        >
          新增相册
        </Button>
      }
    >
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : !query.data.length ? (
        <NoResults title="暂无相册" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {["相册", "简介", "照片数", "排序", "操作"].map((label) => (
                <TableHead key={label}>{label}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{item.title}</TableCell>
                <TableCell className="max-w-80 whitespace-normal">
                  {item.description || "—"}
                </TableCell>
                <TableCell>{item.photo_count}</TableCell>
                <TableCell>{item.sort}</TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setAlbum(item)}
                  >
                    照片管理
                  </Button>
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
          if (!open && !save.isPending) setEdit(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{current ? "编辑相册" : "新增相册"}</DialogTitle>
            <DialogDescription>修改相册展示信息</DialogDescription>
          </DialogHeader>
          {edit && (
            <form onSubmit={submit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="album-title">标题</FieldLabel>
                  <Input
                    id="album-title"
                    name="title"
                    defaultValue={current?.title}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="album-description">简介</FieldLabel>
                  <Textarea
                    id="album-description"
                    name="description"
                    defaultValue={current?.description}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="album-cover">封面 URL</FieldLabel>
                  <Input
                    id="album-cover"
                    name="cover"
                    defaultValue={current?.cover}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="album-sort">排序</FieldLabel>
                  <Input
                    id="album-sort"
                    name="sort"
                    type="number"
                    defaultValue={current?.sort ?? 0}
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
      <Dialog
        open={!!album}
        onOpenChange={(open) => {
          if (!open) setAlbum(null)
        }}
      >
        <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>照片管理</DialogTitle>
            <DialogDescription>{album?.title}</DialogDescription>
          </DialogHeader>
          {album && <Photos key={album.id} album={album} />}
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={!!deletion}
        onClose={() => setDeletion(null)}
        title="删除相册"
        pending={remove.isPending}
        error={remove.error}
        action={() => {
          if (deletion) remove.mutate(deletion.id)
        }}
      >
        删除「{deletion?.title}」会同时删除其照片记录。
      </ConfirmAction>
    </Page>
  )
}
