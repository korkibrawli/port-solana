# Original Game Integration Bridge

The original runtime has a useful extension seam: during startup it exposes its live game context as `window.game`. The integration bridge waits for that context and for the city, vehicle, pedestrian, gameplay, HUD and post-processing subsystems to finish initialising.

## What this first bridge does

- Reads the player's on-foot world position and heading.
- Reads camera yaw/pitch, time of day and display settings.
- Saves that small resume snapshot to browser local storage.
- Restores the saved on-foot location on startup.
- Exposes `window.PortSolanaBridge` for later account/cloud-save integration.
- Emits `portsolana:ready`, `portsolana:local-save`, `portsolana:local-restore`, and error events.
- Saves on page hide and when the tab becomes hidden.

## What it deliberately does not do

- It does not replace or reimplement the original game engine.
- It does not make Apps Script calls yet.
- It does not save or trust the displayed money balance.
- It does not persist vehicle ownership or property ownership yet.
- It does not expose or modify combat-related game state.

The current snapshot is local-only convenience data. A future authenticated Apps Script service will be the trusted source for player identity, currency, inventory, vehicle/property ownership, mission rewards and cloud saves.

## Quick browser console test

After the original city has completely loaded, open the browser developer console and run:

```js
window.PortSolanaBridge.getStatus()
window.PortSolanaBridge.getSnapshot()
window.PortSolanaBridge.saveLocal()
window.PortSolanaBridge.readLocal()
```

The status should report `ready: true`. Exit a vehicle before saving an on-foot resume location.

## Integration rule

The game loop remains inside the browser. Apps Script is only called for discrete data operations. Never call the Apps Script backend on every animation frame.
