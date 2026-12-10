/**
 * PORT SOLANA — Apps Script-only web-app entry point and original asset probe.
 * The browser owns all real-time rendering and animation.
 */
const PS_APP = Object.freeze({ NAME: "PORT SOLANA", VERSION: "1.2.0-civilian-open-city" });

function doGet() {
  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle(PS_APP.NAME)
    .addMetaTag("viewport", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no");
}

function apiPing() {
  return { ok: true, app: PS_APP.NAME, version: PS_APP.VERSION, serverTime: new Date().toISOString() };
}


/**
 * Original asset bridge.
 *
 * Browser code only calls this Apps Script endpoint. If an asset is not yet
 * present in the private Drive library, it is copied from the fork's source
 * repository into Drive once. Subsequent requests are served from Drive.
 */
const PS_ORIGINAL_SOURCE = Object.freeze({
  repo: "korkibrawli/port-solana",
  branch: "integration/clean-restart",
  maxAssetBytes: 8 * 1024 * 1024
});

function psNormalizeAssetPath_(input) {
  let path = String(input || "").split("?")[0].split("#")[0].trim();
  try { path = decodeURIComponent(path); } catch (_) {}
  path = path.replace(/^\/+/, "");
  if (path.indexOf("assets/") === 0) path = path.slice(7);
  if (!path || path.length > 300 ||
      !/^[A-Za-z0-9_.\/-]+$/.test(path) ||
      path.split("/").some(function(part) { return !part || part === "." || part === ".."; })) {
    throw new Error("Invalid original asset path.");
  }
  const allowed = /^(city|env|miami|humans|audio|characters)\//.test(path) ||
    /^(index-D9wqGt8m\.js|city-Cwog6g1X\.js|data-BShRbP5B\.js|devProvider-BNdltIcC\.js|elevated-DSxnYlI1\.js|index-CqK05b1a\.css)$/.test(path);
  if (!allowed) throw new Error("Asset path is outside the PORT SOLANA library.");
  if (/^audio\/(?:combat|guns|voices)\//i.test(path) ||
      /^characters\/Soldier\.glb$/i.test(path) ||
      /^humans\/cop\d+_/i.test(path)) {
    throw new Error("This asset category is not available in the civilian city edition.");
  }
  return path;
}

function psAssetMimeType_(path, fallback) {
  const ext = (String(path).split(".").pop() || "").toLowerCase();
  const map = {
    js: "text/javascript; charset=utf-8",
    css: "text/css; charset=utf-8",
    json: "application/json; charset=utf-8",
    glb: "model/gltf-binary",
    gltf: "model/gltf+json",
    bin: "application/octet-stream",
    wasm: "application/wasm",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    ogg: "audio/ogg",
    wav: "audio/wav",
    mp3: "audio/mpeg"
  };
  return map[ext] || fallback || "application/octet-stream";
}

function psFindDriveAssetFile_(root, relativePath) {
  const parts = relativePath.split("/");
  let folder = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const folders = folder.getFoldersByName(parts[i]);
    if (!folders.hasNext()) return null;
    folder = folders.next();
  }
  const files = folder.getFilesByName(parts[parts.length - 1]);
  return files.hasNext() ? files.next() : null;
}

function psGetOrCreateDriveAssetFolder_(root, relativePath) {
  const parts = relativePath.split("/");
  let folder = root;
  for (let i = 0; i < parts.length; i++) {
    const folders = folder.getFoldersByName(parts[i]);
    folder = folders.hasNext() ? folders.next() : folder.createFolder(parts[i]);
  }
  return folder;
}

function psReadAssetIndexMap_(root) {
  const matches = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!matches.hasNext()) return Object.create(null);
  const index = JSON.parse(matches.next().getBlob().getDataAsString("UTF-8"));
  const map = Object.create(null);
  (index.files || []).forEach(function(item) { map[item.path] = item; });
  return map;
}

function psAssetFileIdCacheKey_(path) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(path),
    Utilities.Charset.UTF_8
  );
  return "ps:original-asset-id:" + Utilities.base64EncodeWebSafe(digest).replace(/=+$/g, "").slice(0, 32);
}

function psLoadOriginalAsset_(relativePath) {
  const path = psNormalizeAssetPath_(relativePath);
  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const cache = CacheService.getScriptCache();
  const cacheKey = psAssetFileIdCacheKey_(path);
  const cachedId = cache.get(cacheKey);
  let file = null;

  if (cachedId) {
    try {
      file = DriveApp.getFileById(cachedId);
    } catch (error) {
      cache.remove(cacheKey);
    }
  }

  if (!file) {
    const indexMap = psReadAssetIndexMap_(root);
    const indexed = indexMap[path];
    file = indexed ? DriveApp.getFileById(indexed.id) : psFindDriveAssetFile_(root, path);
  }

  if (!file) {
    const url = "https://raw.githubusercontent.com/" +
      PS_ORIGINAL_SOURCE.repo + "/" + PS_ORIGINAL_SOURCE.branch + "/assets/" +
      path.split("/").map(encodeURIComponent).join("/");
    const response = UrlFetchApp.fetch(url, {
      muteHttpExceptions: true,
      followRedirects: true,
      headers: { "User-Agent": "PORT-SOLANA-Apps-Script-Asset-Mirror" }
    });
    const status = response.getResponseCode();
    if (status !== 200) {
      throw new Error("Original asset is not available in the source library (" + status + "): " + path);
    }
    const bytes = response.getContent();
    if (bytes.length > PS_ORIGINAL_SOURCE.maxAssetBytes) {
      throw new Error("Asset exceeds the 8 MB per-file transfer limit: " + path);
    }
    const fileName = path.split("/").pop();
    const parentPath = path.split("/").slice(0, -1).join("/");
    const parent = parentPath ? psGetOrCreateDriveAssetFolder_(root, parentPath) : root;
    const mimeType = psAssetMimeType_(path, response.getHeaders()["Content-Type"]);
    const blob = Utilities.newBlob(bytes, mimeType, fileName);
    file = parent.createFile(blob);
    cache.put(cacheKey, file.getId(), 21600);
    // The private asset index is rebuilt after lazy imports in bounded batches;
    // direct path lookup still finds this file on subsequent calls.
  }

  cache.put(cacheKey, file.getId(), 21600);
  const blob = file.getBlob();
  const bytes = blob.getBytes();
  if (bytes.length > PS_ORIGINAL_SOURCE.maxAssetBytes) {
    throw new Error("Asset exceeds the 8 MB per-file transfer limit: " + path);
  }
  return {
    ok: true,
    path: path,
    name: file.getName(),
    mimeType: psAssetMimeType_(path, blob.getContentType()),
    byteLength: bytes.length,
    encoding: "base64",
    data: Utilities.base64Encode(bytes)
  };
}

/** Fetch one original asset through Apps Script and private Drive. */
function apiGetOriginalAsset(path) {
  return psLoadOriginalAsset_(path);
}

/**
 * Returns the compiled renderer modules and original stylesheet. The modules
 * are hosted in Drive after their first request; the browser never contacts
 * GitHub directly.
 */
function apiGetOriginalRuntimeModules() {
  const files = [
    { key: "main", path: "index-D9wqGt8m.js" },
    { key: "city", path: "city-Cwog6g1X.js" },
    { key: "data", path: "data-BShRbP5B.js" },
    { key: "devProvider", path: "devProvider-BNdltIcC.js" },
    { key: "elevated", path: "elevated-DSxnYlI1.js" },
    { key: "css", path: "index-CqK05b1a.css" }
  ];
  const output = files.map(function(item) {
    const asset = psLoadOriginalAsset_(item.path);
    return {
      key: item.key,
      path: asset.path,
      mimeType: asset.mimeType,
      byteLength: asset.byteLength,
      encoding: asset.encoding,
      data: asset.data
    };
  });
  return {
    ok: true,
    modules: output,
    totalBytes: output.reduce(function(sum, item) { return sum + item.byteLength; }, 0)
  };
}



/** Batch asset bridge used by the browser's concurrent GLTF/texture requests. */
function apiGetOriginalAssetBatch(paths) {
  if (!Array.isArray(paths) || !paths.length || paths.length > 12) {
    throw new Error("Request between 1 and 12 original asset paths.");
  }
  const seen = Object.create(null);
  const assets = [];
  let totalBytes = 0;
  const maxBatchBytes = 8 * 1024 * 1024;
  paths.forEach(function(path) {
    const normalized = psNormalizeAssetPath_(path);
    if (seen[normalized]) return;
    seen[normalized] = true;
    const asset = psLoadOriginalAsset_(normalized);
    totalBytes += asset.byteLength;
    if (totalBytes > maxBatchBytes) {
      throw new Error("This original asset batch exceeds the 8 MB response limit.");
    }
    assets.push(asset);
  });
  return { ok: true, assets: assets, totalBytes: totalBytes };
}

/**
 * Returns the original civilian pedestrian catalogue. The large GLB files
 * are not sent here; each is requested separately only when the city needs it.
 */
function apiListOriginalHumanAssets() {
  const cache = CacheService.getScriptCache();
  const cacheKey = "ps:original:civilian-humans:v1";
  const cached = cache.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const url = "https://api.github.com/repos/" +
    PS_ORIGINAL_SOURCE.repo + "/git/trees/" + PS_ORIGINAL_SOURCE.branch + "?recursive=1";
  const response = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true,
    followRedirects: true,
    headers: { "User-Agent": "PORT-SOLANA-Apps-Script-Asset-Catalog" }
  });
  if (response.getResponseCode() !== 200) {
    throw new Error("Could not read the original civilian model catalogue.");
  }

  const tree = JSON.parse(response.getContentText("UTF-8")).tree || [];
  const paths = tree.filter(function(item) {
    return item.type === "blob" &&
      /^assets\/humans\/h\d+_[a-z]+_[mf]\.glb$/i.test(item.path);
  }).map(function(item) {
    return item.path.replace(/^assets\/humans\//, "");
  }).sort();
  const result = {
    ok: true,
    count: paths.length,
    models: paths
  };
  cache.put(cacheKey, JSON.stringify(result), 21600);
  return result;
}

/** Run once from the editor to verify the original renderer files can be mirrored into Drive. */
function testOriginalRendererAssetDelivery() {
  const result = apiGetOriginalRuntimeModules();
  const summary = {
    ok: result.ok,
    moduleCount: result.modules.length,
    totalMegabytes: Math.round(result.totalBytes / 1048576 * 100) / 100,
    modules: result.modules.map(function(item) {
      return { key: item.key, path: item.path, kilobytes: Math.round(item.byteLength / 1024 * 10) / 10 };
    })
  };
  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}

/**
 * Returns one original self-contained GLB from the preserved game assets.
 * It is intentionally small so the first RPC test exercises actual binary
 * transport without requiring Drive setup or a large asset transfer.
 */

/**
 * Read-only coverage report for the original source asset tree.
 * It inventories metadata only; it does not download binary files.
 */
