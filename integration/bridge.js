/* PORT SOLANA integration bridge
 * Keeps the original bundled game in charge of real-time gameplay.
 * This first bridge adds conservative local resume data only.
 * Currency, owned items, rewards and account state must be validated by
 * the Apps Script backend in a later integration stage.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "portsolana.integration.local.v1";
  var ATTACH_INTERVAL_MS = 250;
  var MAX_WAIT_MS = 90000;
  var attached = false;
  var startedAt = Date.now();
  var pollId = null;
  var gameRef = null;

  function finite(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function dispatch(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
    } catch (error) {
      console.warn("[PORT SOLANA bridge] Event dispatch failed:", error);
    }
  }

  function getGame() {
    return window.game || null;
  }

  function isReady(game) {
    return !!(
      game &&
      game.player &&
      game.player.position &&
      game.city &&
      game.vehicles &&
      game.peds &&
      game.gameplay &&
      game.hud &&
      game.post
    );
  }

  function safeSettings(settings) {
    var source = settings || {};
    var quality = source.quality === "medium" ? "medium" : "high";
    return {
      mouseSens: finite(source.mouseSens) ? clamp(source.mouseSens, 0.2, 3) : 1,
      fov: finite(source.fov) ? clamp(source.fov, 50, 95) : 62,
      quality: quality,
      northUp: !!source.northUp
    };
  }

  function readSnapshot() {
    var game = getGame();
    if (!isReady(game)) {
      throw new Error("The original game has not finished initialising.");
    }

    var player = game.player;
    var position = player.position;

    if (![position.x, position.y, position.z].every(finite)) {
      throw new Error("Player position is not valid yet.");
    }

    // A saved on-foot location is reliable. A moving vehicle needs its own
    // ownership/restore logic, which will be added with the garage system.
    if (player.state && player.state.inVehicle) {
      throw new Error("Exit your vehicle before saving a local resume point.");
    }

    return {
      schemaVersion: 1,
      savedAt: new Date().toISOString(),
      mapName: typeof game.mapName === "string" ? game.mapName : "unknown",
      player: {
        position: {
          x: clamp(position.x, -20000, 20000),
          y: clamp(position.y, -500, 10000),
          z: clamp(position.z, -20000, 20000)
        },
        heading: finite(player.heading) ? player.heading : 0
      },
      camera: {
        yaw: finite(game.cameraYaw) ? game.cameraYaw : 0,
        pitch: finite(game.cameraPitch) ? clamp(game.cameraPitch, -1.2, 1.2) : 0.25
      },
      environment: {
        timeOfDay: finite(game.timeOfDay) ? clamp(game.timeOfDay, 0, 24) : 18
      },
      settings: safeSettings(game.settings)
    };
  }

  function saveLocal() {
    try {
      var snapshot = readSnapshot();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      dispatch("portsolana:local-save", { savedAt: snapshot.savedAt });
      return { ok: true, savedAt: snapshot.savedAt };
    } catch (error) {
      dispatch("portsolana:save-error", { message: error.message });
      return { ok: false, message: error.message };
    }
  }

  function readLocal() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ok: true, found: false, snapshot: null };
      var snapshot = JSON.parse(raw);
      if (!snapshot || snapshot.schemaVersion !== 1 || !snapshot.player ||
          !snapshot.player.position) {
        return { ok: false, found: false, message: "Saved data has an unsupported format." };
      }
      return { ok: true, found: true, snapshot: snapshot };
    } catch (error) {
      return { ok: false, found: false, message: error.message };
    }
  }

  function applySnapshot(snapshot) {
    var game = getGame();
    if (!isReady(game)) {
      return { ok: false, message: "The original game is not ready." };
    }
    if (!snapshot || snapshot.schemaVersion !== 1 || !snapshot.player ||
        !snapshot.player.position) {
      return { ok: false, message: "The saved data is invalid." };
    }

    var pos = snapshot.player.position;
    if (![pos.x, pos.y, pos.z].every(finite) ||
        Math.abs(pos.x) > 20000 || Math.abs(pos.y) > 10000 ||
        Math.abs(pos.z) > 20000) {
      return { ok: false, message: "The saved location is outside allowed bounds." };
    }

    var player = game.player;
    if (player.state && player.state.inVehicle) {
      return { ok: false, message: "Exit your vehicle before restoring a saved location." };
    }

    try {
      player.position.set(pos.x, pos.y, pos.z);
      if (player.body && typeof player.body.setTranslation === "function") {
        player.body.setTranslation({ x: pos.x, y: pos.y + 0.87, z: pos.z }, true);
      }

      if (finite(snapshot.player.heading)) {
        player.heading = snapshot.player.heading;
      }
      if (finite(snapshot.camera && snapshot.camera.yaw)) {
        game.cameraYaw = snapshot.camera.yaw;
      }
      if (finite(snapshot.camera && snapshot.camera.pitch)) {
        game.cameraPitch = clamp(snapshot.camera.pitch, -1.2, 1.2);
      }
      if (finite(snapshot.environment && snapshot.environment.timeOfDay)) {
        game.timeOfDay = clamp(snapshot.environment.timeOfDay, 0, 24);
      }

      var settings = safeSettings(snapshot.settings);
      game.settings.mouseSens = settings.mouseSens;
      game.settings.fov = settings.fov;
      game.settings.quality = settings.quality;
      game.settings.northUp = settings.northUp;
      if (game.camera) {
        game.camera.fov = settings.fov;
        game.camera.updateProjectionMatrix();
      }
      try {
        window.localStorage.setItem("portsolana.settings", JSON.stringify(settings));
      } catch (_) {}

      dispatch("portsolana:local-restore", { savedAt: snapshot.savedAt || null });
      return { ok: true };
    } catch (error) {
      return { ok: false, message: error.message };
    }
  }

  function restoreLocal() {
    var result = readLocal();
    if (!result.ok || !result.found) return result;
    return applySnapshot(result.snapshot);
  }

  function attach(game) {
    if (attached || !isReady(game)) return;
    attached = true;
    gameRef = game;

    window.PortSolanaBridge = {
      version: "1.0.0",
      storageKey: STORAGE_KEY,
      getStatus: function () {
        return { ready: attached, mapName: gameRef.mapName || "unknown" };
      },
      getSnapshot: readSnapshot,
      saveLocal: saveLocal,
      readLocal: readLocal,
      restoreLocal: restoreLocal,
      applySnapshot: applySnapshot
    };

    dispatch("portsolana:ready", {
      bridgeVersion: "1.0.0",
      mapName: game.mapName || "unknown"
    });

    // Local-only resume: the backend account/save system will replace this
    // as the authoritative source after its authentication and validation work.
    var restored = restoreLocal();
    if (restored && restored.ok && restored.found !== false) {
      dispatch("portsolana:resume-available", { restored: true });
    }

    console.info("[PORT SOLANA bridge] Ready. Original engine remains in control.");
  }

  function poll() {
    if (attached) return;
    var game = getGame();
    if (isReady(game)) {
      attach(game);
      if (pollId !== null) window.clearInterval(pollId);
      pollId = null;
      return;
    }

    if (Date.now() - startedAt > MAX_WAIT_MS) {
      if (pollId !== null) window.clearInterval(pollId);
      pollId = null;
      console.warn("[PORT SOLANA bridge] Timed out waiting for the original game.");
      dispatch("portsolana:bridge-timeout");
    }
  }

  window.PortSolanaBridge = {
    version: "1.0.0",
    getStatus: function () { return { ready: attached }; },
    saveLocal: saveLocal,
    readLocal: readLocal,
    restoreLocal: restoreLocal
  };

  window.addEventListener("pagehide", function () {
    if (attached) saveLocal();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden" && attached) saveLocal();
  });

  poll();
  if (!attached) {
    pollId = window.setInterval(poll, ATTACH_INTERVAL_MS);
  }
})();
