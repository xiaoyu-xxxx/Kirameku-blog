# 01 · React 管理端工程架构

[总览](README.md) · [视觉规范](06-design-system.md) · [接口边界](07-api-contracts.md)

## 1. 新工程独立构建

建议根目录新增 `Kirameku-admin/`，包名 `kirameku-admin`。管理端需要登录，生产已有 FastAPI 静态目录，选择 Vite 单页应用可沿用 `/admin/`，无需增加生产 Node 服务。博客的 Next.js 工程保持独立，两端沿用经过确认的接口约定。

```text
Kirameku-admin/
├── components.json          shadcn 组件基座、图标、别名、样式入口
├── package.json             独立 scripts、packageManager 和 engines
├── pnpm-lock.yaml
├── vite.config.ts
├── src/
│   ├── app/                 入口、路由表、Providers、错误边界
│   ├── layouts/             导航、工作标签、面包屑和页面容器
│   ├── components/ui/       官方 shadcn/ui 引入的源码
│   ├── components/admin/    列表工具栏、状态、确认、上传等组合
│   ├── features/            auth、posts、categories、live2d 等
│   │   └── posts/           页面、局部组件、api、类型和测试就近维护
│   ├── lib/                 http、query、utils、日期与媒体 URL
│   └── index.css            以 CLI 生成的实际 CSS 入口为准，保留默认变量
└── tests/                   契约样本、端到端与视觉测试
```

禁止通过相对路径导入旧管理端或博客应用的运行时代码。旧 `src/api` 仅供核对请求。可将已验证的框架无关逻辑移植并补测试，避免复制路由、Store、模板全局类型和 292 个源码文件的依赖关系。先独立运行，暂不把整个仓库改成 pnpm workspace。

## 2. 选型与约束