function apiGetOriginalAssetInventory() {
  const cache = CacheService.getScriptCache();
  const cacheKey = "ps:original:asset-inventory:v2";
  const cached = cache.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const url = "https://api.github.com/repos/" +
    PS_ORIGINAL_SOURCE.repo + "/git/trees/" + PS_ORIGINAL_SOURCE.branch + "?recursive=1";
  const response = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true,
    followRedirects: true,
    headers: { "User-Agent": "PORT-SOLANA-Apps-Script-Asset-Inventory" }
  });
  if (response.getResponseCode() !== 200) {
    throw new Error("Could not inspect the original asset tree (" + response.getResponseCode() + ").");
  }

  const tree = JSON.parse(response.getContentText("UTF-8")).tree || [];
  const files = tree.filter(function(item) {
    return item.type === "blob" && item.path.indexOf("assets/") === 0;
  });
  const isAvailable = function(path) {
    const knownRoot = /^(assets\/(city|env|miami|humans|audio|characters)\/)/.test(path);
    const runtimeFile = /^assets\/(index-D9wqGt8m\.js|city-Cwog6g1X\.js|data-BShRbP5B\.js|devProvider-BNdltIcC\.js|elevated-DSxnYlI1\.js|index-CqK05b1a\.css)$/.test(path);
    if (!knownRoot && !runtimeFile) return false;
    if (/^assets\/audio\/(combat|guns|voices)\//i.test(path) ||
        /^assets\/humans\/cop\d+_/i.test(path) ||
        path === "assets/characters/Soldier.glb") return false;
    return true;
  };
  const safe = files.filter(function(item) { return isAvailable(item.path); });
  const sumBytes = function(list) {
    return list.reduce(function(total, item) { return total + (item.size || 0); }, 0);
  };
  const countPrefix = function(prefix) {
    return safe.filter(function(item) { return item.path.indexOf(prefix) === 0; });
  };
  const audioCount = function(name) {
    return countPrefix("assets/audio/" + name + "/").length;
  };
  const cityModels = countPrefix("assets/city/models/").filter(function(item) {
    return /\.(glb|gltf)$/i.test(item.path);
  });
  const civilianModels = countPrefix("assets/humans/").filter(function(item) {
    return /^assets\/humans\/h\d+_[a-z]+_[mf]\.glb$/i.test(item.path);
  });
  const originalPlayer = countPrefix("assets/humans/").filter(function(item) {
    return item.path === "assets/humans/player.glb";
  });
  const specialCharacters = countPrefix("assets/characters/").filter(function(item) {
    return /\.(glb|gltf)$/i.test(item.path);
  });
  const audio = {
    ambience: audioCount("ambience"),
    engines: audioCount("engines"),
    footsteps: audioCount("footsteps"),
    vehicles: audioCount("vehicles"),
    venues: audioCount("venues")
  };
  audio.includedTotal = audio.ambience + audio.engines + audio.footsteps +
    audio.vehicles + audio.venues;

  const result = {
    ok: true,
    sourceRepository: PS_ORIGINAL_SOURCE.repo,
    sourceBranch: PS_ORIGINAL_SOURCE.branch,
    sourceAssetFiles: files.length,
    sourceMegabytes: Math.round(sumBytes(files) / 1048576 * 100) / 100,
    availableAssetFiles: safe.length,
    availableMegabytes: Math.round(sumBytes(safe) / 1048576 * 100) / 100,
    groups: {
      cityFiles: countPrefix("assets/city/").length,
      cityModels: cityModels.length,
      environmentFiles: countPrefix("assets/env/").length,
      miamiMapFiles: countPrefix("assets/miami/").length,
      civilianHumanModels: civilianModels.length,
      originalPlayerModel: originalPlayer.length,
      specialCharacterModels: specialCharacters.length,
      humanAtlasAndDecoderFiles: countPrefix("assets/humans/").filter(function(item) {
        return !/\.glb$/i.test(item.path);
      }).length,
      audio: audio,
      runtimeModules: safe.filter(function(item) {
        return /^assets\/(index-D9wqGt8m\.js|city-Cwog6g1X\.js|data-BShRbP5B\.js|devProvider-BNdltIcC\.js|elevated-DSxnYlI1\.js|index-CqK05b1a\.css)$/.test(item.path);
      }).length
    },
    excludedForCivilianEdition: {
      combatAudio: files.filter(function(item) { return /^assets\/audio\/combat\//i.test(item.path); }).length,
      weaponAudio: files.filter(function(item) { return /^assets\/audio\/guns\//i.test(item.path); }).length,
      voiceAudio: files.filter(function(item) { return /^assets\/audio\/voices\//i.test(item.path); }).length,
      uniformedCopModels: files.filter(function(item) { return /^assets\/humans\/cop\d+_/i.test(item.path); }).length,
      soldierCharacterModels: files.filter(function(item) { return item.path === "assets/characters/Soldier.glb"; }).length
    }
  };
  cache.put(cacheKey, JSON.stringify(result), 21600);
  return result;
}

/** Run from the Apps Script editor to check the complete source asset catalogue. */
function testOriginalAssetLibraryCoverage() {
  const result = apiGetOriginalAssetInventory();
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

function apiGetTestAsset() {
  return {
    ok: true,
    name: "plant_bushLarge.glb",
    relativePath: "assets/city/models/kenney_plant_bushLarge/plant_bushLarge.glb",
    mimeType: "model/gltf-binary",
    encoding: "base64",
    byteLength: 6436,
    sha256: "10e1d9fbf29d96d1d1a56fb2ce25ae66537505101759229afe01ae22c6c45e02",
    data: "Z2xURgIAAAAkGQAAuAUAAEpTT057ImV4dGVuc2lvbnNVc2VkIjpbIktIUl9tYXRlcmlhbHNfdW5saXQiXSwiYXNzZXQiOnsiZ2VuZXJhdG9yIjoiVW5pR0xURi0xLjI3IiwidmVyc2lvbiI6IjIuMCJ9LCJidWZmZXJzIjpbeyJieXRlTGVuZ3RoIjo0OTQ0fV0sImJ1ZmZlclZpZXdzIjpbeyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjAsImJ5dGVMZW5ndGgiOjE1ODQsInRhcmdldCI6MzQ5NjJ9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxNTg0LCJieXRlTGVuZ3RoIjoxNTg0LCJ0YXJnZXQiOjM0OTYyfSx7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MzE2OCwiYnl0ZUxlbmd0aCI6MTA1NiwidGFyZ2V0IjozNDk2Mn0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjQyMjQsImJ5dGVMZW5ndGgiOjcyMCwidGFyZ2V0IjozNDk2M31dLCJhY2Nlc3NvcnMiOlt7ImJ1ZmZlclZpZXciOjAsImJ5dGVPZmZzZXQiOjAsInR5cGUiOiJWRUMzIiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjEzMiwibWF4IjpbMC4xODcxNTUsMC4yNDI5MzMwMiwwLjE2Nzg0MzldLCJtaW4iOlstMC4xODcxNTUsLTcuNzAyNjJFLTE4LC0wLjE2Nzg0MzldLCJub3JtYWxpemVkIjpmYWxzZX0seyJidWZmZXJWaWV3IjoxLCJieXRlT2Zmc2V0IjowLCJ0eXBlIjoiVkVDMyIsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50IjoxMzIsIm5vcm1hbGl6ZWQiOmZhbHNlfSx7ImJ1ZmZlclZpZXciOjIsImJ5dGVPZmZzZXQiOjAsInR5cGUiOiJWRUMyIiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjEzMiwibm9ybWFsaXplZCI6ZmFsc2V9LHsiYnVmZmVyVmlldyI6MywiYnl0ZU9mZnNldCI6MCwidHlwZSI6IlNDQUxBUiIsImNvbXBvbmVudFR5cGUiOjUxMjUsImNvdW50IjoxODAsIm5vcm1hbGl6ZWQiOmZhbHNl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"
  };
}


/**
 * Reads metadata for the user's private Drive asset package.
 * The Apps Script web app executes as its owner, so the file stays private.
 * This first call confirms access only; it does not download or expose ZIP data.
 */
const PS_ASSET_PACKAGE_FILE_ID = "1gpsEThqT6o9acDVZMqWVL6cZSWh5b4l0";

function testDriveAssetAccess() {
  const file = DriveApp.getFileById(PS_ASSET_PACKAGE_FILE_ID);
  const mimeType = file.getMimeType();
  if (mimeType === "application/vnd.google-apps.folder") {
    throw new Error("The supplied Drive link points to a folder. Please provide the ZIP file link instead.");
  }
  return {
    ok: true,
    name: file.getName(),
    mimeType: mimeType,
    sizeBytes: file.getSize(),
    lastUpdated: file.getLastUpdated().toISOString()
  };
}

/** Client-safe metadata check; never returns the file ID or file contents. */
function apiGetDriveAssetInfo() {
  try {
    return testDriveAssetAccess();
  } catch (error) {
    return {
      ok: false,
      error: String(error && error.message ? error.message : error).slice(0, 240)
    };
  }
}


/**
 * First-pass archive inventory. Does not send archive contents to the browser.
 * Creates/updates a compact JSON index file in the script owner's Drive.
 */
function inspectDriveAssetArchive() {
  const zipFile = DriveApp.getFileById(PS_ASSET_PACKAGE_FILE_ID);
  const zipBlob = zipFile.getBlob();
  const entries = Utilities.unzip(zipBlob);
  const extensions = {};
  const categories = {};
  const paths = [];
  let totalBytes = 0;

  entries.forEach(function(entry) {
    const path = entry.getName();
    const size = entry.getBytes().length;
    totalBytes += size;

    const dot = path.lastIndexOf(".");
    const ext = dot >= 0 ? path.substring(dot + 1).toLowerCase() : "(no extension)";
    extensions[ext] = (extensions[ext] || 0) + 1;

    const top = path.split("/")[0] || "(root)";
    categories[top] = (categories[top] || 0) + 1;

    paths.push({ path: path, bytes: size, extension: ext });
  });

  paths.sort(function(a, b) { return a.path.localeCompare(b.path); });

  const report = {
    generatedAt: new Date().toISOString(),
    archiveName: zipFile.getName(),
    archiveBytes: zipFile.getSize(),
    fileCount: paths.length,
    totalUncompressedBytes: totalBytes,
    extensions: extensions,
    topLevelFolders: categories,
    files: paths
  };

  const properties = PropertiesService.getScriptProperties();
  const oldId = properties.getProperty("PS_ASSET_INDEX_FILE_ID");
  let indexFile;
  if (oldId) {
    try {
      indexFile = DriveApp.getFileById(oldId);
      indexFile.setContent(JSON.stringify(report, null, 2));
    } catch (e) {
      indexFile = null;
    }
  }
  if (!indexFile) {
    indexFile = DriveApp.createFile(
      "PORT_SOLANA_ASSET_INDEX.json",
      JSON.stringify(report, null, 2),
      MimeType.PLAIN_TEXT
    );
    properties.setProperty("PS_ASSET_INDEX_FILE_ID", indexFile.getId());
  }

  const summary = {
    ok: true,
    archiveName: zipFile.getName(),
    fileCount: paths.length,
    totalUncompressedBytes: totalBytes,
    extensions: extensions,
    topLevelFolders: categories,
    indexFileName: indexFile.getName(),
    indexFileUrl: indexFile.getUrl()
  };
  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}


/**
 * Inspects the already-extracted Drive folder. It lists metadata only:
 * no ZIP extraction and no downloading of model/texture contents.
 */
const PS_EXTRACTED_ASSET_FOLDER_ID = "1-aB_KtjVXaKo-rXCrMyioUKZL-re8E8T";

function inspectExtractedAssetFolder() {
  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const countsByExtension = {};
  const bytesByExtension = {};
  const folderCounts = {};
  const examples = [];
  let fileCount = 0;
  let totalBytes = 0;
  const queue = [{ folder: root, relativePath: "" }];
  const started = Date.now();
  const maxFiles = 1500;
  const maxMillis = 240000;

  while (queue.length) {
    if (Date.now() - started > maxMillis) {
      throw new Error("Stopped safely before timeout. Files scanned: " + fileCount + ". We will continue with a paged scan.");
    }

    const current = queue.shift();
    const folders = current.folder.getFolders();
    while (folders.hasNext()) {
      const child = folders.next();
      const childPath = current.relativePath ? current.relativePath + "/" + child.getName() : child.getName();
      queue.push({ folder: child, relativePath: childPath });
      folderCounts[childPath] = (folderCounts[childPath] || 0) + 1;
    }

    const files = current.folder.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      fileCount++;
      if (fileCount > maxFiles) {
        throw new Error("Safety limit reached (" + maxFiles + " files). We will switch to a paged scan.");
      }
      const name = file.getName();
      const dot = name.lastIndexOf(".");
      const ext = dot >= 0 ? name.substring(dot + 1).toLowerCase() : "(no extension)";
      const size = file.getSize();
      totalBytes += size;
      countsByExtension[ext] = (countsByExtension[ext] || 0) + 1;
      bytesByExtension[ext] = (bytesByExtension[ext] || 0) + size;

      if (examples.length < 60 && /\.(glb|gltf|fbx|obj|png|jpe?g|webp|ktx2?|json)$/i.test(name)) {
        examples.push({
          path: current.relativePath ? current.relativePath + "/" + name : name,
          bytes: size,
          mimeType: file.getMimeType()
        });
      }
    }
  }

  const result = {
    ok: true,
    rootFolder: root.getName(),
    fileCount: fileCount,
    totalBytes: totalBytes,
    totalMegabytes: Math.round(totalBytes / 1048576 * 100) / 100,
    folderPaths: Object.keys(folderCounts).sort(),
    countsByExtension: countsByExtension,
    bytesByExtension: bytesByExtension,
    representativeFiles: examples
  };
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}


/**
 * Builds a complete, compact asset manifest inside the extracted Drive folder.
 * Stores metadata only; it does not download or transmit asset binary contents.
 */
function buildExtractedAssetIndex() {
  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const outputName = "PORT_SOLANA_ASSET_INDEX.json";
  const records = [];
  const queue = [{ folder: root, path: "" }];
  const started = Date.now();
  const maxFiles = 1400;
  const maxMillis = 240000;

  while (queue.length) {
    if (Date.now() - started > maxMillis) {
      throw new Error("Safe time limit reached after " + records.length + " files. No partial index was saved.");
    }

    const current = queue.shift();
    const folders = current.folder.getFolders();
    while (folders.hasNext()) {
      const folder = folders.next();
      const childPath = current.path ? current.path + "/" + folder.getName() : folder.getName();
      queue.push({ folder: folder, path: childPath });
    }

    const files = current.folder.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      if (file.getName() === outputName) continue;
      records.push({
        path: current.path ? current.path + "/" + file.getName() : file.getName(),
        id: file.getId(),
        name: file.getName(),
        bytes: file.getSize(),
        mimeType: file.getMimeType()
      });
      if (records.length > maxFiles) {
        throw new Error("Safety file limit reached (" + maxFiles + "). No partial index was saved.");
      }
    }
  }

  records.sort(function(a, b) { return a.path.localeCompare(b.path); });
  const manifest = {
    app: "PORT SOLANA",
    generatedAt: new Date().toISOString(),
    rootFolder: root.getName(),
    fileCount: records.length,
    totalBytes: records.reduce(function(sum, item) { return sum + item.bytes; }, 0),
    files: records
  };
  const json = JSON.stringify(manifest);
  const existing = root.getFilesByName(outputName);
  let output;
  if (existing.hasNext()) {
    output = existing.next();
    output.setContent(json);
  } else {
    output = root.createFile(outputName, json, MimeType.PLAIN_TEXT);
  }

  const result = {
    ok: true,
    fileCount: manifest.fileCount,
    totalMegabytes: Math.round(manifest.totalBytes / 1048576 * 100) / 100,
    manifestName: outputName,
    manifestUrl: output.getUrl()
  };
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}


/**
 * Prints a compact summary of the generated asset index.
 * Reads only the JSON manifest; never opens the binary asset files.
 */
function summarizeExtractedAssetIndex() {
  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const matches = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!matches.hasNext()) {
    throw new Error("Asset index not found. Run buildExtractedAssetIndex first.");
  }

  const manifestFile = matches.next();
  const manifest = JSON.parse(manifestFile.getBlob().getDataAsString());
  const byExtension = {};
  const models = [];
  const textures = [];
  let modelBytes = 0;
  let textureBytes = 0;

  manifest.files.forEach(function(item) {
    const match = item.name.match(/\.([^.]+)$/);
    const ext = match ? match[1].toLowerCase() : "(no extension)";
    byExtension[ext] = (byExtension[ext] || 0) + 1;

    if (/^(glb|gltf|fbx|obj)$/i.test(ext)) {
      modelBytes += item.bytes;
      models.push({ path: item.path, bytes: item.bytes, id: item.id, mimeType: item.mimeType });
    }
    if (/^(png|jpe?g|webp|ktx2?|dds|tga)$/i.test(ext)) {
      textureBytes += item.bytes;
      textures.push({ path: item.path, bytes: item.bytes });
    }
  });

  models.sort(function(a, b) { return b.bytes - a.bytes; });
  textures.sort(function(a, b) { return b.bytes - a.bytes; });

  const summary = {
    ok: true,
    rootFolder: manifest.rootFolder,
    totalFiles: manifest.fileCount,
    totalMegabytes: Math.round(manifest.totalBytes / 1048576 * 100) / 100,
    extensionCounts: byExtension,
    modelCount: models.length,
    modelMegabytes: Math.round(modelBytes / 1048576 * 100) / 100,
    textureCount: textures.length,
    textureMegabytes: Math.round(textureBytes / 1048576 * 100) / 100,
    largestModels: models.slice(0, 20),
    largestTextures: textures.slice(0, 10)
  };

  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}


/** Resolve a glTF URI against the model's folder without using external services. */
function resolveAssetPath_(modelPath, uri) {
  if (!uri || /^data:/i.test(uri) || /^[a-z]+:\/\//i.test(uri)) return null;
  let clean = String(uri).split("#")[0].split("?")[0];
  try { clean = decodeURIComponent(clean); } catch (e) {}
  const base = modelPath.split("/");
  base.pop();
  const parts = clean.charAt(0) === "/" ? [] : base;
  clean.replace(/^\//, "").split("/").forEach(function(part) {
    if (!part || part === ".") return;
    if (part === "..") parts.pop();
    else parts.push(part);
  });
  return parts.join("/");
}

/**
 * Audits model dependencies and samples the Miami tile JSON schema.
 * Reads only small JSON model descriptions and a handful of map tiles;
 * it does not load texture or geometry binary data into the browser.
 */
function auditOriginalMapAssets() {
  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const manifestFiles = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!manifestFiles.hasNext()) throw new Error("Asset index not found. Build it first.");
  const manifest = JSON.parse(manifestFiles.next().getBlob().getDataAsString("UTF-8"));
  const byPath = {};
  manifest.files.forEach(function(item) { byPath[item.path] = item; });

  const gltfs = manifest.files.filter(function(item) { return /\.gltf$/i.test(item.path); });
  const gltfReport = [];
  const missing = [];
  let embeddedUriCount = 0;

  gltfs.forEach(function(item) {
    const file = DriveApp.getFileById(item.id);
    const doc = JSON.parse(file.getBlob().getDataAsString("UTF-8"));
    const refs = [];
    (doc.buffers || []).forEach(function(entry) {
      if (entry.uri) refs.push({ kind: "buffer", uri: entry.uri });
    });
    (doc.images || []).forEach(function(entry) {
      if (entry.uri) refs.push({ kind: "image", uri: entry.uri });
    });

    const dependencies = refs.map(function(ref) {
      if (/^data:/i.test(ref.uri)) {
        embeddedUriCount++;
        return { kind: ref.kind, source: "embedded data URI", found: true };
      }
      const resolved = resolveAssetPath_(item.path, ref.uri);
      if (!resolved) {
        return { kind: ref.kind, source: "external URI", found: false, uri: ref.uri };
      }
      const match = byPath[resolved];
      if (!match) missing.push({ model: item.path, dependency: resolved });
      return {
        kind: ref.kind,
        path: resolved,
        found: !!match,
        bytes: match ? match.bytes : null,
        mimeType: match ? match.mimeType : null
      };
    });

    gltfReport.push({
      path: item.path,
      bytes: item.bytes,
      nodes: (doc.nodes || []).length,
      meshes: (doc.meshes || []).length,
      materials: (doc.materials || []).length,
      dependencies: dependencies
    });
  });

  const tileFiles = manifest.files.filter(function(item) {
    return /^miami\/tiles\/.*\.json$/i.test(item.path);
  });
  const tileSamples = tileFiles.slice(0, 8).map(function(item) {
    const doc = JSON.parse(DriveApp.getFileById(item.id).getBlob().getDataAsString("UTF-8"));
    const keys = Object.keys(doc || {});
    const types = {};
    keys.forEach(function(key) {
      const value = doc[key];
      types[key] = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    });
    return { path: item.path, bytes: item.bytes, keys: keys, valueTypes: types };
  });

  const report = {
    ok: true,
    totalIndexedFiles: manifest.fileCount,
    gltfFilesAudited: gltfReport.length,
    glbFiles: manifest.files.filter(function(item) { return /\.glb$/i.test(item.path); }).length,
    miamiTileJsonFiles: tileFiles.length,
    embeddedDataUris: embeddedUriCount,
    missingDependencies: missing,
    gltfModels: gltfReport,
    miamiTileSamples: tileSamples
  };
  Logger.log(JSON.stringify(report, null, 2));
  return report;
}


/** Return a compact description of a JSON value without dumping full tile data. */
function describeJsonShape_(value, depth) {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    const result = { type: "array", length: value.length };
    if (value.length && depth < 3) result.sample = describeJsonShape_(value[0], depth + 1);
    return result;
  }
  if (typeof value === "object") {
    const result = { type: "object", keys: Object.keys(value).slice(0, 30) };
    if (depth < 3) {
      result.fields = {};
      Object.keys(value).slice(0, 20).forEach(function(key) {
        result.fields[key] = describeJsonShape_(value[key], depth + 1);
      });
    }
    return result;
  }
  if (typeof value === "string") {
    return { type: "string", sample: value.length > 90 ? value.substring(0, 90) + "…" : value };
  }
  return { type: typeof value, sample: value };
}

/**
 * Samples Miami tile JSON files and prints their structure only.
 * This avoids the large log produced by the full model dependency audit.
 */
function summarizeMiamiTileSchema() {
  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const indexFiles = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!indexFiles.hasNext()) throw new Error("Asset index not found. Build it first.");

  const manifest = JSON.parse(indexFiles.next().getBlob().getDataAsString("UTF-8"));
  const tiles = manifest.files.filter(function(item) {
    return /^miami\/tiles\/.*\.json$/i.test(item.path);
  }).sort(function(a, b) { return a.path.localeCompare(b.path); });

  if (!tiles.length) throw new Error("No Miami tile JSON files were found in the asset index.");

  const wanted = [0, Math.floor((tiles.length - 1) / 3), Math.floor((tiles.length - 1) * 2 / 3), tiles.length - 1];
  const seen = {};
  const samples = [];

  wanted.forEach(function(index) {
    const item = tiles[index];
    if (!item || seen[item.id]) return;
    seen[item.id] = true;
    const data = JSON.parse(DriveApp.getFileById(item.id).getBlob().getDataAsString("UTF-8"));
    samples.push({
      path: item.path,
      bytes: item.bytes,
      shape: describeJsonShape_(data, 0)
    });
  });

  const result = {
    ok: true,
    tileCount: tiles.length,
    sampleCount: samples.length,
    samples: samples
  };
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}


