import "./dashboard.css"
import { useState } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts"
import {
  ArrowRight,
  CalendarDays,
  Eye,
  Files,
  Mail,
  MessageCircle,
  Plus,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardAction,
} from "@/components/ui/card"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { Loading, Page, RequestError } from "@/components/admin/page"
import { RecordStatus, Thumbnail } from "@/components/admin/records"
import { api } from "@/lib/api"
import { postStatus, type Post } from "@/features/posts/post"

const metrics = [
  ["visitors", "访客总数", Users, "/visitor/index"],
  ["posts", "已发布文章", Files, "/post/index?status=published"],
  ["comments", "评论总数", MessageCircle, "/comment/index"],
  ["messages", "留言总数", Mail, "/message/index"],
] as const
type Point = { date: string; count: number }
type Slice = { name: string; value: number }
type Stats = {
  counts: Record<
    (typeof metrics)[number][0] | "drafts" | "categories" | "tags",
    number
  >
  post_trend: Point[]
  visitor_trend: Point[]
  category_distribution: Slice[]
  browser_distribution: Slice[]
  recent_posts?: Pick<
    Post,
    "id" | "title" | "status" | "cover" | "views" | "updated_at"
  >[]
  recent_comments?: {
    id: number
    login: string | null
    avatar: string | null
    created_at: string
    excerpt: string
  }[]
}

function Summary({ counts }: { counts: Stats["counts"] }) {
  return (
    <section className="summary" aria-label="站点统计">
      {metrics.map(([key, label, Icon, href]) => (
        <Link key={key} to={href}>
          <span>
            <Icon />
            {label}
          </span>
          <strong>{counts[key].toLocaleString()}</strong>
        </Link>
      ))}
    </section>
  )
}

