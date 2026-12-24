import type { Page } from "@playwright/test";
import {
  ACTION_BUTTON_Y,
  CENTER_X,
  COIN_SPAWN_MARGIN,
  GAME_WIDTH,
  HUD_MARGIN,
  SHARE_BUTTON_BOTTOM,
  TIME_LIMIT,
} from "../src/constants";
import { messages } from "../src/i18n";
import { SITE_URL } from "../src/share";
import {
  announcer,
  expect,
  gaEvents,
  HIGH_SCORE_KEY,
  highScoreOf,
  holdCanvas,
  multiTouch,
  openAsProduction,
  resultScore,
  savedHighScore,
  seedHighScore,
  sharedUrl,
  steerCoins,
  tapCanvas,
  test,
} from "./fixtures";

// シェアボタン（右下、src/ui.ts の addShareButton）の中のあたり。右端・下端から少し内側
const SHARE_BUTTON = { x: GAME_WIDTH - HUD_MARGIN - 40, y: SHARE_BUTTON_BOTTOM - 18 };

// X の投稿画面（src/share.ts の shareUrl）の URL で、文面が text であること
function expectShareUrl(url: URL, text: string) {
  expect(url.origin + url.pathname).toBe("https://x.com/intent/post");
  expect(url.searchParams.get("text")).toBe(text);
  expect(url.searchParams.get("url")).toBe(SITE_URL);
}

test("読み込み中の表示が消え、スタート画面の案内が読み上げられる", async ({ page, externalRequests }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("#loading")).toHaveCount(0);
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  await expect(announcer(page).locator("p")).toHaveAttribute("lang", "ja");
  // 本番以外のホスト名では GA のタグを読み込まない（外部へのリクエストがない）
  expect(externalRequests).toEqual([]);
});

test("読み込み中の表示は public/loading.js が言語に合わせて出し、JS が無効なら出さない（#95）", async ({ page, browser }) => {
  // ゲーム本体の JS を止め、読み込み中の表示が消えないようにする
  await page.route("**/bundle/*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#loading")).toBeVisible();
  await expect(page.locator("#loading")).toHaveText("読み込み中…");
  await page.evaluate(() => localStorage.setItem("coin-catching-game-language", "en"));
  await page.reload();
  await expect(page.locator("#loading")).toHaveText("Loading…");

  const noScript = await browser.newPage({ javaScriptEnabled: false });
  await noScript.goto(test.info().project.use.baseURL!);
  await expect(noScript.locator("#loading")).toBeHidden();
  await noScript.close();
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

// 操作しなければ取れないコインの範囲（#97）。プレイヤー（幅 32px）は CENTER_X から始まるので、
// 中央から 60px 以上離した範囲にだけコインを落とせば、動かないプレイヤーには触れない（触れるのは中心どうしが 32px 未満のとき）
const LEFT_COINS = { from: COIN_SPAWN_MARGIN, to: CENTER_X - 60 };
const RIGHT_COINS = { from: CENTER_X + 60, to: GAME_WIDTH - COIN_SPAWN_MARGIN };

for (const { key, coins } of [
  { key: "ArrowLeft", coins: LEFT_COINS },
  { key: "ArrowRight", coins: RIGHT_COINS },
]) {
  test(`${key} を押すとプレイヤーがその向きに動き、コインに触れるとスコアが増える（#97）`, async ({ page }) => {
    test.skip(!!test.info().project.use.hasTouch, "キーボードの操作はデスクトップで確かめる");
    await page.goto("/");
    await expect(announcer(page)).toContainText("Space か Enter でスタート");
    // コインを中央から離れた片側にだけ、間をあけずに落とす。動かなければスコアは 0 のまま
    await steerCoins(page, coins.from, coins.to);
    await page.keyboard.press("Space");
    await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);
    // 0.5 秒（PLAYER_SPEED 300 で約 150px）押してから離し、コインの落ちる範囲の中で止める。
    // 範囲の中であればどこで止まってもコインに触れるので、押していた時間が 0.1〜1 秒ほどずれても結果は変わらない
    await page.keyboard.down(key);
    await page.waitForTimeout(500);
    await page.keyboard.up(key);
    expect(await resultScore(page)).toBeGreaterThan(0);
  });
}

