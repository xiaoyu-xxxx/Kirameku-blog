import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useSearchParams } from "react-router"
import { Plus, Search, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { StatusFilter } from "@/components/admin/records"
import { PostRow } from "./post-row"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { Loading, NoResults, Page, RequestError } from "@/components/admin/page"
import { PageNavigation } from "@/components/admin/page-navigation"
import { api, apiPath } from "@/lib/api"

import { postStatus, type Post } from "./post"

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

  const keyword = search.get("q")?.trim().slice(0, 200) ?? ""
  const requestedSort = search.get("sort") ?? ""
  const sort = ["updated", "oldest", "views"].includes(requestedSort)
    ? requestedSort
    : ""
  const listSearch = search.size ? "?" + search.toString() : ""

  function update(next: {
    page?: number
    status?: string
    size?: number
    q?: string
    sort?: string
  }) {
    const query = apiPath("", {
      page: 1,
      size,
      status,
      q: keyword,
      sort,
      ...next,
    })
    setSearch(query)
  }

  const table = useQuery({
    queryKey: ["posts", { status, page, size, keyword, sort }],
    queryFn: async ({ signal }) => {
      const [items, { count }] = await Promise.all([
        api<Post[]>(
          apiPath("/api/posts", { status, page, size, q: keyword, sort }),
          { signal }
        ),
        api<{ count: number }>(
          apiPath("/api/posts/count", { status, q: keyword }),
          {
            signal,
          }
        ),
      ])
      return { items, count }
    },
  })
  const last = table.data
    ? Math.max(1, Math.ceil(table.data.count / size))
    : undefined
  useEffect(() => {
    if (last !== undefined && last < page) {
      setSearch(apiPath("", { page: last, size, status, q: keyword, sort }), {
        replace: true,
      })
    }
  }, [last, page, setSearch, size, status, keyword, sort])

  const remove = useMutation({
    mutationFn: (id: number) => api(`/api/posts/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setSelected(null)
      void client.invalidateQueries({ queryKey: ["dashboard"] })
      return client.invalidateQueries({ queryKey: ["posts"] })
    },
  })

  return (
    <Page
      title="文章管理"
      actions={
        <Button
          nativeButton={false}
          render={<Link to={"/post/edit" + listSearch} />}
        >
          <Plus data-icon="inline-start" />
          写文章
        </Button>
      }
    >
      <div className="list-tools">
        <StatusFilter
          label="文章状态"
          options={postStatus}
          value={status}
          onChange={(status) => update({ status })}
        />
        <form
          key={listSearch}
          role="search"
          className="record-search"
          onSubmit={(event) => {
            event.preventDefault()
            const q = String(
              new FormData(event.currentTarget).get("q") ?? ""
            ).trim()
            update({ q })
          }}
        >
          <Input
            defaultValue={keyword}
            name="q"
            maxLength={200}
            placeholder="搜索文章标题"
            aria-label="搜索文章标题"
          />
          <Button
            type="submit"
            variant="ghost"
            size="icon-sm"
            aria-label="搜索"
          >
            <Search />
          </Button>
          {keyword && (
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label="清除搜索"
              onClick={() => update({ q: "" })}
            >
              <X />
            </Button>
          )}
        </form>
        <NativeSelect
          aria-label="文章排序"
          value={sort}
          onChange={(event) => update({ sort: event.target.value })}
        >
          <NativeSelectOption value="">置顶优先</NativeSelectOption>
          <NativeSelectOption value="updated">最近修改</NativeSelectOption>
          <NativeSelectOption value="oldest">最早修改</NativeSelectOption>
          <NativeSelectOption value="views">浏览最多</NativeSelectOption>
        </NativeSelect>
        <NativeSelect
          aria-label="每页条数"
          value={size}
          onChange={(event) => update({ size: Number(event.target.value) })}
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
            <NoResults
              title={status || keyword ? "没有符合条件的文章" : "暂无文章"}
            >
              {(status || keyword) && (
                <Button
                  variant="outline"
                  onClick={() => update({ status: "", q: "" })}
                >
                  清除筛选
                </Button>
              )}
            </NoResults>
          ) : (
            <Table className="records posts-table">
              <TableHeader>
                <TableRow>
                  {[
                    "文章标题",
                    "分类",
                    "状态",
                    "浏览 / 点赞",
                    "修改时间",
                    "操作",
                  ].map((label) => (
                    <TableHead key={label}>{label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.data.items.map((post) => (
                  <PostRow
                    key={post.id}
                    post={post}
                    label={postStatus[post.status] ?? post.status}
                    search={listSearch}
                    busy={table.isFetching || remove.isPending}
                    onDelete={() => {
                      remove.reset()
                      setSelected(post)
                    }}
                  />
                ))}
              </TableBody>
            </Table>
          )}
          <PageNavigation
            page={page}
            size={size}
            total={table.data.count}
            onChange={(page) => update({ page })}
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
