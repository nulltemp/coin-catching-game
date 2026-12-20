const HIGH_SCORE_KEY = "coin-catching-game-high-score";

// 保存値をハイスコアとして読む。0 以上の整数（数字だけの文字列）以外は、壊れた値として 0 にする
export function parseHighScore(saved: string | null): number {
  if (saved === null || !/^\d+$/.test(saved)) return 0;
  const value = Number(saved);
  return Number.isSafeInteger(value) ? value : 0;
}

// ゲーム終了時のハイスコアを決める。knownHighScore はこのタブが覚えている値、savedHighScore は終了時に読み直した保存値。
// 別のタブが開いたあとに保存したハイスコアを、開いたままの古いタブが小さいスコアで上書きしないよう、両方の大きいほうと比べる（#102）
export function settleHighScore(
  score: number,
  knownHighScore: number,
  savedHighScore: number
): { highScore: number; isNewRecord: boolean } {
  const best = Math.max(knownHighScore, savedHighScore);
  return score > best ? { highScore: score, isNewRecord: true } : { highScore: best, isNewRecord: false };
}

export function loadHighScore(): number {
  try {
    return parseHighScore(localStorage.getItem(HIGH_SCORE_KEY));
  } catch {
    return 0;
  }
}

export function saveHighScore(value: number) {
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(value));
  } catch {
    // localStorageが使えない環境（プライベートモード等）では保存をスキップ
  }
}
