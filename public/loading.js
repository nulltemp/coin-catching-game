// 読み込み中の表示（index.html の #loading）を言語に合わせて出す。ゲーム本体の JS より先に表示するため、
// index.html の #loading の直後で同期的に読み込む。CSP（public/_headers）でインラインのスクリプトを許さないためファイルにしている（#95）
// src/i18n.ts の detectLanguage と同じ判定なので、判定を変えたら両方直す
(function () {
  const loading = document.getElementById("loading");
  if (!loading) return;
  let lang = null;
  try {
    lang = localStorage.getItem("coin-catching-game-language");
  } catch (e) {
    // localStorage が使えない環境ではブラウザの言語設定に従う
  }
  if (lang !== "ja" && lang !== "en") {
    lang = navigator.language.toLowerCase().startsWith("ja") ? "ja" : "en";
  }
  if (lang === "en") loading.textContent = "Loading…";
  // JS が無効なら hidden のままなので、読み込みが始まらないのに「読み込み中」と出ることはない
  loading.hidden = false;
})();
