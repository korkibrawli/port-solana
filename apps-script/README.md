# PORT SOLANA — Apps Script backend

These files are the first cloud-data backend for the original static game. They are stored here so the source is versioned with the game, but they must be copied into a separate Google Apps Script project.

## What is included

- \`Code.gs\` — iframe bridge entry point and allowed parent-origin check
- \`Database.gs\` — private Google Sheets database setup
- \`Accounts.gs\` — username/password registration, login and temporary sessions
- \`PlayerData.gs\` — profile and validated cloud save/load
- \`Bridge.html\` — hidden iframe message bridge
- \`appsscript.json\` — Apps Script V8 manifest
- \`README.md\` — setup instructions

## Privacy and security choices

The first account version asks only for a username and password. It does not collect real names, email addresses, phone numbers or dates of birth.

Passwords are salted and repeatedly HMAC-SHA256 hashed; plain-text passwords are never written to the spreadsheet or logs. Sessions are temporary and stored in Apps Script CacheService. The initial cloud save accepts only world position, heading, camera, time and display settings.

The initial save endpoint explicitly does not accept client-supplied money, inventory, item ownership, vehicle ownership, property ownership or rewards. Those require separate server-authoritative transaction functions.

## Setup

1. Open https://script.google.com and create a new standalone Apps Script project called \`PORT SOLANA Backend\`.
2. Create Script files named \`Code\`, \`Database\`, \`Accounts\`, and \`PlayerData\`. Paste the matching \`.gs\` file contents from this folder.
3. Create an HTML file named \`Bridge\` and paste \`Bridge.html\`.
4. Open Project Settings and enable the manifest file (\`appsscript.json\`) if it is not already visible. Replace its contents with the manifest in this folder.
5. Save the project.
6. Select \`setupPortSolanaDatabase\` in the function picker and click Run. Review the Google authorization prompt and allow spreadsheet creation. The function creates a private spreadsheet and the required tabs.
7. Deploy > New deployment > Web app. Execute as **Me**. For this public game bridge, set access to **Anyone** if that option is available on your account. The app itself still requires its own username/password session. If the account's deployment options do not allow anonymous access, stop and tell us what options are shown.
8. Copy the deployed web app URL ending in \`/exec\`.
9. In the game repository, open \`integration/config.js\` and replace the empty \`appsScriptUrl\` value with that URL.
10. Commit the configuration. The game integration can then connect to the backend.

## Important test order

- First run \`setupPortSolanaDatabase\` once.
- Then open the web app URL directly with the correct parent origin query string only after the static game host is available.
- Test the bridge ping before attempting registration.
- Test registration with a new game-only username and a unique password.
- Test logout and login.
- Test saving and loading a position.
- Never use a personal or reused password for a game account.

## Parent origins

The current allowlist in \`Code.gs\` includes:
- \`https://korkibrawli.github.io\`
- \`http://localhost:8000\`
- \`http://127.0.0.1:8000\`

Only add an origin you control. Do not use a wildcard.

## Architecture note

Google Apps Script HTML Service runs inside an iframe sandbox. This project uses it only as a hidden message bridge; the main 3D game remains the top-level static site so its camera and input are not nested inside Apps Script's iframe sandbox. The bridge uses \`HtmlService.XFrameOptionsMode.ALLOWALL\` and validates the exact parent origin plus the browser message source.

Apps Script calls are asynchronous and are used only for discrete save/account requests, never for animation frames.
