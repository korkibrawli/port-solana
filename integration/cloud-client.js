/* PORT SOLANA cloud client.
 * Communicates with the Apps Script HTML-service iframe using postMessage.
 * Does not run per-frame and never stores the player's password.
 */
(function () {
  "use strict";

  var CHANNEL = "PORT_SOLANA_DATA_BRIDGE_V1";
  var SESSION_KEY = "portsolana.session.v1";
  var iframe = null;
  var bridgeOrigin = null;
  var readyPromise = null;
  var readyResolve = null;
  var readyReject = null;
  var pending = new Map();

  function config() {
    return window.PORT_SOLANA_CONFIG || {};
  }

  function trustedBridgeOrigin(origin) {
    if (origin === "https://script.google.com") return true;
    try {
      var host = new URL(origin).hostname;
      return host === "script.googleusercontent.com" ||
        host.endsWith(".script.googleusercontent.com");
    } catch (_) {
      return false;
    }
  }

  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "ps-" + Date.now() + "-" + Math.random().toString(36).slice(2);
  }

  function createFrame() {
    var urlText = String(config().appsScriptUrl || "").trim();
    if (!urlText) {
      throw new Error("The Apps Script web app URL has not been configured yet.");
    }

    var url;
    try {
      url = new URL(urlText);
    } catch (_) {
      throw new Error("The Apps Script web app URL is invalid.");
    }

    if (url.protocol !== "https:" || url.hostname !== "script.google.com" ||
        !url.pathname.includes("/macros/s/") || !url.pathname.endsWith("/exec")) {
      throw new Error("Use the HTTPS Apps Script web app URL ending in /exec.");
    }

    url.searchParams.set("parentOrigin", window.location.origin);

    iframe = document.createElement("iframe");
    iframe.title = "PORT SOLANA data connection";
    iframe.setAttribute("aria-hidden", "true");
    iframe.tabIndex = -1;
    iframe.style.position = "fixed";
    iframe.style.width = "1px";
    iframe.style.height = "1px";
    iframe.style.left = "-10px";
    iframe.style.bottom = "0";
    iframe.style.opacity = "0";
    iframe.style.pointerEvents = "none";
    iframe.src = url.toString();
    document.body.appendChild(iframe);
  }

  function ensureReady() {
    if (bridgeOrigin) return Promise.resolve();
    if (readyPromise) return readyPromise;

    readyPromise = new Promise(function (resolve, reject) {
      readyResolve = resolve;
      readyReject = reject;
      try {
        createFrame();
      } catch (error) {
        readyPromise = null;
        readyResolve = null;
        readyReject = null;
        reject(error);
        return;
      }

      window.setTimeout(function () {
        if (!bridgeOrigin && readyReject) {
          readyReject(new Error("Timed out connecting to the Apps Script bridge. Check its deployment and iframe access settings."));
          readyPromise = null;
          readyResolve = null;
          readyReject = null;
        }
      }, 30000);
    });

    return readyPromise;
  }

  window.addEventListener("message", function (event) {
    if (!iframe || event.source !== iframe.contentWindow ||
        !trustedBridgeOrigin(event.origin)) {
      return;
    }

    var message = event.data;
    if (!message || message.channel !== CHANNEL) return;

    if (message.type === "ready") {
      bridgeOrigin = event.origin;
      if (readyResolve) readyResolve();
      readyResolve = null;
      readyReject = null;
      return;
    }

    if (message.type === "response" && typeof message.id === "string") {
      var item = pending.get(message.id);
      if (!item) return;
      pending.delete(message.id);
      window.clearTimeout(item.timer);
      if (message.ok) item.resolve(message.data);
      else item.reject(new Error(String(message.error || "Apps Script request failed.")));
    }
  });

  function request(action, payload) {
    return ensureReady().then(function () {
      return new Promise(function (resolve, reject) {
        var id = makeId();
        var timer = window.setTimeout(function () {
          pending.delete(id);
          reject(new Error("The Apps Script request timed out."));
        }, 30000);

        pending.set(id, { resolve: resolve, reject: reject, timer: timer });
        iframe.contentWindow.postMessage({
          channel: CHANNEL,
          type: "request",
          id: id,
          action: action,
          payload: payload || {}
        }, bridgeOrigin);
      });
    });
  }

  function getSessionToken() {
    try {
      return window.sessionStorage.getItem(SESSION_KEY) || "";
    } catch (_) {
      return "";
    }
  }

  function setSessionToken(token) {
    try {
      if (token) window.sessionStorage.setItem(SESSION_KEY, token);
      else window.sessionStorage.removeItem(SESSION_KEY);
    } catch (_) {}
  }

  function authenticatedPayload(extra) {
    var token = getSessionToken();
    if (!token) throw new Error("Sign in first.");
    return Object.assign({}, extra || {}, { sessionToken: token });
  }

  var api = {
    version: "1.0.0",

    getStatus: function () {
      return {
        configured: !!String(config().appsScriptUrl || "").trim(),
        connected: !!bridgeOrigin
      };
    },

    connect: function () {
      return request("ping", {});
    },

    register: function (username, password) {
      return request("register", {
        username: username,
        password: password
      }).then(function (result) {
        if (result && result.sessionToken) setSessionToken(result.sessionToken);
        return result;
      });
    },

    login: function (username, password) {
      return request("login", {
        username: username,
        password: password
      }).then(function (result) {
        if (result && result.sessionToken) setSessionToken(result.sessionToken);
        return result;
      });
    },

    logout: function () {
      var payload = { sessionToken: getSessionToken() };
      return request("logout", payload).finally(function () {
        setSessionToken("");
      });
    },

    getProfile: function () {
      return request("profile", authenticatedPayload({}));
    },

    load: function () {
      return request("load", authenticatedPayload({})).then(function (result) {
        if (result && result.found && result.snapshot &&
            window.PortSolanaBridge &&
            typeof window.PortSolanaBridge.applySnapshot === "function") {
          var applied = window.PortSolanaBridge.applySnapshot(result.snapshot);
          if (!applied.ok) throw new Error(applied.message || "Could not apply cloud save.");
        }
        return result;
      });
    },

    save: function () {
      if (!window.PortSolanaBridge ||
          typeof window.PortSolanaBridge.getSnapshot !== "function") {
        return Promise.reject(new Error("The original game integration bridge is not ready."));
      }
      var snapshot = window.PortSolanaBridge.getSnapshot();
      return request("save", authenticatedPayload({ snapshot: snapshot }));
    }
  };

  window.PortSolanaCloud = api;
})();