/** Compact recursive preview of JSON values for map-format inspection. */
function compactMapValue_(value, depth) {
  if (value === null) return null;
  if (Array.isArray(value)) {
    if (value.length && typeof value[0] === "number") {
      return { type: "number[]", length: value.length, firstValues: value.slice(0, 36) };
    }
    return {
      type: "array",
      length: value.length,
      samples: value.slice(0, 2).map(function(item) {
        return depth < 2 ? compactMapValue_(item, depth + 1) : item;
      })
    };
  }
  if (typeof value === "object") {
    const result = {};
    Object.keys(value).slice(0, 18).forEach(function(key) {
      result[key] = depth < 2 ? compactMapValue_(value[key], depth + 1) : value[key];
    });
    return result;
  }
  if (typeof value === "string" && value.length > 80) return value.substring(0, 80) + "…";
  return value;
}

/**
 * Inspects a few geographically central Miami tiles and exposes small samples
 * of the actual coordinate arrays and feature records, not the whole map.
 */
function inspectMiamiTileGeometry() {
  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const indexFiles = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!indexFiles.hasNext()) throw new Error("Asset index not found. Build it first.");
  const manifest = JSON.parse(indexFiles.next().getBlob().getDataAsString("UTF-8"));

  const tiles = manifest.files.filter(function(item) {
    return /^miami\/tiles\/-?\d+_-?\d+\.json$/i.test(item.path);
  });
  if (!tiles.length) throw new Error("No coordinate-named Miami tile JSON files found.");

  const coords = tiles.map(function(item) {
    const match = item.path.match(/\/(-?\d+)_(-?\d+)\.json$/);
    return { item: item, i: Number(match[1]), j: Number(match[2]) };
  });
  const minI = Math.min.apply(null, coords.map(function(c) { return c.i; }));
  const maxI = Math.max.apply(null, coords.map(function(c) { return c.i; }));
  const minJ = Math.min.apply(null, coords.map(function(c) { return c.j; }));
  const maxJ = Math.max.apply(null, coords.map(function(c) { return c.j; }));
  const centerI = (minI + maxI) / 2;
  const centerJ = (minJ + maxJ) / 2;

  coords.sort(function(a, b) {
    const da = Math.pow(a.i - centerI, 2) + Math.pow(a.j - centerJ, 2);
    const db = Math.pow(b.i - centerI, 2) + Math.pow(b.j - centerJ, 2);
    return da - db;
  });

  const samples = coords.slice(0, 3).map(function(entry) {
    const tile = JSON.parse(DriveApp.getFileById(entry.item.id).getBlob().getDataAsString("UTF-8"));
    const fields = {};
    Object.keys(tile).forEach(function(key) {
      const value = tile[key];
      fields[key] = {
        type: Array.isArray(value) ? "array" : typeof value,
        length: Array.isArray(value) ? value.length : undefined,
        sample: compactMapValue_(value, 0)
      };
    });
    return {
      path: entry.item.path,
      bytes: entry.item.bytes,
      coordinate: { i: entry.i, j: entry.j },
      origin: { x0: tile.x0, z0: tile.z0 },
      fields: fields
    };
  });

  const result = {
    ok: true,
    tileCount: tiles.length,
    coordinateBounds: { minI: minI, maxI: maxI, minJ: minJ, maxJ: maxJ },
    approximateCenter: { i: centerI, j: centerJ },
    samples: samples
  };
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}


