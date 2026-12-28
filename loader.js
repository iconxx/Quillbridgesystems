(function () {
  "use strict";

  var script = document.currentScript;

  var config = {
    relayUrl:
      (script && script.dataset.relay) ||
      "https://cdn.jsdelivr.net/gh/iconxx/Quillbridgesystems@main/relay.json",
    mountId: (script && script.dataset.mount) || "nolune-app",
    timeout: 10000
  };
  function injectStyles() {
    if (document.getElementById("nolune-loader-styles")) return;
    var style = document.createElement("style");
    style.id = "nolune-loader-styles";
    style.textContent = [
      "#" + config.mountId + "{position:relative;width:100%;height:100%;min-height:360px;}",
      ".nolune-app-frame{position:absolute;inset:0;width:100%;height:100%;border:0;}",
      ".nolune-loader-message{position:absolute;inset:0;display:flex;flex-direction:column;",
      "align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;",
      "font-family:system-ui,-apple-system,'Segoe UI',sans-serif;}",
      ".nolune-loader-title{margin:0;font-size:1.25rem;font-weight:600;}",
      ".nolune-loader-detail{margin:0;opacity:.7;max-width:40ch;}",
      ".nolune-loader-retry{min-height:44px;padding:0 20px;border:0;border-radius:999px;",
      "font:inherit;font-weight:600;cursor:pointer;}"
    ].join("");
    document.head.appendChild(style);
  }
  function mount() {
    var el = document.getElementById(config.mountId);
    if (!el) {
      el = document.createElement("div");
      el.id = config.mountId;
      document.body.appendChild(el);
    }
    return el;
  }
  function showMessage(target, title, detail) {
    target.innerHTML = "";
    var box = document.createElement("div");
    box.className = "nolune-loader-message";
    box.setAttribute("role", "status");

    var heading = document.createElement("p");
    heading.className = "nolune-loader-title";
    heading.textContent = title;
    box.appendChild(heading);

    var note = document.createElement("p");
    note.className = "nolune-loader-detail";
    note.textContent = detail || "";
    box.appendChild(note);

    target.appendChild(box);
    return box;
  }
  function showError(target, detail, retry) {
    var box = showMessage(target, "Nolune couldn\u2019t load", detail);
    var button = document.createElement("button");
    button.type = "button";
    button.className = "nolune-loader-retry";
    button.textContent = "Try again";
    button.addEventListener("click", retry);
    box.appendChild(button);
  }
  function fetchConfig() {
    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, config.timeout);

    return fetch(config.relayUrl, { signal: controller.signal, cache: "no-store" })
      .then(function (response) {
        clearTimeout(timer);
        if (!response.ok) {
          throw new Error("Configuration request failed (" + response.status + ").");
        }
        return response.json();
      })
      .catch(function (error) {
        clearTimeout(timer);
        if (error.name === "AbortError") throw new Error("Configuration request timed out.");
        if (error instanceof SyntaxError) throw new Error("Configuration is not valid JSON.");
        throw error;
      });
  }
  function pickEnvironment(data) {
    if (!data || typeof data !== "object" || typeof data.environments !== "object") {
      throw new Error("Configuration is missing an \"environments\" section.");
    }
    var requested = new URLSearchParams(window.location.search).get("env");
    var name = requested || data.active || "production";
    var env = data.environments[name];
    if (!env) throw new Error("Environment \"" + name + "\" is not defined in the configuration.");
    return env;
  }
  function validateUrl(value) {
    if (typeof value !== "string" || !value) throw new Error("The selected environment has no URL.");
    var url;
    try {
      url = new URL(value);
    } catch (e) {
      throw new Error("The configured URL is not valid.");
    }
    var local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
      throw new Error("The configured URL must use https.");
    }
    return url.href;
  }
  function loadApp(target, env) {
    var url = validateUrl(env.url);
    var status = showMessage(target, env.name || "Nolune", "Loading\u2026");

    var frame = document.createElement("iframe");
    frame.className = "nolune-app-frame";
    frame.title = env.name || "Nolune";
    frame.allow = "fullscreen; autoplay; gamepad; clipboard-read; clipboard-write";
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.style.visibility = "hidden";

    var settled = false;
    var slow = setTimeout(function () {
      if (settled) return;
      var detail = status.querySelector(".nolune-loader-detail");
      if (detail) detail.textContent = "Still loading\u2026 if nothing appears, the service may be unavailable.";
    }, config.timeout);

    frame.addEventListener("load", function () {
      settled = true;
      clearTimeout(slow);
      if (status.parentNode) status.parentNode.removeChild(status);
      frame.style.visibility = "visible";
    });

    target.appendChild(frame);
    frame.src = url;
  }
  function start() {
    injectStyles();
    var target = mount();
    showMessage(target, "Nolune", "Loading\u2026");
    fetchConfig()
      .then(function (data) {
        loadApp(target, pickEnvironment(data));
      })
      .catch(function (error) {
        showError(target, error.message, start);
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
