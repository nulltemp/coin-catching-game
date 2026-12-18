import { describe, expect, it } from "vitest";
import { parseHighScore, settleHighScore } from "./highScore";

describe("parseHighScore", () => {
  it("0 以上の整数を読む", () => {
    expect(parseHighScore("0")).toBe(0);
    expect(parseHighScore("12")).toBe(12);
    expect(parseHighScore("007")).toBe(7);
  });

  it("保存値がなければ 0", () => {
    expect(parseHighScore(null)).toBe(0);
    expect(parseHighScore("")).toBe(0);
  });

  it("数字以外を含む値は 0", () => {
    expect(parseHighScore("abc")).toBe(0);
    expect(parseHighScore("12abc")).toBe(0);
    expect(parseHighScore("1.5")).toBe(0);
    expect(parseHighScore(" 12")).toBe(0);
    expect(parseHighScore("1e3")).toBe(0);
  });

  it("負の値は 0", () => {
    expect(parseHighScore("-5")).toBe(0);
  });

  it("安全な整数の範囲を超える値は 0", () => {
    expect(parseHighScore("99999999999999999999")).toBe(0);
  });
});

describe("settleHighScore", () => {
  it("覚えている値と保存値のどちらよりも大きいスコアは新記録", () => {
    expect(settleHighScore(30, 10, 20)).toEqual({ highScore: 30, isNewRecord: true });
  });

  it("別のタブが保存した大きい値より低いスコアは新記録にならず、保存値をハイスコアにする（#102）", () => {
    expect(settleHighScore(20, 10, 50)).toEqual({ highScore: 50, isNewRecord: false });
  });

  it("保存値が消えたり壊れたりして 0 でも、覚えている値は残る", () => {
    expect(settleHighScore(5, 10, 0)).toEqual({ highScore: 10, isNewRecord: false });
    expect(settleHighScore(15, 10, 0)).toEqual({ highScore: 15, isNewRecord: true });
  });

  it("ハイスコアと同じスコアは新記録にならない", () => {
    expect(settleHighScore(50, 10, 50)).toEqual({ highScore: 50, isNewRecord: false });
    expect(settleHighScore(0, 0, 0)).toEqual({ highScore: 0, isNewRecord: false });
  });
});
