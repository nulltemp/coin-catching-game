import { describe, expect, it } from "vitest";
import { detectLanguage, messages } from "./i18n";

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

describe("読み上げの文言（#81）", () => {
  it("スタート画面では制限時間と、スタート・言語の切り替えのキーを伝える", () => {
    expect(messages.ja.announceTitle(20)).toContain("20秒");
    expect(messages.ja.announceTitle(20)).toMatch(/Space.*Enter.*スタート.*L/);
    expect(messages.en.announceTitle(20)).toContain("20 seconds");
    expect(messages.en.announceTitle(20)).toMatch(/Space.*Enter.*start.*L/);
  });

  it("開始時は残り時間を伝える", () => {
    expect(messages.ja.announceStart(20)).toBe("スタート。残り20秒。");
    expect(messages.en.announceStart(20)).toBe("Start. 20 seconds left.");
  });

  it("結果画面ではスコア・ハイスコアと、リスタート・シェア・言語の切り替えのキーを伝える", () => {
    expect(messages.ja.announceResult(7, 12, false)).toBe(
      "ゲームオーバー。スコア 7。ハイスコア 12。Space か Enter でもう一度プレイ、S で X にシェア、L で English に切り替え。"
    );
    expect(messages.en.announceResult(7, 12, false)).toBe(
      "Game over. Score 7. High score 12. Press Space or Enter to play again, S to share on X, or L to switch to Japanese."
    );
  });

  it("新記録のときだけ新記録と伝える", () => {
    expect(messages.ja.announceResult(15, 15, true)).toContain("新記録！");
    expect(messages.en.announceResult(15, 15, true)).toContain("New record!");
    expect(messages.ja.announceResult(3, 15, false)).not.toContain("新記録");
    expect(messages.en.announceResult(3, 15, false)).not.toContain("New record");
  });
});
