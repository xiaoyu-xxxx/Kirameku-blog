# Kirameku 管理端

独立的 React、Vite 和 shadcn/ui 管理端。组件使用官方默认的 Base Nova 预设。业务页面覆盖文章、审核、媒体、配置和看板娘等 20 个原管理端入口。

## 本地启动

先按后端已有配置在 8000 端口启动 FastAPI。看板娘预览还需要博客前台在 3000 端口提供 `/live2d/` 资源。新管理端使用 Node 24 和 pnpm 10.33.0。

```powershell
Set-Location Kirameku-admin
nvm use 24.14.1
pnpm install --frozen-lockfile
pnpm dev
```

在浏览器打开 [本地管理端](http://localhost:5174/admin/)，使用已配置的管理账号登录。开发代理会把 `/api` 和 `/uploads` 发给 FastAPI，把 `/live2d` 发给博客前台。原有的 `/admin/#/post/index` 等地址适用于新构建。

## 检查

```powershell
pnpm typecheck
pnpm lint
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

浏览器测试通过拦截 API 提供隔离数据，覆盖登录、分类增删、文章编辑、评论审核与设置保存重试。Vditor 运行所需的静态资源由开发或构建脚本从锁定依赖复制，生成目录不入库。

生产构建在 `dist/`，由现有静态挂载方式提供时应保持 `/admin/` 基础路径。重构计划、接口清单与发布准备见 [迁移文档](../Kirameku-backend/admin/docs/migration/README.md)。
