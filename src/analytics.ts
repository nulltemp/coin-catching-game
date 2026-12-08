import type { AnalyticsEvent } from "./analyticsEvents";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

// GA4 にイベントを送る。window.gtag は public/ga.js（index.html から読み込む）が本番のホスト名でだけ定義するので、
// 開発サーバーや npm run preview、Cloudflare Pages のプレビューでは何も送らない
export function track(event: AnalyticsEvent) {
  if (typeof window.gtag !== "function") return;
  try {
    window.gtag("event", event.name, event.params);
  } catch {
    // 計測の失敗でゲームを止めない
  }
}
