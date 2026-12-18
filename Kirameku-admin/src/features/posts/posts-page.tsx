import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useSearchParams } from "react-router"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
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
import { PageNavigation } from "@/components/admin/page-navigation"
import { api, apiPath } from "@/lib/api"

export type Post = {
  id: number
  title: string
  slug: string
  description: string
  cover: string
  category: string
  tags: string[]
  status: string
  is_pinned: boolean
  views: number
  likes: number
  word_count: number
  reading_time: number
  published_at: string | null
  updated_at: string
}

export const postStatus: Record<string, string> = {
  published: "已发布",
  draft: "草稿",
  archived: "已归档",
}

export default function PostsPage() {
  const [search, setSearch] = useSearchParams()
  const statusParam = search.get("status") ?? ""
  const status = Object.hasOwn(postStatus, statusParam) ? statusParam : ""
  const pageParam = Number(search.get("page"))
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1
  const requestedSize = Number(search.get("size"))
  const size = [10, 20, 50, 100].includes(requestedSize) ? requestedSize : 20
  const [selected, setSelected] = useState<Post | null>(null)
  const client = useQueryClient()

  function update(nextPage: number, nextSize = size, nextStatus = status) {
    setSearch({
      page: String(nextPage),
      size: String(nextSize),
      ...(nextStatus && { status: nextStatus }),
    })
  }

  const table = useQuery({
    queryKey: ["posts", { status, page, size }],
    queryFn: async ({ signal }) => {
      const [items, { count }] = await Promise.all([
        api<Post[]>(apiPath("/api/posts", { status, page, size }), { signal }),
        api<{ count: number }>(apiPath("/api/posts/count", { status }), {
          signal,
        }),
      ])
      return { items, count }
    },
  })
  const last = table.data
    ? Math.max(1, Math.ceil(table.data.count / size))
    : undefined
  useEffect(() => {
    if (last !== undefined && last < page) {
      setSearch(
        { page: String(last), size: String(size), ...(status && { status }) },
        { replace: true }
      )
    }
  }, [last, page, setSearch, size, status])

  const remove = useMutation({
    mutationFn: (id: number) => api(`/api/posts/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setSelected(null)
      return client.invalidateQueries({ queryKey: ["posts"] })
    },
  })

  return (
    <Page
      title="文章管理"
      actions={
        <Button nativeButton={false} render={<Link to="/post/edit" />}>
          写文章
        </Button>
      }
    >
      <div className="flex flex-wrap gap-2">
        <NativeSelect
          aria-label="文章状态"
          value={status}
          onChange={(event) => update(1, size, event.target.value)}
        >
          <NativeSelectOption value="">全部状态</NativeSelectOption>
          {Object.entries(postStatus).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="每页条数"
          value={size}
          onChange={(event) => update(1, Number(event.target.value))}
        >
          {[10, 20, 50, 100].map((value) => (
            <NativeSelectOption key={value} value={value}>
              每页 {value} 条
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {table.isPending ? (
        <Loading />
      ) : table.isError ? (
        <RequestError error={table.error} retry={() => void table.refetch()} />
      ) : (
        <>
          {table.data.items.length === 0 ? (
            <NoResults title={status ? "没有符合条件的文章" : "暂无文章"}>
              {status && (
                <Button variant="outline" onClick={() => update(1, size, "")}>
                  清除筛选
                </Button>
              )}
            </NoResults>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {[
                    "标题",
                    "状态",
                    "操作",
                    "分类",
                    "标签",
                    "浏览",
                    "点赞",
                    "字数",
                    "阅读时长",
                    "发布时间",
                    "修改时间",
                  ].map((label) => (
                    <TableHead key={label}>{label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.data.items.map((post) => (
                  <TableRow key={post.id}>
                    <TableCell className="min-w-40 whitespace-normal">
                      <Link
                        className="font-medium hover:underline"
                        to={`/post/edit/${post.id}`}
                      >
                        {post.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        #{post.id}
                        {post.is_pinned && " · 置顶"}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          post.status === "published" ? "default" : "secondary"
                        }
                      >
                        {postStatus[post.status] ?? post.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        nativeButton={false}
                        variant="ghost"
                        size="sm"
                        render={<Link to={`/post/edit/${post.id}`} />}
                      >
                        编辑
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={table.isFetching}
                        onClick={() => {
                          remove.reset()
                          setSelected(post)
                        }}
                      >
                        删除
                      </Button>
                    </TableCell>
                    <TableCell>{post.category || "—"}</TableCell>
                    <TableCell>{post.tags.join("、") || "—"}</TableCell>
                    <TableCell>{post.views}</TableCell>
                    <TableCell>{post.likes}</TableCell>
                    <TableCell>{post.word_count}</TableCell>
                    <TableCell>{post.reading_time} 分钟</TableCell>
                    <TableCell>
                      {post.published_at?.replace("T", " ").slice(0, 19) ?? "—"}
                    </TableCell>
                    <TableCell>
                      {post.updated_at.replace("T", " ").slice(0, 19)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <PageNavigation
            page={page}
            size={size}
            total={table.data.count}
            onChange={(value) => update(value)}
          />
        </>
      )}
      <ConfirmAction
        open={!!selected}
        onClose={() => setSelected(null)}
        title="删除文章"
        action={() => {
          if (selected) remove.mutate(selected.id)
        }}
        pending={remove.isPending}
        error={remove.error}
      >
        确认删除「{selected?.title}」？此操作无法撤销。
      </ConfirmAction>
    </Page>
  )
}
