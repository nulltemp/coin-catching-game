https://coin-catching-game.nulltemp.com/

# Coin Catching Game

Phaser 4 と TypeScript で作られた、シンプルなコインキャッチゲームです。画面下部のプレイヤーを左右に動かして、上から降ってくるコインをキャッチし、制限時間内にスコアを稼ぎます。

## 遊び方

- 表示言語は日本語と英語に対応。初回はブラウザの言語設定で決まり、スタート画面・結果画面のボタンまたは L キーで切り替えられる（選択は保存される）
- スタート画面の「スタート」をクリック、または Space / Enter キーでゲーム開始
- ← / → キーでプレイヤー（グレーのロボット）を左右に移動
- スマホ・タブレットでは画面をタッチ（PCではマウスを押したまま）すると、その位置へプレイヤーが移動（2本の指で触れたときは、あとから触れたほうの指に付いていく）
- 5秒ごとにレベルが上がり、コインの出現間隔が短く・落下速度が速くなる
- 上から降ってくるコインに触れるとスコア+1
- 制限時間（20秒）が0になるとゲームオーバー
- ゲームオーバー画面の「もう一度プレイ」をクリック、または Space / Enter キーでリスタート
- ゲームオーバー画面右下の「X でシェア」ボタン、または S キーで、スコアを X に投稿する画面を新しいタブで開く
- スクリーンリーダーでは、スタート画面・ゲームの開始・結果（スコア・ハイスコア・新記録）と、その画面で使えるキーが読み上げられる

## セットアップ

Node 24 以上（`.node-version`）が必要です。依存パッケージをインストールします。

```bash
npm install
```

## 開発サーバーの起動

HMR 付きの開発サーバーを起動します。

```bash
npm run dev
```

## その他のスクリプト

| コマンド            | 説明                                  |
| ------------------- | ------------------------------------- |
| `npm run build`     | `dist/` に本番用ビルドを出力          |
| `npm run preview`   | ビルド済みの `dist/` をローカルで配信 |
| `npm run typecheck` | `tsc --noEmit` で型チェックのみ実行（`src/` と `vite.config.ts`・`playwright.config.ts`・`e2e/`） |
| `npm test`          | Vitest で単体テストを1回実行          |
| `npm run test:e2e`  | Playwright で E2E テスト（ゲームの流れ・配信ファイル・アクセシビリティ）を実行（ビルドしてから `vite preview` で配信） |

単体テストは Vitest で、Phaser に依存しない純粋なロジック（`src/*.test.ts`）を対象にしています。E2E テスト（`e2e/*.e2e.ts`）は Playwright で、デスクトップとモバイル（Pixel 7）で動かします。`e2e/game.e2e.ts` はスタート・プレイ・結果・リスタートと言語の切り替えなどのゲームの流れを、`e2e/site.e2e.ts` は `vite preview` が反映しない配信ファイル（`_headers` の各ヘッダーと CSP、`404.html`、`/privacy/`、`robots.txt`・`sitemap.xml`）を確かめます。`e2e/a11y.e2e.ts` は `@axe-core/playwright` で、スタート画面（日本語・英語）・プレイ中・結果画面と `/privacy/`・`404.html` の DOM に WCAG 2.x A/AA の違反がないことを、ライト・ダークの両方で確かめます。初めて実行する環境では `npx playwright install chromium` でブラウザを入れてください（詳しくは CLAUDE.md）。リンターは設定されていません。

PR と `develop`・`master` への push では、GitHub Actions（`.github/workflows/ci.yml`）が型チェック（`npm run typecheck`）・テスト（`npm test`）・ビルド（`npm run build`）と E2E テスト（`npm run test:e2e`）を実行します。依存パッケージと GitHub Actions の更新は Dependabot（`.github/dependabot.yml`）が月1回確認します。

## 技術スタック

