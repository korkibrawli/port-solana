import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../integration/bridge.js", import.meta.url), "utf8");
const store = new Map();
const events = [];
const listeners = {};
const game = {
  mapName: "miami",
  player: {
    position: { x: 10, y: 2, z: -4, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    heading: 1.2,
    state: { inVehicle: false },
    body: { setTranslation(value) { this.translation = value; } }
  },
  cameraYaw: 2.3,
  cameraPitch: 0.3,
  timeOfDay: 18.5,
  settings: { mouseSens: 1, fov: 62, quality: "high", northUp: false },
  camera: { updateProjectionMatrix() {} },
  city: {},
  vehicles: {},
  peds: {},
  gameplay: {},
  hud: {},
  post: {}
};
const windowMock = {
  game,
  localStorage: {
    getItem(key) { return store.has(key) ? store.get(key) : null; },
    setItem(key, value) { store.set(key, String(value)); }
  },
  addEventListener(name, callback) { listeners[name] = callback; },
  dispatchEvent(event) { events.push(event); },
  setInterval() { return 7; },
  clearInterval() {}
};
class CustomEventMock {
  constructor(name, options = {}) { this.type = name; this.detail = options.detail || {}; }
}
const documentMock = {
  visibilityState: "visible",
  addEventListener(name, callback) { listeners["document:" + name] = callback; }
};
const context = {
  window: windowMock,
  document: documentMock,
  CustomEvent: CustomEventMock,
  Date,
  Math,
  Number,
  JSON,
  console: { info() {}, warn() {}, error() {} }
};
vm.runInNewContext(source, context, { filename: "integration/bridge.js" });

assert.equal(windowMock.PortSolanaBridge.getStatus().ready, true);
const saved = windowMock.PortSolanaBridge.saveLocal();
assert.equal(saved.ok, true);
assert.equal(windowMock.PortSolanaBridge.readLocal().found, true);

game.player.position.set(100, 5, 100);
game.cameraYaw = -1;
const restored = windowMock.PortSolanaBridge.restoreLocal();
assert.equal(restored.ok, true);
assert.equal(game.player.position.x, 10);
assert.equal(game.player.position.y, 2);
assert.equal(game.player.position.z, -4);
assert.equal(game.cameraYaw, 2.3);
assert.equal(game.player.body.translation.y, 2.87);

// The bridge intentionally does not persist trusted currency or combat state.
const snapshot = windowMock.PortSolanaBridge.readLocal().snapshot;
assert.equal("money" in snapshot.player, false);
assert.equal("weapon" in snapshot.player, false);
assert.equal("health" in snapshot.player, false);

console.log("Integration bridge tests passed.");
