import { ACTION_BUTTON_Y, CENTER_X, TIME_LIMIT } from "../src/constants";
import { announcer, expect, tapCanvas, test } from "./fixtures";

test("読み込み中の表示が消え、スタート画面の案内が読み上げられる", async ({ page, externalRequests }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("#loading")).toHaveCount(0);
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  await expect(announcer(page).locator("p")).toHaveAttribute("lang", "ja");
  // 本番以外のホスト名では GA のタグを読み込まない（外部へのリクエストがない）
  expect(externalRequests).toEqual([]);
});

test("Space でスタートし、制限時間のあとに結果画面になり、Space でリスタートできる", async ({ page, externalRequests }) => {
  await page.goto("/");
  await expect(announcer(page)).toContainText("Space か Enter でスタート");

  await page.keyboard.press("Space");
  await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);
  // プレイ中はフッターのリンクを隠す
  await expect(page.locator(".site-footer")).toBeHidden();

  // 制限時間（20 秒）を実際に待つ
  await expect(announcer(page)).toContainText("ゲームオーバー。スコア", { timeout: (TIME_LIMIT + 10) * 1000 });
  await expect(page.locator(".site-footer")).toBeVisible();

  await page.keyboard.press("Space");
  await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);
  expect(externalRequests).toEqual([]);
});

test("スタートボタンを押してもスタートする", async ({ page }) => {
  await page.goto("/");
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  await tapCanvas(page, CENTER_X, ACTION_BUTTON_Y);
  await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);
});

test("L キーで言語が切り替わり、フッターのリンクと読み上げの言語が変わり、再読み込みしても保たれる", async ({ page }) => {
  await page.goto("/");
  const link = page.locator(".site-footer a");
  await expect(link).toHaveText("プライバシーポリシー");
  await expect(announcer(page)).toContainText("Space か Enter でスタート");

  await page.keyboard.press("l");
  await expect(link).toHaveText("Privacy Policy");
  await expect(link).toHaveAttribute("lang", "en");
  await expect(announcer(page)).toContainText("Press Space or Enter to start");
  await expect(announcer(page).locator("p")).toHaveAttribute("lang", "en");

  await page.reload();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(link).toHaveText("Privacy Policy");
  await expect(announcer(page)).toContainText("Press Space or Enter to start");
});
