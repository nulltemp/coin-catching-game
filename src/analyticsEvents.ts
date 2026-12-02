// GA4 に送るゲームのイベントを組み立てる純粋な関数（#26）。送信は src/analytics.ts の track が行う。
// GA4 のプロパティは nulltemp.com と共有しているので、イベント名には ccg_ を付けて区別する。
// 個人を特定できる情報や自由入力の文字列は送らない（スコアなどの数値と、言語のような決まった値だけ）
import type { Language } from "./i18n";

export interface AnalyticsEvent {
  name: string;
  params: Record<string, string | number | boolean>;
}

// ゲームの開始。playNumber はページを開いてから何回目のプレイか（1 から）。
// 2 回目以降は結果画面からのリスタートなので retry にし、リトライ率（retry の割合）を出せるようにする
export function gameStartEvent(playNumber: number, language: Language): AnalyticsEvent {
  return {
    name: "ccg_game_start",
    params: { play_number: playNumber, retry: playNumber > 1, language },
  };
}

export interface GameEndInput {
  playNumber: number;
  score: number;
  level: number;
  isNewRecord: boolean;
  durationMs: number; // ゲームの時計（Phaser の time.now）で測ったプレイ時間
}

// ゲームの終了。duration_sec は通常 TIME_LIMIT 前後になる（タブを隠すと Phaser の時計も止まる）
export function gameEndEvent({ playNumber, score, level, isNewRecord, durationMs }: GameEndInput): AnalyticsEvent {
  return {
    name: "ccg_game_end",
    params: {
      play_number: playNumber,
      score,
      level,
      new_record: isNewRecord,
      duration_sec: Math.max(0, Math.round(durationMs / 1000)),
    },
  };
}

// 結果画面のシェアボタン（または S キー）で X の投稿画面を開いた
export function shareEvent(score: number, language: Language): AnalyticsEvent {
  return { name: "ccg_share", params: { score, language } };
}
