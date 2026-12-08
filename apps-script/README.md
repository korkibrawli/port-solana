# PORT SOLANA — Apps Script web app

This folder now contains the first Apps Script-hosted compatibility shell. It is intentionally small: before migrating the full game, we must prove that the Apps Script web app loads, that WebGL is available inside its sandbox, and that original assets can be served from Google-controlled storage.

## Active first-deployment files

- `Code.gs` — `doGet()` serves the game page directly at the Apps Script web-app URL; `apiPing()` is a simple diagnostic endpoint.
- `Index.html` — self-contained compatibility page; it checks WebGL and Web Audio without loading any external resources.
- `appsscript.json` — Apps Script V8 manifest.

The files `Database.gs`, `Accounts.gs`, `PlayerData.gs` and `Bridge.html` are retained legacy experiments from the earlier hidden-iframe architecture. They are **not part of the active shell**, are not wired into the current entry point, and should not be copied into the first compatibility deployment.

## Create the first test deployment

1. Open https://script.google.com and create a new standalone Apps Script project named `PORT SOLANA`.
2. Replace the default `Code.gs` contents with the complete contents of this folder's `Code.gs`.
3. Add an HTML file named exactly `Index` and paste the complete contents of `Index.html`.
4. In Project Settings, enable the manifest file if it is hidden. Replace the manifest with this folder's `appsscript.json`.
5. Save the project.
6. Select `doGet` in the function picker only if needed for a local editor test; the normal web-app entry is invoked by deployment.
7. Choose Deploy → New deployment → Web app.
8. Set **Execute as** to **Me**. Set access to the narrowest option that still lets the intended test browser open the app; if an Anyone option is offered and this is only a test shell, it may be used for this test URL.
9. Deploy, authorize the app when prompted, and open the generated URL ending in `/exec`.

## What a successful first test proves

- The Google Apps Script web-app URL serves our HTML file.
- The page's JavaScript executes in the HTML Service environment.
- The browser reports whether WebGL and Web Audio APIs are available.

It does **not** prove the original 3D game or its asset library works yet. The next step after this shell test is a small asset-delivery experiment using one representative original file. We will not upload or package the full asset library until that experiment succeeds.

## Important architecture rules

- Apps Script is the only game entrypoint and backend.
- Browser-side JavaScript owns the frame loop and real-time simulation.
- Never call Apps Script on every animation frame.
- No GitHub Pages, external CDNs, third-party web hosts or external runtime modules.
- Do not assume pointer lock is available inside HTML Service; test actual input behavior in the deployed sandbox.
- Preserve the original game's visual assets and renderer wherever compatible. This shell is only a deployment test, not the finished game's visual design.
- Keep the Apps Script project private to the owner where possible; do not put secrets or private Drive links in client HTML.
