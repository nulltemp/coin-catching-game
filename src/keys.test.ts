import { describe, expect, it } from "vitest";
import { isPlainKeyPress, keyUsedByTarget, type KeyPress } from "./keys";

const element = (fields: object) => fields as unknown as EventTarget;
const plain: KeyPress = { key: " ", repeat: false, ctrlKey: false, metaKey: false, altKey: false, target: null };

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

  it.each(["BODY", "CANVAS"])("%s が対象の押下は受け付ける", (tagName) => {
    for (const key of ["Enter", " ", "l", "s"]) {
      expect(isPlainKeyPress({ ...plain, key, target: element({ tagName }) })).toBe(true);
    }
  });

  it("フッターのリンクが対象の Enter は無視する（#98）", () => {
    expect(isPlainKeyPress({ ...plain, key: "Enter", target: element({ tagName: "A" }) })).toBe(false);
  });

  it.each([" ", "l", "L", "s"])("フッターのリンクが対象でも「%s」は受け付ける（#103）", (key) => {
    expect(isPlainKeyPress({ ...plain, key, target: element({ tagName: "A" }) })).toBe(true);
  });
});

describe("keyUsedByTarget", () => {
  it.each(["INPUT", "SELECT", "TEXTAREA", "input"])("%s はすべてのキーを使う", (tagName) => {
    for (const key of ["Enter", " ", "l", "s"]) {
      expect(keyUsedByTarget(key, element({ tagName }))).toBe(true);
    }
  });

  it("編集できる要素（contenteditable）はすべてのキーを使う", () => {
    for (const key of ["Enter", " ", "l", "s"]) {
      expect(keyUsedByTarget(key, element({ tagName: "DIV", isContentEditable: true }))).toBe(true);
    }
  });

  it.each(["BUTTON", "SUMMARY"])("%s は Enter と Space だけを使う", (tagName) => {
    expect(keyUsedByTarget("Enter", element({ tagName }))).toBe(true);
    expect(keyUsedByTarget(" ", element({ tagName }))).toBe(true);
    expect(keyUsedByTarget("l", element({ tagName }))).toBe(false);
    expect(keyUsedByTarget("s", element({ tagName }))).toBe(false);
  });

  it.each(["A", "a"])("%s（リンク）は Enter だけを使う", (tagName) => {
    expect(keyUsedByTarget("Enter", element({ tagName }))).toBe(true);
    expect(keyUsedByTarget(" ", element({ tagName }))).toBe(false);
    expect(keyUsedByTarget("l", element({ tagName }))).toBe(false);
    expect(keyUsedByTarget("s", element({ tagName }))).toBe(false);
  });

  it.each(["BODY", "HTML", "CANVAS", "DIV", "P"])("%s はキーを使わない", (tagName) => {
    for (const key of ["Enter", " ", "l", "s"]) {
      expect(keyUsedByTarget(key, element({ tagName }))).toBe(false);
    }
  });

  it("null や要素でない対象（window など）はキーを使わない", () => {
    expect(keyUsedByTarget("Enter", null)).toBe(false);
    expect(keyUsedByTarget("Enter", element({}))).toBe(false);
  });
});
