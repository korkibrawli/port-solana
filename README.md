# PORT SOLANA — Apps Script Edition

This is the working fork for the PORT SOLANA Google Apps Script web-app edition.

- Original project: https://github.com/silasedel/gta-day
- Working branch: `integration/clean-restart`
- Original baseline: `main`
- Build plan: [PORT_SOLANA_RESTART.md](PORT_SOLANA_RESTART.md)
- Attribution: [CREDITS.md](CREDITS.md)

## Non-negotiable runtime requirement

The playable game must open from one Google Apps Script web-app URL. The target environment does not permit ordinary third-party website hosting. GitHub is used only for development and version control; GitHub Pages, external CDNs, remote game hosts, and external runtime dependencies are not part of the deployment plan.

Apps Script serves the application entry point and backend. The browser-side code performs rendering, input, animation, physics, audio and frame-by-frame simulation. Apps Script must never be called once per frame.

## Project status

The original prebuilt distribution and reference assets are preserved in the repository. The original distribution has not yet been proven to run inside Apps Script HTML Service. Asset delivery, sandbox compatibility, input handling and load performance are explicit engineering gates—not assumed to work.

The first deliverable is a minimal Apps Script-hosted compatibility test using a small original asset. Only after that works will the project package the full map, models, textures, audio and runtime.

## Planned game experience

A visually rich, open-city experience focused on exploration and civilian activities: walking, driving, traffic, shops, delivery and taxi-style jobs, photography, recreation, properties, vehicle ownership, cosmetic customisation, progression, achievements and leaderboards.

## Architecture rules

- Apps Script HTML Service is the only game entrypoint.
- The browser runs the real-time game loop locally.
- Apps Script handles authentication, profiles, cloud saves and validated progression transactions.
- Google Sheets may store structured player data; Drive may store private asset packages where appropriate.
- Large binary assets must be tested with a small end-to-end prototype before choosing a delivery strategy.
- No per-frame RPC calls, external CDNs or non-Google runtime hosting.
- Preserve the original visual assets and renderer wherever technically compatible; do not replace them with a low-detail placeholder.

## Attribution and rights

The original creator and project are credited in [CREDITS.md](CREDITS.md). The repository maintainer reports that the creator said the files may be used by others. That report is not a formal license grant, and individual third-party asset and dependency terms still need review.
