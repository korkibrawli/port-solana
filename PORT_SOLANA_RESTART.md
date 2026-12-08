# PORT SOLANA — Apps Script-Only Restart Plan

## 1. Goal

Build PORT SOLANA as a visually rich open-city browser game launched from one Google Apps Script web-app URL. The target device permits Google Apps Script/Google services but blocks ordinary external website hosting. GitHub is for source control and development only.

The original project is a fork of https://github.com/silasedel/gta-day. The original prebuilt files and assets are retained as reference material. The archive does not include the creator's original editable source tree or build pipeline.

## 2. Runtime boundary

**The only runtime entrypoint is Google Apps Script HTML Service.**

- `Code.gs` serves the game page and backend endpoints.
- `Index.html` contains the client application and the in-browser runtime integration.
- The browser performs rendering, input, animation, physics, audio, map streaming and NPC/vehicle simulation locally.
- Apps Script handles occasional account, save and progression requests only.
- Never call Apps Script every frame.
- Do not depend on GitHub Pages, external CDNs, third-party web hosts, external module imports or remote runtime assets.

Apps Script is not a real-time game server. Keep the simulation in the browser and make backend requests asynchronous and infrequent.

## 3. Preserve the original game's quality

The source archive contains a prebuilt browser game, a large map and original art/audio libraries. Preserve the original renderer, map, models, textures, animations and sound wherever they can be made compatible with HTML Service. Do not replace the original environment with a low-detail procedural demo merely to get an early prototype running.

The archive is a compiled distribution, not a complete editable source project. Any bundle changes must be deliberate, reproducible and validated. Do not claim the game has been runtime-tested until it has actually been opened and tested in the target Apps Script deployment.

## 4. Feature direction

The edition focuses on a lively city and civilian gameplay:

- open-city exploration and pedestrian movement
- civilian vehicles, driving, traffic and garages
- vehicle ownership and visual customisation
- shops, services and city locations
- delivery, taxi-style and other civilian jobs
- exploration discoveries, photography and recreation
- properties and customisable player spaces
- player profiles, progression, achievements and leaderboards
- NPC routines and ambient city activity
- responsive menus and keyboard/touch-friendly controls

Do not add or expose weapon functionality or combat systems.

## 5. Apps Script compatibility gates

Do not package the full asset archive until these tests pass:

1. **HTML Service shell:** deploy a minimal `doGet()` page and verify it loads from the Apps Script web-app URL.
2. **Client execution:** verify the client JavaScript runs inside the HTML Service sandbox without external scripts.
3. **Original asset proof:** serve one small original image/model/JSON asset from Google-controlled storage and load it in the browser.
4. **Binary/audio proof:** test representative texture, model and audio delivery, including MIME/data handling and size limits.
5. **Map proof:** load a small original map region and verify paths and parsing.
6. **Renderer proof:** initialise the original rendering stack in the sandbox and confirm WebGL/context behavior.
7. **Input proof:** verify keyboard controls and a supported mouse/touch look interaction. Do not assume pointer lock is available inside the sandbox.
8. **Performance proof:** measure initial load, memory use, asset requests and frame rate on the actual target device.

If a gate fails, change the packaging/delivery design and repeat the small test. Do not build the full system on an unverified assumption.

## 6. Backend design

Use Apps Script for infrequent, validated operations:

- account registration and login/session validation
- player profile and preferences
- cloud save/load
- server-validated currency and progression updates
- owned vehicles, cosmetic configurations and properties
- job/challenge completion records
- achievements and leaderboards

Treat all client values as untrusted. Validate identifiers, numeric ranges, ownership and allowed state transitions on the server. Never trust the browser to award currency or achievements.

Use a private Google Sheet for structured records if it meets the tested scale. Use Drive for private asset storage where appropriate. Do not expose private Drive files or secrets to the client.

## 7. Repository structure and source of truth

- `main` remains the untouched fork baseline.
- All development occurs on `integration/clean-restart`.
- GitHub Actions may run static validation; passing CI is not proof of browser or Apps Script runtime compatibility.
- Keep complete, replaceable Apps Script source files and document the exact deployment steps.
- Keep original creator attribution and review third-party asset/dependency terms before redistribution.

## 8. Milestones

1. Correct project documentation and lock the Apps Script-only runtime requirement.
2. Inspect the original entry bundle and enumerate runtime asset requests.
3. Build the minimal Apps Script shell.
4. Prove original asset delivery with a tiny representative file.
5. Prove the original renderer and a small map area inside HTML Service.
6. Package and load the remaining original assets using the proven method.
7. Integrate player input, movement, camera and city interactions.
8. Add the Apps Script account and cloud-save backend.
9. Add civilian activities, vehicles, garages, shops and properties.
10. Add progression, achievements, leaderboards and performance testing.
11. Deploy and verify the final Apps Script web app on the target device.

## 9. Honest status reporting

Clearly distinguish:
- static repository checks,
- local browser tests,
- Apps Script deployment tests,
- tests on the user's actual target device.

Never describe a static syntax check as a playable-game test. Never claim a feature works until it has been exercised in the relevant runtime.
