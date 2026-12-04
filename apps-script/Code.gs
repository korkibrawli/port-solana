/**
 * PORT SOLANA — Apps Script server entry point.
 *
 * This web app is designed to be embedded as a small, hidden data bridge
 * by the static game site. The game itself must remain top-level so its
 * original pointer-lock and rendering behaviour are not placed in an iframe.
 */

const PS_CONFIG = Object.freeze({
  APP_NAME: "PORT SOLANA",
  SESSION_TTL_SECONDS: 21600,
  HASH_ROUNDS: 5000,
  MAX_SAVE_CHARS: 16000,
  ALLOWED_PARENT_ORIGINS: [
    "https://korkibrawli.github.io",
    "http://localhost:8000",
    "http://127.0.0.1:8000"
  ]
});

function doGet(e) {
  const requestedOrigin = String(
    e && e.parameter && e.parameter.parentOrigin
      ? e.parameter.parentOrigin
      : ""
  );

  if (PS_CONFIG.ALLOWED_PARENT_ORIGINS.indexOf(requestedOrigin) === -1) {
    return HtmlService
      .createHtmlOutput("PORT SOLANA bridge: parent origin is not allowed.")
      .setTitle("PORT SOLANA — Bridge");
  }

  const template = HtmlService.createTemplateFromFile("Bridge");
  template.parentOriginJson = JSON.stringify(requestedOrigin);

  return template.evaluate()
    .setTitle("PORT SOLANA — Data Bridge")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Manual setup function. Run this once from the Apps Script editor.
 * It creates the private game database spreadsheet and required sheets.
 */
function setupPortSolanaDatabase() {
  return psSetupDatabase_();
}

function psInclude_(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}
