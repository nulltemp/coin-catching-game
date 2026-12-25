// 触れている指が複数あるとき、プレイヤーを動かす指を選ぶ（#112）。
// Phaser の input.activePointer は最後にイベントのあった指を指すため、あとから触った指を先に離すと
// 離した指のままになり、まだ触れている指へ戻らない。それを避けるのに使う。
// Phaser に依存しない純粋なロジックとして src/pointers.test.ts でテストする
export interface PressablePointer {
  isDown: boolean;
  /** 押し始めた時刻（ミリ秒） */
  downTime: number;
}

/** まだ押されているもののうち、最後に押し始めたものを返す。どれも押されていなければ undefined */
export function latestPressed<T extends PressablePointer>(pointers: readonly T[]): T | undefined {
  let latest: T | undefined;
  for (const pointer of pointers) {
    if (pointer.isDown && (latest === undefined || pointer.downTime > latest.downTime)) latest = pointer;
  }
  return latest;
}