/**
 * Confirms the Miami loader's supporting data files and summarizes the map manifest.
 * Metadata and the small manifest are read; large road graph/grid data is not loaded.
 */
function inspectMiamiCoreAssets() {
  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const indexFiles = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!indexFiles.hasNext()) throw new Error("Asset index not found. Build it first.");
  const manifestIndex = JSON.parse(indexFiles.next().getBlob().getDataAsString("UTF-8"));
  const byPath = {};
  manifestIndex.files.forEach(function(item) { byPath[item.path] = item; });

  const requiredPaths = [
    "miami/manifest.json",
    "miami/roadgraph.json",
    "miami/peds.json",
    "miami/spots.json",
    "miami/map.json",
    "miami/names.json",
    "miami/grid.bin"
  ];
  const optionalPaths = ["miami/tiles.bundle.json"];

  const coreFiles = requiredPaths.map(function(path) {
    const item = byPath[path];
    return {
      path: path,
      found: !!item,
      bytes: item ? item.bytes : null,
      mimeType: item ? item.mimeType : null,
      fileId: item ? item.id : null
    };
  });

  const manifestItem = byPath["miami/manifest.json"];
  if (!manifestItem) throw new Error("miami/manifest.json is missing from the extracted Drive folder.");
  const mapManifest = JSON.parse(DriveApp.getFileById(manifestItem.id).getBlob().getDataAsString("UTF-8"));

  const result = {
    ok: true,
    coreFilesFound: coreFiles.filter(function(item) { return item.found; }).length,
    coreFilesExpected: coreFiles.length,
    missingCoreFiles: coreFiles.filter(function(item) { return !item.found; }).map(function(item) { return item.path; }),
    coreFiles: coreFiles,
    optionalFiles: optionalPaths.map(function(path) {
      const item = byPath[path];
      return { path: path, found: !!item, bytes: item ? item.bytes : null, fileId: item ? item.id : null };
    }),
    map: {
      source: mapManifest.source,
      attribution: mapManifest.attribution,
      bounds: mapManifest.bounds,
      tileSize: mapManifest.tileSize,
      tileRange: mapManifest.tileRange,
      tileCount: (mapManifest.tiles || []).length,
      playerSpawn: mapManifest.playerSpawn,
      playerSpawnHeading: mapManifest.playerSpawnHeading,
      surfaces: mapManifest.surfaces,
      zones: mapManifest.zones,
      districts: mapManifest.districts,
      props: mapManifest.props,
      stats: mapManifest.stats,
      dataFiles: mapManifest.files
    }
  };

  Logger.log(JSON.stringify(result, null, 2));
  return result;
}


/**
 * Compact audit of the tile containing the original player spawn.
 * Confirms the geometry categories and coordinate ranges needed for a first map preview.
 */
function inspectMiamiSpawnTile() {
  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const indexFiles = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!indexFiles.hasNext()) throw new Error("Asset index not found. Build it first.");
  const index = JSON.parse(indexFiles.next().getBlob().getDataAsString("UTF-8"));

  const manifestItem = index.files.find(function(item) { return item.path === "miami/manifest.json"; });
  if (!manifestItem) throw new Error("Miami manifest missing from asset index.");
  const mapManifest = JSON.parse(DriveApp.getFileById(manifestItem.id).getBlob().getDataAsString("UTF-8"));

  const size = mapManifest.tileSize || 200;
  const spawn = mapManifest.playerSpawn;
  const tx = Math.floor(spawn.x / size);
  const tz = Math.floor(spawn.z / size);
  const key = tx + "_" + tz;
  const tilePath = "miami/tiles/" + key + ".json";
  const tileItem = index.files.find(function(item) { return item.path === tilePath; });
  if (!tileItem) throw new Error("Spawn tile " + tilePath + " is not in the asset index.");

  const tile = JSON.parse(DriveApp.getFileById(tileItem.id).getBlob().getDataAsString("UTF-8"));
  function pointsBounds(points, bounds) {
    if (!Array.isArray(points)) return;
    for (let n = 0; n + 1 < points.length; n += 2) {
      const x = points[n] / (mapManifest.q || 10);
      const z = points[n + 1] / (mapManifest.q || 10);
      bounds.minX = Math.min(bounds.minX, x);
      bounds.maxX = Math.max(bounds.maxX, x);
      bounds.minZ = Math.min(bounds.minZ, z);
      bounds.maxZ = Math.max(bounds.maxZ, z);
    }
  }
  function scanPolygons(list, pointGetter) {
    const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    (list || []).forEach(function(item) { pointsBounds(pointGetter(item), bounds); });
    if (!isFinite(bounds.minX)) return null;
    return {
      count: list.length,
      bounds: {
        minX: Math.round(bounds.minX * 100) / 100,
        maxX: Math.round(bounds.maxX * 100) / 100,
        minZ: Math.round(bounds.minZ * 100) / 100,
        maxZ: Math.round(bounds.maxZ * 100) / 100
      }
    };
  }

  const buildingTypes = {};
  const buildingStyles = {};
  let minHeight = Infinity;
  let maxHeight = -Infinity;
  (tile.b || []).forEach(function(building) {
    buildingTypes[building.t || "unknown"] = (buildingTypes[building.t || "unknown"] || 0) + 1;
    buildingStyles[building.st || "unknown"] = (buildingStyles[building.st || "unknown"] || 0) + 1;
    const h = Number(building.h) || 0;
    minHeight = Math.min(minHeight, h);
    maxHeight = Math.max(maxHeight, h);
  });

  const summary = {
    ok: true,
    tilePath: tilePath,
    tileBytes: tileItem.bytes,
    tileOrigin: { x0: tile.x0, z0: tile.z0 },
    tileCoordinates: { i: tile.i, j: tile.j },
    playerSpawn: spawn,
    playerSpawnHeading: mapManifest.playerSpawnHeading,
    geometryScale: 1 / (mapManifest.q || 10),
    features: {
      buildings: scanPolygons(tile.b, function(item) { return item.p; }),
      land: scanPolygons(tile.ld, function(item) { return item.p; }),
      sidewalks: scanPolygons(tile.sw, function(item) { return item.p; }),
      landcover: scanPolygons(tile.lu, function(item) { return item.p; }),
      footways: scanPolygons(tile.fw, function(item) { return item.p; }),
      piers: scanPolygons(tile.pr, function(item) { return item.p; }),
      roadEdgeReferences: (tile.r || []).length,
      touchingRoadEdgeReferences: (tile.rt || []).length,
      props: (tile.pp || []).length / 3,
      storefrontRefs: (tile.sf || []).length,
      benches: (tile.bn || []).length,
      leanSpots: (tile.ls || []).length
    },
    buildingTypes: buildingTypes,
    buildingStyles: buildingStyles,
    buildingHeightRange: minHeight === Infinity ? null : { min: minHeight, max: maxHeight },
    tileFieldNames: Object.keys(tile)
  };
  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}


/**
 * PORT SOLANA — selectively serves one original Miami tile to the browser.
 * Only the requested tile JSON is read from Drive; the 55 MB asset folder is
 * never scanned or transferred during a page load.
 *
 * tileKey is constrained to an indexed numeric tile path (for example 17_-1).
 * The response preserves original encoded coordinates and q scale.
 */
