// キーボードのショートカット（S・L・Space・Enter）として扱ってよいキー押下かを判定する（#62）。
// ui.ts のハンドラは KeyboardPlugin の keydown-* に直接登録しており、Key オブジェクトを作っていないシーンでは
// Phaser がキーリピートを抑えないため、押し続けると何度も発火する。また Ctrl+L（アドレスバー）や
// Ctrl+S（ページの保存）などのブラウザのショートカットにも反応してしまう。
// キーリピート（event.repeat）と、Ctrl / Meta（Cmd）/ Alt 付きの押下は無視する。Shift は大文字入力などで
// 押されていても操作の意図は変わらないので許す。
// また Phaser は window の keydown を聞いているので、フッターのリンクなど操作できる要素にフォーカスがあるときの
// 押下もゲームに届く。リンクで Enter を押すとリンク先に移るのと同時にゲームが始まってしまうため（#98）、
// イベントの対象（event.target）がリンク・ボタン・入力欄などのときも無視する。
// Phaser に依存しない純粋なロジックとして src/keys.test.ts でテストする
export type KeyPress = Pick<KeyboardEvent, "repeat" | "ctrlKey" | "metaKey" | "altKey" | "target">;

// キー操作を自分で扱う要素。フォーカスがこれらにあるときのキーはその要素のためのもの
const INTERACTIVE_TAGS = new Set(["A", "BUTTON", "INPUT", "SELECT", "TEXTAREA", "SUMMARY"]);

// target がリンク・ボタン・入力欄・編集できる要素か。DOM の型に頼らず tagName などで判定する（テストを node で動かすため）
export function isInteractiveTarget(target: EventTarget | null): boolean {
  const element = target as { tagName?: unknown; isContentEditable?: unknown } | null;
  if (element === null || typeof element !== "object") return false;
  if (element.isContentEditable === true) return true;
  return typeof element.tagName === "string" && INTERACTIVE_TAGS.has(element.tagName.toUpperCase());
}

export function isPlainKeyPress(event: KeyPress): boolean {
  return !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !isInteractiveTarget(event.target);
}