| 职责 | 建议 | 关键取舍 |
| --- | --- | --- |
| 构建与语言 | React、React DOM、TypeScript strict、Vite、Tailwind CSS，选择建项时相互兼容的稳定版本 | React 与 DOM 同版本。Node 24 LTS 作为候选，开发机 NVM 已有 24.14.1。新工程锁定同一 Node 补丁和 pnpm 版本，旧工程保持独立 |
| UI | [官方 shadcn/ui Vite 模板](https://ui.shadcn.com/docs/installation/vite)，采用初始化时的默认预设和图标集 | 保留官方组件样式，按 06 组合页面。触发器、浮层和通知均使用实际生成基座对应的 API |
| 路由 | React Router，优先数据路由的 hash 模式 | 沿用 hash 路径，以便实现站内离开拦截。静态资源基础路径独立设置 |
| 服务端数据 | TanStack Query + 一层 fetch 客户端 | query key 包含筛选、页码、页大小和资源 ID。取消旧请求，区分业务失败与 HTTP 失败，写请求拒绝自动重试 |
| 列表 | shadcn Table、Pagination。复杂列再引入 TanStack Table | [Data Table](https://ui.shadcn.com/docs/components/base/data-table) 是组合示例。保留服务端分页与总数，避免对当前页重复切片 |
| 表单 | Field、React Hook Form、Zod | 共享字段校验与错误展示，提交前显式构造请求体。区分未填写、主动清空、false 和 0 |
| 图表 | 首选 [shadcn Chart](https://ui.shadcn.com/docs/components/base/chart) + Recharts | 对照旧仪表盘四类图表及数据，确认 tooltip、图例、默认配色和尺寸变化。能力不足时单独评估 ECharts，避免长期并存 |
| 本地状态 | URL、组件状态、少量 Context 与 reducer | 筛选与页码入 URL。侧栏折叠和标签偏好按用户隔离。不把列表和表单复制到全局状态库 |
| 测试 | Vitest、React Testing Library、Playwright | 以真实接口样本和关键流程为主，验收口径见 04 |

### shadcn 更新策略

上一轮通过 npm 公共仓库和 CLI 查到 `shadcn@latest` 为 **4.24.1**。这是 CLI 快照。组件以源码进入仓库，单独记录生成日期、基座、预设、registry、组件名及本地调整。实施日重查最新稳定版，避免把本次快照写死为永久最新版。

以下命令仅供获准实施后参考。从仓库根目录启动，在交互中指定 `Kirameku-admin`。若应用目录已经存在，先核对内容，避免生成二层嵌套目录。

```powershell
pnpm view shadcn@latest version
pnpm dlx shadcn@latest init -t vite
Set-Location Kirameku-admin
pnpm dlx shadcn@latest info --json
pnpm dlx shadcn@latest docs sidebar field table dialog
pnpm dlx shadcn@latest add button input field dialog table --dry-run
```

检查 [CLI](https://ui.shadcn.com/docs/cli) 和 `components.json` 的 base、style、aliases、iconLibrary、CSS 文件与实际输出。分批添加使用到的组件，更新前先查看 dry-run 与逐文件 diff。首版直接使用内置 variant，升级时核对上游差异，CI 只做冻结安装与构建，不在发布时重新生成最新源码。

## 3. 路由、会话与工作标签

- 生产 `base` 为 `/admin/`，hash 内部路径从 `/` 起，无需再加 admin 前缀。示例 `/admin/#/post/edit/42`。切换预览地址时同步改变构建 base。参照 [Vite 公共基础路径](https://vite.dev/guide/build.html) 和 [React Router createHashRouter](https://reactrouter.com/api/data-routers/createHashRouter)。站内跳转使用 [useBlocker](https://reactrouter.com/api/hooks/useBlocker)，浏览器刷新和关闭窗口另用原生离开提示，仅在表单有未保存改动时启用。
- 开发期单独端口。沿用[旧代理](../../vite.config.ts) 的 `/api` 到 FastAPI 8000、`/live2d` 到博客 3000，按实际媒体路径代理 `/uploads`，核对 Demo 返回的完整资源 URL。API 根地址独立于 Vite base。所有客户端环境变量视为公开配置。
- 单一路由表描述 path、父级、标题、图标组件、菜单可见性和权限。侧栏、面包屑、工作标签由此派生。`/api/routes` 在本地返回空数组，核对目标部署后决定是否需要兼容动态菜单。隐藏路由仍需权限校验。
- 冷启动恢复会话并请求 `/api/auth/me`，确认身份后加载受保护视图。登录后仅恢复合法站内目标，默认仪表盘。退出、过期或换账号时取消请求、清理缓存和用户标签。会话细节见 07。
- 工作标签用路由与业务 ID 区分，新建文章与编辑 A、B 分开。列表恢复筛选、分页、滚动和焦点。已打开编辑页在会话内按 ID 保留脏值，关闭标签、刷新或导航离开需确认。标签栏保存路径和顺序，避免把正文、密钥和用户数据写入持久化偏好。
- 新旧工程使用不同存储命名空间。不读取旧令牌自动登录。首次切换允许重新登录，保留可验证的语言偏好，旧皮肤配置不写入新工程。关闭无权访问的旧标签，未授权时不渲染缓存数据。

## 4. 需要提前验证的高风险组件

| 场景 | S1 技术验证 | 通过条件 |
| --- | --- | --- |
| Markdown | 参考[现有 Vditor 封装](../../src/views/markdown/components/Vditor.vue)，直接以 React ref 和 effect 管理实例，按路由懒加载 | StrictMode 重复挂载无双实例，异步详情不会覆盖输入。全屏、切文章、卸载、再次进入均正常。与前台 Markdown 和 Demo 片段兼容 |
| Live2D | 评估移植[捕获逻辑](../../src/utils/live2dPreviewCapture.ts)，独立控制画布、取消、顺序号和缓存 | 切换皮肤后只接受最新结果，生成中离开能清理任务。普通列表不下载模型和渲染器 |
| 上传与预览 | 文件选择、压缩、上传、业务保存拆开。按接口构造 FormData | 保留文件名、方向和返回 URL 语义。取消后可重新选择同一文件，失败不提交空 URL |
| 路由与错误 | 旧书签刷新、模块加载错误、过期会话、无权限和无菜单 | 顶层有错误恢复入口，单个模块失败不拖垮导航，登录不会跳转循环 |

兼容性验证从旧版 Vditor 3.11.2 和 oh-my-live2d 0.19.3 的行为出发，逐项评估稳定升级版本。若升级改变 Markdown 输出、模型加载或缓存格式，单独记录差异并先采用验证通过的版本。