function apiGetMiamiTilePreview(tileKey) {
  const key = tileKey == null || tileKey === "" ? "17_-1" : String(tileKey);
  const match = key.match(/^(-?\d+)_(-?\d+)$/);
  if (!match) throw new Error("Invalid tile key. Use a coordinate pair such as 17_-1.");

  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const indexFiles = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!indexFiles.hasNext()) throw new Error("Asset index not found. Run buildExtractedAssetIndex first.");
  const index = JSON.parse(indexFiles.next().getBlob().getDataAsString("UTF-8"));
  const tilePath = "miami/tiles/" + key + ".json";
  const tileRecord = index.files.find(function(item) { return item.path === tilePath; });
  if (!tileRecord) throw new Error("Tile is not present in the indexed Miami map: " + key);

  const manifestRecord = index.files.find(function(item) { return item.path === "miami/manifest.json"; });
  if (!manifestRecord) throw new Error("Miami manifest is missing from the asset index.");
  const mapManifest = JSON.parse(DriveApp.getFileById(manifestRecord.id).getBlob().getDataAsString("UTF-8"));
  const tile = JSON.parse(DriveApp.getFileById(tileRecord.id).getBlob().getDataAsString("UTF-8"));

  function selectFields(list, fieldNames) {
    return (Array.isArray(list) ? list : []).map(function(feature) {
      if (!feature || typeof feature !== "object") return null;
      const selected = {};
      fieldNames.forEach(function(name) {
        if (feature[name] !== undefined) selected[name] = feature[name];
      });
      return selected;
    }).filter(function(feature) { return feature !== null; });
  }

  const result = {
    ok: true,
    tile: {
      key: key,
      path: tilePath,
      bytes: tileRecord.bytes,
      i: tile.i,
      j: tile.j,
      x0: tile.x0,
      z0: tile.z0,
      tileSize: mapManifest.tileSize || 200,
      geometryScale: 1 / (mapManifest.q || 10)
    },
    playerSpawn: mapManifest.playerSpawn,
    playerSpawnHeading: mapManifest.playerSpawnHeading,
    features: {
      buildings: selectFields(tile.b, ["p", "id", "h", "t", "st", "zn"]),
      land: selectFields(tile.ld, ["p"]),
      sidewalks: selectFields(tile.sw, ["p"]),
      landcover: selectFields(tile.lu, ["p", "c", "s"]),
      footways: selectFields(tile.fw, ["p", "k", "w"])
    },
    counts: {
      buildings: (tile.b || []).length,
      land: (tile.ld || []).length,
      sidewalks: (tile.sw || []).length,
      landcover: (tile.lu || []).length,
      footways: (tile.fw || []).length
    }
  };
  return result;
}

/** Run from the Apps Script editor to verify the compact tile endpoint. */
function testMiamiTilePreviewPayload() {
  const result = apiGetMiamiTilePreview("17_-1");
  const summary = {
    ok: result.ok,
    tile: result.tile,
    counts: result.counts,
    featureKeys: {
      building: result.features.buildings[0] ? Object.keys(result.features.buildings[0]) : [],
      land: result.features.land[0] ? Object.keys(result.features.land[0]) : [],
      sidewalk: result.features.sidewalks[0] ? Object.keys(result.features.sidewalks[0]) : [],
      landcover: result.features.landcover[0] ? Object.keys(result.features.landcover[0]) : [],
      footway: result.features.footways[0] ? Object.keys(result.features.footways[0]) : []
    },
    sampleCoordinates: {
      building: result.features.buildings[0] && result.features.buildings[0].p ? result.features.buildings[0].p.slice(0, 12) : [],
      land: result.features.land[0] && result.features.land[0].p ? result.features.land[0].p.slice(0, 12) : [],
      footway: result.features.footways[0] && result.features.footways[0].p ? result.features.footways[0].p.slice(0, 12) : []
    },
    responseCharacters: JSON.stringify(result).length
  };
  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}


/**
 * PORT SOLANA — 3D world chunk payload.
 * Resolves the original tile's road-edge references against roadgraph.json.
 * Returns only edges referenced by the requested tile; never sends the full
 * 1 MB road graph to the browser.
 */
function apiGetMiamiWorldTile(tileKey) {
  const key = tileKey == null || tileKey === "" ? "17_-1" : String(tileKey);
  const tileParts = key.split("_");
  const isTileCoordinate = tileParts.length === 2 &&
    /^[0-9-]+$/.test(tileParts[0]) &&
    /^[0-9-]+$/.test(tileParts[1]) &&
    tileParts[0] !== "-" &&
    tileParts[1] !== "-" &&
    Number.isInteger(Number(tileParts[0])) &&
    Number.isInteger(Number(tileParts[1]));
  if (!isTileCoordinate) {
    throw new Error("Invalid tile key. Use a coordinate pair such as 17_-1.");
  }

  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const indexFiles = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!indexFiles.hasNext()) throw new Error("Asset index not found. Run buildExtractedAssetIndex first.");
  const index = JSON.parse(indexFiles.next().getBlob().getDataAsString("UTF-8"));

  function record(path) {
    const found = index.files.find(function(item) { return item.path === path; });
    if (!found) throw new Error("Required original map file is missing: " + path);
    return found;
  }

  const tilePath = "miami/tiles/" + key + ".json";
  const tileRecord = record(tilePath);
  const graphRecord = record("miami/roadgraph.json");
  const manifestRecord = record("miami/manifest.json");

  const tile = JSON.parse(DriveApp.getFileById(tileRecord.id).getBlob().getDataAsString("UTF-8"));
  const graph = JSON.parse(DriveApp.getFileById(graphRecord.id).getBlob().getDataAsString("UTF-8"));
  const manifest = JSON.parse(DriveApp.getFileById(manifestRecord.id).getBlob().getDataAsString("UTF-8"));
  const scale = 1 / (manifest.q || 10);
  const heightScale = 1 / (graph.yq || 100);
  const edgeIds = Array.from(new Set([].concat(tile.r || [], tile.rt || [])));
  const roads = [];

  edgeIds.forEach(function(id) {
    const edge = graph.edges && graph.edges[id];
    if (!edge || !Array.isArray(edge.p) || edge.p.length < 4) return;
    const points = [];
    const elevations = Array.isArray(edge.y) ? edge.y : null;
    for (let i = 0, p = 0; i + 1 < edge.p.length; i += 2, p++) {
      points.push([
        edge.p[i] * scale,
        edge.p[i + 1] * scale,
        elevations && elevations[p] !== undefined ? elevations[p] * heightScale : 0
      ]);
    }
    roads.push({
      id: id,
      points: points,
      width: Math.max(1.5, Number(edge.w) || 5),
      kind: graph.kinds && graph.kinds[edge.k] ? graph.kinds[edge.k] : "road",
      name: edge.n >= 0 && graph.names ? (graph.names[edge.n] || "") : "",
      lanesForward: Number(edge.lf) || 0,
      lanesBackward: Number(edge.lb) || 0,
      oneWay: !!edge.o,
      bridge: !!edge.br,
      layer: Number(edge.l) || 0,
      sidewalk: Number(edge.sw) || 0
    });
  });

  function selectPolygons(list, fields) {
    return (Array.isArray(list) ? list : []).map(function(item) {
      const out = {};
      fields.forEach(function(field) {
        if (item && item[field] !== undefined) out[field] = item[field];
      });
      return out;
    });
  }

  const props = [];
  const propNames = manifest.props || [];
  const rawProps = tile.pp || [];
  for (let i = 0; i + 2 < rawProps.length; i += 3) {
    props.push({
      type: propNames[rawProps[i]] || "unknown",
      x: rawProps[i + 1] * scale,
      z: rawProps[i + 2] * scale
    });
  }

  return {
    ok: true,
    tile: {
      key: key,
      path: tilePath,
      bytes: tileRecord.bytes,
      i: tile.i,
      j: tile.j,
      x0: tile.x0,
      z0: tile.z0,
      tileSize: manifest.tileSize || 200,
      geometryScale: scale
    },
    playerSpawn: manifest.playerSpawn,
    playerSpawnHeading: manifest.playerSpawnHeading,
    attribution: manifest.attribution || "© OpenStreetMap contributors (ODbL)",
    features: {
      buildings: selectPolygons(tile.b, ["p", "id", "h", "mh", "t", "st", "zn", "col", "rcol", "rs"]),
      land: selectPolygons(tile.ld, ["p", "ho"]),
      sidewalks: selectPolygons(tile.sw, ["p", "ho"]),
      landcover: selectPolygons(tile.lu, ["p", "ho", "c", "s"]),
      footways: selectPolygons(tile.fw, ["p", "k", "w", "s", "br"]),
      roads: roads,
      props: props
    },
    counts: {
      buildings: (tile.b || []).length,
      land: (tile.ld || []).length,
      sidewalks: (tile.sw || []).length,
      landcover: (tile.lu || []).length,
      footways: (tile.fw || []).length,
      roads: roads.length,
      props: props.length
    }
  };
}

/** Run manually to verify the compact 3D tile response. */
function testMiamiWorldTilePayload() {
  const result = apiGetMiamiWorldTile("17_-1");
  const summary = {
    ok: result.ok,
    tile: result.tile,
    counts: result.counts,
    roadSamples: result.features.roads.slice(0, 3).map(function(road) {
      return {
        id: road.id,
        kind: road.kind,
        width: road.width,
        pointCount: road.points.length,
        firstPoint: road.points[0],
        lastPoint: road.points[road.points.length - 1]
      };
    }),
    responseCharacters: JSON.stringify(result).length,
    attribution: result.attribution
  };
  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}


/**
 * Lists the original GLB models and checks their internal GLB/JSON structure.
 * This is metadata-only: no model bytes are returned to the browser.
 */
