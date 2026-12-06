import { SITE_URL } from "../src/share";
import { expect, test } from "./fixtures";

// 配信するファイル（#87）。vite preview は _headers・404.html を Cloudflare Pages のようには扱わないので、配信されたファイルの中身を確かめる

test("_headers で nosniff・Referrer-Policy を全パスに、immutable をハッシュ付きの /bundle/* だけに付ける", async ({ request }) => {
  const response = await request.get("/_headers");
  expect(response.ok()).toBe(true);
  const rules = new Map<string, string[]>();
  let current: string[] | undefined;
  for (const line of (await response.text()).split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (/^\s/.test(line)) current?.push(line.trim());
    else rules.set(line.trim(), (current = []));
  }
  expect(rules.get("/*")).toEqual(
    expect.arrayContaining(["X-Content-Type-Options: nosniff", "Referrer-Policy: strict-origin-when-cross-origin"])
  );
  expect(rules.get("/bundle/*")).toContain("Cache-Control: public, max-age=31536000, immutable");
  for (const [path, headers] of rules) {
    if (path === "/bundle/*") continue;
    expect(headers.join("\n"), path).not.toContain("immutable");
  }
});

test("ビルドした JS は /bundle/ に出力される（_headers の immutable の対象）", async ({ page }) => {
  await page.goto("/");
  const scripts = await page.locator("script[src]").evaluateAll((elements) =>
    elements.map((element) => new URL((element as HTMLScriptElement).src).pathname)
  );
  expect(scripts.length).toBeGreaterThan(0);
  for (const path of scripts) expect(path).toMatch(/^\/bundle\//);
});

test("404.html は noindex で、トップページへのリンクがある", async ({ page }) => {
  await page.goto("/404.html");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator('a[href="/"]').first()).toBeVisible();
});

test("robots.txt は sitemap.xml を指し、sitemap.xml には canonical の URL と最後の更新日がある", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.ok()).toBe(true);
  expect((await robots.text()).split("\n")).toContain(`Sitemap: ${SITE_URL}sitemap.xml`);

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  const xml = await sitemap.text();
  expect(xml).toContain(`<loc>${SITE_URL}</loc>`);
  expect(xml).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
});
