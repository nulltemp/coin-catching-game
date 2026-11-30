import { describe, expect, it } from "vitest";
import { detectLanguage } from "./i18n";

describe("detectLanguage", () => {
  it("保存した言語があればそれを使う", () => {
    expect(detectLanguage("ja", "en-US")).toBe("ja");
    expect(detectLanguage("en", "ja-JP")).toBe("en");
  });

  it("保存値が不正ならブラウザの言語設定に従う", () => {
    expect(detectLanguage("fr", "ja-JP")).toBe("ja");
    expect(detectLanguage("JA", "en-US")).toBe("en");
    expect(detectLanguage("", "en-US")).toBe("en");
  });

  it("保存値がなければ、ブラウザの言語が ja で始まるときだけ日本語にする", () => {
    expect(detectLanguage(null, "ja-JP")).toBe("ja");
    expect(detectLanguage(null, "ja")).toBe("ja");
    expect(detectLanguage(null, "JA")).toBe("ja");
    expect(detectLanguage(null, "en-US")).toBe("en");
    expect(detectLanguage(null, "")).toBe("en");
  });
});