function apiGetMiamiModelInventory() {
  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const indexFiles = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!indexFiles.hasNext()) throw new Error("Asset index not found. Build it first.");
  const index = JSON.parse(indexFiles.next().getBlob().getDataAsString("UTF-8"));
  const manifestItem = index.files.find(function(item) { return item.path === "miami/manifest.json"; });
  if (!manifestItem) throw new Error("Miami manifest missing from the asset index.");
  const mapManifest = JSON.parse(DriveApp.getFileById(manifestItem.id).getBlob().getDataAsString("UTF-8"));

  const models = index.files.filter(function(item) {
    return /\.glb$/i.test(item.path);
  }).map(function(item) {
    const bytes = DriveApp.getFileById(item.id).getBlob().getBytes();
    function u32(offset) {
      return ((bytes[offset] & 255) |
        ((bytes[offset + 1] & 255) << 8) |
        ((bytes[offset + 2] & 255) << 16) |
        ((bytes[offset + 3] & 255) << 24)) >>> 0;
    }
    const magic = bytes.length >= 4 ? String.fromCharCode(bytes[0] & 255, bytes[1] & 255, bytes[2] & 255, bytes[3] & 255) : "";
    const version = bytes.length >= 8 ? u32(4) : 0;
    const declaredLength = bytes.length >= 12 ? u32(8) : 0;
    let json = null;
    let jsonError = null;
    if (magic === "glTF" && version === 2 && bytes.length >= 20) {
      const chunkLength = u32(12);
      const chunkType = u32(16);
      if (chunkType === 0x4E4F534A && chunkLength > 0 && chunkLength <= bytes.length - 20) {
        try {
          const jsonText = Utilities.newBlob(bytes.slice(20, 20 + chunkLength)).getDataAsString("UTF-8").replace(/\u0000+$/g, "").trim();
          json = JSON.parse(jsonText);
        } catch (error) {
          jsonError = String(error && error.message ? error.message : error).slice(0, 160);
        }
      } else {
        jsonError = "GLB JSON chunk header is invalid.";
      }
    } else {
      jsonError = "Not a GLB v2 file.";
    }

    const buffers = json && Array.isArray(json.buffers) ? json.buffers : [];
    const images = json && Array.isArray(json.images) ? json.images : [];
    const primitives = json && Array.isArray(json.meshes) ? json.meshes.reduce(function(sum, mesh) {
      return sum + (Array.isArray(mesh.primitives) ? mesh.primitives.length : 0);
    }, 0) : 0;
    return {
      path: item.path,
      name: item.name,
      bytes: item.bytes,
      mimeType: item.mimeType,
      validGlbV2: !jsonError && declaredLength === bytes.length,
      declaredLength: declaredLength,
      meshCount: json && Array.isArray(json.meshes) ? json.meshes.length : 0,
      primitiveCount: primitives,
      nodeCount: json && Array.isArray(json.nodes) ? json.nodes.length : 0,
      materialCount: json && Array.isArray(json.materials) ? json.materials.length : 0,
      imageCount: images.length,
      externalBufferUris: buffers.filter(function(buffer) { return !!buffer.uri; }).map(function(buffer) { return buffer.uri; }),
      externalImageUris: images.filter(function(image) { return !!image.uri; }).map(function(image) { return image.uri; }),
      embeddedImageCount: images.filter(function(image) { return image.bufferView !== undefined; }).length,
      error: jsonError
    };
  });

  models.sort(function(a, b) { return a.path.localeCompare(b.path); });
  return {
    ok: true,
    modelCount: models.length,
    totalModelBytes: models.reduce(function(sum, item) { return sum + item.bytes; }, 0),
    props: mapManifest.props || [],
    models: models
  };
}


/**
 * Sends selected original GLB models and their external image dependencies.
 * Only exact paths from the generated asset index are accepted. The endpoint
 * never exposes Drive IDs and never sends the full asset library by default.
 */
function apiGetMiamiModelAssets(modelPaths) {
  const requested = Array.isArray(modelPaths) ? modelPaths : [modelPaths];
  if (!requested.length || requested.length > 12) {
    throw new Error("Request between 1 and 12 model paths.");
  }

  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const indexFiles = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!indexFiles.hasNext()) throw new Error("Asset index not found. Run buildExtractedAssetIndex first.");
  const index = JSON.parse(indexFiles.next().getBlob().getDataAsString("UTF-8"));
  const byPath = Object.create(null);
  index.files.forEach(function(item) { byPath[item.path] = item; });

  const output = [];
  const includedDependencies = Object.create(null);
  const missingDependencies = [];
  let totalBytes = 0;
  const maxTotalBytes = 5 * 1024 * 1024;
  const seen = Object.create(null);

  function u32(bytes, offset) {
    return ((bytes[offset] & 255) |
      ((bytes[offset + 1] & 255) << 8) |
      ((bytes[offset + 2] & 255) << 16) |
      ((bytes[offset + 3] & 255) << 24)) >>> 0;
  }

  function readGlbJson(bytes) {
    if (bytes.length < 20) return null;
    const magic = String.fromCharCode(bytes[0] & 255, bytes[1] & 255, bytes[2] & 255, bytes[3] & 255);
    if (magic !== "glTF" || u32(bytes, 4) !== 2) return null;
    const chunkLength = u32(bytes, 12);
    const chunkType = u32(bytes, 16);
    if (chunkType !== 0x4E4F534A || chunkLength <= 0 || chunkLength > bytes.length - 20) return null;
    try {
      const jsonText = Utilities.newBlob(bytes.slice(20, 20 + chunkLength))
        .getDataAsString("UTF-8").replace(/\u0000+$/g, "").trim();
      return JSON.parse(jsonText);
    } catch (error) {
      return null;
    }
  }

  function includeFile(record, kind) {
    if (includedDependencies[record.path]) return includedDependencies[record.path];
    if (totalBytes + record.bytes > maxTotalBytes) {
      throw new Error("Selected models and textures exceed the 5 MB response safety limit.");
    }
    const blob = DriveApp.getFileById(record.id).getBlob();
    const bytes = blob.getBytes();
    totalBytes += bytes.length;
    const mimeType = record.mimeType || blob.getContentType() || "application/octet-stream";
    const entry = {
      path: record.path,
      kind: kind,
      mimeType: mimeType,
      byteLength: bytes.length,
      encoding: "base64",
      data: Utilities.base64Encode(bytes)
    };
    includedDependencies[record.path] = entry;
    return entry;
  }

  requested.forEach(function(rawPath) {
    const modelPath = String(rawPath || "");
    if (seen[modelPath]) return;
    seen[modelPath] = true;
    if (!/^city\/models\/[A-Za-z0-9_.\/-]+\.glb$/i.test(modelPath) ||
        modelPath.split("/").some(function(part) { return part === ".."; })) {
      throw new Error("Rejected model path: " + modelPath);
    }

    const modelRecord = byPath[modelPath];
    if (!modelRecord) throw new Error("Model is not in the original asset index: " + modelPath);
    const model = includeFile(modelRecord, "model");
    const modelBytes = Utilities.base64Decode(model.data);
    const document = readGlbJson(modelBytes);
    if (!document) throw new Error("The indexed GLB could not be parsed: " + modelPath);

    const textures = [];
    (document.images || []).forEach(function(image) {
      if (!image.uri || /^data:/i.test(image.uri)) return;
      const dependencyPath = resolveAssetPath_(modelPath, image.uri);
      const dependencyRecord = dependencyPath ? byPath[dependencyPath] : null;
      if (!dependencyRecord) {
        missingDependencies.push({ model: modelPath, uri: image.uri, resolvedPath: dependencyPath });
        return;
      }
      const texture = includeFile(dependencyRecord, "texture");
      if (textures.every(function(existing) { return existing.path !== texture.path; })) {
        textures.push(texture);
      }
    });

    const externalBuffers = (document.buffers || []).filter(function(buffer) {
      return !!buffer.uri && !/^data:/i.test(buffer.uri);
    });
    if (externalBuffers.length) {
      throw new Error("This GLB references an external binary buffer and is not ready for direct loading: " + modelPath);
    }

    output.push({
      path: modelPath,
      name: modelRecord.name,
      mimeType: modelRecord.mimeType || "model/gltf-binary",
      byteLength: model.byteLength,
      encoding: "base64",
      data: model.data,
      textures: textures
    });
  });

  return {
    ok: true,
    modelCount: output.length,
    totalBytes: totalBytes,
    totalMegabytes: Math.round(totalBytes / 1048576 * 1000) / 1000,
    missingDependencies: missingDependencies,
    models: output
  };
}


/**
 * Returns a bounded 3x3 neighborhood of original Miami tiles.
 * The road graph and manifest are read once per request, not once per tile.
 * Coordinates remain in the same original world coordinate system.
 */
function apiGetMiamiWorldWindow(centerKey, radius) {
  const key = String(centerKey || "17_-1");
  const parts = key.split("_");
  if (parts.length !== 2 || !/^-?\d+$/.test(parts[0]) || !/^-?\d+$/.test(parts[1])) {
    throw new Error("Invalid center tile. Use a coordinate pair such as 17_-1.");
  }
  const centerI = Number(parts[0]);
  const centerJ = Number(parts[1]);
  const r = Math.max(0, Math.min(1, Math.floor(Number(radius) || 1)));

  const root = DriveApp.getFolderById(PS_EXTRACTED_ASSET_FOLDER_ID);
  const indexFiles = root.getFilesByName("PORT_SOLANA_ASSET_INDEX.json");
  if (!indexFiles.hasNext()) throw new Error("Asset index not found. Build it first.");
  const index = JSON.parse(indexFiles.next().getBlob().getDataAsString("UTF-8"));
  const byPath = Object.create(null);
  index.files.forEach(function(item) { byPath[item.path] = item; });

  function record(path) {
    const item = byPath[path];
    if (!item) return null;
    return item;
  }
  const manifestRecord = record("miami/manifest.json");
  const graphRecord = record("miami/roadgraph.json");
  const centerRecord = record("miami/tiles/" + key + ".json");
  if (!manifestRecord || !graphRecord || !centerRecord) {
    throw new Error("The requested Miami tile or required map data is missing: " + key);
  }

  const manifest = JSON.parse(DriveApp.getFileById(manifestRecord.id).getBlob().getDataAsString("UTF-8"));
  const graph = JSON.parse(DriveApp.getFileById(graphRecord.id).getBlob().getDataAsString("UTF-8"));
  const centerTile = JSON.parse(DriveApp.getFileById(centerRecord.id).getBlob().getDataAsString("UTF-8"));
  const scale = 1 / (manifest.q || 10);
  const heightScale = 1 / (graph.yq || 100);
  const tileSize = Number(manifest.tileSize) || 200;
  const x0 = Number(centerTile.x0) - r * tileSize;
  const z0 = Number(centerTile.z0) - r * tileSize;

  const features = {
    buildings: [], land: [], sidewalks: [], landcover: [],
    footways: [], roads: [], props: []
  };
  const counts = {
    buildings: 0, land: 0, sidewalks: 0, landcover: 0,
    footways: 0, roads: 0, props: 0, loadedTiles: 0
  };
  const seenRoads = Object.create(null);
  const propNames = manifest.props || [];

  function selectPolygons(list, fields) {
    return (Array.isArray(list) ? list : []).map(function(item) {
      const out = {};
      fields.forEach(function(field) {
        if (item && item[field] !== undefined) out[field] = item[field];
      });
      return out;
    });
  }

  for (let i = centerI - r; i <= centerI + r; i++) {
    for (let j = centerJ - r; j <= centerJ + r; j++) {
      const tileKey = i + "_" + j;
      const tileRecord = record("miami/tiles/" + tileKey + ".json");
      if (!tileRecord) continue;
      const tile = tileKey === key
        ? centerTile
        : JSON.parse(DriveApp.getFileById(tileRecord.id).getBlob().getDataAsString("UTF-8"));
      counts.loadedTiles++;

      const buildings = selectPolygons(tile.b, ["p", "id", "h", "mh", "t", "st", "zn", "col", "rcol", "rs"]);
      const land = selectPolygons(tile.ld, ["p", "ho"]);
      const sidewalks = selectPolygons(tile.sw, ["p", "ho"]);
      const landcover = selectPolygons(tile.lu, ["p", "ho", "c", "s"]);
      const footways = selectPolygons(tile.fw, ["p", "k", "w", "s", "br"]);
      Array.prototype.push.apply(features.buildings, buildings);
      Array.prototype.push.apply(features.land, land);
      Array.prototype.push.apply(features.sidewalks, sidewalks);
      Array.prototype.push.apply(features.landcover, landcover);
      Array.prototype.push.apply(features.footways, footways);
      counts.buildings += buildings.length;
      counts.land += land.length;
      counts.sidewalks += sidewalks.length;
      counts.landcover += landcover.length;
      counts.footways += footways.length;

      const edgeIds = Array.from(new Set([].concat(tile.r || [], tile.rt || [])));
      edgeIds.forEach(function(id) {
        const roadKey = String(id);
        if (seenRoads[roadKey]) return;
        const edge = graph.edges && graph.edges[id];
        if (!edge || !Array.isArray(edge.p) || edge.p.length < 4) return;
        const points = [];
        const elevations = Array.isArray(edge.y) ? edge.y : null;
        for (let p = 0, q = 0; p + 1 < edge.p.length; p += 2, q++) {
          points.push([
            edge.p[p] * scale,
            edge.p[p + 1] * scale,
            elevations && elevations[q] !== undefined ? elevations[q] * heightScale : 0
          ]);
        }
        features.roads.push({
          id: id,
          points: points,
          width: Math.max(1.5, Number(edge.w) || 5),
          kind: graph.kinds && graph.kinds[edge.k] ? graph.kinds[edge.k] : "road",
          name: edge.n >= 0 && graph.names ? (graph.names[edge.n] || "") : "",
          lanesForward: Number(edge.lf) || 0,
          lanesBackward: Number(edge.lb) || 0,
          oneWay: !!edge.o,
          bridge: !!edge.br,
          layer: Number(edge.l) || 0,
          sidewalk: Number(edge.sw) || 0
        });
        seenRoads[roadKey] = true;
      });

      const rawProps = tile.pp || [];
      for (let p = 0; p + 2 < rawProps.length; p += 3) {
        features.props.push({
          type: propNames[rawProps[p]] || "unknown",
          x: rawProps[p + 1] * scale,
          z: rawProps[p + 2] * scale
        });
      }
      counts.props += Math.floor(rawProps.length / 3);
    }
  }
  counts.roads = features.roads.length;

  return {
    ok: true,
    tile: {
      key: key,
      centerKey: key,
      centerI: centerI,
      centerJ: centerJ,
      path: centerRecord.path,
      bytes: centerRecord.bytes,
      x0: x0,
      z0: z0,
      tileSize: tileSize * (r * 2 + 1),
      sourceTileSize: tileSize,
      geometryScale: scale,
      windowRadius: r
    },
    playerSpawn: manifest.playerSpawn,
    playerSpawnHeading: manifest.playerSpawnHeading,
    attribution: manifest.attribution || "© OpenStreetMap contributors (ODbL)",
    features: features,
    counts: counts
  };
}

