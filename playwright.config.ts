import { defineConfig, devices } from "@playwright/test";

// ゲームの流れの E2E テスト（#79）。npm run build した dist/ を vite preview で配信して確かめる。
// ポートは他のサイトの E2E（4173・4183）と重ならない 4193
const PORT = 4193;

export default defineConfig({
  testDir: "e2e",
  // Vitest の既定（*.test.ts / *.spec.ts）に拾われないよう、E2E のファイルは *.e2e.ts にする
  testMatch: "*.e2e.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  // 制限時間（20 秒）を実際に待つテストがあるので長めにする
  timeout: 60_000,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
    locale: "ja-JP",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npm run build && npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
