import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(
  new URL("../integration/cloud-client.js", import.meta.url),
  "utf8"
);

const handlers = {};
const sent = [];
const storage = new Map();
let uuid = 0;
let timer = 0;

const frameWindow = {
  postMessage(message, targetOrigin) {
    sent.push({ message, targetOrigin });
  }
};

const iframe = {
  style: {},
  tabIndex: -1,
  src: "",
  contentWindow: frameWindow,
  setAttribute() {}
};

const windowMock = {
  PORT_SOLANA_CONFIG: {
    appsScriptUrl: "https://script.google.com/macros/s/example-deployment/exec"
  },
  location: { origin: "https://korkibrawli.github.io" },
  crypto: { randomUUID() { uuid += 1; return "test-id-" + uuid; } },
  sessionStorage: {
    getItem(key) { return storage.has(key) ? storage.get(key) : null; },
    setItem(key, value) { storage.set(key, String(value)); },
    removeItem(key) { storage.delete(key); }
  },
  addEventListener(name, callback) { handlers[name] = callback; },
  setTimeout() { timer += 1; return timer; },
  clearTimeout() {}
};

const documentMock = {
  body: { appendChild(element) { assert.equal(element, iframe); } },
  createElement(tag) {
    assert.equal(tag, "iframe");
    return iframe;
  }
};

const context = {
  window: windowMock,
  document: documentMock,
  URL,
  Promise,
  Map,
  Date,
  Math,
  String,
  Error
};

vm.runInNewContext(source, context, { filename: "integration/cloud-client.js" });

assert.deepEqual(
  JSON.parse(JSON.stringify(windowMock.PortSolanaCloud.getStatus())),
  { configured: true, connected: false }
);

async function respondToNext(data) {
  await Promise.resolve();
  await Promise.resolve();
  const call = sent.shift();
  assert.ok(call, "Expected a pending postMessage request.");
  handlers.message({
    source: frameWindow,
    origin: "https://script.googleusercontent.com",
    data: {
      channel: "PORT_SOLANA_DATA_BRIDGE_V1",
      type: "response",
      id: call.message.id,
      ok: true,
      data
    }
  });
}

const connectPromise = windowMock.PortSolanaCloud.connect();
const iframeUrl = new URL(iframe.src);
assert.equal(iframeUrl.origin, "https://script.google.com");
assert.equal(
  iframeUrl.searchParams.get("parentOrigin"),
  "https://korkibrawli.github.io"
);

handlers.message({
  source: frameWindow,
  origin: "https://script.googleusercontent.com",
  data: {
    channel: "PORT_SOLANA_DATA_BRIDGE_V1",
    type: "ready",
    version: "1.0.0"
  }
});

const pingPromise = connectPromise;
await respondToNext({ ok: true, service: "PORT SOLANA", version: "1.0.0" });
const ping = await pingPromise;
assert.equal(ping.service, "PORT SOLANA");

const loginPromise = windowMock.PortSolanaCloud.login("Sample_Player", "not-a-real-password");
await respondToNext({
  ok: true,
  sessionToken: "test-session-token-12345678901234567890",
  profile: { username: "Sample_Player" }
});
const login = await loginPromise;
assert.equal(login.ok, true);
assert.equal(
  storage.get("portsolana.session.v1"),
  "test-session-token-12345678901234567890"
);

const profilePromise = windowMock.PortSolanaCloud.getProfile();
await respondToNext({ ok: true, profile: { username: "Sample_Player" } });
assert.equal((await profilePromise).profile.username, "Sample_Player");

let applied = false;
windowMock.PortSolanaBridge = {
  getSnapshot() {
    return { schemaVersion: 1, player: { position: { x: 1, y: 2, z: 3 } } };
  },
  applySnapshot(snapshot) {
    applied = snapshot.schemaVersion === 1;
    return { ok: applied };
  }
};

const savePromise = windowMock.PortSolanaCloud.save();
await respondToNext({ ok: true, revision: 1 });
assert.equal((await savePromise).revision, 1);

const loadPromise = windowMock.PortSolanaCloud.load();
await respondToNext({
  ok: true,
  found: true,
  snapshot: { schemaVersion: 1, player: { position: { x: 4, y: 5, z: 6 } } }
});
assert.equal((await loadPromise).found, true);
assert.equal(applied, true);

const logoutPromise = windowMock.PortSolanaCloud.logout();
await respondToNext({ ok: true });
assert.equal((await logoutPromise).ok, true);
assert.equal(storage.has("portsolana.session.v1"), false);

console.log("Cloud client message protocol tests passed.");