test("押したままの位置（マウス・タッチ）へプレイヤーが動き、コインに触れるとスコアが増える（#97）", async ({ page }) => {
  await page.goto("/");
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  await steerCoins(page, LEFT_COINS.from, LEFT_COINS.to);
  await page.keyboard.press("Space");
  await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);
  // コインの落ちる範囲の中（左下の言語ボタンとは重ならない高さ）を押し続ける
  const release = await holdCanvas(page, 200, 300);
  const score = await resultScore(page);
  await release();
  expect(score).toBeGreaterThan(0);
});

// 2 本の指で触れたときの操作（#112）。左右どちらの指へ動いたかを、反対側にだけ落としたコインで見分ける
const LEFT_FINGER = { id: 0, x: 200, y: 300 };
const RIGHT_FINGER = { id: 1, x: 600, y: 300 };

test("左を押したまま右を押すと右へ動き、先に押した左を離しても右の指に付いていく（#112）", async ({ page }) => {
  test.skip(!test.info().project.use.hasTouch, "2 本指の操作はモバイルで確かめる");
  await page.goto("/");
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  await steerCoins(page, RIGHT_COINS.from, RIGHT_COINS.to);
  await page.keyboard.press("Space");
  await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);
  const touch = await multiTouch(page);
  await touch([LEFT_FINGER]);
  await page.waitForTimeout(300);
  await touch([LEFT_FINGER, RIGHT_FINGER]);
  await page.waitForTimeout(300);
  await touch([RIGHT_FINGER]);
  const score = await resultScore(page);
  await touch([]);
  expect(score).toBeGreaterThan(0);
});