/** Small bounded smoke test for the 3x3 Miami tile window. */
function testMiamiWorldWindow() {
  const result = apiGetMiamiWorldWindow("17_-1", 1);
  const summary = {
    ok: result.ok,
    center: result.tile.centerKey,
    windowTiles: result.counts.loadedTiles,
    windowSize: result.tile.tileSize,
    counts: result.counts,
    responseCharacters: JSON.stringify(result).length,
    attribution: result.attribution
  };
  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}

/** Small delivery check: one self-contained plant and one palm model. */
function testMiamiModelAssetDelivery() {
  const result = apiGetMiamiModelAssets([
    "city/models/kenney_plant_bushLarge/plant_bushLarge.glb",
    "city/models/kenney_tree_palmDetailedTall/tree_palmDetailedTall.glb"
  ]);
  const summary = {
    ok: result.ok,
    modelCount: result.modelCount,
    totalKilobytes: Math.round(result.totalBytes / 1024 * 10) / 10,
    models: result.models.map(function(model) {
      return {
        path: model.path,
        kilobytes: Math.round(model.byteLength / 1024 * 10) / 10,
        textures: model.textures.map(function(texture) {
          return { path: texture.path, kilobytes: Math.round(texture.byteLength / 1024 * 10) / 10 };
        })
      };
    }),
    missingDependencies: result.missingDependencies
  };
  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}

/** Run from Apps Script to see which original models are ready for direct loading. */
function testMiamiModelInventory() {
  const result = apiGetMiamiModelInventory();
  const summary = {
    ok: result.ok,
    modelCount: result.modelCount,
    totalModelMegabytes: Math.round(result.totalModelBytes / 1048576 * 100) / 100,
    propTypes: result.props,
    models: result.models.map(function(model) {
      return {
        path: model.path,
        megabytes: Math.round(model.bytes / 1048576 * 1000) / 1000,
        validGlbV2: model.validGlbV2,
        meshCount: model.meshCount,
        primitiveCount: model.primitiveCount,
        materialCount: model.materialCount,
        imageCount: model.imageCount,
        externalBufferUris: model.externalBufferUris,
        externalImageUris: model.externalImageUris,
        embeddedImageCount: model.embeddedImageCount,
        error: model.error
      };
    })
  };
  Logger.log(JSON.stringify(summary, null, 2));
  return summary;
}



/* -------------------------------------------------------------------------
 * OPTIONAL PLAYER ACCOUNTS AND PRIVATE CLOUD CAREER SAVES
 * -------------------------------------------------------------------------
 * The game still works as a guest. Accounts use a username and password only;
 * no email address, phone number, birth date, or other profile data is stored.
 */
const PS_ACCOUNT_CONFIG = Object.freeze({
  SESSION_TTL_SECONDS: 21600,
  PASSWORD_HASH_ROUNDS: 700,
  MAX_CAREER_CHARS: 220000
});

const PS_ACCOUNT_SHEETS = Object.freeze({
  Users: ["userId","username","usernameKey","createdAt","passwordSalt","passwordHash","status"],
  CareerSaves: ["userId","username","snapshotJson","updatedAt","revision"],
  Leaderboard: ["userId","username","score","level","xp","deliveries","taxiFares","races","tokens","photos","achievements","updatedAt"]
});

const PS_ACCOUNT_ACHIEVEMENTS = Object.freeze([
  "first_delivery","courier_10","taxi_first","taxi_pro","first_race","race_ace",
  "token_collector","token_master","photo_first","photo_enthusiast","property_owner",
  "property_tycoon","garage_full","engineer","urban_explorer","road_tripper","level_five","level_ten"
]);

function psAccountDatabase_() {
  const properties = PropertiesService.getScriptProperties();
  let id = properties.getProperty("PORT_SOLANA_ACCOUNT_DB_ID");
  if (id) {
    const existing = SpreadsheetApp.openById(id);
    Object.keys(PS_ACCOUNT_SHEETS).forEach(function(name) {
      psAccountEnsureSheet_(existing, name, PS_ACCOUNT_SHEETS[name]);
    });
    return existing;
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    id = properties.getProperty("PORT_SOLANA_ACCOUNT_DB_ID");
    if (!id) {
      const spreadsheet = SpreadsheetApp.create("PORT SOLANA — Accounts and Career Saves");
      id = spreadsheet.getId();
      properties.setProperty("PORT_SOLANA_ACCOUNT_DB_ID", id);
      const first = spreadsheet.getSheets()[0];
      first.setName("Users");
    }
    const spreadsheet = SpreadsheetApp.openById(id);
    Object.keys(PS_ACCOUNT_SHEETS).forEach(function(name) {
      psAccountEnsureSheet_(spreadsheet, name, PS_ACCOUNT_SHEETS[name]);
    });
    return spreadsheet;
  } finally {
    lock.releaseLock();
  }
}

function psAccountEnsureSheet_(spreadsheet, name, headers) {
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) sheet = spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1,1,1,headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1,1,1,headers.length).setFontWeight("bold");
    sheet.autoResizeColumns(1,headers.length);
    return;
  }
  const actual = sheet.getRange(1,1,1,headers.length).getValues()[0];
  if (!headers.every(function(value,index){return String(actual[index]||"")===value;})) {
    throw new Error("The PORT SOLANA account sheet schema is not compatible: "+name);
  }
}

function psAccountSheet_(name) {
  const spreadsheet = psAccountDatabase_();
  const sheet = spreadsheet.getSheetByName(name);
  if (!sheet) throw new Error("Account database sheet is missing: "+name);
  return sheet;
}

function psAccountFindUserByKey_(key) {
  const sheet=psAccountSheet_("Users"),last=sheet.getLastRow();
  if(last<2)return null;
  const rows=sheet.getRange(2,1,last-1,7).getValues();
  for(let i=0;i<rows.length;i++)if(String(rows[i][2])===key)return{row:i+2,values:rows[i]};
  return null;
}

function psAccountFindUserById_(id) {
  const sheet=psAccountSheet_("Users"),last=sheet.getLastRow();
  if(last<2)return null;
  const rows=sheet.getRange(2,1,last-1,7).getValues();
  for(let i=0;i<rows.length;i++)if(String(rows[i][0])===id)return{row:i+2,values:rows[i]};
  return null;
}

function psAccountHashPassword_(password,salt) {
  let digest=Utilities.computeHmacSha256Signature(password,salt,Utilities.Charset.UTF_8);
  let result=Utilities.base64Encode(digest);
  for(let i=1;i<PS_ACCOUNT_CONFIG.PASSWORD_HASH_ROUNDS;i++){
    digest=Utilities.computeHmacSha256Signature(result,salt,Utilities.Charset.UTF_8);
    result=Utilities.base64Encode(digest);
  }
  return result;
}

function psAccountConstantTimeEqual_(a,b) {
  a=String(a||"");b=String(b||"");
  if(a.length!==b.length)return false;
  let mismatch=0;
  for(let i=0;i<a.length;i++)mismatch|=a.charCodeAt(i)^b.charCodeAt(i);
  return mismatch===0;
}

function psAccountRateKey_(usernameKey) {
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,usernameKey,Utilities.Charset.UTF_8);
  return "ps:account:login:"+Utilities.base64EncodeWebSafe(bytes);
}

function psAccountCheckRate_(usernameKey) {
  const count=Number(CacheService.getScriptCache().get(psAccountRateKey_(usernameKey))||0);
  if(count>=8)throw new Error("Too many sign-in attempts. Please wait a few minutes and try again.");
}

function psAccountRecordFailure_(usernameKey) {
  const cache=CacheService.getScriptCache(),key=psAccountRateKey_(usernameKey);
  cache.put(key,String(Number(cache.get(key)||0)+1),300);
}

function psAccountCreateSession_(userId) {
  const token=(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,"");
  CacheService.getScriptCache().put("ps:account:session:"+token,JSON.stringify({
    userId:userId,createdAt:new Date().toISOString()
  }),PS_ACCOUNT_CONFIG.SESSION_TTL_SECONDS);
  return token;
}

function psAccountPublicProfile_(row) {
  return {
    userId:String(row.values[0]),
    username:String(row.values[1]),
    createdAt:String(row.values[3])
  };
}

function psAccountGetSessionUser_(token) {
  token=String(token||"");
  if(!/^[A-Za-z0-9]{50,80}$/.test(token))throw new Error("Your account session expired. Please sign in again.");
  const cache=CacheService.getScriptCache().get("ps:account:session:"+token);
  if(!cache)throw new Error("Your account session expired. Please sign in again.");
  let session;
  try{session=JSON.parse(cache);}catch(error){throw new Error("Your account session is invalid.");}
  const user=psAccountFindUserById_(String(session.userId||""));
  if(!user||String(user.values[6])!=="ACTIVE")throw new Error("This account is not active.");
  return user;
}

