# PORT SOLANA — Apps Script Build

## Required files

- `Code.gs` — Apps Script entry point, private Drive asset mirror, source module delivery, original asset batch endpoint, Miami endpoints and account/career endpoints.
- `Index.html` — single-page game client containing the original renderer loader, original Miami city renderer, environment/post stack, original source-built civilian vehicle factory and dealership, browser simulation, controls, HUD, audio, weather and career systems.
- `appsscript.json` — V8 runtime and the OAuth scopes listed below.

## Required manifest scopes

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

Drive access is used to keep mirrored source assets in the private `PORT_SOLANA_EXTRACTED_ASSETS` folder. External requests are made by Apps Script to the fork's raw asset paths; the browser does not request GitHub or a public CDN directly.

## Private asset storage and transport

The bridge uses `PS_EXTRACTED_ASSET_FOLDER_ID` and `PORT_SOLANA_ASSET_INDEX.json`. It fetches individual files on demand, mirrors them into the Drive folder, and returns bounded base64 responses to the client.

- Maximum individual asset size: 8 MB.
- Maximum asset batch response: 8 MB.
- Client batches are small and split/retried when a group is too large.
- Do not make the Drive folder public.
- The original source library currently has 2,235 asset files. Do not unzip the full source ZIP again; the bridge mirrors required assets incrementally.

The asset normalizer rejects the original combat, guns and voices audio folders, police model files and Soldier model. The player and civilian pedestrian models remain available. The original source vehicle factory is used for civilian cars only; police, taxi and emergency vehicle specifications are filtered out of the player dealership and ambient traffic.

## Update procedure

1. Replace all of `Code.gs` with this repository version.
2. Replace all of the HTML file named `Index` with this repository's `Index.html`.
3. Replace `appsscript.json` with the manifest above.
4. Save the project.
5. Run `testOriginalRendererAssetDelivery` from the Apps Script editor to mirror and verify the renderer modules.
6. Deploy → Manage deployments → Edit → New version → Deploy.
7. Open the deployed web-app URL and allow the requested Google permissions.

## Optional tests

- `testOriginalRendererAssetDelivery` — mirrors the original JS/CSS runtime modules into Drive and reports their sizes.
- `testMiamiWorldWindow` — checks the source Miami map tile window.
- `testMiamiModelInventory` — inspects the original binary model inventory.
- `window.PORT_SOLANA_DIAGNOSTICS()` — run in the deployed web-app browser console to report renderer status, asset counts, civilian population, traffic, selected vehicle and career state. Copy the returned object and any red console errors when reporting a bug.

These are backend tests; they do not launch the browser game.

## Controls

- On foot: Z forward, Q left, S back, D right; arrow keys also work; Shift runs.
- Vehicle: Z accelerate, S reverse/brake, Q/D steer, Space handbrake, E enter/exit, H horn.
- E interacts; G garage; J jobs; O properties; C career; M map; R weather; P/Esc pause.
- Touch users can use the on-screen movement pad and drag the game view to look around.

## Validation

Both JavaScript files pass static syntax checks, and the fork's complete original asset tree matches the reference source asset tree. A real deployment/browser session is still required to verify rendering, memory and quota behaviour on the target device.