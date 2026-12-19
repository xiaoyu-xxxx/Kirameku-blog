import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { FileInput } from "@/components/admin/file-input"
import { Textarea } from "@/components/ui/textarea"
import { Loading, Page, RequestError } from "@/components/admin/page"
import { api } from "@/lib/api"
import type { Profile } from "@/features/auth/session"

export function AboutPage() {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ["about"],
    queryFn: ({ signal }) =>
      api<{ cover: string; content: string }>("/api/about", { signal }),
  })
  const [saved, setSaved] = useState(false)
  const save = useMutation({
    mutationFn: (body: { cover: string; content: string }) =>
      api<typeof body>("/api/about", { method: "PUT", body }),
    onSuccess: (value) => {
      client.setQueryData(["about"], value)
      setSaved(true)
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (save.isPending) return
    const payload = new FormData(event.currentTarget)
    save.mutate({
      cover: String(payload.get("cover")),
      content: String(payload.get("content")),
    })
  }

  return (
    <Page title="关于页">
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <form
          className="max-w-3xl"
          onSubmit={submit}
          onChange={() => setSaved(false)}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="about-cover">封面</FieldLabel>
              <Input
                id="about-cover"
                name="cover"
                defaultValue={query.data.cover}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="about-content">正文</FieldLabel>
              <Textarea
                id="about-content"
                name="content"
                rows={12}
                defaultValue={query.data.content}
              />
            </Field>
            {save.isError && <RequestError error={save.error} />}
            {saved && (
              <Alert role="status">
                <AlertDescription>关于页已保存</AlertDescription>
              </Alert>
            )}
            <Button className="w-fit" type="submit" disabled={save.isPending}>
              {save.isPending ? "保存中…" : "保存"}
            </Button>
          </FieldGroup>
        </form>
      )}
    </Page>
  )
}

export function AccountPage() {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ["profile"],
    queryFn: async ({ signal }) =>
      (await api<{ data: Profile }>("/api/auth/me", { signal })).data,
  })
  const [saved, setSaved] = useState(false)
  const [avatar, setAvatar] = useState<string>()
  const upload = useMutation({
    mutationFn: (file: File) => {
      const body = new FormData()
      body.set("file", file)
      return api<{ url: string }>("/api/upload/image", { method: "POST", body })
    },
    onSuccess: (result) => setAvatar(result.url),
  })
  const save = useMutation({
    mutationFn: (body: {
      nickname: string
      email: string
      bio: string
      avatar: string
    }) => api("/api/auth/me", { method: "PUT", body }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["profile"] })
      setSaved(true)
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (save.isPending || upload.isPending) return
    const payload = new FormData(event.currentTarget)
    save.mutate({
      nickname: String(payload.get("nickname")),
      email: String(payload.get("email")),
      bio: String(payload.get("bio")),
      avatar: String(payload.get("avatar")),
    })
  }

  return (
    <Page title="账户设置">
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <form
          className="max-w-lg"
          onSubmit={submit}
          onChange={() => setSaved(false)}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="account-username">用户名</FieldLabel>
              <Input
                id="account-username"
                value={query.data.username}
                readOnly
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="account-nickname">昵称</FieldLabel>
              <Input
                id="account-nickname"
                name="nickname"
                defaultValue={query.data.nickname}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="account-email">邮箱</FieldLabel>
              <Input
                id="account-email"
                name="email"
                type="email"
                defaultValue={query.data.email}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="account-avatar">头像 URL</FieldLabel>
              <Input
                id="account-avatar"
                name="avatar"
                value={avatar ?? query.data.avatar}
                onChange={(event) => setAvatar(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="account-upload">上传头像</FieldLabel>
              <FileInput
                id="account-upload"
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
              <FieldLabel htmlFor="account-bio">个人简介</FieldLabel>
              <Textarea
                id="account-bio"
                name="bio"
                defaultValue={query.data.description}
              />
            </Field>
            {(save.isError || upload.isError) && (
              <RequestError error={save.error ?? upload.error} />
            )}
            {saved && (
              <Alert role="status">
                <AlertDescription>账户信息已保存</AlertDescription>
              </Alert>
            )}
            <Button
              className="w-fit"
              type="submit"
              disabled={save.isPending || upload.isPending}
            >
              {save.isPending ? "保存中…" : "保存"}
            </Button>
          </FieldGroup>
        </form>
      )}
    </Page>
  )
}
