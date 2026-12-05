import { test as base, expect, type Page } from "@playwright/test";

// 他のオリジンへのリクエストはすべて止めて記録し（GA などを CI から送らない、送っていないことを確かめる）、
// ページのエラー（pageerror）が出たらテストを失敗させる
export const test = base.extend<{ externalRequests: string[] }>({
  externalRequests: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL!).origin;
    const requests: string[] = [];
    await page.route(
      (url) => url.origin !== origin && url.protocol.startsWith("http"),
      (route) => {
        requests.push(route.request().url());
        return route.abort();
      }
    );
    await use(requests);
  },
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
