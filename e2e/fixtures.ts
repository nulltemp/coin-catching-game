import { test as base, expect, type Page } from "@playwright/test";
import { SITE_URL } from "../src/share";

// 他のオリジンへのリクエストはすべて止めて記録し（GA などを CI から送らない、送っていないことを確かめる）、
// ページのエラー（pageerror）が出たらテストを失敗させる。
// page.route ではなく context.route なので、シェアで window.open した新しいタブ（別の Page）のリクエストも止まる（#87）
export const test = base.extend<{ externalRequests: string[] }>({
  // auto: 使わないテストでも外部へのリクエストを止める
  externalRequests: [
    async ({ context, baseURL }, use) => {
      const origin = new URL(baseURL!).origin;
      const requests: string[] = [];
      await context.route(
        (url) => url.origin !== origin && url.protocol.startsWith("http"),
        (route) => {
          requests.push(route.request().url());
          return route.abort();
        }
      );
      await use(requests);
    },
    { auto: true },
  ],
  page: async ({ page }, use) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await use(page);
    expect(errors, "ページのエラー").toEqual([]);
  },
});

export { expect };

// canvas の論理座標（800×600、src/constants.ts）をページの座標にして押す（Phaser.Scale.FIT で拡大縮小されている）
export async function tapCanvas(page: Page, x: number, y: number) {
  const box = await page.locator("canvas").boundingBox();
  if (!box) throw new Error("canvas がない");
  const point = { x: box.x + (box.width * x) / 800, y: box.y + (box.height * y) / 600 };
  if (test.info().project.use.hasTouch) {
    await page.touchscreen.tap(point.x, point.y);
  } else {
    await page.mouse.click(point.x, point.y);
  }
}

// スクリーンリーダー向けの読み上げ（index.html の #announcer、#81）。canvas の中の画面の状態をこれで確かめる
export function announcer(page: Page) {
  return page.locator("#announcer");
}

// 本番のホスト名（SITE_URL）でページを開く。index.html はこのホスト名でだけ gtag を定義するので、GA4 のイベントを確かめられる。
// SITE_URL へのリクエストは手元のサーバーに回し、gtag.js（googletagmanager.com）は fixtures の context.route で止めたままにする
export async function openAsProduction(page: Page, baseURL: string) {
  const production = SITE_URL.replace(/\/$/, "");
  await page.route(`${production}/**`, async (route) => {
    const url = route.request().url().replace(production, baseURL);
    await route.fulfill({ response: await route.fetch({ url }) });
  });
  await page.goto(SITE_URL);
}

// ページが gtag('event', …) に渡したイベント。gtag.js を止めているので、dataLayer に呼び出しがすべて残る
export function gaEvents(page: Page) {
  return page.evaluate(() =>
    ((window as unknown as { dataLayer?: IArguments[] }).dataLayer ?? [])
      .map((args) => Array.from(args))
      .filter((args) => args[0] === "event")
      .map((args) => ({ name: args[1], params: args[2] }))
  );
}

// action（S キーやシェアボタン）で開いた新しいタブが読み込もうとした x.com の URL を返す。
// そのリクエストは fixtures の context.route で止まる（CI から X にアクセスしない）ので、タブの URL ではなくリクエストを見る
export async function sharedUrl(page: Page, action: () => Promise<void>) {
  const context = page.context();
  const [popup, request] = await Promise.all([
    context.waitForEvent("page"),
    context.waitForEvent("request", (request) => request.url().startsWith("https://x.com/")),
    action(),
  ]);
  expect(request.frame().page(), "新しいタブで開く").toBe(popup);
  await popup.close();
  return new URL(request.url());
}

// 結果画面の読み上げ（t.announceResult）からスコアを読む
export async function resultScore(page: Page) {
  await expect(announcer(page)).toContainText("ゲームオーバー。スコア", { timeout: 30_000 });
  const match = /スコア (\d+)/.exec((await announcer(page).textContent()) ?? "");
  if (!match) throw new Error("スコアが読み上げられていない");
  return Number(match[1]);
}

// 結果画面の読み上げ（t.announceResult）からハイスコアを読む。resultScore のあとに呼ぶ
export async function highScoreOf(page: Page) {
  const match = /ハイスコア (\d+)/.exec((await announcer(page).textContent()) ?? "");
  if (!match) throw new Error("ハイスコアが読み上げられていない");
  return Number(match[1]);
}

// localStorage に保存されたハイスコア（src/highScore.ts）
export const HIGH_SCORE_KEY = "coin-catching-game-high-score";

// ページを開く前に、ハイスコアの保存値を入れておく。再読み込みでは入れ直さない（ゲームが保存した値を確かめるため）ので、
// 同じタブで 1 回だけ入れたことを sessionStorage に残す
export async function seedHighScore(page: Page, value: string) {
  await page.addInitScript(
    ([key, saved]) => {
      if (sessionStorage.getItem("e2e-high-score-seeded")) return;
      sessionStorage.setItem("e2e-high-score-seeded", "1");
      localStorage.setItem(key, saved);
    },
    [HIGH_SCORE_KEY, value]
  );
}

export function savedHighScore(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), HIGH_SCORE_KEY);
}
