import { describe, expect, it } from "vitest";
import { isPlainKeyPress, type KeyPress } from "./keys";

const plain: KeyPress = { repeat: false, ctrlKey: false, metaKey: false, altKey: false };

describe("isPlainKeyPress", () => {
  it("修飾キーなしの最初の押下は受け付ける", () => {
    expect(isPlainKeyPress(plain)).toBe(true);
  });

  it("キーリピートは無視する", () => {
    expect(isPlainKeyPress({ ...plain, repeat: true })).toBe(false);
  });

  it.each(["ctrlKey", "metaKey", "altKey"] as const)("%s 付きの押下は無視する", (modifier) => {
    expect(isPlainKeyPress({ ...plain, [modifier]: true })).toBe(false);
  });

  it("Shift 付きの押下は受け付ける", () => {
    expect(isPlainKeyPress({ ...plain, shiftKey: true } as KeyPress)).toBe(true);
  });
});
