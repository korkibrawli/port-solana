/**
 * PORT SOLANA player profile and cloud save API.
 *
 * This schema intentionally excludes client-controlled money, inventory,
 * ownership, rewards and combat state. Those require separate server-validated
 * transaction services and are not accepted by this save endpoint.
 */

function apiGetProfile(payload) {
  const user = psGetSessionUser_(payload && payload.sessionToken);
  return {
    ok: true,
    profile: psPublicProfile_(user)
  };
}

function apiLoadPlayer(payload) {
  const user = psGetSessionUser_(payload && payload.sessionToken);
  const userId = String(user.values[0]);
  const sheet = psGetSheet_("PlayerSaves");
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return { ok: true, found: false, snapshot: null };
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  for (let index = 0; index < rows.length; index++) {
    if (String(rows[index][0]) === userId) {
      let snapshot;
      try {
        snapshot = JSON.parse(String(rows[index][1]));
      } catch (_) {
        throw new Error("The saved game data is damaged and cannot be loaded.");
      }

      return {
        ok: true,
        found: true,
        snapshot: snapshot,
        updatedAt: String(rows[index][2]),
        revision: Number(rows[index][3]) || 1
      };
    }
  }

  return { ok: true, found: false, snapshot: null };
}

function apiSavePlayer(payload) {
  const user = psGetSessionUser_(payload && payload.sessionToken);
  const snapshot = psSanitizeSnapshot_(payload && payload.snapshot);
  const json = JSON.stringify(snapshot);

  if (json.length > PS_CONFIG.MAX_SAVE_CHARS) {
    throw new Error("The save is too large.");
  }

  const userId = String(user.values[0]);
  const updatedAt = new Date().toISOString();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);

  try {
    const sheet = psGetSheet_("PlayerSaves");
    const lastRow = sheet.getLastRow();

    if (lastRow >= 2) {
      const rows = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
      for (let index = 0; index < rows.length; index++) {
        if (String(rows[index][0]) === userId) {
          const revision = (Number(rows[index][3]) || 0) + 1;
          sheet.getRange(index + 2, 2, 1, 3)
            .setValues([[json, updatedAt, revision]]);
          return { ok: true, updatedAt: updatedAt, revision: revision };
        }
      }
    }

    sheet.appendRow([userId, json, updatedAt, 1]);
    return { ok: true, updatedAt: updatedAt, revision: 1 };
  } finally {
    lock.releaseLock();
  }
}

function psSanitizeSnapshot_(input) {
  if (!input || typeof input !== "object") {
    throw new Error("Save data is missing.");
  }

  const player = input.player || {};
  const position = player.position || {};
  const camera = input.camera || {};
  const environment = input.environment || {};
  const settings = input.settings || {};

  const x = psNumber_(position.x, -20000, 20000, "player x");
  const y = psNumber_(position.y, -500, 10000, "player y");
  const z = psNumber_(position.z, -20000, 20000, "player z");
  const heading = psNumber_(player.heading, -100000, 100000, "player heading");
  const yaw = psNumber_(camera.yaw, -100000, 100000, "camera yaw");
  const pitch = psNumber_(camera.pitch, -1.2, 1.2, "camera pitch");
  const timeOfDay = psNumber_(environment.timeOfDay, 0, 24, "time of day");

  const mapName = String(input.mapName || "miami");
  if (mapName !== "miami" && mapName !== "old") {
    throw new Error("Unsupported map.");
  }

  const mouseSens = psNumber_(settings.mouseSens, 0.2, 3, "mouse sensitivity");
  const fov = psNumber_(settings.fov, 50, 95, "field of view");
  const quality = settings.quality === "medium" ? "medium" : "high";

  return {
    schemaVersion: 1,
    savedAt: new Date().toISOString(),
    mapName: mapName,
    player: {
      position: { x: x, y: y, z: z },
      heading: heading
    },
    camera: { yaw: yaw, pitch: pitch },
    environment: { timeOfDay: timeOfDay },
    settings: {
      mouseSens: mouseSens,
      fov: fov,
      quality: quality,
      northUp: !!settings.northUp
    }
  };
}

function psNumber_(value, min, max, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new Error("Invalid " + label + " value.");
  }
  return number;
}
