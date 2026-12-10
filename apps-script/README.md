# PORT SOLANA — Apps Script Build

## Active source files
- \`Code.gs\`: Apps Script page entrypoint, original Miami tile and model delivery endpoints, and bounded 3×3 tile-window endpoint.
- \`Index.html\`: self-contained browser renderer, GLB parser, movement, driving, traffic, pedestrians, activities, garage, local saves and HUD.
- \`appsscript.json\`: V8 runtime; Drive read and Sheets scopes.

## Required asset storage
The server reads the private asset folder configured by \`PS_EXTRACTED_ASSET_FOLDER_ID\`. Keep the extracted asset folder and \`PORT_SOLANA_ASSET_INDEX.json\` in place. The browser receives only selected, bounded model files and their required dependencies.

## Update
1. Replace the complete contents of Apps Script \`Code.gs\` with this repository's \`Code.gs\`.
2. Replace the complete contents of HTML file \`Index\` with this repository's \`Index.html\`.
3. Save the project.
4. Deploy → Manage deployments → Edit → New version → Deploy.
5. Open the same web-app URL and allow Drive access if Google asks.

## Optional backend smoke test
From the Apps Script editor, run \`testMiamiWorldWindow\`. It checks that the center and neighboring tile files can be read and combined. It does not open the browser renderer.

## Controls
- On foot: Z forward, Q left, S backward, D right; arrow keys also work; Shift runs.
- Vehicle: Z accelerates, S reverses/brakes, Q/D steer, Space handbrake, E enters/exits.
- E interacts; G opens the garage; J opens the city job board; P/Esc pauses.
- On touch screens, use the on-screen movement pad and drag the game view to rotate the camera.

## Current scope note
The build streams original Miami map tiles and uses the validated GLB prop inventory. It does not yet reproduce every subsystem, shader/material, indoor scene or online feature of the original compiled game. Client-side saves persist on the same device/browser.
