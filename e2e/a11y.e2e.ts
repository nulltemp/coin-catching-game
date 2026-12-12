import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { TIME_LIMIT } from "../src/constants";
import { messages } from "../src/i18n";
import { announcer, expect, test } from "./fixtures";

// axe-core で DOM のアクセシビリティの問題（コントラスト不足、名前のないリンク、lang の誤りなど）を検出する（#86）。
// ゲーム本体は canvas なので axe が見るのは index.html の DOM（#announcer・#loading・フッターのリンク・visually hidden の説明など）と 404.html・/privacy/。
// WCAG 2.x の A・AA に当たるルールだけを使う。違反はルールを外さずに直し、どうしても外すときは disableRules でそのルールだけを外して理由を書く。
// なお、フッターのリンク（#888）は canvas に重なっているため、axe は背景色を決められずコントラストを「要確認（incomplete）」にし、違反としては数えない。
// 黒背景（#000）に対して約 5.9:1 なので、文字色を変えるときは手で確かめる
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  // 失敗したときにどの要素かわかるよう、ルール ID と対象のセレクターだけにまとめて比べる
  const violations = results.violations.map((v) => ({
    id: v.id,
    targets: v.nodes.map((node) => node.target.join(" ")),
  }));
  expect(violations).toEqual([]);
}

// 配色は OS の設定によらず黒背景だが、兄弟サイトと同じくライト・ダークの両方で調べ、どちらかにだけ効くスタイルを足したときの回帰を見つける
for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`${colorScheme} モード`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme });
    });

    // 結果画面には制限時間（20 秒）を実際に待つ必要があるので、スタート画面からの流れを 1 つのテストにまとめる
    test("スタート画面（日本語・英語）、プレイ中、結果画面", async ({ page }) => {
      await page.goto("/");
      await expect(announcer(page)).toContainText("Space か Enter でスタート");
      await expectNoViolations(page);

      // L キーで英語にすると、フッターのリンクや読み上げに lang="en" が付く
      await page.keyboard.press("l");
      await expect(announcer(page)).toContainText("Press Space or Enter to start");
      await expect(page.locator(".site-footer a")).toHaveAttribute("lang", "en");
      await expectNoViolations(page);

      // プレイ中（フッターのリンクは隠れる）
      await page.keyboard.press("Space");
      await expect(announcer(page)).toHaveText(messages.en.announceStart(TIME_LIMIT));
      await expect(page.locator(".site-footer")).toBeHidden();
      await expectNoViolations(page);

      // 結果画面（フッターのリンクがまた出る）
      await expect(announcer(page)).toContainText("Game over", { timeout: (TIME_LIMIT + 10) * 1000 });
      await expect(page.locator(".site-footer")).toBeVisible();
      await expectNoViolations(page);
    });

    test("/privacy/", async ({ page }) => {
      await page.goto("/privacy/");
      await expect(page.getByRole("heading", { level: 1, name: "プライバシーポリシー" })).toBeVisible();
      await expectNoViolations(page);
    });

    test("/404.html", async ({ page }) => {
      await page.goto("/404.html");
      await expect(page.getByRole("heading", { name: "ページが見つかりません" })).toBeVisible();
      await expectNoViolations(page);
    });
  });
}
