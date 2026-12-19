import { ChevronLeft, ChevronRight } from "lucide-react"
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
  const firstVisible = last ? Math.max(1, Math.min(page - 2, last - 4)) : 1
  const pages =
    last && last > 1
      ? Array.from(
          { length: Math.min(last, 5) },
          (_, index) => firstVisible + index
        )
      : []
  return (
    <nav
      aria-label="分页"
      className="flex flex-wrap items-center justify-between gap-2 tabular-nums"
    >
      <span className="text-sm text-muted-foreground">
        {total === undefined
          ? `第 ${page} 页`
          : `共 ${total} 条 · 第 ${page} / ${last} 页`}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="上一页"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft />
        </Button>
        {pages.map((value) => (
          <Button
            key={value}
            variant={value === page ? "secondary" : "ghost"}
            size="icon-sm"
            aria-current={value === page ? "page" : undefined}
            aria-label={`第 ${value} 页`}
            onClick={() => {
              if (value !== page) onChange(value)
            }}
          >
            {value}
          </Button>
        ))}
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="下一页"
          disabled={last === undefined ? !hasMore : page >= last}
          onClick={() => onChange(page + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </nav>
  )
}
