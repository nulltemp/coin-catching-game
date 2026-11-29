// キーボードのショートカット（S・L・Space・Enter）として扱ってよいキー押下かを判定する（#62）。
// ui.ts のハンドラは KeyboardPlugin の keydown-* に直接登録しており、Key オブジェクトを作っていないシーンでは
// Phaser がキーリピートを抑えないため、押し続けると何度も発火する。また Ctrl+L（アドレスバー）や
// Ctrl+S（ページの保存）などのブラウザのショートカットにも反応してしまう。
// キーリピート（event.repeat）と、Ctrl / Meta（Cmd）/ Alt 付きの押下は無視する。Shift は大文字入力などで
// 押されていても操作の意図は変わらないので許す。Phaser に依存しない純粋なロジックとして src/keys.test.ts でテストする
export type KeyPress = Pick<KeyboardEvent, "repeat" | "ctrlKey" | "metaKey" | "altKey">;

export function isPlainKeyPress(event: KeyPress): boolean {
  return !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey;
}
