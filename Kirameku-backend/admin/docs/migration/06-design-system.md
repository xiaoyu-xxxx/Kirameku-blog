# 06 · shadcn/ui 原始组件与页面骨架

[总览](README.md) · [工程接入](01-architecture-and-risks.md) · [验收](04-dev-test-linkage.md)

**首版从官方组件直接搭建，先完成一页可以实际使用的文章列表。** 评审以项目中生成的 React 组件为准。页面只负责内容、布局、数据和交互，不额外设计一套视觉风格。

## 从哪些官方示例开始

| 参考 | 采用的结构 | 博客业务调整 |
| --- | --- | --- |
| [Sidebar](https://ui.shadcn.com/blocks/sidebar) · `sidebar-01` | 左侧分组导航、折叠开关、面包屑和主内容区 | 用真实菜单与权限生成导航，保留工作标签。去掉演示团队、示例项目和占位内容 |
| [Login](https://ui.shadcn.com/blocks/login) · `login-01` | 居中登录表单、字段和主按钮 | 账号、密码、图片验证码、记住登录。去掉未接入的注册和第三方登录 |
| [Dashboard](https://ui.shadcn.com/blocks/dashboard) · `dashboard-01` | 指标、图表和响应式内容分区 | 复用公共侧栏。保留发文与访客趋势、分类与浏览器分布，不引入虚构增长率 |
| [Data Table](https://ui.shadcn.com/docs/components/base/data-table) | 表格工具栏、列、行操作、分页 | 对接现有服务端筛选和分页。样板不增加未接入的搜索和批量操作 |

这些示例用于选择结构。初始化后核对实际基座、样式、图标集与别名，使用相同基座的示例。按需组合，避免同时导入多个区块的侧栏、全局布局或示例数据。涉及框架专用链接和图片组件时按 Vite SPA 适配。

## 第一张页面

```text
SidebarProvider
├─ Sidebar
│  ├─ Header     Kirameku
│  ├─ Content    仪表盘、内容管理、互动管理、站点设置等
│  └─ Footer     当前账号与账户菜单
└─ SidebarInset
   ├─ Header     SidebarTrigger / Separator / Breadcrumb
   ├─ 工作标签   已打开的页面
   └─ Main
      ├─ 文章管理                                    写文章
      ├─ 全部状态                                    显示列
      ├─ Table      标题、分类、标签、状态、浏览、时间、行操作
      └─ 分页       总数、每页条数、上一页、下一页
```

- 页头只有一个主操作。表格直接放在内容区，保留默认分隔线。列显隐只在真实可用时显示。低频字段通过列选择或行详情访问，完整字段以 [02 清单](02-module-refactoring-guide.md) 为准。
- 状态先用 Badge 的内置变体配合“已发布、草稿、已归档”文字。编辑与更多操作使用 Button 和 DropdownMenu，删除使用 AlertDialog。保留原始 hover、focus、disabled 和选中状态。
- 分类管理沿用同一布局。新增与编辑使用 Dialog、FieldGroup、Field、Input 和 Textarea，字段错误与输入关联。保存期间禁重，失败保留输入，取消和关闭恢复焦点。
- 加载用 Skeleton，空结果用 Empty，读取失败用 Alert 和重试。筛选无结果时提供清除筛选操作。窄屏保留标题、状态和行操作，其他列在表格内滚动或在详情中查看。

## 首版样式边界

| 项目 | 约定 |
| --- | --- |
| 初始化 | 使用 [Vite 初始化流程](https://ui.shadcn.com/docs/installation/vite) 的默认选项，记录 `components.json` 和 CLI 版本，避免手动指定另一套预设 |
| 基础组件 | 保留 `components/ui` 的生成样式。先用内置 variant 和 size，业务组合放在页面或 `components/admin` |
| 页面布局 | 允许用容器宽度、网格、间距、列宽与断点解决中文排版问题。避免在调用处逐个覆盖组件字体、颜色、圆角、边框或阴影 |
| 主题 | 保留生成的 [CSS 语义变量](https://ui.shadcn.com/docs/theming) 和已有模式定义。页面通过 background、foreground、muted、primary 等语义角色取色 |
| 装饰 | 首版不增加品牌渐变、玻璃滤镜、发光、悬浮卡片或定制动效。第三方编辑器与模型画布的样式限制在各自容器内 |

## 后续主题扩展

首版不引入额外主题依赖，不添加占位切换按钮。保留官方变量和单一 CSS 入口即可。后续若决定支持多主题，先区分明暗模式与配色方案，再决定系统跟随、用户偏好和存储方式。用同一张文章列表、分类弹窗和仪表盘验证各套变量，同时检查浮层、图表和编辑器。业务页面保持同一份实现。
