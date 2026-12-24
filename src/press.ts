// ボタンの「上で押し始め、上で離した」ことだけを押下として数える（#59）。
// Phaser のゲームオブジェクトの pointerup は、どこで押し始めたかに関係なくボタンの上で離せば発火するため、
// プレイ中から押し続けた指を結果画面のボタンの上で離しただけで反応してしまう。それを防ぐのに使う。
// 指は 2 本まで使えるので（src/main.ts の activePointers、#112）、ポインターの ID ごとに区別する。
// Phaser に依存しない純粋なロジックとして src/press.test.ts でテストする
export interface PressTracker {
  /** ボタンの上で押し始めた（pointerdown） */
  down(pointerId: number): void;
  /** そのポインターの押下を取り消す（ボタンの外に出た pointerout など） */
  cancel(pointerId: number): void;
  /** ボタンの上で離した（pointerup）。同じポインターがボタンの上で押し始めていれば true を返す。いずれにせよ押下状態は戻す */
  up(pointerId: number): boolean;
}

export function createPressTracker(): PressTracker {
  const pressed = new Set<number>();
  return {
    down(pointerId) {
      pressed.add(pointerId);
    },
    cancel(pointerId) {
      pressed.delete(pointerId);
    },
    up(pointerId) {
      return pressed.delete(pointerId);
    },
  };
}
