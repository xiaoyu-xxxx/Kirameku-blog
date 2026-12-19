import { useState } from "react"
import { Link } from "react-router"
import { ChevronDown, Eye, Heart, Pin, SquarePen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TableRow, TableCell } from "@/components/ui/table"
import {
  RecordStatus,
  Thumbnail,
  DeleteButton,
} from "@/components/admin/records"
import type { Post } from "./post"

function timestamp(value: string | null) {
  return value?.replace("T", " ").slice(0, 19) ?? "—"
}

export function PostRow({
  post,
  label,
  search,
  busy,
  onDelete,
}: {
  post: Post
  label: string
  search: string
  busy: boolean
  onDelete: () => void
}) {
  const [open, expand] = useState(false)
  const href = `/post/edit/${post.id}${search}`
  return (
    <>
      <TableRow className="record-line" data-expanded={open}>
        <TableCell className="record-main">
          <Link to={href} className="post-link" title={post.title}>
            <Thumbnail src={post.cover} />
            <div className="min-w-0">
              <div className="line-clamp-2 font-medium wrap-anywhere">
                {post.is_pinned && (
                  <Pin
                    aria-label="置顶"
                    className="mr-1 inline size-3.5 text-primary"
                  />
                )}
                {post.title}
              </div>
              <div className="mt-1 truncate text-xs text-muted-foreground">
                #{post.id} · {post.tags.join(" / ") || "无标签"}
              </div>
            </div>
          </Link>
        </TableCell>
        <TableCell className="post-category">
          <span className="line-clamp-2 wrap-anywhere">
            {post.category || "未分类"}
          </span>
        </TableCell>
        <TableCell className="record-state">
          <RecordStatus value={post.status}>{label}</RecordStatus>
        </TableCell>
        <TableCell className="post-views">
          <div className="inline-stat">
            <Eye aria-label="浏览" />
            {post.views.toLocaleString()}
          </div>
          <div className="inline-stat">
            <Heart aria-label="点赞" />
            {post.likes.toLocaleString()}
          </div>
        </TableCell>
        <TableCell className="record-time">
          <time dateTime={post.updated_at}>
            {post.updated_at.slice(0, 10)}
            <small>{post.updated_at.slice(11, 16)}</small>
          </time>
        </TableCell>
        <TableCell className="record-buttons">
          <div className="row-actions">
            <Button
              nativeButton={false}
              variant="outline"
              size="sm"
              render={<Link to={href} />}
            >
              <SquarePen data-icon="inline-start" />
              编辑
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={open}
              onClick={() => expand(!open)}
            >
              {open ? "收起" : "详情"}
              <ChevronDown
                data-icon="inline-end"
                className={open ? "rotate-180" : undefined}
              />
            </Button>
            <DeleteButton disabled={busy} onClick={onDelete} />
          </div>
        </TableCell>
      </TableRow>
      {open && (
        <TableRow className="record-details">
          <TableCell colSpan={6}>
            <dl className="post-facts">
              {Object.entries({
                分类: post.category || "未分类",
                标签: post.tags.join("、") || "—",
                字数: post.word_count.toLocaleString(),
                阅读时长: post.reading_time + " 分钟",
                发布时间: timestamp(post.published_at),
                修改时间: timestamp(post.updated_at),
                "URL 别名": post.slug,
                摘要: post.description || "—",
              }).map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </TableCell>
        </TableRow>
      )}
    </>
  )
}
