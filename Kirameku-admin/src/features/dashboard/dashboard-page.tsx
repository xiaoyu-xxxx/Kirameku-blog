import { useQuery } from "@tanstack/react-query"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Loading, Page, RequestError } from "@/components/admin/page"
import { api } from "@/lib/api"

const metricLabels = {
  posts: "文章",
  drafts: "草稿",
  categories: "分类",
  tags: "标签",
  comments: "评论",
  messages: "留言",
  visitors: "访客",
}
type Stats = {
  counts: Record<keyof typeof metricLabels, number>
  post_trend: { date: string; count: number }[]
  visitor_trend: { date: string; count: number }[]
  category_distribution: { name: string; value: number }[]
  browser_distribution: { name: string; value: number }[]
}
const config = {
  count: { label: "数量", color: "var(--chart-1)" },
} satisfies ChartConfig

function Trend({ title, data }: { title: string; data: Stats["post_trend"] }) {
  const total = data.reduce((sum, point) => sum + point.count, 0)
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-2 text-sm text-muted-foreground">
          近 30 天合计 {total.toLocaleString("zh-CN")}
        </p>
        <ChartContainer config={config} className="h-52 w-full">
          <BarChart accessibilityLayer data={data}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(date) => String(date).slice(5)}
              tickLine={false}
              axisLine={false}
              minTickGap={20}
            />
            <YAxis
              allowDecimals={false}
              width={36}
              tickLine={false}
              axisLine={false}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="count" fill="var(--color-count)" radius={3} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

function Distribution({
  title,
  values,
}: {
  title: string
  values: Stats["category_distribution"]
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {values.length ? (
          <dl className="grid gap-2">
            {values.map(({ name, value }, index) => (
              <div
                className="flex justify-between gap-4 text-sm"
                key={`${name}-${index}`}
              >
                <dt>{name || "未分类"}</dt>
                <dd>{value.toLocaleString("zh-CN")}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">暂无数据</p>
        )}
      </CardContent>
    </Card>
  )
}

export default function DashboardPage() {
  const query = useQuery({
    queryKey: ["dashboard"],
    queryFn: ({ signal }) => api<Stats>("/api/dashboard/stats", { signal }),
  })
  return (
    <Page title="仪表盘">
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            {(Object.keys(metricLabels) as (keyof typeof metricLabels)[]).map(
              (key) => (
                <Card key={key}>
                  <CardHeader>
                    <CardTitle>{metricLabels[key]}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-2xl font-semibold tabular-nums">
                    {query.data.counts[key].toLocaleString("zh-CN")}
                  </CardContent>
                </Card>
              )
            )}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Trend title="发文趋势" data={query.data.post_trend} />
            <Trend title="访客趋势" data={query.data.visitor_trend} />
            <Distribution
              title="文章分类分布"
              values={query.data.category_distribution}
            />
            <Distribution
              title="访客浏览器分布"
              values={query.data.browser_distribution}
            />
          </div>
        </>
      )}
    </Page>
  )
}
