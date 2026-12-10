# PORT SOLANA — Apps Script Edition

This branch is the active Google Apps Script-only open-city build.

- Original reference: https://github.com/silasedel/gta-day
- Working branch: \`integration/clean-restart\`
- Runtime: Google Apps Script HTML Service only
- Active game files: \`apps-script/Code.gs\` and \`apps-script/Index.html\`
- Original environment assets: private Drive folder \`PORT_SOLANA_EXTRACTED_ASSETS\`
- Attribution: [CREDITS.md](CREDITS.md)

## Current build

The browser owns rendering, input, animation, driving and local simulation. Apps Script is used for occasional map/model asset requests only; it is never called per frame.

Implemented in this build:
- A 3×3 streamed Miami tile window with automatic recentering when the player enters a neighboring 200 m map tile.
- Original road, building, land-cover, footway and prop geometry from the Miami tile data.
- Selective delivery and rendering of the validated original GLB environment model collection.
- On-foot movement, third-person camera, building collision and AZERTY ZQSD / arrow-key support.
- A drivable player vehicle with four garage classes, paint selection and performance upgrades.
- Browser-simulated ambient traffic and pedestrians.
- Courier, taxi and timed city sprint activities.
- Collectible tokens, wallet, XP, levels and activity statistics.
- Local save/resume for position, vehicle, garage, wallet, activities and camera.
- Touch movement controls and responsive HUD.

## One-time Apps Script update

1. Replace the complete contents of the Apps Script file \`Code.gs\` with [apps-script/Code.gs](apps-script/Code.gs).
2. Replace the complete contents of the HTML file named \`Index\` with [apps-script/Index.html](apps-script/Index.html).
3. Keep the existing \`appsscript.json\` scopes for Drive read access and Sheets access.
4. Save, then deploy the web app once using **Deploy → Manage deployments → Edit → New version → Deploy**.

The asset endpoint expects the existing private Drive folder ID configured in \`PS_EXTRACTED_ASSET_FOLDER_ID\`. The player does not receive Drive IDs or direct Drive URLs.

## Validation status and remaining work

The source files pass static JavaScript syntax checks. The tile-window endpoint has a manual Apps Script test named \`testMiamiWorldWindow\`. The full game has not yet been independently exercised in the user's deployed browser session after this consolidated build.

This is a substantial playable open-city build, not a claim that every feature of the original compiled game has been ported. The original prebuilt distribution is a large compiled application, and this branch still does not include its full renderer/material pipeline, every city interior, account-backed cross-device career sync or a global multiplayer service. Do not mistake repository syntax checks for a deployed runtime test.

No external CDN, GitHub Pages host or third-party runtime service is used. OSM map data attribution is shown in-game.
