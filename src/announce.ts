import { currentLanguage } from "./i18n";

// スクリーンリーダーに読み上げてもらう（#81）。index.html の視覚的に隠した #announcer（role="status"）に書き込む。
// 文言は src/i18n.ts の announce* で組み立てる（純粋な関数なのでそちらをテストする）。
// 同じ文言が続いても読み上げられるよう、毎回新しい <p> に差し替える。言語は lang 属性で伝える
export function announce(text: string) {
  const region = document.getElementById("announcer");
  if (!region) return;
  const line = document.createElement("p");
  line.lang = currentLanguage();
  line.textContent = text;
  region.replaceChildren(line);
}
