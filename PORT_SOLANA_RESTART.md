# PORT SOLANA — Clean Restart Plan

## Current baseline

This branch starts from the original `silasedel/gta-day` repository distribution. The original game files are preserved as-is for the first restoration milestone.

- Original entry point: `index.html`
- Original runtime bundle: `assets/index-D9wqGt8m.js`
- Original stylesheet: `assets/index-CqK05b1a.css`
- Supporting city/map modules: `assets/city-Cwog6g1X.js`, `assets/elevated-DSxnYlI1.js`, `assets/data-BShRbP5B.js`, and `assets/devProvider-BNdltIcC.js`
- Asset root: `assets/`
- Static asset paths are relative to the repository root and the entry page includes a subpath URL adjustment shim for GitHub Pages.

## Safety rule for this edition

This project will focus on non-violent open-world systems: exploration, walking, driving, traffic, shops, delivery/taxi-style jobs, photography, property, customisation, sports/recreation, achievements and progression. We will not build or extend weapon operation, combat, violent crime or realistic injury systems. Original files are preserved in the baseline branch; future changes should not add or improve those systems.

## Architecture

### Game frontend
The existing browser game remains responsible for real-time rendering, input, animation, physics, map streaming, audio and moment-to-moment simulation. These tasks must not be routed through Apps Script on every frame.

### Static hosting
GitHub Pages serves the original static application and assets. The initial deployment must be a baseline test with no gameplay changes, so we can prove the original fork runs before integrating extra features.

### Apps Script backend
Google Apps Script is reserved for occasional application requests:
- player profile and account operations
- cloud save/load
- verified currency transactions
- owned vehicles and cosmetic configurations
- owned properties and saved customisation
- mission/challenge completion records
- achievements and leaderboards

The browser must never be trusted as the authority for a player's balance, ownership or rewards. The backend validates those changes.

## Development stages

1. Publish and test the untouched original build from this fork.
2. Record browser errors and loading/network failures.
3. Identify safe extension points in the compiled build without rewriting the game engine.
4. Add a small frontend-to-Apps-Script service adapter.
5. Create and test the player/database schema.
6. Add profile and cloud save/load.
7. Add validated economy and ownership records.
8. Add garage, property, achievements, challenges and leaderboards.
9. Add selected non-violent activities and polish.
10. Test deployment, data integrity, browser compatibility and performance.

## Important constraints

- The repository is a prebuilt distribution, not the original editable source/build project.
- Do not replace the original renderer or city with a procedural demo.
- Do not edit the original `main` branch. Work on `integration/clean-restart` until the change is verified.
- Keep binary assets in the repository/static host; do not embed them in Apps Script source.
- Do not send per-frame data to Apps Script.
- Keep original creator attribution visible.
