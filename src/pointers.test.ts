import { describe, expect, it } from "vitest";
import { latestPressed } from "./pointers";

describe("latestPressed", () => {
  const up = { isDown: false, downTime: 300 };
  const first = { isDown: true, downTime: 100 };
  const second = { isDown: true, downTime: 200 };

  it("どれも押されていなければ undefined", () => {
    expect(latestPressed([])).toBeUndefined();
    expect(latestPressed([up])).toBeUndefined();
  });

  it("並び順によらず、最後に押し始めたものを選ぶ", () => {
    expect(latestPressed([first, second])).toBe(second);
    expect(latestPressed([second, first])).toBe(second);
  });

  it("最後に押したものを離したら、まだ押されているものに戻る", () => {
    expect(latestPressed([first, up])).toBe(first);
    expect(latestPressed([up, first])).toBe(first);
  });
});
