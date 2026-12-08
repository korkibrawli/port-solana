/**
 * PORT SOLANA — Apps Script-only web-app entry point.
 *
 * The browser owns the real-time game loop. Apps Script is the page host
 * and occasional backend; it is never called per animation frame.
 */

const PS_APP = Object.freeze({
  NAME: "PORT SOLANA",
  VERSION: "0.1.0-compatibility-shell"
});

/** Serves the game directly from the Apps Script web-app URL. */
function doGet() {
  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle(PS_APP.NAME)
    .addMetaTag("viewport", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no");
}

/** Safe diagnostic endpoint for the first deployment smoke test. */
function apiPing() {
  return {
    ok: true,
    app: PS_APP.NAME,
    version: PS_APP.VERSION,
    serverTime: new Date().toISOString()
  };
}
