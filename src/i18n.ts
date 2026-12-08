const LANGUAGE_KEY = "coin-catching-game-language";

const ja = {
  title: "コインキャッチゲーム",
  instructions: (seconds: number) =>
    `${seconds}秒でコインをたくさんキャッチしよう！\n\nPC：← → キー / マウスを押したまま\nスマホ：画面をタッチ`,
  start: "スタート",
  startHint: "Space / Enter でもスタート",
  playAgain: "もう一度プレイ",
  restartHint: "Space / Enter でもリスタート",
  score: (value: number) => `スコア: ${value}`,
  highScore: (value: number) => `ハイスコア: ${value}`,
  time: (value: number) => `タイム: ${value}`,
  level: (value: number) => `Lv: ${value}`,
  gameOver: "ゲームオーバー",
  newRecord: "新記録！",
  share: "X でシェア (S)", // シェアのボタンとキー
  shareText: (score: number) => `コインキャッチゲームでスコア ${score} を出したよ！`,
  switchLanguage: "English (L)", // 切り替え先の言語名と、切り替えのキー
  privacyPolicy: "プライバシーポリシー",
  // スクリーンリーダー向けの読み上げ（index.html の #announcer に書き込む、#81）。画面に表示する文言とは別に、操作できるキーも伝える
  announceTitle: (seconds: number) =>
    `コインキャッチゲーム。${seconds}秒でコインをたくさんキャッチしよう。← → キーで移動。Space か Enter でスタート、L で English に切り替え。`,
  announceStart: (seconds: number) => `スタート。残り${seconds}秒。`,
  announceResult: (score: number, highScore: number, isNewRecord: boolean) =>
    `ゲームオーバー。スコア ${score}。${isNewRecord ? "新記録！" : ""}ハイスコア ${highScore}。Space か Enter でもう一度プレイ、S で X にシェア、L で English に切り替え。`,
};

const en: typeof ja = {
  title: "Coin Catching Game",
  instructions: (seconds: number) =>
    `Catch as many coins as you can in ${seconds} seconds!\n\nPC: ← → keys / hold the mouse button\nMobile: touch the screen`,
  start: "Start",
  startHint: "Or press Space / Enter to start",
  playAgain: "Play Again",
  restartHint: "Or press Space / Enter to restart",
  score: (value: number) => `Score: ${value}`,
  highScore: (value: number) => `High Score: ${value}`,
  time: (value: number) => `Time: ${value}`,
  level: (value: number) => `Lv: ${value}`,
  gameOver: "Game Over",
  newRecord: "New Record!",
  share: "Share on X (S)",
  shareText: (score: number) => `I scored ${score} in Coin Catching Game!`,
  switchLanguage: "日本語 (L)",
  privacyPolicy: "Privacy Policy",
  announceTitle: (seconds: number) =>
    `Coin Catching Game. Catch as many coins as you can in ${seconds} seconds. Move with the left and right arrow keys. Press Space or Enter to start, or L to switch to Japanese.`,
  announceStart: (seconds: number) => `Start. ${seconds} seconds left.`,
  announceResult: (score: number, highScore: number, isNewRecord: boolean) =>
    `Game over. Score ${score}. ${isNewRecord ? "New record! " : ""}High score ${highScore}. Press Space or Enter to play again, S to share on X, or L to switch to Japanese.`,
};

export const messages = { ja, en };
export type Language = keyof typeof messages;

function isLanguage(value: string | null): value is Language {
  return value === "ja" || value === "en";
}

// 保存した言語があればそれを、なければブラウザの言語設定（ja で始まれば日本語、それ以外は英語）を使う。
// index.html の「読み込み中」の表示を差し替える public/loading.js にも同じ判定を手書きしているので、
// 判定を変えたら両方直す（片方だけだと読み込み中の表示とゲーム内の言語が食い違う）
export function detectLanguage(saved: string | null, navigatorLanguage: string): Language {
  if (isLanguage(saved)) return saved;
  return navigatorLanguage.toLowerCase().startsWith("ja") ? "ja" : "en";
}

function loadLanguage(): Language {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(LANGUAGE_KEY);
  } catch {
    // localStorageが使えない環境ではブラウザの言語設定に従う
  }
  return detectLanguage(saved, navigator.language);
}

function saveLanguage(value: Language) {
  try {
    localStorage.setItem(LANGUAGE_KEY, value);
  } catch {
    // localStorageが使えない環境（プライベートモード等）では保存をスキップ
  }
}

let language = loadLanguage();

// 現在の言語の文言（言語の切り替えに追従するライブバインディング）
export let t = messages[language];

// フッターのリンクを現在の言語に合わせる。ページの説明文やメタ情報は SEO のため日本語のまま変えない
export function applyPageLanguage() {
  const link = document.querySelector<HTMLElement>(".site-footer a");
  if (link) {
    link.textContent = t.privacyPolicy;
    link.lang = language;
  }
}

// 現在の言語（GA4 のイベントに付ける）
export function currentLanguage(): Language {
  return language;
}

export function toggleLanguage() {
  language = language === "ja" ? "en" : "ja";
  t = messages[language];
  saveLanguage(language);
  applyPageLanguage();
}
