/**
 * PORT SOLANA account API.
 *
 * Collects only a username and password. It does not request a real name,
 * email address, date of birth, phone number or other personal details.
 */

function apiPing() {
  return {
    ok: true,
    service: "PORT SOLANA",
    version: "1.0.0",
    timestamp: new Date().toISOString()
  };
}

function apiRegister(payload) {
  const username = String(payload && payload.username || "").trim();
  const password = String(payload && payload.password || "");
  const usernameKey = username.toLowerCase();

  if (!/^[A-Za-z0-9_]{3,18}$/.test(username)) {
    throw new Error("Username must be 3–18 characters using letters, numbers or underscores.");
  }
  if (password.length < 10 || password.length > 64) {
    throw new Error("Password must be between 10 and 64 characters.");
  }

  const salt = Utilities.getUuid() + Utilities.getUuid();
  const passwordHash = psHashPassword_(password, salt);
  const userId = Utilities.getUuid();
  const createdAt = new Date().toISOString();

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);

  try {
    if (psFindUserByKey_(usernameKey)) {
      throw new Error("That username is already in use.");
    }

    psGetSheet_("Users").appendRow([
      userId,
      username,
      usernameKey,
      createdAt,
      salt,
      passwordHash,
      "ACTIVE",
      1
    ]);
  } finally {
    lock.releaseLock();
  }

  const sessionToken = psCreateSession_(userId);
  const user = psFindUserById_(userId);

  return {
    ok: true,
    sessionToken: sessionToken,
    profile: psPublicProfile_(user)
  };
}

function apiLogin(payload) {
  const usernameKey = String(payload && payload.username || "")
    .trim()
    .toLowerCase();
  const password = String(payload && payload.password || "");

  if (!/^[a-z0-9_]{3,18}$/.test(usernameKey) || !password) {
    throw new Error("Invalid username or password.");
  }

  psCheckLoginRate_(usernameKey);

  const user = psFindUserByKey_(usernameKey);
  if (!user || String(user.values[6]) !== "ACTIVE") {
    psRecordLoginFailure_(usernameKey);
    throw new Error("Invalid username or password.");
  }

  const expected = String(user.values[5]);
  const actual = psHashPassword_(password, String(user.values[4]));

  if (!psConstantTimeEqual_(expected, actual)) {
    psRecordLoginFailure_(usernameKey);
    throw new Error("Invalid username or password.");
  }

  psClearLoginFailures_(usernameKey);
  const sessionToken = psCreateSession_(String(user.values[0]));

  return {
    ok: true,
    sessionToken: sessionToken,
    profile: psPublicProfile_(user)
  };
}

function apiLogout(payload) {
  const token = String(payload && payload.sessionToken || "");
  if (token) {
    CacheService.getScriptCache().remove("ps:session:" + token);
  }
  return { ok: true };
}

function psGetSessionUser_(token) {
  token = String(token || "");
  if (!/^[A-Za-z0-9-]{30,80}$/.test(token)) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const cached = CacheService.getScriptCache()
    .get("ps:session:" + token);

  if (!cached) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  let session;
  try {
    session = JSON.parse(cached);
  } catch (_) {
    throw new Error("Your session is invalid. Please sign in again.");
  }

  const user = psFindUserById_(String(session.userId || ""));
  if (!user || String(user.values[6]) !== "ACTIVE") {
    throw new Error("This account is not active.");
  }

  return user;
}

function psCreateSession_(userId) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
  const session = {
    userId: userId,
    createdAt: new Date().toISOString()
  };

  CacheService.getScriptCache().put(
    "ps:session:" + token,
    JSON.stringify(session),
    PS_CONFIG.SESSION_TTL_SECONDS
  );

  return token;
}

function psHashPassword_(password, salt) {
  let digest = Utilities.computeHmacSha256Signature(
    password,
    salt,
    Utilities.Charset.UTF_8
  );
  let encoded = Utilities.base64Encode(digest);

  for (let index = 1; index < PS_CONFIG.HASH_ROUNDS; index++) {
    digest = Utilities.computeHmacSha256Signature(
      encoded,
      salt,
      Utilities.Charset.UTF_8
    );
    encoded = Utilities.base64Encode(digest);
  }

  return encoded;
}

function psConstantTimeEqual_(left, right) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index++) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

function psRateKey_(usernameKey) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    usernameKey,
    Utilities.Charset.UTF_8
  );
  return "ps:loginfail:" + Utilities.base64EncodeWebSafe(digest);
}

function psCheckLoginRate_(usernameKey) {
  const cache = CacheService.getScriptCache();
  const count = Number(cache.get(psRateKey_(usernameKey)) || 0);
  if (count >= 8) {
    throw new Error("Too many sign-in attempts. Please wait a few minutes and try again.");
  }
}

function psRecordLoginFailure_(usernameKey) {
  const cache = CacheService.getScriptCache();
  const key = psRateKey_(usernameKey);
  const count = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(count), 300);
}

function psClearLoginFailures_(usernameKey) {
  CacheService.getScriptCache().remove(psRateKey_(usernameKey));
}
