# PORT SOLANA — Clean Restart Plan

## Verified starting point

This is a fork of the original public distribution at https://github.com/silasedel/gta-day. The original game files and assets are preserved on this branch as reference material.

The fork was created by `korkibrawli` and this work happens on `integration/clean-restart`. The `main` branch remains the clean fork baseline.

Key entry files:
- `index.html` — original browser entry point
- `assets/index-D9wqGt8m.js` — compiled original runtime
- `assets/index-CqK05b1a.css` — original styling
- `assets/city-Cwog6g1X.js`, `assets/elevated-DSxnYlI1.js`, `assets/data-BShRbP5B.js`, and `assets/devProvider-BNdltIcC.js` — supporting modules
- `assets/miami/` — map data and tiles
- `assets/city/`, `assets/humans/`, `assets/characters/`, and `assets/audio/` — original asset libraries

The original distribution is prebuilt. The creator's original editable source tree and build pipeline are not included in this archive.

## Edition scope

This fork will be developed as a non-violent city exploration and lifestyle edition. Work will focus on city exploration, walking, civilian driving, traffic, shops, delivery and taxi-style jobs, photography, recreation, properties, vehicle ownership and cosmetic customisation, achievements, and persistent progression.

Do not add, improve, document, expose, or deploy weapon operation, combat, violent crime, realistic injury, or other harmful gameplay systems. Do not publish an unmodified build until the safe-edition review is complete.

## Architecture

### Browser frontend
The browser is responsible for rendering, input, animation, physics, map streaming, audio, NPC movement, vehicle movement and all frame-by-frame simulation. Do not route per-frame game operations through Apps Script.

### Static hosting
The original game is a static HTML/CSS/JavaScript distribution with local assets. GitHub Pages is the intended host after the safe-edition review. Deployment is intentionally not enabled yet; first prepare and validate a safe public build.

### Apps Script backend
Google Apps Script handles occasional requests:
- player profiles and authentication/session checks
- cloud save/load
- validated in-game currency transactions
- owned vehicles and cosmetic configurations
- owned properties and saved customisation
- mission/challenge completion records
- achievements and leaderboards

The browser is not authoritative for balances, ownership or rewards. The backend must validate all important state changes.

## Development stages

1. Preserve the untouched original fork on `main`.
2. Use this branch for the integration work.
3. Validate static paths, file inventory, JS syntax and asset references.
4. Define a safe non-violent frontend build and prevent excluded systems from being available in the published edition.
5. Test the safe frontend on static hosting.
6. Add a small frontend-to-Apps-Script service adapter.
7. Create and test the player/database schema.
8. Add player profiles and cloud save/load.
9. Add validated economy, garages and property ownership.
10. Add achievements, daily challenges, leaderboards and additional civilian activities.
11. Test performance, data integrity, deployment and browser compatibility.

## Hosting and deployment safety

No GitHub Pages deployment workflow is active in this branch yet. The unmodified original distribution must not be published as the new edition. Enable Pages only after the safe edition is prepared and reviewed.

## Operational rules

- Do not modify `main`; make changes on `integration/clean-restart`.
- Keep original creator attribution.
- Check individual third-party asset/dependency terms before redistribution.
- Keep binary assets on static hosting, not inside Apps Script source.
- Do not call Apps Script every animation frame.
- Preserve the original rendering engine where compatible instead of replacing it with a procedural demo.
