# PORT SOLANA — Original Miami, Apps Script Edition

Active development branch: `integration/clean-restart`
Original reference project: https://github.com/silasedel/gta-day

## Runtime

PORT SOLANA launches from one Google Apps Script web-app URL. GitHub is source control and the server-side source for assets; the browser does not load the game from GitHub, a CDN, or another website. The browser uses the original bundled Three.js engine and original Miami city-rendering/data modules. The original full-game bootstrap is not started.

Apps Script serves the page and acts as a private Drive asset gateway. The browser owns rendering, animation, movement, driving, traffic, pedestrians, jobs, and audio playback. Apps Script is not called once per frame.

## Included in this civilian open-city build

- Original Three.js engine, original Miami city renderer, and original Miami map/data loader.
- Original Miami map tiles, road graph, building geometry, land cover, sidewalks, street details, and district data, streamed around the player by the original city renderer.
- All 27 original city model files: all 22 manifest entries plus three low-detail variants and two Quaternius plant models. GLTF/GLB buffers and textures are requested through the private Apps Script asset gateway.
- Catalogue of 120 civilian pedestrian GLB variations across beach, casual, business, nightlife, port, and sport groups. Twelve varied models load initially; further models rotate in eight-file batches as the player explores or spends time in the city. The whole catalogue is never loaded into memory at once.
- Original ambience, footsteps, vehicle, venue, and civilian voice sound banks. Their compact indexes load at startup; individual audio recordings are fetched on demand. District ambience, surface footsteps, door/retail sounds, horns, and layered engine RPM audio are wired into play.
- On-foot movement, third-person camera, water/building collision, AZERTY ZQSD, arrow keys, touch movement, and drag-to-look camera control.
- Drivable garage with compact, sport, SUV, and van vehicle styles, paint choices, engine upgrades, and handling upgrades.
- Locally simulated traffic and wandering civilian pedestrians.
- Courier routes, taxi shifts, timed city sprints, photo tours, collectibles, wallet, XP, levels, career statistics, and local save/resume.
- Storefront shop, outfit colour purchases, photography equipment upgrades, and a property/business ownership menu.
- Optional player accounts: username/password registration and sign-in, sign-out, and private Google Sheets career save/load. Guest mode and local saves continue to work without an account.

## Three Apps Script project files

1. `apps-script/Code.gs` — page entry point, private Drive asset gateway, original renderer-module delivery, civilian model catalogue, and account/cloud-save endpoints.
2. `apps-script/Index.html` — original-renderer game page, asset client, movement, vehicles, city activities, garage, shops, audio, HUD, local saves, and account UI.
3. `apps-script/appsscript.json` — V8 manifest and Drive, Sheets, and external-request permissions.

The asset gateway uses the private folder configured by `PS_EXTRACTED_ASSET_FOLDER_ID`. Missing files are mirrored lazily from the fork's source assets into that Drive folder. Keep the extracted folder and `PORT_SOLANA_ASSET_INDEX.json` in place. Player accounts create their private spreadsheet database automatically when the first account is registered.

## One-time installation

1. Replace the entire Apps Script `Code.gs` with `apps-script/Code.gs` from this branch.
2. Replace the entire contents of the Apps Script HTML file named `Index` with `apps-script/Index.html`.
3. In Project Settings, show `appsscript.json` and replace it with `apps-script/appsscript.json`.
4. Save the project.
5. From the Apps Script editor, run `testOriginalRendererAssetDelivery` once and approve the Google Drive and external-request permissions. This mirrors the original renderer modules into the private Drive asset folder.
6. Deploy → Manage deployments → Edit → New version → Deploy. Reload the same web-app URL.

## Controls

- On foot: Z forward, Q left, S backward, D right; arrow keys also work. Hold Shift to run.
- Driving: Z accelerates, S reverses/brakes, Q/D steer, Space handbrake, H horn, E enters/exits.
- E interacts with nearby storefronts and active route checkpoints. G opens garage, J opens jobs, O opens properties, C opens career, M opens map, P/Esc pauses.
- Touch screens: use the on-screen directional pad and drag the world view to rotate the camera.

## Scope and validation

The source files pass static JavaScript syntax checks. That is not the same as opening the game inside the user's Apps Script deployment. The original renderer, Drive permissions, HTML Service sandbox, WebGL, audio playback, and asset paths still require a real browser check after deployment.

This is an original-renderer civilian open-city port, not a claim that every feature of the original compiled application has been reproduced. Full multiplayer, server-validated competitive leaderboards, complete indoor/property interiors, every original pedestrian loaded simultaneously, and all original gameplay systems are not included. The original combat/robbery bootstrap and combat audio are deliberately not started.

Attribution for OpenStreetMap-derived map data is displayed in-game. See `CREDITS.md` for source and asset credit notes.
