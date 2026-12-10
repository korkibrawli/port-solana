# PORT SOLANA — Apps Script installation

## Required project files

- `Code.gs` — Apps Script page entry point, private Drive asset gateway, original renderer delivery, civilian catalogue, and account/cloud-save endpoints.
- `Index.html` — original Three.js/Miami city renderer client and civilian open-city gameplay.
- `appsscript.json` — V8 manifest with Drive write, Sheets, and external-request scopes.

## Required Drive folder

Keep the private folder identified by `PS_EXTRACTED_ASSET_FOLDER_ID` and its `PORT_SOLANA_ASSET_INDEX.json` file. The game mirrors missing original source assets into this folder as they are requested. Do not make this folder public.

## Install once

1. Copy the complete `Code.gs` from this folder into Apps Script `Code.gs`.
2. Copy the complete `Index.html` into the Apps Script HTML file named `Index`.
3. Replace the project's `appsscript.json` with this folder's manifest.
4. Save.
5. Run `testOriginalRendererAssetDelivery` once from the Apps Script editor and approve Google permissions. It verifies delivery of the original renderer modules and stores them in the private Drive asset folder.
6. Deploy → Manage deployments → Edit → New version → Deploy. Reload the existing web-app URL.

## Accounts and cloud saves

Accounts are optional. Registration accepts a username (3–18 letters, numbers, or underscores) and a password (10–64 characters). No email address or phone number is collected. The account database spreadsheet is created automatically on first registration. Cloud save/load is available from the in-game ACCOUNT menu; guest play and local browser saves remain available.

## Controls

- On foot: Z/Q/S/D or arrow keys; Shift to run.
- In a vehicle: Z/S to accelerate/reverse, Q/D to steer, Space handbrake, H horn, E enter/exit.
- G garage, J jobs, O properties, C career, M map, P/Esc pause.
- Touch: directional pad and drag to rotate the camera.

## Notes

Asset bytes are requested through `google.script.run` and mirrored privately in Drive; the browser does not contact GitHub directly. Asset requests are batched and automatically split if a group is too large.

The city uses the original Miami renderer and map, all 27 city model files (including the three non-manifest low-detail variants and two Quaternius plants), the full 120-model civilian catalogue in rotating batches, and on-demand ambience, voice, venue, vehicle, and surface-footstep sound catalogues. The original combat/robbery bootstrap and combat audio are not used.

Static syntax checks are not a deployed browser test. The first web-app load may reveal a sandbox, permission, or asset-path issue that needs correction.
