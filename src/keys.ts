// キーボードのショートカット（S・L・Space・Enter）として扱ってよいキー押下かを判定する（#62）。
// ui.ts のハンドラは KeyboardPlugin の keydown-* に直接登録しており、Key オブジェクトを作っていないシーンでは
// Phaser がキーリピートを抑えないため、押し続けると何度も発火する。また Ctrl+L（アドレスバー）や
// Ctrl+S（ページの保存）などのブラウザのショートカットにも反応してしまう。
// キーリピート（event.repeat）と、Ctrl / Meta（Cmd）/ Alt 付きの押下は無視する。Shift は大文字入力などで
// 押されていても操作の意図は変わらないので許す。
// また Phaser は window の keydown を聞いているので、フッターのリンクなど操作できる要素にフォーカスがあるときの
// 押下もゲームに届く。リンクで Enter を押すとリンク先に移るのと同時にゲームが始まってしまうため（#98）、
// イベントの対象（event.target）がそのキーを自分で使う要素のときは無視する（keyUsedByTarget）。
// ただし無視するのはその要素が使うキーだけにする。リンクなら Enter だけで、Space・L・S はゲームに渡す。
// ページでフォーカスできるのはフッターのリンクだけなので、すべてのキーを無視すると、Tab でリンクに移った
// キーボードだけの利用者がゲームに戻れなくなるため（#103）。
// Phaser に依存しない純粋なロジックとして src/keys.test.ts でテストする
export type KeyPress = Pick<KeyboardEvent, "key" | "repeat" | "ctrlKey" | "metaKey" | "altKey" | "target">;

// 文字の入力を受け付ける要素。フォーカスがあるときのキーはすべてその要素のためのもの
const TEXT_ENTRY_TAGS = new Set(["INPUT", "SELECT", "TEXTAREA"]);
// Enter と Space で押される要素（ボタンは Space の keyup でも click される）
const BUTTON_TAGS = new Set(["BUTTON", "SUMMARY"]);
// Enter だけで押される要素（リンクは Space では押されず、body は overflow: hidden なのでスクロールもしない）
const LINK_TAGS = new Set(["A"]);

// target（フォーカスのある要素）がキー key を自分の操作に使うか。
// 入力欄・編集できる要素はすべてのキー、ボタンは Enter と Space、リンクは Enter を使う。
// DOM の型に頼らず tagName などで判定する（テストを node で動かすため）
export function keyUsedByTarget(key: string, target: EventTarget | null): boolean {
  const element = target as { tagName?: unknown; isContentEditable?: unknown } | null;
  if (element === null || typeof element !== "object") return false;
  if (element.isContentEditable === true) return true;
  if (typeof element.tagName !== "string") return false;
  const tagName = element.tagName.toUpperCase();
  if (TEXT_ENTRY_TAGS.has(tagName)) return true;
  if (BUTTON_TAGS.has(tagName)) return key === "Enter" || key === " ";
  if (LINK_TAGS.has(tagName)) return key === "Enter";
  return false;
}

export function isPlainKeyPress(event: KeyPress): boolean {
  return !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !keyUsedByTarget(event.key, event.target);
}
