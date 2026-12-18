import { Button } from "@/components/ui/button"

export function PageNavigation({
  page,
  size,
  total,
  hasMore,
  onChange,
}: {
  page: number
  size: number
  total?: number
  hasMore?: boolean
  onChange: (page: number) => void
}) {
  const last =
    total === undefined ? undefined : Math.max(1, Math.ceil(total / size))
  return (
    <nav
      aria-label="分页"
      className="flex flex-wrap items-center justify-between gap-2"
    >
      <span className="text-sm text-muted-foreground">
        {total === undefined
          ? `第 ${page} 页`
          : `共 ${total} 条 · 第 ${page} / ${last} 页`}
      </span>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          上一页
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={last === undefined ? !hasMore : page >= last}
          onClick={() => onChange(page + 1)}
        >
          下一页
        </Button>
      </div>
    </nav>
  )
}
