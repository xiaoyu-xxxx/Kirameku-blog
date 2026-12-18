import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  FileText,
  Folder,
  Gauge,
  Info,
  Link2,
  LogOut,
  MessageCircle,
  Package,
  Settings,
  Tag,
  User,
  Users,
  X,
} from "lucide-react"
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import { Loading, RequestError } from "@/components/admin/page"
import { useAuth } from "@/features/auth/use-auth"
import type { Profile } from "@/features/auth/session"
import { api } from "@/lib/api"

const landing = "/dashboard/index"
const menus = [
  { label: "概览", items: [{ to: landing, title: "仪表盘", icon: Gauge }] },
  {
    label: "内容管理",
    items: [
      { to: "/post/index", title: "文章管理", icon: FileText },
      { to: "/category/index", title: "分类管理", icon: Folder },
      { to: "/tag/index", title: "标签管理", icon: Tag },
      { to: "/demo-case/index", title: "案例 Demo", icon: Package },
      { to: "/project/index", title: "项目管理", icon: Folder },
      { to: "/album/index", title: "相册管理", icon: Folder },
      { to: "/bookmark/index", title: "收藏夹", icon: Folder },
      { to: "/chatter/index", title: "说说管理", icon: MessageCircle },
    ],
  },
  {
    label: "审核",
    items: [
      { to: "/comment/index", title: "评论管理", icon: MessageCircle },
      { to: "/message/index", title: "留言管理", icon: MessageCircle },
      { to: "/github-user/index", title: "前台用户", icon: Users },
      { to: "/friend-link/index", title: "友链管理", icon: Link2 },
    ],
  },
  {
    label: "站点",
    items: [
      { to: "/visitor/index", title: "访客管理", icon: Users },
      { to: "/setting/site-setting/index", title: "站点设置", icon: Settings },
      { to: "/setting/external-api/index", title: "外部 API", icon: Link2 },
      { to: "/setting/about-page/index", title: "关于页", icon: Info },
      { to: "/live2d/index", title: "看板娘管理", icon: Users },
    ],
  },
]

const items = menus.flatMap((group) => group.items)

function titleFor(path: string) {
  if (path === "/account-settings") return "账户设置"
  if (path === "/site-config/index") return "站点配置"
  if (path === "/post/edit") return "写文章"
  if (path.startsWith("/post/edit/"))
    return `编辑文章 #${path.split("/").pop()}`
  return items.find((item) => item.to === path)?.title
}

function NavItems({ path }: { path: string }) {
  const { setOpenMobile } = useSidebar()
  return (
    <>
      {menus.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
          <SidebarMenu>
            {group.items.map((item) => (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuButton
                  render={
                    <Link to={item.to} onClick={() => setOpenMobile(false)} />
                  }
                  isActive={
                    path === item.to ||
                    (item.to === "/post/index" && path.startsWith("/post/edit"))
                  }
                  tooltip={item.title}
                >
                  <item.icon />
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </>
  )
}

type WorkspaceTab = { path: string; href: string; title: string }

function readTabs(key: string): WorkspaceTab[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]")
    if (!Array.isArray(value)) return []
    return value
      .filter(
        (tab): tab is WorkspaceTab =>
          !!tab &&
          typeof tab.path === "string" &&
          !!titleFor(tab.path) &&
          typeof tab.href === "string" &&
          tab.href.split("?")[0] === tab.path &&
          tab.title === titleFor(tab.path)
      )
      .slice(0, 30)
  } catch {
    return []
  }
}

function Workspace({
  profile,
  logout,
}: {
  profile: Profile
  logout: () => void
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const key = `kirameku-admin.tabs.${profile.username}`
  const path = location.pathname
  const title = titleFor(path)
  const current = {
    path,
    href: path + location.search,
    title: title ?? "管理端",
  }
  const [workspace, setWorkspace] = useState(() => ({
    locationKey: "",
    tabs: readTabs(key),
  }))
  const known = workspace.tabs.some((tab) => tab.path === path)
  const tabs =
    title && workspace.locationKey !== location.key
      ? known
        ? workspace.tabs.map((tab) => (tab.path === path ? current : tab))
        : [...workspace.tabs.slice(-29), current]
      : workspace.tabs

  if (workspace.locationKey !== location.key) {
    setWorkspace({ locationKey: location.key, tabs })
  }

  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(workspace.tabs))
    } catch {
      /* optional preference */
    }
  }, [key, workspace.tabs])

  function close(tab: WorkspaceTab) {
    const next = tabs.filter((entry) => entry.path !== tab.path)
    if (path === tab.path) {
      void Promise.resolve(navigate(next.at(-1)?.href ?? landing)).then(() => {
        if (window.location.hash.slice(1).split("?")[0] !== path) {
          setWorkspace((currentWorkspace) => ({
            ...currentWorkspace,
            tabs: currentWorkspace.tabs.filter((entry) => entry.path !== path),
          }))
        }
      })
    } else setWorkspace({ locationKey: location.key, tabs: next })
  }

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link to={landing} />}
                tooltip="Kirameku"
              >
                <Gauge />
                <span className="font-semibold">Kirameku 管理端</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <NavItems path={path} />
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link to="/account-settings" />}
                tooltip="账户设置"
              >
                <User />
                <span>{profile.nickname || profile.username}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton onClick={logout} tooltip="退出登录">
                <LogOut />
                <span>退出登录</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0">
        <header className="flex min-h-12 items-center gap-2 border-b px-3">
          <SidebarTrigger />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbPage>{current.title}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </header>
        {!!tabs.length && (
          <nav
            aria-label="工作标签"
            className="flex min-w-0 gap-1 overflow-x-auto border-b px-3 py-1"
          >
            {tabs.map((tab) => (
              <div key={tab.path} className="flex shrink-0 items-center">
                <Button
                  nativeButton={false}
                  size="sm"
                  variant={tab.path === path ? "secondary" : "ghost"}
                  render={
                    <Link
                      to={tab.href}
                      aria-current={tab.path === path ? "page" : undefined}
                    />
                  }
                >
                  {tab.title}
                </Button>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`关闭${tab.title}`}
                  onClick={() => close(tab)}
                >
                  <X />
                </Button>
              </div>
            ))}
          </nav>
        )}
        <main className="min-w-0 p-3 md:p-5">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

export default function AdminLayout() {
  const auth = useAuth()
  const location = useLocation()
  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: async ({ signal }) =>
      (await api<{ data: Profile }>("/api/auth/me", { signal })).data,
    enabled: !!auth.session,
  })

  if (!auth.session)
    return (
      <Navigate
        to="/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    )
  if (profile.isPending)
    return (
      <main className="mx-auto max-w-sm p-6">
        <Loading />
      </main>
    )
  if (profile.isError)
    return (
      <main className="mx-auto flex max-w-sm flex-col gap-3 p-6">
        <RequestError
          error={profile.error}
          retry={() => void profile.refetch()}
        />
        <Button variant="outline" onClick={auth.logout}>
          返回登录
        </Button>
      </main>
    )
  return (
    <Workspace
      key={profile.data.username}
      profile={profile.data}
      logout={auth.logout}
    />
  )
}