test("あとから押した右の指を先に離すと、まだ触れている左の指へ戻る（#112）", async ({ page }) => {
  test.skip(!test.info().project.use.hasTouch, "2 本指の操作はモバイルで確かめる");
  await page.goto("/");
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  await steerCoins(page, LEFT_COINS.from, LEFT_COINS.to);
  await page.keyboard.press("Space");
  await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);
  const touch = await multiTouch(page);
  // 最初のコインが下に届く（2 秒以上かかる）前に右へ動かし、そこから左へ戻らなければコインに触れないようにする
  await touch([LEFT_FINGER]);
  await touch([LEFT_FINGER, RIGHT_FINGER]);
  await page.waitForTimeout(700);
  await touch([LEFT_FINGER]);
  const score = await resultScore(page);
  await touch([]);
  expect(score).toBeGreaterThan(0);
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

test("フッターのリンクにフォーカスして Enter を押すとゲームは始まらず、リンク先に移る（#98）", async ({ page, baseURL }) => {
  // 本番のホスト名で開き、ccg_game_start が送られないことを dataLayer で確かめる
  await openAsProduction(page, baseURL!);
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  const link = page.locator(".site-footer a");
  await link.focus();
  await expect(link).toBeFocused();

  // Enter はリンクを押す（click）。いったん移動を止め（preventDefault）、ゲームが始まらないことを確かめる
  await link.evaluate((element) => {
    element.addEventListener(
      "click",
      (event) => {
        event.preventDefault();
        element.dataset.clicked = "true";
      },
      { once: true }
    );
  });
  await page.keyboard.press("Enter");
  await expect(link).toHaveAttribute("data-clicked", "true");
  // 始まるならすぐ始まるので、少し待ってから確かめる
  await page.waitForTimeout(500);
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  expect(await gaEvents(page)).toEqual([]);

  // 止めなければ、Enter でリンク先（このサイトのプライバシーポリシー）に移る
  await page.keyboard.press("Enter");
  await page.waitForURL(`${SITE_URL}privacy/`);
});

test("フッターのリンクにフォーカスしたあとも、L で言語が切り替わり、Space でゲームが始まる（#103）", async ({ page }) => {
  await page.goto("/");
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  const link = page.locator(".site-footer a");
  await link.focus();
  await expect(link).toBeFocused();

  // L・Space はリンクの既定の動作と重ならないので、ゲームに届く
  await page.keyboard.press("l");
  await expect(link).toHaveText("Privacy Policy");
  await expect(announcer(page)).toContainText("Press Space or Enter to start");
  await expect(link).toBeFocused();

  await page.keyboard.press("Space");
  await expect(announcer(page)).toHaveText(`Start. ${TIME_LIMIT} seconds left.`);
  // Space でページはスクロールせず（body は overflow: hidden）、リンク先にも移らない
  expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
  expect(new URL(page.url()).pathname).toBe("/");
});

test("本番のホスト名では、1 回遊んで S キーでシェアすると GA4 のイベントが 1 回ずつ送られ、X の投稿画面が新しいタブで開く", async ({
  page,
  baseURL,
  externalRequests,
}) => {
  await openAsProduction(page, baseURL!);
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  expect(await page.evaluate(() => typeof (window as { gtag?: unknown }).gtag)).toBe("function");
  expect(await gaEvents(page)).toEqual([]);

  await page.keyboard.press("Space");
  await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);
  // 制限時間（20 秒）を実際に待つ
  const score = await resultScore(page);

  const url = await sharedUrl(page, () => page.keyboard.press("s"));
  expectShareUrl(url, messages.ja.shareText(score));

  const events = await gaEvents(page);
  expect(events).toEqual([
    { name: "ccg_game_start", params: { play_number: 1, retry: false, language: "ja" } },
    {
      name: "ccg_game_end",
      params: { play_number: 1, score, level: expect.any(Number), new_record: score > 0, duration_sec: expect.any(Number) },
    },
    { name: "ccg_share", params: { score, language: "ja" } },
  ]);
  const duration = (events[1].params as { duration_sec: number }).duration_sec;
  expect(duration).toBeGreaterThanOrEqual(TIME_LIMIT - 1);
  expect(duration).toBeLessThanOrEqual(TIME_LIMIT + 1);

  // 外へのリクエストは（止めた）gtag.js と、シェアで開いたタブの X だけ
  expect(externalRequests.filter((request) => !request.startsWith("https://www.googletagmanager.com/gtag/js"))).toEqual([
    url.href,
  ]);
});

test("結果画面のシェアボタンで X の投稿画面が開き、言語を切り替えると文面も変わる。プレイ中から押し続けて離しただけでは開かない", async ({
  page,
}) => {
  await page.goto("/");
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  await page.keyboard.press("Space");
  await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);

  const box = (await page.locator("canvas").boundingBox())!;
  const toPage = ({ x, y }: { x: number; y: number }) => ({
    x: box.x + (box.width * x) / GAME_WIDTH,
    y: box.y + (box.height * y) / 600,
  });
  const touch = test.info().project.use.hasTouch;
  const fingers = touch ? await multiTouch(page) : undefined;
  if (fingers) {
    await fingers([{ id: 0, x: CENTER_X, y: 400 }]);
  } else {
    // プレイ中にマウスを押し、結果画面のシェアボタンの上で離しても開かない（#59）
    const start = toPage({ x: CENTER_X, y: 400 });
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
  }
  const score = await resultScore(page);
  const opened: string[] = [];
  page.context().on("page", (popup) => opened.push(popup.url()));
  if (fingers) {
    // シェアボタンが出る（RESTART_PROMPT_DELAY、読み上げと同時）のを待って、押し続けた指をボタンの上へ動かす。
    // 別の指でボタンを押している間に、押し続けた指をボタンの上で離しても開かず、ボタンを押した指を離すと開く（#112）
    const held = { id: 0, ...SHARE_BUTTON };
    const pressing = { id: 1, x: SHARE_BUTTON.x + 20, y: SHARE_BUTTON.y };
    await fingers([held]);
    await fingers([held, pressing]);
    await fingers([pressing]);
    await page.waitForTimeout(500);
    expect(opened).toEqual([]);
    expectShareUrl(await sharedUrl(page, () => fingers([])), messages.ja.shareText(score));
  } else {
    const button = toPage(SHARE_BUTTON);
    await page.mouse.move(button.x, button.y, { steps: 5 });
    await page.mouse.up();
    // 開くならすぐ開くので、少し待ってから確かめる
    await page.waitForTimeout(500);
    expect(opened).toEqual([]);
  }

  const url = await sharedUrl(page, () => tapCanvas(page, SHARE_BUTTON.x, SHARE_BUTTON.y));
  expectShareUrl(url, messages.ja.shareText(score));

  // L キーで英語にすると、シェアの文面も英語になる
  await page.keyboard.press("l");
  await expect(announcer(page)).toContainText(`Game over. Score ${score}.`);
  const englishUrl = await sharedUrl(page, () => page.keyboard.press("s"));
  expectShareUrl(englishUrl, messages.en.shareText(score));
});

