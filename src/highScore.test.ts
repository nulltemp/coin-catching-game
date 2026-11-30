import { describe, expect, it } from "vitest";
import { parseHighScore } from "./highScore";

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
