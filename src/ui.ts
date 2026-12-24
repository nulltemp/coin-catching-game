import Phaser from "phaser";
import { ACTION_BUTTON_Y, ACTION_HINT_Y, CENTER_X, FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH, HUD_MARGIN, SHARE_BUTTON_BOTTOM } from "./constants";
import { t, toggleLanguage } from "./i18n";
import { isPlainKeyPress } from "./keys";
import { createPressTracker } from "./press";

// 左下に言語の切り替えボタンを置く。ボタンと L キーのどちらでも言語を切り替えてから onSwitch を呼ぶ。
// ボタンを destroy すると L キーの割り当ても外れる
export function addLanguageButton(scene: Phaser.Scene, onSwitch: () => void) {
  const keyboard = scene.input.keyboard!;
  const switchLanguage = () => {
    toggleLanguage();
    button.setText(t.switchLanguage);
    onSwitch();
  };
  // キーリピートや Ctrl+L などのショートカットでは切り替えない（#62）
  const onKey = (event: KeyboardEvent) => {
    if (isPlainKeyPress(event)) switchLanguage();
  };

  const button = scene.add
    .text(HUD_MARGIN, GAME_HEIGHT - HUD_MARGIN, t.switchLanguage, {
      fontFamily: FONT_FAMILY,
      fontSize: "20px",
      color: "#0ff",
      backgroundColor: "#333",
      padding: { x: 12, y: 8 },
    })
    .setOrigin(0, 1)
    .setInteractive({ useHandCursor: true })
    .on("pointerdown", switchLanguage)
    .once(Phaser.GameObjects.Events.DESTROY, () => keyboard.off("keydown-L", onKey));

  // キーボードだけでも切り替えられるよう、L キーにも同じ処理を割り当てる
  keyboard.on("keydown-L", onKey);

  return button;
}

// 右下（プライバシーポリシーのリンクと重ならないよう SHARE_BUTTON_BOTTOM まで上げた位置）にシェアボタンを置く。ボタンと S キーのどちらでも getUrl() の URL（X の投稿画面）を新しいタブで開く。
// スマホでは pointerdown がユーザー操作として扱われずポップアップがブロックされるため、ボタンは pointerup で開く。
// ただしボタンの上で押し始めたときだけ開く（プレイ中から押し続けた指を離しただけで X が開かないようにする、#59）。
// ボタンを destroy すると S キーの割り当ても外れる
export function addShareButton(scene: Phaser.Scene, label: string, getUrl: () => string) {
  const keyboard = scene.input.keyboard!;
  const share = () => {
    window.open(getUrl(), "_blank", "noopener");
  };
  // キーリピートで X のタブが何枚も開いたり、Ctrl+S などのショートカットで開いたりしないようにする（#62）
  const onKey = (event: KeyboardEvent) => {
    if (isPlainKeyPress(event)) share();
  };
  const press = createPressTracker();

  const button = scene.add
    .text(GAME_WIDTH - HUD_MARGIN, SHARE_BUTTON_BOTTOM, label, {
      fontFamily: FONT_FAMILY,
      fontSize: "20px",
      color: "#0ff",
      backgroundColor: "#333",
      padding: { x: 12, y: 8 },
    })
    .setOrigin(1, 1)
    .setInteractive({ useHandCursor: true })
    .on("pointerdown", (pointer: Phaser.Input.Pointer) => press.down(pointer.id))
    .on("pointerout", (pointer: Phaser.Input.Pointer) => press.cancel(pointer.id))
    .on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (press.up(pointer.id)) share();
    })
    .once(Phaser.GameObjects.Events.DESTROY, () => keyboard.off("keydown-S", onKey));

  keyboard.on("keydown-S", onKey);

  return button;
}

// ボタンと Space / Enter キーのどれでも実行できる操作を追加し、作成した表示物を返す
export function addActionPrompt(scene: Phaser.Scene, label: string, hint: string, action: () => void) {
  const keyboard = scene.input.keyboard!;

  // ボタンとキーの同時入力で action が二重に呼ばれないようにする
  let activated = false;
  const activate = () => {
    if (activated) return;
    activated = true;
    keyboard.off("keydown-SPACE", onKey);
    keyboard.off("keydown-ENTER", onKey);
    action();
  };
  // 前の画面から押し続けたキーのリピートや、Ctrl+Enter などのショートカットでは実行しない（#62）。
  // フッターのリンクにフォーカスがあるときの Enter（リンク先への移動）でも実行しない（#98）。Space は実行する（#103）
  const onKey = (event: KeyboardEvent) => {
    if (isPlainKeyPress(event)) activate();
  };

  const button = scene.add
    .text(CENTER_X, ACTION_BUTTON_Y, label, {
      fontFamily: FONT_FAMILY,
      fontSize: "32px",
      color: "#0f0",
      backgroundColor: "#333",
      padding: { x: 20, y: 10 },
    })
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true })
    .on("pointerdown", activate);

  keyboard.on("keydown-SPACE", onKey);
  keyboard.on("keydown-ENTER", onKey);

  const hintText = scene.add
    .text(CENTER_X, ACTION_HINT_Y, hint, {
      fontFamily: FONT_FAMILY,
      fontSize: "20px",
      color: "#aaa",
    })
    .setOrigin(0.5);

  return [button, hintText] as const;
}
