import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: "http://127.0.0.1:5174",
    ...(process.env.KIRAMEKU_CHROME_CHANNEL
      ? { channel: process.env.KIRAMEKU_CHROME_CHANNEL }
      : {}),
  },
  webServer: {
    command: "pnpm dev --host 127.0.0.1",
    url: "http://127.0.0.1:5174/admin/",
    reuseExistingServer: !process.env.CI,
  },
})
