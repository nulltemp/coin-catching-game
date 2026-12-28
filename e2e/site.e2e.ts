import { SITE_URL } from "../src/share";
import { expect, HOSTING_HEADERS, test } from "./fixtures";

// 配信するファイル（#87）。vite preview は _headers・404.html を Cloudflare Workers のようには扱わないので、配信されたファイルの中身を確かめる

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
  const csp = rules.get("/*")?.find((header) => header.startsWith("Content-Security-Policy: "));
  expect(csp, "CSP（#95）").toBeDefined();
  const directives = new Map(
    csp!
      .slice("Content-Security-Policy: ".length)
      .split(";")
      .map((directive) => directive.trim().split(/\s+/))
      .map(([name, ...values]) => [name, values])
  );
  // *.analytics.google.com は analytics.google.com 自体に当てはまらないので、Google の案内どおり *.google.com も要る
  const gaHosts = [
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
    "https://*.google.com",
    "https://*.googletagmanager.com",
  ];
  expect(directives.get("default-src")).toEqual(["'self'"]);
  expect(directives.get("script-src")).toEqual(["'self'", "https://*.googletagmanager.com"]);
  expect(directives.get("connect-src")).toEqual(["'self'", ...gaHosts]);
  // data: は Phaser の既定のテクスチャ、blob: は Phaser が画像を読み込むときの URL.createObjectURL
  expect(directives.get("img-src")).toEqual([
    "'self'",
    "data:",
    "blob:",
    "https://*.google-analytics.com",
    "https://*.googletagmanager.com",
  ]);
  expect(directives.get("style-src")).toEqual(["'self'"]);
  expect(directives.get("object-src")).toEqual(["'none'"]);
  expect(directives.get("base-uri")).toEqual(["'self'"]);
  expect(directives.get("form-action")).toEqual(["'none'"]);
  // ポータルへの載せ方（#25）を決めるまで、埋め込みを禁じるヘッダーは付けない
  expect(directives.has("frame-ancestors")).toBe(false);
  expect(rules.get("/*")?.some((header) => header.startsWith("X-Frame-Options:"))).toBe(false);
  expect(rules.get("/bundle/*")).toContain("Cache-Control: public, max-age=31536000, immutable");
  for (const [path, headers] of rules) {
    if (path === "/bundle/*") continue;
    expect(headers.join("\n"), path).not.toContain("immutable");
  }
});

test("ビルドした JS・CSS は /bundle/ に出力される（_headers の immutable の対象）", async ({ page }) => {
  await page.goto("/");
  const paths = (selector: string, attribute: "src" | "href") =>
    page
      .locator(selector)
      .evaluateAll(
        (elements, name) => elements.map((element) => new URL(element.getAttribute(name)!, location.href).pathname),
        attribute
      );
  const bundled = [
    ...(await paths('script[type="module"][src]', "src")),
    ...(await paths('link[rel="stylesheet"]', "href")),
  ];
  expect(bundled.length).toBeGreaterThanOrEqual(2);
  for (const path of bundled) expect(path).toMatch(/^\/bundle\//);
  // それ以外のスクリプトは public/ のハッシュなしのファイル（CSP のためインラインから移したもの、#95）だけ
  expect(await paths('script[src]:not([type="module"])', "src")).toEqual(["/ga.js", "/loading.js"]);
  // インラインのスクリプトは実行されない JSON-LD だけで、インラインの <style> はない
  expect(
    await page.locator("script:not([src])").evaluateAll((elements) => elements.map((element) => element.getAttribute("type")))
  ).toEqual(["application/ld+json"]);
  await expect(page.locator("style")).toHaveCount(0);
});

test("ページには _headers の CSP が付き、インラインのスクリプトと style 属性は止められる（#95）", async ({ context }) => {
  // わざと CSP の違反を起こすので、違反でテストを失敗させる fixtures の page ではなく別のページで確かめる
  // （fixtures の context.route で _headers のヘッダーは付く）
  const page = await context.newPage();
  const violations: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("Content Security Policy")) violations.push(message.text());
  });
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toBe(HOSTING_HEADERS["Content-Security-Policy"]);
  const result = await page.evaluate(async () => {
    const script = document.createElement("script");
    script.textContent = "window.injected = true";
    document.body.appendChild(script);
    const div = document.createElement("div");
    div.setAttribute("style", "color: rgb(1, 2, 3)");
    document.body.appendChild(div);
    return {
      injected: (window as unknown as { injected?: boolean }).injected ?? false,
      color: getComputedStyle(div).color,
    };
  });
  expect(result.injected).toBe(false);
  expect(result.color).not.toBe("rgb(1, 2, 3)");
  await expect.poll(() => violations.length).toBeGreaterThanOrEqual(2);
  await page.close();
});

test("404.html は noindex で、トップページへのリンクがある", async ({ page }) => {
  await page.goto("/404.html");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator('a[href="/"]').first()).toBeVisible();
});

// プライバシーポリシーは nulltemp.com の共通ページではなく、このサイトの /privacy/ に置く
test("/privacy/ にこのサイトのプライバシーポリシーがあり、トップページのフッターからリンクしている", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".site-footer a")).toHaveAttribute("href", "/privacy/");
  await expect(page.locator('link[rel="privacy-policy"]')).toHaveAttribute("href", "/privacy/");

  const response = await page.goto("/privacy/");
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { level: 1, name: "プライバシーポリシー" })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE_URL}privacy/`);
  // 保存しているもの（localStorage）と GA に送るゲームの情報を書いている
  await expect(page.getByRole("main")).toContainText("ハイスコアと表示言語");
  await expect(page.getByRole("main")).toContainText("シェアボタンの利用");
  // 各イベントで送る項目（src/analyticsEvents.ts）を書いている（#104）
  await expect(page.getByRole("main")).toContainText("ゲームの開始：何回目のプレイか（2回目以降はリトライかどうか）、表示言語");
  await expect(page.getByRole("main")).toContainText(
    "ゲームの終了：何回目のプレイか、スコア、到達したレベル、ハイスコアを更新したか、プレイ時間",
  );
  await expect(page.getByRole("main")).toContainText("シェアボタンの利用：スコア、表示言語");
  await expect(page.locator("#en")).toContainText(
    "game end (which play it is, score, level reached, whether it was a new high score, play time)",
  );
  await expect(page.locator("#en")).toHaveAttribute("lang", "en");
  await expect(page.locator('a[href="/"]').last()).toBeVisible();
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
