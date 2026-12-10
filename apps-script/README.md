# PORT SOLANA — Apps Script Build

## Required files

- `Code.gs` — Apps Script entry point, private Drive asset mirror, original renderer/module delivery, bounded asset batches, Miami data and account/career endpoints.
- `Index.html` — single-page game client. It loads the original Three.js bundle and Miami city renderer, source model manifests and dependencies, original civilian vehicle factory, human GLBs, audio catalogues, weather, traffic, controls, HUD and career systems.
- `appsscript.json` — V8 runtime and the OAuth scopes listed below.

## Required manifest

```json
{
  "timeZone": "Africa/Lagos",
  "dependencies": {},
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "oauthScopes": [
    "https://www.googleapis.com/auth/spreadsheets",
    "https://www.googleapis.com/auth/drive",
    "https://www.googleapis.com/auth/script.external_request"
  ]
}
```

Drive access keeps mirrored source assets in the private `PORT_SOLANA_EXTRACTED_ASSETS` folder. External requests are made by Apps Script to the fork's raw asset paths; the browser does not request GitHub or a public CDN directly.

## Source assets and transport

The original source tree is preserved in the fork. It contains 2,235 files under `assets/` (about 141 MB). The browser never downloads the entire library in one request.

- The original Three.js and Miami city-renderer modules are loaded through Apps Script.
- The original city-model manifest contains 22 prop models; the city renderer combines those with its native vegetation and street-prop models.
- The original player model and 120 civilian human variations are available. Civilian variations are loaded in small batches as the player explores.
- The safe Michelle, Xbot and Ready Player Me character models are available as appearance choices.
- The ambience, engine, footsteps, vehicle and venue sound libraries are loaded by catalogue and streamed by use.
- The client routes `fetch`, image and `XMLHttpRequest` requests for `/assets/*` through the Apps Script asset bridge, including glTF buffers, textures and Draco decoder files.

The server mirrors assets into the private Drive folder on demand and returns bounded base64 responses. The current transfer safeguards are:

- Maximum individual asset: 8 MB.
- Maximum server asset-batch response: 8 MB.
- Client batches are small and retry in smaller groups when a response is too large.
- Keep the Drive folder private.
- Do not unzip the original source ZIP again; the asset bridge mirrors only what the renderer requests.

The civilian city edition does not load the original combat, guns or voices audio folders, police character models or the Soldier character. The original full-game bootstrap is deliberately not started. Civilian vehicles, city exploration, driving, jobs, traffic, customisation and weather remain available.

## Update procedure

1. Replace all of Apps Script `Code.gs` with this repository version.
2. Replace all of the HTML file named `Index` with this repository's `Index.html`.
3. Replace `appsscript.json` with the manifest above.
4. Save the project.
5. Run `testOriginalAssetLibraryCoverage` to check the source catalogue.
6. Run `testOriginalRendererAssetDelivery` to mirror and verify the six renderer modules.
7. Deploy → Manage deployments → Edit → New version → Deploy.
8. Open the deployed web-app URL and approve the requested Google permissions.

The backend uses `PS_EXTRACTED_ASSET_FOLDER_ID` and `PORT_SOLANA_ASSET_INDEX.json`. Keep the configured folder and its index in place.

## Optional tests and diagnostics

- `testOriginalAssetLibraryCoverage` — metadata-only full source inventory: file totals, safe groups, model counts, audio group counts and deliberately excluded groups.
- `testOriginalRendererAssetDelivery` — mirrors the original JS/CSS runtime modules and reports their sizes.
- `testMiamiWorldWindow` — checks the source Miami map tile window.
- `testMiamiModelInventory` — inspects the original binary model inventory.
- `window.PORT_SOLANA_DIAGNOSTICS()` — run in the deployed web-app browser console to report renderer status, asset counts, civilian population, traffic, selected vehicle and career state. Copy the returned object and any red console errors when reporting a bug.

These tests do not open or interact with the deployed browser game.

## Controls

- On foot: Z forward, Q left, S back, D right; arrow keys also work; Shift runs.
- Vehicle: Z accelerate, S reverse/brake, Q/D steer, Space handbrake, E enter/exit, H horn.
- E interacts; G garage; J jobs; O properties; C career; M map; R weather; P/Esc pause.
- Touch users can use the on-screen movement pad and drag the game view to look around.

## Validation

The Apps Script source and the transformed original runtime modules pass static JavaScript syntax checks. The complete original `assets/` tree is present in the fork with matching paths and file sizes. A real deployment/browser session is still required to verify rendering, memory use and quota behaviour on the target device.
