import assert from "node:assert/strict"
import { expect, test } from "@playwright/test"

test("existing article bookmark, category CRUD and moderation", async ({
  page: p,
}) => {
  const writes: [string, Record<string, unknown>][] = []
  const errors: string[] = []
  const settingWrites: number[] = []
  let rejectSetting = true
  const settings = ["站点标题", "副标题", "站点简介"].map((label, index) => ({
    id: index + 1,
    key: `test-${index}`,
    label,
    value: "",
    input_type: "text",
    group: "basic",
    description: "",
    sort: index,
  }))
  let categories: {
    id: number
    name: string
    slug: string
    description?: string
    sort?: number
    post_count: number
  }[] = []
  p.on("pageerror", (e) => errors.push(String(e)))
  p.on("dialog", (d) => void d.dismiss())
  const post = {
    id: 42,
    title: "浏览器回归文章",
    slug: "browser-check",
    description: "",
    cover: "",
    category: "旧分类",
    tags: ["测试"],
    status: "draft",
    is_pinned: false,
    views: 0,
    likes: 0,
    word_count: 1,
    reading_time: 1,
    published_at: null,
    updated_at: "2026-12-18",
    content: "# 原有正文",
    category_id: 7,
  }
  await p.route("**/api/**", async (r) => {
    const req = r.request(),
      url = new URL(req.url()),
      path = url.pathname,
      method = req.method()
    const send = (json: unknown, status = 200) => r.fulfill({ status, json })
    if (path === "/api/auth/login") {
      const { username, password } = req.postDataJSON()
      return username === "fixture-user" && password === "local-fixture"
        ? send({
            code: 0,
            data: {
              accessToken: "browser-fixture",
              expires: new Date(Date.now() + 3600000)
                .toISOString()
                .replace("Z", ""),
            },
          })
        : send({ detail: "账号或密码错误" }, 401)
    }
    if (req.headers().authorization !== "Bearer browser-fixture")
      return send({ detail: "missing auth" }, 401)
    if (path === "/api/auth/me")
      return send({
        code: 0,
        data: {
          username: "fixture-user",
          nickname: "测试账号",
          roles: ["admin"],
          permissions: ["*:*:*"],
          avatar: "",
          email: "",
          description: "",
        },
      })
    if (path === "/api/posts/count")
      return send({
        count: url.searchParams.get("status") === "published" ? 0 : 1,
      })
    if (path === "/api/posts")
      return send(url.searchParams.get("status") === "published" ? [] : [post])
    if (path === "/api/posts/detail/42") return send(post)
    if (path === "/api/posts/42" && method === "PUT") {
      writes.push([path, req.postDataJSON()])
      return send(post)
    }
    if (path === "/api/categories" && method === "GET") return send(categories)
    if (path === "/api/categories" && method === "POST") {
      const row = { id: 7, post_count: 1, ...req.postDataJSON() }
      categories = [row]
      return send(row)
    }
    if (path === "/api/categories/7" && method === "DELETE") {
      categories = []
      return send({ ok: true })
    }
    if (path === "/api/tags") return send([])
    if (path === "/api/comments/admin")
      return send([
        {
          id: 1,
          content: "测试评论",
          status: "pending",
          created_at: "2026-12-18",
          replies: [
            {
              id: 2,
              status: "approved",
              content: "嵌套回复",
              created_at: "2026-12-18",
            },
          ],
        },
      ])
    if (path === "/api/comments/admin/count") return send({ count: 21 })
    if (path === "/api/comments/1/status") {
      writes.push([path, req.postDataJSON()])
      return send({ ok: true })
    }
    if (path === "/api/site-settings/list") return send(settings)
    if (path.startsWith("/api/site-settings/") && method === "PUT") {
      const id = Number(path.split("/").at(-1))
      settingWrites.push(id)
      if (id === 2 && rejectSetting) {
        rejectSetting = false
        return send({ detail: "测试写入失败" }, 500)
      }
      const item = settings.find((row) => row.id === id)
      if (!item) return send({ detail: "无对应设置" }, 404)
      item.value = JSON.parse(req.postDataJSON().value) as string
      return send(item)
    }
    if (path === "/api/dashboard/stats")
      return send({
        counts: {
          posts: 1,
          drafts: 1,
          categories: 0,
          tags: 0,
          comments: 0,
          messages: 0,
          visitors: 0,
        },
        post_trend: [],
        visitor_trend: [],
        category_distribution: [],
        browser_distribution: [],
      })
    return send({ detail: "未定义的测试请求" }, 404)
  })
  const heading = (name: string) =>
    p.getByRole("heading", { name, exact: true }).waitFor()
  await p.goto("/admin/#/post/index")
  await heading("登录 Kirameku 管理端")
  await p.getByLabel("用户名").fill("fixture-user")
  await p.getByLabel("密码", { exact: true }).fill("local-fixture")
  const captcha = await p
    .getByRole("button", { name: /点击更换/ })
    .getAttribute("aria-label")
  await p
    .getByLabel("图形验证码")
    .fill(captcha!.split("，")[0].replace("验证码 ", "").replaceAll(" ", ""))
  await p.getByRole("button", { name: "登录", exact: true }).click()
  await heading("文章管理")
  await p.getByText(post.title, { exact: true }).waitFor()
  await p.getByRole("radio", { name: "已发布" }).click()
  await p.getByText("没有符合条件的文章").waitFor()
  await p.getByRole("button", { name: "清除筛选" }).click()
  await p.getByText(post.title, { exact: true }).waitFor()
  await p.getByRole("link", { name: "分类管理", exact: true }).click()
  await heading("分类管理")
  await p.getByRole("button", { name: "新增分类" }).click()
  await p.getByRole("button", { name: "保存", exact: true }).click()
  await p.getByText("请输入名称").waitFor()
  await p.getByLabel("名称", { exact: true }).fill("测试分类")
  await p.getByLabel("URL 别名").fill("test-category")
  await p.getByRole("button", { name: "保存", exact: true }).click()
  await p.getByRole("cell", { name: /测试分类/ }).waitFor()
  await p.getByRole("button", { name: "删除", exact: true }).click()
  await p.getByRole("button", { name: "取消" }).click()
  assert.equal(categories.length, 1)
  await p.getByRole("button", { name: "删除", exact: true }).click()
  await p.getByRole("button", { name: "确认删除" }).click()
  await p.getByText("暂无分类").waitFor()
  await p.goto("/admin/#/post/edit/42")
  await heading("编辑文章")
  await p
    .locator(".vditor-ir [contenteditable=true]")
    .waitFor({ timeout: 15000 })
  const category = p.getByRole("combobox", { name: "分类", exact: true })
  await expect(category).toContainText("保留原分类")
  await category.click()
  await p.getByRole("option", { name: "清空分类" }).click()
  await expect(category).toHaveText("清空分类")
  await category.click()
  await p.getByRole("option", { name: /保留原分类/ }).click()
  await p.getByRole("combobox", { name: "状态", exact: true }).click()
  await p.getByRole("option", { name: "已发布" }).click()
  await p.getByLabel("标题", { exact: true }).fill("修改标题")

  await p.getByRole("button", { name: "返回列表" }).click()
  await p.getByRole("button", { name: "继续编辑" }).click()
  await heading("编辑文章")

  await p.getByRole("button", { name: "保存文章" }).click()
  await heading("文章管理")
  assert.equal(writes[0]![1].title, "修改标题")
  assert.equal(writes[0]![1].status, "published")
  assert.equal(String(writes[0][1].content).trim(), "# 原有正文")
  assert.equal(Object.hasOwn(writes[0][1], "category_id"), false)
  await p.goto("/admin/#/comment/index")
  await heading("评论管理")
  await p.getByRole("button", { name: "展开 1 条" }).click()
  await p.getByText("嵌套回复").waitFor()
  await p.getByRole("button", { name: "通过", exact: true }).click()
  await expect.poll(() => writes[1]?.[1].status).toBe("approved")
  await p.getByRole("button", { name: "下一页" }).click()
  await p.getByText("共 21 条 · 第 2 / 2 页").waitFor()
  await p.setViewportSize({ width: 390, height: 844 })
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true
  )
  await p.goto("/admin/#/setting/site-setting/index")
  await heading("站点设置")
  await p.getByLabel("站点标题").fill("新标题")
  await p.getByLabel("副标题").fill("新副标题")
  await p.getByLabel("站点简介").fill("新简介")
  await p.getByRole("button", { name: "保存修改（3）" }).click()
  await p.getByText(/已保存 1 项/).waitFor()
  await expect(p.getByLabel("副标题")).toHaveValue("新副标题")
  await p.getByRole("button", { name: "保存修改（2）" }).click()
  await p.getByText(/已保存 2 项/).waitFor()
  assert.deepEqual(settingWrites, [1, 2, 2, 3])
  assert.deepEqual(errors, [])
})
