import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const required = [
  "apps-script/Code.gs",
  "apps-script/Index.html",
  "apps-script/appsscript.json",
  "assets/city/models/kenney_plant_bushLarge/plant_bushLarge.glb"
];
function fail(message) { console.error("FAIL:", message); process.exitCode = 1; }
function syntax(label, source) {
  const result = spawnSync(process.execPath, ["--check"], { input: source, encoding: "utf8" });
  if (result.status !== 0) fail("JavaScript syntax failed: " + label + "\n" + result.stderr);
  else console.log("OK syntax:", label);
}
for (const file of required) {
  try { await stat(path.join(root, file)); console.log("OK required:", file); }
  catch { fail("Missing required file: " + file); }
}

const code = await readFile(path.join(root, "apps-script/Code.gs"), "utf8");
syntax("Apps Script Code.gs", code);
for (const fn of ["doGet", "apiGetTestAsset", "testDriveAssetAccess", "apiGetDriveAssetInfo"]) {
  if (!code.includes("function " + fn + "(")) fail("Code.gs must expose " + fn + "().");
}
if (/ALLOWED_PARENT_ORIGINS|parentOrigin|github\.io|pages\.github/i.test(code)) {
  fail("Retired external-parent bridge found in active entry point.");
}

const payload = code.match(/data:\s*"([A-Za-z0-9+/=]+)"/);
if (!payload) fail("Apps Script GLB data payload is missing or malformed.");
else {
  const bytes = Buffer.from(payload[1], "base64");
  if (bytes.length !== 6436) fail("GLB payload size mismatch: " + bytes.length);
  if (bytes.subarray(0, 4).toString("ascii") !== "glTF") fail("GLB magic header is invalid.");
  if (bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) fail("GLB version or declared length is invalid.");
  const jsonLength = bytes.readUInt32LE(12);
  if (bytes.readUInt32LE(16) !== 0x4e4f534a) fail("GLB JSON chunk marker is invalid.");
  try {
    const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString("utf8").replace(/\0+$/g, "").trim());
    if (!gltf.meshes?.length || !gltf.accessors?.length) fail("GLB has no mesh geometry.");
    else console.log("OK original GLB:", bytes.length, "bytes");
  } catch (error) { fail("GLB JSON invalid: " + error.message); }
}

const html = await readFile(path.join(root, "apps-script/Index.html"), "utf8");
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
if (!scripts.length) fail("Index.html is missing its local asset test.");
for (let i = 0; i < scripts.length; i++) syntax("Index.html inline script " + (i + 1), scripts[i][1]);
if (/<script[^>]+src=/i.test(html) || /https?:\/\//i.test(html)) {
  fail("Apps Script shell must not load external runtime resources.");
}
for (const fn of ["apiGetTestAsset", "apiGetDriveAssetInfo"]) {
  if (!html.includes(fn)) fail("Index.html missing " + fn + " call.");
}

try {
  const manifest = JSON.parse(await readFile(path.join(root, "apps-script/appsscript.json"), "utf8"));
  if (!manifest.oauthScopes?.includes("https://www.googleapis.com/auth/drive.readonly")) {
    fail("Drive read-only scope missing.");
  } else console.log("OK Drive read-only scope");
} catch (error) { fail("Invalid appsscript.json: " + error.message); }

if (process.exitCode) console.error("Apps Script Drive-probe validation FAILED.");
else console.log("Apps Script Drive-probe validation PASSED (static only; deployment/browser execution remain separate tests).");
