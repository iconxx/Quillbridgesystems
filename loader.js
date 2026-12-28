(function () {
  "use strict";

  var RELAYS = [
    "./relay.json",
    "https://cdn.jsdelivr.net/gh/iconxx/Quillbridgesystems@main/relay.json",
    "https://raw.githubusercontent.com/iconxx/Quillbridgesystems/main/relay.json"
  ];

  var FALLBACK_URL = "https://lacyprien.xyz/";
  var CONFIG_TIMEOUT = 6000;
  var SLOW_AFTER = 10000;
  var GIVE_UP_AFTER = 30000;
  var STATE_KEY = "nolune.tab";

  var view = document.getElementById("view");
  var frame = null;
  var frameOrigin = null;
  var holdUnload = false;

  function screen(note, actions) {
    view.setAttribute("aria-busy", "true");
    view.textContent = "";

    var wrap = document.createElement("div");
    wrap.className = "screen";
    wrap.setAttribute("role", "status");
    wrap.setAttribute("aria-live", "polite");

    var mark = document.createElement("div");
    mark.className = "mark";
    var eclipse = document.createElement("span");
    eclipse.className = "eclipse";
    eclipse.setAttribute("aria-hidden", "true");
    mark.appendChild(eclipse);
    mark.appendChild(document.createTextNode("Nolune"));

    var p = document.createElement("p");
    p.className = "note";
    p.textContent = note;

    wrap.appendChild(mark);
    wrap.appendChild(p);
    (actions || []).forEach(function (node) { wrap.appendChild(node); });

    view.appendChild(wrap);
    return p;
  }

  function actionButton(label, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "retry";
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function actionLink(label, href) {
    var a = document.createElement("a");
    a.className = "retry";
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = label;
    return a;
  }

  function fail(message, url) {
    var actions = [];
    if (url) actions.push(actionLink("Open in a new tab", url));
    actions.push(actionButton("Try again", start));
    screen(message, actions);
    view.removeAttribute("aria-busy");
  }

  function validate(raw) {
    var u;
    try { u = new URL(raw); } catch (e) { return null; }
    var local = u.hostname === "localhost" ||
                u.hostname === "127.0.0.1" ||
                u.hostname === "[::1]";
    if (u.protocol === "https:") return u.href;
    if (u.protocol === "http:" && local) return u.href;
    return null;
  }

  function safeIcon(raw) {
    var u;
    try { u = new URL(raw); } catch (e) { return null; }
    if (u.protocol === "https:" || u.protocol === "http:") return u.href;
    if (u.protocol === "data:" && /^data:image\//i.test(raw)) return raw;
    return null;
  }

  function applyTab(state) {
    if (!state || typeof state !== "object") return;

    if (typeof state.title === "string" && state.title.trim()) {
      document.title = state.title.trim().slice(0, 120);
    }

    var icon = typeof state.icon === "string" ? safeIcon(state.icon) : null;
    if (icon) {
      var old = document.querySelectorAll('link[rel~="icon"]');
      for (var i = 0; i < old.length; i++) old[i].remove();
      var link = document.createElement("link");
      link.rel = "icon";
      link.href = icon;
      document.head.appendChild(link);
    }

    holdUnload = state.preventClose === true;
  }

  try {
    applyTab(JSON.parse(localStorage.getItem(STATE_KEY) || "null"));
  } catch (e) {}

  window.addEventListener("message", function (event) {
    if (!frame || event.source !== frame.contentWindow) return;
    if (event.origin !== frameOrigin) return;

    var data = event.data;
    if (!data || data.type !== "nolune:tab") return;

    var state = {
      title: data.title,
      icon: data.icon,
      preventClose: data.preventClose
    };
    applyTab(state);
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
  });

  window.addEventListener("beforeunload", function (event) {
    if (!holdUnload) return;
    event.preventDefault();
    event.returnValue = "";
  });

  function fetchConfig() {
    var i = 0;

    function attempt() {
      if (i >= RELAYS.length) return Promise.resolve(null);
      var url = RELAYS[i++];
      var ctrl = typeof AbortController === "function" ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, CONFIG_TIMEOUT);

      return fetch(url, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
        .then(function (res) { return res.ok ? res.json() : null; })
        .catch(function () { return null; })
        .then(function (cfg) {
          clearTimeout(timer);
          if (cfg && typeof cfg === "object") return cfg;
          return attempt();
        });
    }

    return attempt();
  }

  function pickUrl(cfg) {
    var envs = cfg && cfg.environments;
    if (!envs || typeof envs !== "object") return FALLBACK_URL;

    var wanted = new URLSearchParams(location.search).get("env");
    var order = [];

    if (wanted && Object.prototype.hasOwnProperty.call(envs, wanted)) order.push(wanted);
    if (typeof cfg.active === "string" && order.indexOf(cfg.active) === -1) order.push(cfg.active);
    if (order.indexOf("production") === -1) order.push("production");
    Object.keys(envs).forEach(function (k) {
      if (order.indexOf(k) === -1) order.push(k);
    });

    for (var i = 0; i < order.length; i++) {
      var entry = envs[order[i]];
      var url = entry && typeof entry === "object" ? validate(entry.url) : null;
      if (url) {
        document.documentElement.setAttribute("data-env", order[i]);
        return url;
      }
    }

    return FALLBACK_URL;
  }

  function load(url) {
    var note = screen("Opening…");

    var el = document.createElement("iframe");
    el.className = "frame";
    el.title = "Nolune";
    el.allow = "fullscreen; autoplay; gamepad; clipboard-read; clipboard-write";
    el.setAttribute("referrerpolicy", "no-referrer");

    var done = false;
    var slow = setTimeout(function () {
      if (done) return;
      note.textContent = "Still loading. If nothing appears, the service may be down.";
    }, SLOW_AFTER);
    var stuck = setTimeout(function () {
      if (done) return;
      clearTimeout(slow);
      fail("Nolune didn't load.", url);
    }, GIVE_UP_AFTER);

    el.addEventListener("load", function () {
      done = true;
      clearTimeout(slow);
      clearTimeout(stuck);
      el.classList.add("is-ready");
      view.removeAttribute("aria-busy");
    });

    frame = el;
    frameOrigin = new URL(url).origin;
    view.appendChild(el);
    el.src = url;
  }

  function start() {
    frame = null;
    frameOrigin = null;
    screen("Opening…");
    fetchConfig().then(function (cfg) { load(pickUrl(cfg)); });
  }

  start();
})();
