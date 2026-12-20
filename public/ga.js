// Global site tag (gtag.js) - Google Analytics（nulltemp.com と同じ GA4 のプロパティ）
// index.html からファイルとして読み込む。CSP（public/_headers）でインラインのスクリプトを許さないため（#95）
// 開発中やローカルでの確認が計測に混ざらないよう、本番ドメインでだけ読み込む（src/analytics.ts の track は window.gtag があるときだけ送る）
if (location.hostname === "coin-catching-game.nulltemp.com") {
  const gaScript = document.createElement("script");
  gaScript.async = true;
  gaScript.src = "https://www.googletagmanager.com/gtag/js?id=G-Z2N4Q3MS7Y";
  document.head.appendChild(gaScript);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", "G-Z2N4Q3MS7Y");
}