function apiAccountRegister(payload) {
  const username=String(payload&&payload.username||"").trim();
  const password=String(payload&&payload.password||"");
  const usernameKey=username.toLowerCase();
  if(!/^[A-Za-z0-9_]{3,18}$/.test(username))throw new Error("Username must be 3–18 characters using letters, numbers or underscores.");
  if(password.length<10||password.length>64)throw new Error("Password must be 10–64 characters.");
  const salt=Utilities.getUuid()+Utilities.getUuid();
  const hash=psAccountHashPassword_(password,salt);
  const userId=Utilities.getUuid();
  const createdAt=new Date().toISOString();
  psAccountDatabase_();
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    if(psAccountFindUserByKey_(usernameKey))throw new Error("That username is already registered.");
    psAccountSheet_("Users").appendRow([userId,username,usernameKey,createdAt,salt,hash,"ACTIVE"]);
  }finally{lock.releaseLock();}
  const user=psAccountFindUserById_(userId);
  return{ok:true,sessionToken:psAccountCreateSession_(userId),profile:psAccountPublicProfile_(user)};
}

function apiAccountLogin(payload) {
  const usernameKey=String(payload&&payload.username||"").trim().toLowerCase();
  const password=String(payload&&payload.password||"");
  if(!/^[a-z0-9_]{3,18}$/.test(usernameKey)||!password)throw new Error("Invalid username or password.");
  psAccountCheckRate_(usernameKey);
  const user=psAccountFindUserByKey_(usernameKey);
  if(!user||String(user.values[6])!=="ACTIVE"){
    psAccountRecordFailure_(usernameKey);
    throw new Error("Invalid username or password.");
  }
  const expected=String(user.values[5]),actual=psAccountHashPassword_(password,String(user.values[4]));
  if(!psAccountConstantTimeEqual_(expected,actual)){
    psAccountRecordFailure_(usernameKey);
    throw new Error("Invalid username or password.");
  }
  CacheService.getScriptCache().remove(psAccountRateKey_(usernameKey));
  return{ok:true,sessionToken:psAccountCreateSession_(String(user.values[0])),profile:psAccountPublicProfile_(user)};
}

function apiAccountProfile(payload) {
  const user=psAccountGetSessionUser_(payload&&payload.sessionToken);
  return{ok:true,profile:psAccountPublicProfile_(user)};
}

function apiAccountLogout(payload) {
  const token=String(payload&&payload.sessionToken||"");
  if(token)CacheService.getScriptCache().remove("ps:account:session:"+token);
  return{ok:true};
}


/** Store a single safe public career summary for the signed-in player. */
function apiAccountSubmitLeaderboard(payload) {
  const user = psAccountGetSessionUser_(payload && payload.sessionToken);
  const userId = String(user.values[0]);
  const username = String(user.values[1]).slice(0, 18);
  const careerSheet = psAccountSheet_("CareerSaves");
  const lastCareerRow = careerSheet.getLastRow();
  if (lastCareerRow < 2) throw new Error("Save your career to the cloud before entering the leaderboard.");

  const careerRows = careerSheet.getRange(2, 1, lastCareerRow - 1, 5).getValues();
  let snapshot = null;
  for (let i = 0; i < careerRows.length; i++) {
    if (String(careerRows[i][0]) === userId) {
      try { snapshot = JSON.parse(String(careerRows[i][2])); }
      catch (error) { throw new Error("Your saved career is damaged."); }
      break;
    }
  }
  if (!snapshot) throw new Error("Save your career to the cloud before entering the leaderboard.");
  const clean = psAccountSanitizeCareer_(snapshot);
  const stats = clean.stats;
  const score = Math.round(
    clean.xp + clean.level * 250 +
    stats.deliveries * 60 + stats.taxiFares * 80 + stats.races * 100 +
    stats.tokens * 15 + stats.photos * 40 +
    clean.properties.length * 150 + clean.achievements.length * 200 +
    Math.floor((stats.walkMeters + stats.driveMeters) / 100)
  );
  const values = [
    userId, username, score, clean.level, clean.xp, stats.deliveries,
    stats.taxiFares, stats.races, stats.tokens, stats.photos,
    clean.achievements.length, new Date().toISOString()
  ];

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = psAccountSheet_("Leaderboard");
    const last = sheet.getLastRow();
    let row = 0;
    if (last >= 2) {
      const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === userId) { row = i + 2; break; }
      }
    }
    if (row) sheet.getRange(row, 1, 1, values.length).setValues([values]);
    else sheet.appendRow(values);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, score: score, level: clean.level, achievements: clean.achievements.length };
}

/** Return a public top-50 civilian career ranking; no email or personal details are exposed. */
function apiAccountGetLeaderboard(payload) {
  psAccountGetSessionUser_(payload && payload.sessionToken);
  const sheet = psAccountSheet_("Leaderboard");
  const last = sheet.getLastRow();
  if (last < 2) return { ok: true, entries: [], currentUserRank: 0 };
  const rows = sheet.getRange(2, 1, last - 1, 12).getValues();
  const entries = rows.map(function(row) {
    return {
      userId: String(row[0]),
      username: String(row[1]).slice(0, 18),
      score: Number(row[2]) || 0,
      level: Number(row[3]) || 1,
      xp: Number(row[4]) || 0,
      deliveries: Number(row[5]) || 0,
      taxiFares: Number(row[6]) || 0,
      races: Number(row[7]) || 0,
      tokens: Number(row[8]) || 0,
      photos: Number(row[9]) || 0,
      achievements: Number(row[10]) || 0,
      updatedAt: String(row[11] || "")
    };
  });
  entries.sort(function(a, b) {
    return b.score - a.score || b.level - a.level || b.xp - a.xp;
  });
  const currentUserId = psAccountGetSessionUser_(payload && payload.sessionToken).values[0];
  const position = entries.findIndex(function(entry) { return entry.userId === String(currentUserId); });
  return {
    ok: true,
    entries: entries.slice(0, 50).map(function(entry, index) {
      return {
        rank: index + 1,
        username: entry.username,
        score: entry.score,
        level: entry.level,
        deliveries: entry.deliveries,
        taxiFares: entry.taxiFares,
        races: entry.races,
        tokens: entry.tokens,
        photos: entry.photos,
        achievements: entry.achievements
      };
    }),
    currentUserRank: position < 0 ? 0 : position + 1
  };
}

function psAccountSanitizeCareer_(input) {
  if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("Career save is missing.");
  function num(value,min,max,fallback){
    const n=Number(value);
    return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;
  }
  const p=input.position||{},v=input.vehicle||{},g=input.garage||{},style=input.playerStyle||{},stats=input.stats||{},cam=input.camera||{},m=input.mission||{};
  const owned=Array.isArray(g.owned)?g.owned.filter(x=>["compact","sport","suv","van"].includes(x)).slice(0,4):["compact"];
  const properties=Array.isArray(input.properties)?input.properties.filter(x=>["palmetto","bayview","harbor","neon"].includes(x)).slice(0,4):[];
  const allowedMissions=["","courier","taxi","race","sightseeing"];
  const targets=Array.isArray(m.targets)?m.targets.slice(0,8).map(point=>({
    x:num(point&&point.x,-20000,20000,0),
    y:num(point&&point.y,-500,10000,0),
    z:num(point&&point.z,-20000,20000,0)
  })):[];
  const clean={
    version:2,
    savedAt:new Date().toISOString(),
    position:{x:num(p.x,-20000,20000,3431.92),y:num(p.y,-500,10000,.15),z:num(p.z,-20000,20000,-111.82)},
    heading:num(input.heading,-100000,100000,0),
    vehicle:{
      x:num(v.x,-20000,20000,3435),y:num(v.y,-500,10000,.15),z:num(v.z,-20000,20000,-105),
      heading:num(v.heading,-100000,100000,0),speed:num(v.speed,-50,100,0),active:!!v.active
    },
    cash:num(input.cash,0,100000000,500),
    xp:num(input.xp,0,100000000,0),
    level:num(input.level,1,100000,1),
    stats:{
      deliveries:num(stats.deliveries,0,10000000,0),
      taxiFares:num(stats.taxiFares,0,10000000,0),
      races:num(stats.races,0,10000000,0),
      tokens:num(stats.tokens,0,10000000,0),
      photos:num(stats.photos,0,10000000,0),
      walkMeters:num(stats.walkMeters,0,1000000000,0),
      driveMeters:num(stats.driveMeters,0,1000000000,0)
    },
    achievements:Array.isArray(input.achievements)?Array.from(new Set(input.achievements.filter(id=>PS_ACCOUNT_ACHIEVEMENTS.includes(id)))).slice(0,PS_ACCOUNT_ACHIEVEMENTS.length):[],
    garage:{
      owned:owned.length?owned:["compact"],
      selected:owned.includes(g.selected)?g.selected:"compact",
      paint:/^#[0-9a-f]{6}$/i.test(g.paint||"")?g.paint:"#087d78",
      engine:num(g.engine,0,3,0),handling:num(g.handling,0,3,0)
    },
    playerStyle:{
      outfit:/^#[0-9a-f]{6}$/i.test(style.outfit||"")?style.outfit:"#2e8b85",
      photoLens:num(style.photoLens,0,2,0),
      avatar:/^h\d+_[a-z]+_[mf]\.glb$/i.test(style.avatar||"")?style.avatar:"h16_casual_m.glb"
    },
    properties:properties,
    mission:{
      kind:allowedMissions.includes(m.kind)?m.kind:"",
      active:!!m.active&&targets.length>0,
      index:num(m.index,0,Math.max(0,targets.length-1),0),
      targets:targets
    },
    time:num(input.time,0,24,12),
    camera:{
      yaw:num(cam.yaw,-100000,100000,.55),
      pitch:num(cam.pitch,.12,1.1,.42),
      distance:num(cam.distance,7,40,15)
    }
  };
  return clean;
}

function apiAccountSaveCareer(payload) {
  const user=psAccountGetSessionUser_(payload&&payload.sessionToken);
  const snapshot=psAccountSanitizeCareer_(payload&&payload.snapshot);
  const json=JSON.stringify(snapshot);
  if(json.length>PS_ACCOUNT_CONFIG.MAX_CAREER_CHARS)throw new Error("Career save is too large.");
  const userId=String(user.values[0]),username=String(user.values[1]),now=new Date().toISOString();
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    const sheet=psAccountSheet_("CareerSaves"),last=sheet.getLastRow();
    if(last>=2){
      const rows=sheet.getRange(2,1,last-1,5).getValues();
      for(let i=0;i<rows.length;i++){
        if(String(rows[i][0])===userId){
          const revision=(Number(rows[i][4])||0)+1;
          sheet.getRange(i+2,2,1,4).setValues([[username,json,now,revision]]);
          return{ok:true,updatedAt:now,revision:revision};
        }
      }
    }
    sheet.appendRow([userId,username,json,now,1]);
    return{ok:true,updatedAt:now,revision:1};
  }finally{lock.releaseLock();}
}

function apiAccountLoadCareer(payload) {
  const user=psAccountGetSessionUser_(payload&&payload.sessionToken);
  const sheet=psAccountSheet_("CareerSaves"),last=sheet.getLastRow();
  if(last<2)return{ok:true,found:false,snapshot:null};
  const rows=sheet.getRange(2,1,last-1,5).getValues(),userId=String(user.values[0]);
  for(let i=0;i<rows.length;i++){
    if(String(rows[i][0])===userId){
      let snapshot;
      try{snapshot=JSON.parse(String(rows[i][2]));}catch(error){throw new Error("Cloud career data is damaged.");}
      return{ok:true,found:true,snapshot:snapshot,updatedAt:String(rows[i][3]),revision:Number(rows[i][4])||1};
    }
  }
  return{ok:true,found:false,snapshot:null};
}

