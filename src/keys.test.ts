import { describe, expect, it } from "vitest";
import { isInteractiveTarget, isPlainKeyPress, type KeyPress } from "./keys";

const plain: KeyPress = { repeat: false, ctrlKey: false, metaKey: false, altKey: false, target: null };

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

  it("ページ本体（body）や canvas が対象の押下は受け付ける", () => {
    expect(isPlainKeyPress({ ...plain, target: { tagName: "BODY" } as unknown as EventTarget })).toBe(true);
    expect(isPlainKeyPress({ ...plain, target: { tagName: "CANVAS" } as unknown as EventTarget })).toBe(true);
  });

  it("フッターのリンクなど操作できる要素が対象の押下は無視する（#98）", () => {
    expect(isPlainKeyPress({ ...plain, target: { tagName: "A" } as unknown as EventTarget })).toBe(false);
  });
});

describe("isInteractiveTarget", () => {
  const element = (fields: object) => fields as unknown as EventTarget;

  it.each(["A", "BUTTON", "INPUT", "SELECT", "TEXTAREA", "SUMMARY", "a"])("%s は操作できる要素", (tagName) => {
    expect(isInteractiveTarget(element({ tagName }))).toBe(true);
  });

  it.each(["BODY", "HTML", "CANVAS", "DIV", "P"])("%s は操作できる要素ではない", (tagName) => {
    expect(isInteractiveTarget(element({ tagName }))).toBe(false);
  });

  it("編集できる要素（contenteditable）は操作できる要素", () => {
    expect(isInteractiveTarget(element({ tagName: "DIV", isContentEditable: true }))).toBe(true);
  });

  it("null や要素でない対象（window など）は操作できる要素ではない", () => {
    expect(isInteractiveTarget(null)).toBe(false);
    expect(isInteractiveTarget(element({}))).toBe(false);
  });
});
