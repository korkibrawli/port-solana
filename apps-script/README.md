# PORT SOLANA — Apps Script installation

## Required project files

- `Code.gs` — Apps Script entry point, original renderer module delivery, and private Drive-backed original-asset gateway.
- `Index.html` — original Three.js/Miami renderer client and civilian open-city gameplay.
- `appsscript.json` — V8 manifest with Drive write, Sheets, and external-request scopes.

## Required Drive folder

Keep the private folder identified by `PS_EXTRACTED_ASSET_FOLDER_ID` and its `PORT_SOLANA_ASSET_INDEX.json` file. The game mirrors missing original source assets into this folder as they are requested. Do not make the folder public.

## Install once

1. Copy the complete `Code.gs` from this folder into the Apps Script `Code.gs` file.
2. Copy the complete `Index.html` into the Apps Script HTML file named `Index`.
3. Replace the project's `appsscript.json` with this folder's manifest.
4. Save.
5. Run `testOriginalRendererAssetDelivery` once from the Apps Script editor and approve Google permissions. It checks delivery of the original renderer modules and stores them in the private Drive asset folder.
6. Deploy → Manage deployments → Edit → New version → Deploy. Reload the existing web-app URL.

## Controls

- On foot: Z/Q/S/D or arrow keys; Shift to run.
- In a vehicle: Z/S to accelerate/reverse, Q/D to steer, Space handbrake, H horn, E enter/exit.
- G garage, J jobs, O properties, C career, M map, P/Esc pause.
- Touch: directional pad and drag to rotate the camera.

## Notes

Asset bytes are requested through `google.script.run` and mirrored privately in Drive; the browser does not contact GitHub directly. Requests are batched and bounded, and oversized batches are split into smaller requests.

The city uses the original Miami renderer, map, model manifest, civilian character catalogue, and safe ambience/vehicle/footstep assets. The original combat/robbery bootstrap and combat audio are not used.

Static syntax checks are not a deployed browser test. The first web-app load may expose a sandbox, authorization, or asset-path issue that needs correction.
