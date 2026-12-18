import type { ReactNode } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { errorText } from "@/lib/api"

export function Page({
  title,
  actions,
  children,
}: {
  title: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{title}</h1>
        {actions}
      </div>
      {children}
    </section>
  )
}

export function Loading() {
  return (
    <div className="flex flex-col gap-2" role="status" aria-label="正在加载">
      {[0, 1, 2, 3].map((row) => (
        <Skeleton key={row} className="h-9 w-full" />
      ))}
    </div>
  )
}

export function RequestError({
  error,
  retry,
}: {
  error: unknown
  retry?: () => void
}) {
  return (
    <Alert variant="destructive">
      <AlertTitle>操作失败</AlertTitle>
      <AlertDescription>{errorText(error)}</AlertDescription>
      {retry && (
        <Button
          className="mt-2 w-fit"
          variant="outline"
          size="sm"
          onClick={retry}
        >
          重试
        </Button>
      )}
    </Alert>
  )
}

export function NoResults({
  title = "暂无数据",
  children,
}: {
  title?: string
  children?: ReactNode
}) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  )
}