- [Phaser 4](https://phaser.io/) — ゲームエンジン（Arcade Physics を使用）
- TypeScript
- [Vite](https://vitejs.dev/) — 開発サーバー / ビルドツール

## ディレクトリ構成

```
.
├── index.html               # Vite エントリーポイント（メタ情報・構造化データ・読み上げ用の要素などを含む。GA のタグは public/ga.js）
├── src/
│   ├── main.ts               # Phaser の設定とシーンの登録
│   ├── scenes/
│   │   ├── PlayScene.ts      # プレイ画面（プレイヤー・コイン・HUD・ゲームの進行）
│   │   ├── TitleScene.ts     # スタート画面（プレイ画面の上に重ねて表示）
│   │   └── ResultScene.ts    # 結果画面（プレイ画面の上に重ねて表示）
│   ├── constants.ts          # 画面配置・難易度などの定数
│   ├── ui.ts                 # ボタンなどの共通 UI
│   ├── highScore.ts          # ハイスコアの保存・読み込み
│   ├── difficulty.ts         # 難易度の計算（レベル・出現間隔・初速）
│   ├── share.ts              # X の投稿画面の URL の生成
│   ├── press.ts              # ボタンの上で押し始めて離したかの判定（シェアボタン用）
│   ├── keys.ts               # キー操作の判定（キーリピート・修飾キー付きの押下を無視する）
│   ├── announce.ts           # スクリーンリーダー向けの読み上げ（index.html の #announcer に書き込む）
│   ├── analytics.ts          # GA4 へのイベント送信（本番のホスト名でだけ送る）
│   ├── analyticsEvents.ts    # GA4 に送るゲームのイベントの組み立て
│   ├── *.test.ts             # 上の純粋なロジックの単体テスト（Vitest）
│   ├── i18n.ts               # 日本語・英語の文言と言語の判定・切り替え
│   └── style.css             # index.html のスタイル（CSP のためインラインにしない）
├── e2e/                     # Playwright の E2E テスト（game・site・a11y の *.e2e.ts）と共通のフィクスチャ（fixtures.ts）
├── playwright.config.ts     # E2E テストの設定
├── public/
│   ├── assets/                # player.png, coin.png などの静的アセット
│   ├── apple-touch-icon.png   # ホーム画面に追加したときのアイコン（180px）
│   ├── og-image-v2.png        # SNS シェア用の OGP 画像
│   ├── 404.html               # 存在しないパスに返すページ（Cloudflare Workers が 404 で返す）
│   ├── 404.css                # 404.html のスタイル
│   ├── privacy/
│   │   ├── index.html         # このサイトのプライバシーポリシー（日本語と英語の要約。GA に送る内容・localStorage を変えたら更新する）
│   │   └── privacy.css        # privacy/index.html のスタイル（CSP のためインラインにしない）
│   ├── ga.js                  # Google Analytics のタグ（本番のホスト名でだけ読み込む）
│   ├── loading.js             # 読み込み中の表示を言語に合わせて出す
│   ├── _headers               # Cloudflare Workers のレスポンスヘッダー（nosniff・CSP・キャッシュなど）
│   └── robots.txt
├── .github/
│   ├── workflows/ci.yml       # CI（型チェック・テスト・ビルドと E2E テスト）
│   └── dependabot.yml         # Dependabot の設定
├── ROADMAP.md               # 収益化の検討と対応済みの TODO（未対応の課題は GitHub Issues）
├── CLAUDE.md                # Claude Code 向けの開発メモ
├── wrangler.jsonc           # Cloudflare Workers の設定（dist/ の配信・本番のドメイン）
├── vite.config.ts           # Vite の設定（チャンクサイズ警告の閾値、ビルド時の sitemap.xml の生成）
├── tsconfig.json            # 型チェックの設定（src/）
├── tsconfig.node.json       # vite.config.ts・playwright.config.ts・e2e/ の型チェックの設定
└── .node-version            # Node のバージョン（24。CI と Cloudflare のビルドが読む）
```

## アーキテクチャ概要

ゲームロジックは [src/scenes/](src/scenes/) のシーンに分かれています。プレイ画面（`PlayScene`）が状態とゲームの進行を持ち、スタート画面（`TitleScene`）と結果画面（`ResultScene`）はその上に重ねて表示します。画面に表示する文言は [src/i18n.ts](src/i18n.ts) で管理します。ページのタイトルや説明文などのメタ情報は、SEO のため日本語のまま固定しています。

- `player` — 画面下部のスプライト。矢印キーで左右移動し、キーを押していないときはタッチ／マウスを押した位置へ追従する。重力なし、`immovable`
- `coins` — Arcade Physics のグループ。`scheduleSpawn` でランダムなX座標に生成され、重力で落下
- `level` / `levelText` — 経過時間から `updateLevel` で算出。レベルに応じてコインの出現間隔（1000ms→最短400ms）と初速が変化
- `score` / `scoreText` — コインと `player` が重なる（`collectCoin`）たびに加算
- `remainingTime` / `timerText` — 1秒ごとにカウントダウンし、0になると `endGame` を呼びゲームを停止
- `generateCoin` は `scheduleSpawn` からだけ呼ばれる（コイン取得時の補充は、うまいプレイヤーほどコインが増えるため廃止した。#7）
- コインは画面の下端（`GAME_HEIGHT`、y=600）を超えると `update` 内で破棄される

ゲームの開始・終了・シェアのときに、GA4 にイベント（`ccg_game_start`・`ccg_game_end`・`ccg_share`）を送ります。GA4 のプロパティを nulltemp.com と共有しているため `ccg_` の接頭辞を付けており、送るのはスコア・レベル・何回目のプレイか・言語などの数値と決まった値だけで、個人情報は送りません。`public/ga.js` が本番のホスト名でだけ `gtag` を定義するので、開発サーバー・`npm run preview`・プレビューのデプロイからは何も送られません。

アセット（`assets/player.png`, `assets/coin.png`）は `preload` 内で `public/assets/` を参照しており、dev / build のどちらでも同じ相対パスで配信されます。

## デプロイ

本番（https://coin-catching-game.nulltemp.com/ ）は Cloudflare Workers の静的アセットで配信しています（#116 で Cloudflare Pages から移行）。設定は `wrangler.jsonc` にあり、Worker のスクリプトはありません。

- Worker `coin-catching-game` がこのリポジトリにつながっていて、`master` への push で `npx wrangler deploy`、それ以外のブランチへの push で `npx wrangler preview` が動く。ダッシュボードのビルドコマンドは空欄で、ビルドは `wrangler.jsonc` の `build.command`（`npm run build`）が行う
- 本番のドメインは `wrangler.jsonc` の `routes` で管理し、`*.workers.dev` の URL は `workers_dev: false` で無効にしている
- 手元では `npx wrangler dev` で `_headers` と 404 まで確かめられ、`npx wrangler deploy --dry-run` でデプロイせずに中身を確かめられる

不具合が出たときは、Cloudflare のダッシュボードの Worker の Deployments で前の版に戻すか、`master` で該当の変更を取り消します（移行前の Pages のプロジェクトは削除済みなので、Pages には戻せません）。