// スタート画面から Space で 1 回遊び、制限時間（20 秒）を実際に待って結果のスコアを返す
async function playOnce(page: Page) {
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  await page.keyboard.press("Space");
  await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);
  return resultScore(page);
}

test("保存済みのハイスコアより低いスコアでは新記録にならず、保存値も変わらない", async ({ page }) => {
  await seedHighScore(page, "999");
  await page.goto("/");
  const score = await playOnce(page);
  expect(score).toBeLessThan(999);
  expect(await highScoreOf(page)).toBe(999);
  await expect(announcer(page)).not.toContainText(messages.ja.newRecord);
  expect(await savedHighScore(page)).toBe("999");
});

test("プレイ中に別のタブがハイスコアを保存しても、終了時に上書きせず新記録にもならない（#102）", async ({ page }) => {
  await seedHighScore(page, "0");
  await page.goto("/");
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  await page.keyboard.press("Space");
  await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);
  // 別のタブが大きなハイスコアを保存したのと同じ状態にする
  await page.evaluate((key) => localStorage.setItem(key, "999"), HIGH_SCORE_KEY);
  const score = await resultScore(page);
  expect(score).toBeLessThan(999);
  expect(await highScoreOf(page)).toBe(999);
  await expect(announcer(page)).not.toContainText(messages.ja.newRecord);
  expect(await savedHighScore(page)).toBe("999");
});

test("壊れたハイスコアは 0 として扱われ、遊んだスコアが新記録として保存され、再読み込みしても残る", async ({ page }) => {
  // 制限時間（20 秒）を 2 回待つので、既定の 60 秒では足りない
  test.setTimeout(120_000);
  await seedHighScore(page, "12abc");
  await page.goto("/");
  // 1 回目は押し続けてコインを取り、必ずスコアを 1 以上にする（#97）
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  await steerCoins(page, LEFT_COINS.from, LEFT_COINS.to);
  await page.keyboard.press("Space");
  await expect(announcer(page)).toHaveText(`スタート。残り${TIME_LIMIT}秒。`);
  const release = await holdCanvas(page, 200, 300);
  const first = await resultScore(page);
  await release();
  expect(first).toBeGreaterThan(0);
  expect(await highScoreOf(page)).toBe(first);
  await expect(announcer(page)).toContainText(messages.ja.newRecord);
  expect(await savedHighScore(page)).toBe(String(first));

  // 再読み込みすると保存したハイスコアを読み込む。2 回目は操作せず、コインを中央から離して落とすのでスコアは 0 になり、
  // ハイスコアは 1 回目のまま、新記録にもならない
  await page.reload();
  await expect(announcer(page)).toContainText("Space か Enter でスタート");
  await steerCoins(page, LEFT_COINS.from, LEFT_COINS.to);
  const second = await playOnce(page);
  expect(second).toBe(0);
  expect(await highScoreOf(page)).toBe(first);
  await expect(announcer(page)).not.toContainText(messages.ja.newRecord);
  expect(await savedHighScore(page)).toBe(String(first));
});