function Trend({ stats }: { stats: Stats }) {
  const [kind, setKind] = useState("visitors")
  const [days, setDays] = useState(30)
  const visitors = kind === "visitors"
  const points = (visitors ? stats.visitor_trend : stats.post_trend).slice(
    -days
  )
  const total = points.reduce((n, p) => n + p.count, 0)
  const label = visitors ? "访客" : "发文"
  const axes = (
    <>
      <CartesianGrid vertical={false} strokeDasharray="4 4" />
      <XAxis
        dataKey="date"
        tickFormatter={(value) => String(value).slice(5).replace("-", "/")}
        axisLine={false}
        tickLine={false}
        tickMargin={10}
        minTickGap={20}
      />
      <YAxis
        allowDecimals={false}
        width={40}
        axisLine={false}
        tickLine={false}
      />
      <ChartTooltip content={<ChartTooltipContent />} />
    </>
  )
  return (
    <Card className="trend-panel">
      <CardHeader>
        <CardTitle>
          {label}趋势{" "}
          <span className="trend-total">
            共 {total.toLocaleString()} {visitors ? "人次" : "篇"}
          </span>
        </CardTitle>
        <CardAction className="flex items-center gap-2">
          <Tabs value={kind} onValueChange={(value) => setKind(String(value))}>
            <TabsList aria-label="趋势指标">
              <TabsTrigger value="visitors">访客</TabsTrigger>
              <TabsTrigger value="posts">发文</TabsTrigger>
            </TabsList>
          </Tabs>
          <NativeSelect
            aria-label="统计周期"
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
          >
            {[7, 14, 30].map((n) => (
              <NativeSelectOption key={n} value={n}>
                近 {n} 天
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ChartContainer
          config={{ count: { label, color: "var(--chart-1)" } }}
          className="h-55 w-full"
          aria-label={label + "趋势"}
        >
          {visitors ? (
            <AreaChart
              data={points}
              margin={{ left: -4, right: 16, top: 12, bottom: 4 }}
            >
              <defs>
                <linearGradient id="visitor-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="var(--color-count)" stopOpacity={0.24} />
                  <stop
                    offset="1"
                    stopColor="var(--color-count)"
                    stopOpacity={0.01}
                  />
                </linearGradient>
              </defs>
              {axes}
              <Area
                type="monotone"
                dataKey="count"
                stroke="var(--color-count)"
                strokeWidth={2.5}
                fill="url(#visitor-fill)"
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          ) : (
            <BarChart data={points} margin={{ right: 12, top: 12, bottom: 4 }}>
              {axes}
              <Bar
                dataKey="count"
                fill="var(--color-count)"
                radius={4}
                maxBarSize={36}
                isAnimationActive={false}
              />
            </BarChart>
          )}
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

function ringSlices(values: Slice[], total: number) {
  if (!total) return []
  let angle = 0
  return values.map((item, index) => {
    const start = angle
    angle += (item.value / total) * 360
    const color = "var(--chart-" + (1 + (index % 5)) + ")"
    const gap = Math.min(1.8, (angle - start) * 0.1)
    return {
      ...item,
      color,
      segment:
        color +
        " " +
        start +
        "deg " +
        (angle - gap) +
        "deg, var(--card) " +
        (angle - gap) +
        "deg " +
        angle +
        "deg",
    }
  })
}

function Distribution({ stats }: { stats: Stats }) {
  const [browsers, setBrowsers] = useState(false)
  const values = [
    ...(browsers ? stats.browser_distribution : stats.category_distribution),
  ].sort((a, b) => b.value - a.value)
  const total = values.reduce((sum, v) => sum + v.value, 0)
  const slices = ringSlices(values, total)
  return (
    <Card>
      <CardHeader>
        <CardTitle>{browsers ? "浏览器分布" : "文章分类"}</CardTitle>
        <CardAction>
          <NativeSelect
            aria-label="分布类型"
            value={browsers ? "browsers" : "categories"}
            onChange={(e) => setBrowsers(e.target.value === "browsers")}
          >
            <NativeSelectOption value="categories">分类</NativeSelectOption>
            <NativeSelectOption value="browsers">浏览器</NativeSelectOption>
          </NativeSelect>
        </CardAction>
      </CardHeader>
      <CardContent>
        {total ? (
          <div className="breakdown">
            <div
              className="ring-plot"
              style={{
                background:
                  "conic-gradient(" +
                  slices.map((s) => s.segment).join(",") +
                  ")",
              }}
            >
              <div>
                <strong>{total.toLocaleString()}</strong>
                {browsers ? "访客记录" : "已分类文章"}
              </div>
            </div>
            <dl>
              {slices.map(({ name, value, color }, i) => (
                <div key={i}>
                  <dt>
                    <i style={{ background: color }} />
                    <span className="truncate" title={name}>
                      {name || "未知"}
                    </span>
                  </dt>
                  <dd>{value.toLocaleString()}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <p className="grid h-44 place-items-center text-sm text-muted-foreground">
            暂无数据
          </p>
        )}
        <div className="taxonomy-links">
          <Link to="/category/index">{stats.counts.categories} 个分类</Link>
          <Link to="/tag/index">{stats.counts.tags} 个标签</Link>
          <Link to="/post/index?status=draft">
            {stats.counts.drafts} 篇草稿
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

function Recent({ stats }: { stats: Stats }) {
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>近期文章</CardTitle>
          <CardAction>
            <Link className="more-link" to="/post/index?sort=updated">
              全部文章 <ArrowRight />
            </Link>
          </CardAction>
        </CardHeader>
        <CardContent>
          {stats.recent_posts?.length ? (
            stats.recent_posts.map((post) => (
              <Link
                key={post.id}
                className="recent-row"
                to={"/post/edit/" + post.id}
              >
                <Thumbnail src={post.cover} />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {post.title}
                </span>
                <RecordStatus value={post.status}>
                  {postStatus[post.status] ?? post.status}
                </RecordStatus>
                <span className="recent-views">
                  <Eye />
                  {post.views.toLocaleString()}
                </span>
                <time dateTime={post.updated_at}>
                  {post.updated_at.slice(5, 10)}
                </time>
              </Link>
            ))
          ) : (
            <p className="text-muted-foreground">暂无文章</p>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>最新评论</CardTitle>
          <CardAction>
            <Link className="more-link" to="/comment/index">
              管理评论 <ArrowRight />
            </Link>
          </CardAction>
        </CardHeader>
        <CardContent>
          {stats.recent_comments?.length ? (
            stats.recent_comments.map((comment) => (
              <div key={comment.id} className="recent-row comment-row">
                <Thumbnail src={comment.avatar} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">
                      {comment.login || "访客"}
                    </span>
                    <time dateTime={comment.created_at}>
                      {comment.created_at.slice(5, 16).replace("T", " ")}
                    </time>
                  </div>
                  <p className="mt-1 truncate text-muted-foreground">
                    {comment.excerpt}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <p className="text-muted-foreground">暂无评论</p>
          )}
        </CardContent>
      </Card>
    </>
  )
}

export default function DashboardPage() {
  const query = useQuery({
    queryKey: ["dashboard"],
    queryFn: ({ signal }) => api<Stats>("/api/dashboard/stats", { signal }),
  })
  return (
    <Page
      title="仪表盘"
      actions={
        <div className="flex items-center gap-5">
          <span className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
            <CalendarDays className="size-4" />
            {new Date().toLocaleDateString("zh-CN", { dateStyle: "long" })}
          </span>
          <Button nativeButton={false} render={<Link to="/post/edit" />}>
            <Plus data-icon="inline-start" />
            写文章
          </Button>
        </div>
      }
    >
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <RequestError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          <Summary counts={query.data.counts} />
          <div className="dashboard-panels">
            <Trend stats={query.data} />
            <Distribution stats={query.data} />
            {query.data.recent_posts && query.data.recent_comments && (
              <Recent stats={query.data} />
            )}
          </div>
        </>
      )}
    </Page>
  )
}
