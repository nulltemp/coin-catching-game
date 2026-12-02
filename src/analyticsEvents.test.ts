import { describe, expect, it } from "vitest";
import { gameEndEvent, gameStartEvent, shareEvent } from "./analyticsEvents";

describe("gameStartEvent", () => {
  it("最初のプレイは retry にしない", () => {
    expect(gameStartEvent(1, "ja")).toEqual({
      name: "ccg_game_start",
      params: { play_number: 1, retry: false, language: "ja" },
    });
  });

  it("2 回目以降は retry にする", () => {
    expect(gameStartEvent(3, "en").params).toEqual({ play_number: 3, retry: true, language: "en" });
  });
});

describe("gameEndEvent", () => {
  it("スコア・レベル・新記録・プレイ時間（秒）を送る", () => {
    expect(gameEndEvent({ playNumber: 2, score: 15, level: 4, isNewRecord: true, durationMs: 20016 })).toEqual({
      name: "ccg_game_end",
      params: { play_number: 2, score: 15, level: 4, new_record: true, duration_sec: 20 },
    });
  });

  it("プレイ時間は秒に丸め、負にしない", () => {
    expect(gameEndEvent({ playNumber: 1, score: 0, level: 1, isNewRecord: false, durationMs: 20600 }).params.duration_sec).toBe(21);
    expect(gameEndEvent({ playNumber: 1, score: 0, level: 1, isNewRecord: false, durationMs: -5 }).params.duration_sec).toBe(0);
  });
});

describe("shareEvent", () => {
  it("スコアと言語を送る", () => {
    expect(shareEvent(7, "ja")).toEqual({ name: "ccg_share", params: { score: 7, language: "ja" } });
  });
});

describe("イベント名", () => {
  it("nulltemp.com と共有する GA4 プロパティで区別できるよう ccg_ で始まり、GA4 の 40 文字以内に収まる", () => {
    const events = [
      gameStartEvent(1, "ja"),
      gameEndEvent({ playNumber: 1, score: 0, level: 1, isNewRecord: false, durationMs: 0 }),
      shareEvent(0, "en"),
    ];
    for (const { name } of events) {
      expect(name).toMatch(/^ccg_[a-z_]+$/);
      expect(name.length).toBeLessThanOrEqual(40);
    }
  });
});
