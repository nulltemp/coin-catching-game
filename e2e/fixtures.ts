import { readFileSync } from "node:fs";
import { test as base, expect, type Page, type Route } from "@playwright/test";
import { COIN_SPAWN_MARGIN, GAME_HEIGHT, GAME_WIDTH } from "../src/constants";
import { SITE_URL } from "../src/share";

// public/_headers の /* のヘッダー（CSP を含む、#95）。vite preview は _headers を読まないので、
// 下の hostingHeaders でテストが開くページに付け、本番と同じ CSP の下で動かす
export const HOSTING_HEADERS: Record<string, string> = (() => {
  const text = readFileSync(new URL("../public/_headers", import.meta.url), "utf8");
  const block = text.split(/\n(?=\S)/).find((rule) => rule.startsWith("/*\n"));
  if (block === undefined) throw new Error("public/_headers に /* の規則がない");
  return Object.fromEntries(
    block
      .trim()
      .split(/\n\s*/)
      .slice(1)
      .map((line) => {
        const colon = line.indexOf(":");
        return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
      })
  );
})();

// ページ（document）のリクエストに、url（省略時はリクエストの URL）の応答へ _headers のヘッダーを足して返す
async function fulfillWithHostingHeaders(route: Route, url?: string) {
  const response = await route.fetch(url === undefined ? undefined : { url });
  const headers =
    route.request().resourceType() === "document" ? { ...response.headers(), ...HOSTING_HEADERS } : response.headers();
  await route.fulfill({ response, headers });
}

// 他のオリジンへのリクエストはすべて止めて記録し（GA などを CI から送らない、送っていないことを確かめる）、
// 手元のサーバーのページには _headers のヘッダー（CSP を含む）を付け、
// ページのエラー（pageerror）や CSP の違反（Chromium がコンソールに出すエラー）が出たらテストを失敗させる。
// page.route ではなく context.route なので、シェアで window.open した新しいタブ（別の Page）のリクエストも止まる（#87）
export const test = base.extend<{ externalRequests: string[]; hostingHeaders: void }>({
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
  hostingHeaders: [
    async ({ context, baseURL }, use) => {
      const origin = new URL(baseURL!).origin;
      await context.route(
        (url) => url.origin === origin,
        (route) => (route.request().resourceType() === "document" ? fulfillWithHostingHeaders(route) : route.fallback())
      );
      await use();
    },
    { auto: true },
  ],
  page: async ({ page }, use) => {
    const errors: Error[] = [];
    const cspViolations: string[] = [];
    page.on("pageerror", (error) => errors.push(error));
    page.on("console", (message) => {
      if (message.type() === "error" && message.text().includes("Content Security Policy")) {
        cspViolations.push(message.text());
      }
    });
    await use(page);
    expect(errors, "ページのエラー").toEqual([]);
    expect(cspViolations, "CSP の違反").toEqual([]);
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

// 本番のホスト名（SITE_URL）でページを開く。public/ga.js はこのホスト名でだけ gtag を定義するので、GA4 のイベントを確かめられる。
// SITE_URL へのリクエストは手元のサーバーに回し（ページには _headers のヘッダーを付ける）、
// gtag.js（googletagmanager.com）は fixtures の context.route で止めたままにする
export async function openAsProduction(page: Page, baseURL: string) {
  const production = SITE_URL.replace(/\/$/, "");
  await page.route(`${production}/**`, async (route) => {
    await fulfillWithHostingHeaders(route, route.request().url().replace(production, baseURL));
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

// 落ちてくるコインの X 座標（論理座標）を from から to まで step ずつ、端まで行ったら from に戻して順に出す（#97）。
// コインの X は PlayScene.generateCoin の Phaser.Math.Between（Math.random を使う）で決まるので、ページの Math.random を差し替える。
// ゲームの中で Math.random を使うのは generateCoin だけなので、ゲームのコードにテスト用の口を作らずに済む。
// step をプレイヤー・コインの幅（どちらも 32px）より小さくすれば、範囲のどこにプレイヤーがいてもいずれかのコインに触れる
export async function steerCoins(page: Page, from: number, to: number, step = 30) {
  await page.evaluate(
    ({ from, to, step, min, max }) => {
      let x = from;
      Math.random = () => {
        const value = (x - min + 0.5) / (max - min + 1);
        x = x + step > to ? from : x + step;
        return value;
      };
    },
    { from, to, step, min: COIN_SPAWN_MARGIN, max: GAME_WIDTH - COIN_SPAWN_MARGIN }
  );
}

// 複数の指で canvas に触れる（#112、モバイルのみ）。返す関数に、いま触れている指（id と論理座標）をすべて渡すと、
// 直前との差から触れた・動かした・離したのタッチを CDP で送る
export interface Finger {
  id: number;
  x: number;
  y: number;
}

export async function multiTouch(page: Page) {
  const box = await page.locator("canvas").boundingBox();
  if (!box) throw new Error("canvas がない");
  const cdp = await page.context().newCDPSession(page);
  const has = (fingers: Finger[], { id }: Finger) => fingers.some((finger) => finger.id === id);
  let current: Finger[] = [];
  return async (fingers: Finger[]) => {
    const added = fingers.some((finger) => !has(current, finger));
    const removed = current.filter((finger) => !has(fingers, finger));
    if (added && removed.length > 0) throw new Error("触れる指と離す指は別々に送る");
    current = fingers;
    await cdp.send("Input.dispatchTouchEvent", {
      type: removed.length > 0 ? "touchEnd" : added ? "touchStart" : "touchMove",
      // touchEnd には離す指だけを渡す（残りの指を渡すと、渡したほうが離れたことになる）
      touchPoints: (removed.length > 0 ? removed : fingers).map(({ id, x, y }) => ({
        id,
        x: box.x + (box.width * x) / GAME_WIDTH,
        y: box.y + (box.height * y) / GAME_HEIGHT,
      })),
    });
  };
}

// canvas の論理座標 (x, y) を押したままにする（デスクトップはマウス、モバイルはタッチ）。離す関数を返す。
// プレイヤーは押している位置の X に向かって動く（PlayScene.update の pointer.isDown）
export async function holdCanvas(page: Page, x: number, y: number) {
  const box = await page.locator("canvas").boundingBox();
  if (!box) throw new Error("canvas がない");
  const point = { x: box.x + (box.width * x) / GAME_WIDTH, y: box.y + (box.height * y) / GAME_HEIGHT };
  if (test.info().project.use.hasTouch) {
    // page.touchscreen には tap しかないので、押したままにするには CDP でタッチを送る
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    return async () => {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
    };
  }
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  return () => page.mouse.up();
}
