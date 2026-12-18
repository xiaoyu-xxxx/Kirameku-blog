import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { Button } from "@/components/ui/button"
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

type Visitor = {
  id: number
  ip: string
  path: string
  country: string
  region: string
  city: string
  district: string
  org_cn: string
  org: string
  asn: string
  is_proxy: boolean
  is_mobile: boolean
  is_hosting: boolean
  browser: string
  os: string
  device_type: string
  created_at: string
}
const size = 20

export default function VisitorsPage() {
  const [params, setParams] = useSearchParams()
  const candidate = Number(params.get("page"))
  const page = Number.isSafeInteger(candidate) && candidate > 0 ? candidate : 1
  const [deletion, setDeletion] = useState<Visitor | "all" | null>(null)
  const client = useQueryClient()
  const data = useQuery({
    queryKey: ["visitors", page],
    queryFn: async ({ signal }) => {
      const [rows, total] = await Promise.all([
        api<{ data: Visitor[] }>(apiPath("/api/visitors", { page, size }), {
          signal,
        }),
        api<{ count: number }>("/api/visitors/count", { signal }),
      ])
      return { rows: rows.data, total: total.count }
    },
  })
  const last = data.data
    ? Math.max(1, Math.ceil(data.data.total / size))
    : undefined
  useEffect(() => {
    if (last !== undefined && page > last)
      setParams({ page: String(last) }, { replace: true })
  }, [last, page, setParams])
  const remove = useMutation({
    mutationFn: (target: Visitor | "all") =>
      api(target === "all" ? "/api/visitors" : `/api/visitors/${target.id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      setDeletion(null)
      return client.invalidateQueries({ queryKey: ["visitors"] })
    },
  })
  return (
    <Page
      title="访客管理"
      actions={
        <Button
          variant="destructive"
          disabled={!data.data?.total}
          onClick={() => {
            remove.reset()
            setDeletion("all")
          }}
        >
          清空访客
        </Button>
      }
    >
      {data.isPending ? (
        <Loading />
      ) : data.isError ? (
        <RequestError error={data.error} retry={() => void data.refetch()} />
      ) : (
        <>
          {data.data.rows.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {[
                    "IP",
                    "路径",
                    "地区",
                    "网络",
                    "浏览器",
                    "设备与系统",
                    "时间",
                    "操作",
                  ].map((label) => (
                    <TableHead key={label}>{label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.data.rows.map((visitor) => (
                  <TableRow key={visitor.id}>
                    <TableCell>{visitor.ip}</TableCell>
                    <TableCell className="max-w-56 break-all whitespace-normal">
                      {visitor.path || "—"}
                    </TableCell>
                    <TableCell>
                      {[
                        visitor.country,
                        visitor.region,
                        visitor.city,
                        visitor.district,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </TableCell>
                    <TableCell>
                      {visitor.org_cn || visitor.org || "—"}{" "}
                      {[
                        visitor.asn,
                        visitor.is_proxy && "代理",
                        visitor.is_hosting && "机房",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </TableCell>
                    <TableCell>{visitor.browser || "—"}</TableCell>
                    <TableCell>
                      {[
                        visitor.os,
                        visitor.device_type ||
                          (visitor.is_mobile ? "移动设备" : ""),
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </TableCell>
                    <TableCell>
                      {visitor.created_at?.replace("T", " ").slice(0, 19)}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          remove.reset()
                          setDeletion(visitor)
                        }}
                      >
                        删除
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <NoResults title="暂无访客记录" />
          )}
          <PageNavigation
            page={page}
            size={size}
            total={data.data.total}
            onChange={(next) => setParams({ page: String(next) })}
          />
        </>
      )}
      <ConfirmAction
        open={deletion !== null}
        onClose={() => setDeletion(null)}
        title={deletion === "all" ? "清空访客记录" : "删除访客记录"}
        pending={remove.isPending}
        error={remove.error}
        action={() => {
          if (deletion) remove.mutate(deletion)
        }}
      >
        {deletion === "all"
          ? "所有访客记录都将被删除，此操作无法撤销。"
          : `确认删除访客记录 #${deletion?.id}？`}
      </ConfirmAction>
    </Page>
  )
}
