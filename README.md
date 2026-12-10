# PORT SOLANA — Original Miami City Edition

This is the Google Apps Script-only open-city edition of PORT SOLANA.

- Original reference project: https://github.com/silasedel/gta-day
- Active working branch: `integration/clean-restart`
- Runtime: Google Apps Script HTML Service + the browser's bundled WebGL engine
- Game files: `apps-script/Code.gs`, `apps-script/Index.html`, `apps-script/appsscript.json`
- Original asset store: private Google Drive folder `PORT_SOLANA_EXTRACTED_ASSETS`
- Map attribution: © OpenStreetMap contributors (ODbL), shown in the game

## Asset coverage

The active fork contains the complete original `assets/` tree from the reference repository: 2,235 files, approximately 141 MB. The Apps Script asset bridge mirrors individual files into the private Drive asset folder on demand. It does not send the entire library to the browser in one request.

The renderer uses the original Three.js bundle, original Miami city renderer, original map loader, original sky/ocean environment, and original post-processing pipeline. It loads the 22 entries in the original city-model manifest and the original glTF/glb dependencies through the Apps Script asset bridge. The original player model, 120 civilian pedestrian variations and the safe Michelle, Xbot and Ready Player Me character models are available as GLB avatars. Skinned models use skeleton-aware cloning and procedural walk/run/idle motion where a Mixamo-style rig is present.

Safe audio groups used by the city edition:
- District ambience and weather beds.
- Vehicle engine, door, horn and driving sounds.
- Surface-matched footsteps.
- Venue sounds for shops and purchases.

Combat, weapon, robbery, police/civilian-combat, and voice libraries are not part of this city edition. The compiled source game's full gameplay bootstrap is deliberately not started.

## Current open-city systems

- Original Miami street, building, land-cover, sidewalk and prop data with the source renderer's streaming.
- Original sky, sun/moon and ocean environment, plus cinematic post-processing and soft shadows.
- Original city model catalogue, native street-prop/vegetation instancing and GLB texture dependencies.
- Original player and civilian character models, skeleton-aware cloning and procedural idle/walk/run animation.
- Ambient traffic following the original road graph, lane offsets and connected road junctions.
- On-foot ZQSD/AZERTY, WASD and arrow-key movement, running, third-person camera and building/water checks.
- The original source-built civilian vehicle fleet in the player dealership, with saved ownership, paint, engine and handling upgrades, horns, steering, source model top speeds and model-specific engine audio.
- Ambient traffic selected from the same civilian fleet and routed along the original connected road graph.
- Player-centred local minimap with road lines, building footprints, storefronts, collectibles and active destinations.
- Courier, taxi, city sprint and photo-tour activities with route markers, career XP and rewards.
- Collectibles, local shops, outfit colours, photo equipment and property purchases.
- District ambience, surface-dependent footsteps, day/night cycle and a toggleable rain particle/weather effect.
- Local career saves, optional account sign-in and cloud career save endpoints.
- Responsive HUD, touch movement controls and a browser diagnostics report available with `window.PORT_SOLANA_DIAGNOSTICS()` in the web-app browser console.

## Install / update in Apps Script

1. Open the Apps Script project attached to the PORT SOLANA web app.
2. Replace the full contents of the `Code.gs` editor file with [`apps-script/Code.gs`](apps-script/Code.gs).
3. Replace the full contents of the HTML file named `Index` with [`apps-script/Index.html`](apps-script/Index.html).
4. Open `appsscript.json` and use the manifest in [`apps-script/appsscript.json`](apps-script/appsscript.json). The Drive and external-request scopes are required for private asset mirroring.
5. Save all three files.
6. In Apps Script, run `testOriginalAssetLibraryCoverage` to check the full source catalogue, then run `testOriginalRendererAssetDelivery` once to mirror the six renderer modules. Approve the Drive / external-request permissions if Google asks.
7. Then choose **Deploy → Manage deployments → Edit → New version → Deploy** and reopen the same web-app URL.

The asset bridge expects the configured private Drive folder ID in `PS_EXTRACTED_ASSET_FOLDER_ID`. Keep that folder private and do not delete its `PORT_SOLANA_ASSET_INDEX.json`.

## Controls

- On foot: `Z` forward, `Q` left, `S` back, `D` right; arrow keys also work; hold `Shift` to run.
- Vehicle: `E` enter/exit, `Z` accelerate, `S` reverse/brake, `Q/D` steer, `Space` handbrake, `H` horn.
- `E` interacts with nearby vehicles, route markers and storefronts.
- `G` garage, `J` city jobs, `O` properties, `C` career, `M` map, `R` weather, `P/Esc` pause.
- On touch screens, use the on-screen movement pad and drag the game view to rotate the camera.

## Validation notes

The current JavaScript files and the transformed original modules pass static syntax checks. The full source asset tree was compared against the original repository with no missing paths or size mismatches. `testOriginalAssetLibraryCoverage` repeats the metadata-only source inventory from Apps Script. After deploying, run `window.PORT_SOLANA_DIAGNOSTICS()` in the browser developer console to collect renderer, asset, civilian, traffic, vehicle and career status. The city model manifest, original vehicle catalogue, safe audio catalogue keys and decoder assets were also checked against the original source.

A static check is not a substitute for opening the newly deployed Apps Script web app in a real browser. Rendering, memory use and Apps Script quota behaviour still need to be confirmed on the target device. This branch is a substantial playable city edition, not a claim that every subsystem of the original game has been ported. Rapier-backed vehicle physics, every original interior and online multiplayer are not currently included.

No GitHub Pages, external CDN or third-party runtime host is used.