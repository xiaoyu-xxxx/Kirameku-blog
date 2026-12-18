import {
  createHashRouter,
  isRouteErrorResponse,
  Link,
  Navigate,
  useLocation,
  useRouteError,
} from "react-router"
import { Button } from "@/components/ui/button"
import { NoResults, RequestError } from "@/components/admin/page"
import { ReviewPage } from "@/features/moderation/review-page"

function StatusPage({ title }: { title: string }) {
  return (
    <main className="p-5">
      <NoResults title={title}>
        <Button nativeButton={false} render={<Link to="/dashboard/index" />}>
          返回仪表盘
        </Button>
      </NoResults>
    </main>
  )
}

function RouteError() {
  const error = useRouteError()
  return (
    <main className="flex flex-col items-start gap-3 p-5">
      <RequestError
        error={
          isRouteErrorResponse(error)
            ? new Error(error.statusText || String(error.status))
            : error
        }
      />
      <Button nativeButton={false} render={<Link to="/dashboard/index" />}>
        返回仪表盘
      </Button>
    </main>
  )
}

function LegacyRedirect() {
  const location = useLocation()
  const target = location.pathname.slice("/redirect".length)
  if (
    !target.startsWith("/") ||
    target.startsWith("//") ||
    target.includes("\\") ||
    target.startsWith("/redirect")
  ) {
    return <StatusPage title="重定向地址无效" />
  }
  return <Navigate to={target + location.search} replace />
}

export const router = createHashRouter([
  {
    path: "/login",
    lazy: {
      Component: async () =>
        (await import("@/features/auth/login-page")).default,
    },
    ErrorBoundary: RouteError,
  },
  {
    lazy: {
      Component: async () => (await import("@/layouts/admin-layout")).default,
    },
    ErrorBoundary: RouteError,
    children: [
      { index: true, element: <Navigate to="/dashboard/index" replace /> },
      { path: "/welcome", element: <Navigate to="/dashboard/index" replace /> },
      { path: "/empty", element: <StatusPage title="暂无可显示内容" /> },
      { path: "/redirect/*", element: <LegacyRedirect /> },
      {
        path: "/dashboard/index",
        lazy: {
          Component: async () =>
            (await import("@/features/dashboard/dashboard-page")).default,
        },
      },
      {
        path: "/post/index",
        lazy: {
          Component: async () =>
            (await import("@/features/posts/posts-page")).default,
        },
      },
      {
        path: "/post/edit/:id?",
        lazy: {
          Component: async () =>
            (await import("@/features/posts/post-edit-page")).default,
        },
      },
      {
        path: "/category/index",
        lazy: {
          Component: async () =>
            (await import("@/features/taxonomy/taxonomy-page")).default,
        },
      },
      {
        path: "/tag/index",
        lazy: {
          Component: async () =>
            (await import("@/features/taxonomy/tags-page")).default,
        },
      },
      {
        path: "/comment/index",
        element: <ReviewPage key="comments" resource="comments" />,
      },
      {
        path: "/message/index",
        element: <ReviewPage key="messages" resource="messages" />,
      },
      {
        path: "/visitor/index",
        lazy: {
          Component: async () =>
            (await import("@/features/visitors/visitors-page")).default,
        },
      },
      {
        path: "/setting/about-page/index",
        lazy: {
          Component: async () =>
            (await import("@/features/site/document-settings-page")).AboutPage,
        },
      },
      {
        path: "/setting/site-setting/index",
        lazy: {
          Component: async () =>
            (await import("@/features/site/site-settings-page")).default,
        },
      },
      {
        path: "/setting/external-api/index",
        lazy: {
          Component: async () =>
            (await import("@/features/site/config-records-page"))
              .ExternalApisPage,
        },
      },
      {
        path: "/site-config/index",
        lazy: {
          Component: async () =>
            (await import("@/features/site/config-records-page"))
              .SiteConfigPage,
        },
      },
      {
        path: "/demo-case/index",
        lazy: {
          Component: async () =>
            (await import("@/features/demos/demos-page")).default,
        },
      },
      {
        path: "/github-user/index",
        lazy: {
          Component: async () =>
            (await import("@/features/users/github-users-page")).default,
        },
      },
      {
        path: "/project/index",
        lazy: {
          Component: async () =>
            (await import("@/features/projects/projects-page")).default,
        },
      },
      {
        path: "/friend-link/index",
        lazy: {
          Component: async () =>
            (await import("@/features/friends/friend-links-page")).default,
        },
      },
      {
        path: "/album/index",
        lazy: {
          Component: async () =>
            (await import("@/features/albums/albums-page")).default,
        },
      },
      {
        path: "/bookmark/index",
        lazy: {
          Component: async () =>
            (await import("@/features/bookmarks/bookmarks-page")).default,
        },
      },
      {
        path: "/chatter/index",
        lazy: {
          Component: async () =>
            (await import("@/features/chatter/chatter-page")).default,
        },
      },
      {
        path: "/live2d/index",
        lazy: {
          Component: async () =>
            (await import("@/features/live2d/live2d-page")).default,
        },
      },
      {
        path: "/setting",
        element: <Navigate to="/setting/external-api/index" replace />,
      },
      {
        path: "/site-config",
        element: <Navigate to="/site-config/index" replace />,
      },
      {
        path: "/account-settings",
        lazy: {
          Component: async () =>
            (await import("@/features/site/document-settings-page"))
              .AccountPage,
        },
      },
      ...[
        "dashboard",
        "post",
        "category",
        "tag",
        "comment",
        "message",
        "visitor",
        "demo-case",
        "github-user",
        "project",
        "friend-link",
        "album",
        "bookmark",
        "chatter",
        "live2d",
      ].map((segment) => ({
        path: `/${segment}`,
        element: <Navigate to={`/${segment}/index`} replace />,
      })),
    ],
  },
  { path: "/error/403", element: <StatusPage title="没有访问权限" /> },
  { path: "/access-denied", element: <StatusPage title="没有访问权限" /> },
  { path: "/error/500", element: <StatusPage title="服务暂时不可用" /> },
  { path: "/server-error", element: <StatusPage title="服务暂时不可用" /> },
  { path: "*", element: <StatusPage title="页面不存在" /> },
])
