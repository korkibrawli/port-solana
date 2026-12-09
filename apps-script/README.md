# PORT SOLANA — Apps Script Web App

This folder contains the active Apps Script-hosted game shell, the first original-asset test and a metadata check for the asset package link supplied by the user.

## Active files

- `Code.gs` — `doGet()` serves `Index.html`; `apiGetTestAsset()` serves the tiny original GLB proof asset; `apiGetDriveAssetInfo()` checks access to the user's private Drive package without exposing its ID or contents.
- `Index.html` — draws the proof GLB and displays the Google Drive package access result.
- `appsscript.json` — Apps Script V8 manifest with Drive read-only authorization.

The link currently configured is the user's supplied Drive file ID. The app checks only its name, MIME type and size. It does not download or publish the ZIP contents at this stage.

## Update the current deployment

1. Open the existing Apps Script project.
2. Replace the entire contents of `Code.gs` with this folder's current `Code.gs`.
3. Replace the entire contents of the HTML file named `Index` with this folder's current `Index.html`.
4. In Project Settings, make sure the manifest is visible and replace it with this folder's current `appsscript.json`.
5. Save the project.
6. In the function picker, select `testDriveAssetAccess` and click **Run**. Review and approve the Google Drive read-only permission prompt.
7. Open Deploy → Manage deployments. Click the pencil icon, select **New version**, and deploy.
8. Reload the same web-app URL.

## Expected result

The page should retain the original GLB preview and add a **Google Drive package** status. If the script owner can access the linked file, this reports ACCESSIBLE plus the file name and size. If not, it displays a short access error. No asset archive is transferred yet.

## Next stage

After Drive metadata access succeeds, inspect the archive contents and prototype selective, bounded asset reads. Do not send the entire archive through one Apps Script response or embed the full asset library in source code.

## Architecture rules

- The single Apps Script web-app URL is the runtime entrypoint.
- The browser runs frame-by-frame rendering and simulation locally.
- Apps Script is for page delivery and occasional data/asset requests, never per-frame calls.
- No GitHub Pages, external CDNs, third-party hosts or remote runtime dependencies.
- Preserve the original environment assets and renderer wherever compatible.
- Test the actual deployed Apps Script sandbox; repository syntax checks are not browser tests.
