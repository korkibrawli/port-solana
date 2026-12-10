# PORT SOLANA — Original Miami, Apps Script Edition

Active development branch: `integration/clean-restart`
Original reference project: https://github.com/silasedel/gta-day

## Runtime

PORT SOLANA launches from one Google Apps Script web-app URL. GitHub is only the source-control and asset-source repository. The browser uses the original bundled Three.js engine and original Miami city-rendering/data modules, but the original full-game bootstrap is not started. Apps Script serves the page and acts as a private Drive asset gateway; there are no browser CDNs or third-party runtime hosts.

## What this build brings in

- The original Three.js rendering engine, original Miami city renderer, and original Miami map/data loader.
- Original map tiles, road graph, building footprints, land cover, sidewalks, street details, and district data, streamed by the original city renderer around the player.
- The complete 22-entry original city-model manifest, including street furniture, plants, shrubs, palms, umbrellas, hydrants, planters, and dumpsters. Model buffers and textures are fetched through the Apps Script asset gateway.
- The civilian pedestrian library: 121 civilian GLB variations are catalogued, with a smaller pool loaded and rotated as the player explores. The source's cop character models are not used.
- Original ambience, footsteps, and vehicle recordings, selected on demand. District/day-night ambience and vehicle-specific engine loops are supported.
- On-foot movement, third-person camera, water/building collision, AZERTY ZQSD, arrow keys, touch movement, and drag-to-look camera control.
- A drivable garage with compact, sport, SUV, and van styles, paint choices, engine upgrades, and handling upgrades.
- Locally simulated traffic and wandering civilian pedestrians.
- Courier routes, taxi shifts, timed city sprints, photo tours, collectibles, wallet, XP, levels, career statistics, and local save/resume.
- Storefront shop menu, outfit colour purchases, photo equipment upgrades, and a property/business ownership menu.

## Three Apps Script project files

1. `apps-script/Code.gs` — page entry point, private Drive asset gateway, original renderer-module delivery, civilian catalogue, and legacy map/model test endpoints.
2. `apps-script/Index.html` — the original-renderer game page, asset bridge client, movement, driving, city activity, garage, jobs, audio, HUD, and local saves.
3. `apps-script/appsscript.json` — V8 runtime and the Drive, Sheets, and external-request permissions required by the asset gateway.

The asset gateway reads the existing private Drive folder configured in `PS_EXTRACTED_ASSET_FOLDER_ID`. Missing files are mirrored lazily from the fork's source assets into that private folder. Keep the extracted folder and its `PORT_SOLANA_ASSET_INDEX.json` in place.

## One-time installation

1. Replace the entire Apps Script `Code.gs` with `apps-script/Code.gs` from this branch.
2. Replace the entire contents of the HTML file named `Index` with `apps-script/Index.html`.
3. Open Project Settings, show `appsscript.json`, and replace it with the manifest in this branch.
4. Save the project.
5. From the Apps Script editor, run `testOriginalRendererAssetDelivery` once and approve the requested Google permissions. This mirrors the renderer modules into the private Drive asset folder.
6. Deploy → Manage deployments → Edit → New version → Deploy, then reload the same web-app URL.

## Controls

- On foot: Z forward, Q left, S backward, D right; arrow keys also work. Hold Shift to run.
- Driving: Z accelerates, S reverses/brakes, Q/D steer, Space handbrake, H horn, E enters/exits.
- E interacts with nearby storefronts and active route checkpoints. G opens garage, J opens jobs, O opens properties, C opens career, M opens map, P/Esc pauses.
- Touch screens: use the on-screen directional pad and drag the world view to rotate the camera.

## Scope and validation

The repository source passes static JavaScript syntax checks. That is not the same as opening the game inside the user's Apps Script deployment; the original renderer, Drive permissions, WebGL sandbox, and asset paths still need that real browser check.

This is an original-renderer civilian open-city port, not a claim that every feature from the original compiled application has been reproduced. Full multiplayer, account-backed cross-device cloud career sync, complete indoor/property interiors, every original character loaded simultaneously, and all original gameplay systems are not included. The original combat/robbery bootstrap and combat audio are deliberately not started.

Attribution for OpenStreetMap-derived map data is displayed in-game. See `CREDITS.md` for the source and asset credit notes.
