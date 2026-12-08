# PORT SOLANA — Apps Script Web App

This folder contains the active Apps Script-hosted game shell and the first original-asset delivery test.

## Active files

- `Code.gs` — `doGet()` serves `Index.html`; `apiPing()` is a diagnostic endpoint; `apiGetTestAsset()` serves one small original GLB binary as Base64 through the Apps Script RPC bridge.
- `Index.html` — requests that asset via `google.script.run`, validates the GLB v2 container and draws its geometry with WebGL. It supports WebGL 2 and WebGL 1 shader syntax.
- `appsscript.json` — Apps Script V8 manifest.

The files `Database.gs`, `Accounts.gs`, `PlayerData.gs` and `Bridge.html` remain legacy experiments from an earlier hidden-iframe architecture. They are not loaded by the active app.

## Update the current deployment

1. Open the existing Apps Script project.
2. Replace the entire contents of `Code.gs` with this folder's current `Code.gs`.
3. Replace the entire contents of the HTML file named `Index` with this folder's current `Index.html`.
4. Save.
5. Open Deploy → Manage deployments.
6. Click the pencil icon for the existing web-app deployment.
7. Choose **New version**, then click **Deploy**.
8. Reload the existing web-app URL.

## Expected result

The page should show a rotating preview of the original `plant_bushLarge.glb` model, with these statuses:

- Apps Script RPC — CONNECTED
- Binary asset — RECEIVED
- GLB structure — VALID GLB v2
- WebGL draw — RENDERING

The model is a real 6,436-byte asset from the archived PORT SOLANA asset set. It is self-contained and has no texture dependencies. The small payload is embedded in Apps Script source only for this proof of transport. It is not the final architecture for the full asset library.

## What this proves—and what it does not

A successful preview proves that an original binary model can travel from Apps Script to the HTML Service client and be drawn by WebGL without an external runtime host. It does not yet prove that the original full renderer, city map, textures, audio library or all 3D assets can be transferred at production scale.

Next, the project must prove a Google Drive-backed asset catalogue and chunked delivery for larger files. Do not embed the whole 140+ MB asset pack in Apps Script source.

## Architecture rules

- The single Apps Script web-app URL is the runtime entrypoint.
- The browser runs frame-by-frame rendering and simulation locally.
- Apps Script is for page delivery and occasional data/asset requests, never per-frame calls.
- No GitHub Pages, external CDNs, third-party hosts or remote runtime dependencies.
- Preserve the original environment assets and renderer wherever compatible.
- Test the actual deployed Apps Script sandbox; repository syntax checks are not browser tests.
