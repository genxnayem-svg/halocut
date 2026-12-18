/* HaloCut: every tool in one panel (Window → Extensions → HaloCut).
 * On each tool page the title becomes a switcher; hub.html is the home with every tool. The panel opens on the
 * tool you used last. Each tool can still open in a panel of its own, to dock two side by side.
 * © 2026 Imtayz Nayem */
(function () {
  var TOOLS = {
    PPRO: [
      { page: "toolbar.html", id: "toolbar", group: "Every day", icon: "grid", name: "Toolbar", hint: "One-click jobs, search, pins on 1–9, QC check" },
      { page: "command.html", id: "command", group: "Every day", icon: "prompt", name: "Command", hint: "Search and run anything, shortcuts, combos" },
      { page: "index.html", id: "bridge", group: "Every day", icon: "wave", name: "Studio", hint: "Silence and more" },
      { page: "grade.html", id: "grade", group: "Colour and motion", icon: "grade", name: "Grade", hint: "Click-to-grade with scopes, onto Lumetri Color" },
      { page: "motion.html", id: "motion", group: "Colour and motion", icon: "curve", name: "Motion", hint: "Start look, end look, eased keyframes" },
      { page: "trans.html", id: "trans", group: "Colour and motion", icon: "cross", name: "Transitions", hint: "Keyframed transitions on cuts" },
      { page: "zoom.html", id: "zoom", group: "Colour and motion", icon: "zoom", name: "Zoom", hint: "Zooms, focus, callouts for screen recordings" },
      { page: "split.html", id: "split", group: "Colour and motion", icon: "split", name: "Split", hint: "Split screens and reframes as a new sequence" },
      { page: "styles.html", id: "styles", group: "Words and sound", icon: "caption", name: "Caption Styles", hint: "Animated, timed captions on the video" },
      { page: "retakes.html", id: "retakes", group: "Words and sound", icon: "retake", name: "Retakes", hint: "Fillers, stutters and false starts, cut in sync" },
      { page: "podcast.html", id: "podcast", group: "Words and sound", icon: "mic", name: "Podcast", hint: "Cameras follow the voices, music dips under them" },
      { page: "beat.html", id: "beat", group: "Words and sound", icon: "pulse", name: "Beat", hint: "Tempo, beat markers, cuts and pulses" },
      { page: "markers.html", id: "markers", group: "Organise", icon: "marker", name: "Markers", hint: "Chapters, files and cuts from markers" },
      { page: "bins.html", id: "bins", group: "Organise", icon: "folder", name: "Bins", hint: "Tidy the Project panel" },
    ],
    AEFT: [
      { page: "kit.html", id: "kit", group: "Animate", icon: "sliders", name: "Kit", hint: "Expression rigs and layer tools" },
      { page: "type.html", id: "type", group: "Animate", icon: "type", name: "Type", hint: "Kinetic type from text animators" },
      { page: "accent.html", id: "accent", group: "Animate", icon: "spark", name: "Accents", hint: "Motion accents as animated shape layers" },
      { page: "vector.html", id: "vector", group: "In and out", icon: "pen", name: "Vector", hint: "SVG into native shape layers" },
      { page: "flow.html", id: "flow", group: "Animate", icon: "cross", name: "Flow", hint: "Transitions between layers" },
      { page: "resize.html", id: "resize", group: "In and out", icon: "resize", name: "Resize", hint: "One comp into other sizes" },
    ],
  };
  // Line icons, 24×24, our own drawings
  var ICONS = {
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    prompt: '<rect x="3" y="4.5" width="18" height="15" rx="3.5"/><path d="M7.5 9.5 10.5 12l-3 2.5M13 14.5h3.5"/>',
    wave: '<path d="M3 12h1.5M7.5 8v8M11 4.5v15M14.5 9v6M18 7v10M21 12h-.5"/>',
    grade: '<circle cx="9" cy="9.5" r="5.5"/><circle cx="15" cy="9.5" r="5.5"/><circle cx="12" cy="14.5" r="5.5"/>',
    curve: '<path d="M4 19c9 0 7-14 16-14"/><circle cx="4" cy="19" r="1.6" fill="currentColor"/><circle cx="20" cy="5" r="1.6" fill="currentColor"/>',
    cross: '<rect x="3" y="6" width="11" height="12" rx="2.5"/><rect x="10" y="6" width="11" height="12" rx="2.5"/>',
    zoom: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M10.5 8v5M8 10.5h5"/>',
    split: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M12 5v14M3 12h9"/>',
    caption: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 14.5h4M13.5 14.5H17M7 11h10"/>',
    retake: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 4.5V9H9"/><path d="m10 10 4 4M14 10l-4 4"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
    pulse: '<path d="M2.5 12H7l2-6 4 12 2.5-8 1.2 2h4.8"/>',
    marker: '<path d="M7 3.5h10a1 1 0 0 1 1 1V14l-6 6-6-6V4.5a1 1 0 0 1 1-1z"/><path d="M12 8v4"/>',
    folder: '<path d="M3 7.5a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
    type: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
    spark: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3"/>',
    pen: '<path d="m4 20 1.5-5L16 4.5l3.5 3.5L9 18.5z"/><path d="m13.5 7 3.5 3.5"/>',
    resize: '<rect x="3" y="3" width="18" height="18" rx="3"/><rect x="3" y="11" width="10" height="10" rx="2"/><path d="M14 10l4-4M15 6h3v3"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    own: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  // each group has a colour of its own; the first one wears the accent you picked in the app
  var HUES = { "Every day": "", "Colour and motion": "176, 140, 255", "Words and sound": "84, 200, 205", "Organise": "140, 200, 110", "Animate": "", "In and out": "84, 200, 205" };
  function icon(name) { return '<svg class="hub-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.grid) + "</svg>"; }
  var HUB_ID = "com.samistudio.halocut.hub", KEY = "halocut.hub.last.", PINS = "halocut.hub.pins.";

  function cs() { try { return window.__adobe_cep__ && window.CSInterface ? new CSInterface() : null; } catch (e) { return null; } }
  function page() { return decodeURIComponent(location.pathname.split("/").pop() || "hub.html"); }
  function find(h, p) { for (var i = 0; i < TOOLS[h].length; i++) if (TOOLS[h][i].page === p) return TOOLS[h][i]; return null; }
  function host() {
    var c = cs();
    if (c) { try { var n = c.getHostEnvironment().appName; if (TOOLS[n]) return n; } catch (e) {} }
    var q = /[?&]host=(PPRO|AEFT)/.exec(location.search);
    if (q) return q[1];
    return find("AEFT", page()) ? "AEFT" : "PPRO";
  }
  // In the one HaloCut panel (or a browser preview), rather than a tool's own panel
  function inHub() { var c = cs(); if (!c) return true; try { return c.getExtensionID() === HUB_ID; } catch (e) { return true; } }
  function remember(h, p) { try { localStorage.setItem(KEY + h, p); } catch (e) {} }
  function last(h) { try { return localStorage.getItem(KEY + h); } catch (e) { return null; } }
  function pins(h) { try { var a = JSON.parse(localStorage.getItem(PINS + h) || "[]"); return a instanceof Array ? a.filter(function (id) { return typeof id === "string"; }) : []; } catch (e) { return []; } }
  function setPins(h, a) { try { localStorage.setItem(PINS + h, JSON.stringify(a)); } catch (e) {} }
  // The tools that match what was typed: every word, anywhere in the name, the description or the group
  function match(list, text) {
    var words = String(text || "").toLowerCase().split(/\s+/).filter(Boolean);
    return list.filter(function (t) {
      var s = (t.name + " " + t.hint + " " + t.group).toLowerCase();
      return words.every(function (w) { return s.indexOf(w) >= 0; });
    });
  }
  function go(p) {
    var q = cs() ? null : /[?&](host=(PPRO|AEFT))/.exec(location.search); // a browser preview keeps its app
    location.href = p + (q ? (p.indexOf("?") >= 0 ? "&" : "?") + q[1] : "");
  }
  function openOwn(t) { var c = cs(); if (c) c.requestOpenExtension("com.samistudio.halocut." + t.id, ""); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

  function button(cls, ic, title, onClick) {
    var b = el("button", cls);
    b.type = "button"; b.innerHTML = icon(ic); b.title = title; b.setAttribute("aria-label", title);
    b.addEventListener("click", function (e) { e.stopPropagation(); onClick(b); });
    b.addEventListener("keydown", function (e) { e.stopPropagation(); });
    return b;
  }
  // A row for a tool: its icon, its name and what it does; in the HaloCut panel, a button to open it in a panel of
  // its own. Enter or Space picks it, like a click.
  function row(t, cls, onPick) {
    var r = el("div", cls), tile = el("span", "hub-tile"), txt = el("div", "hub-txt");
    tile.innerHTML = icon(t.icon);
    if (HUES[t.group]) r.style.setProperty("--hue", HUES[t.group]);
    txt.appendChild(el("b", "", t.name)); txt.appendChild(el("small", "", t.hint));
    r.appendChild(tile); r.appendChild(txt);
    r.tabIndex = 0; r.setAttribute("role", "button");
    r.addEventListener("click", function () { onPick(t); });
    r.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(t); } });
    if (cs() && inHub()) r.appendChild(button("hub-own", "own", "Open " + t.name + " in a panel of its own, to dock it beside this one", function () { openOwn(t); }));
    return r;
  }

  // ---- a tool page: the title opens a menu of every tool
  function switcher(h, cur) {
    var name = document.querySelector("header .name");
    if (!name) return;
    name.classList.add("hub-name");
    name.title = "Switch to another HaloCut tool";
    name.appendChild(el("span", "hub-chev", "▾"));
    // the top bar stays in view while the page scrolls, with a way home on its right
    var bar = name.closest ? name.closest("header") : null;
    if (bar) {
      bar.classList.add("hub-bar");
      if (HUES[cur.group]) bar.style.setProperty("--hue", HUES[cur.group]);
      var tile = el("span", "hub-tile");
      tile.innerHTML = icon(cur.icon);
      var logo = bar.querySelector(".logo");
      if (logo) { logo.parentNode.insertBefore(tile, logo.nextSibling); bar.classList.add("has-tile"); }
      if (inHub()) {
        var homeBtn = button("hub-home-btn", "grid", "All tools", function () { go("hub.html?home=1"); });
        bar.appendChild(homeBtn);
      }
      var stick = function () { bar.classList.toggle("stuck", (window.scrollY || document.documentElement.scrollTop || 0) > 6); };
      window.addEventListener("scroll", function () { stick(); if (!menu.hidden) close(); }, { passive: true });
      stick();
    }
    var menu = el("div", "hub-menu");
    menu.hidden = true;
    TOOLS[h].forEach(function (t) {
      menu.appendChild(row(t, "hub-item" + (t.page === cur.page ? " on" : ""), function (x) { if (x.page !== cur.page) go(x.page); else close(); }));
    });
    var all = el("div", "hub-item hub-all", "All tools");
    all.addEventListener("click", function () { go("hub.html?home=1"); });
    menu.appendChild(all);
    document.body.appendChild(menu);
    function close() { menu.hidden = true; name.classList.remove("open"); }
    name.addEventListener("click", function (e) {
      e.stopPropagation();
      if (!menu.hidden) return close();
      var r = name.getBoundingClientRect(), below = (name.closest("header") || name).getBoundingClientRect();
      menu.style.top = Math.round(below.bottom + 4 + window.scrollY) + "px";
      menu.style.left = Math.round(r.left) + "px";
      menu.hidden = false; name.classList.add("open");
    });
    document.addEventListener("click", function (e) { if (!menu.hidden && !menu.contains(e.target)) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { e.stopPropagation(); close(); } }, true);
  }

  // ---- the home: the tool you used last, the ones you starred, then the rest of this app's tools in their groups.
  // Typing in the search box narrows it to what matches; Return opens the first one.
  function home(h) {
    var grid = document.getElementById("hubGrid"), search = document.getElementById("hubSearch");
    if (!grid) return;
    var cur = find(h, last(h) || ""), mine = pins(h), n = 0;
    function open(t) { go(t.page); }
    function card(t) {
      var c = row(t, "hub-card", open), on = mine.indexOf(t.id) >= 0;
      c.style.animationDelay = Math.min(n++ * 18, 260) + "ms";
      var star = button("hub-star" + (on ? " on" : ""), "star", on ? "Take " + t.name + " off your starred tools" : "Star " + t.name + ": it stays at the top", function () {
        mine = on ? mine.filter(function (id) { return id !== t.id; }) : mine.concat([t.id]);
        setPins(h, mine);
        draw(true);
      });
      star.setAttribute("aria-pressed", on ? "true" : "false");
      c.insertBefore(star, c.querySelector(".hub-own"));
      return c;
    }
    function section(title, list) {
      if (!list.length) return;
      if (title) grid.appendChild(el("h2", "hub-group", title));
      var g = el("div", "hub-grid");
      list.forEach(function (t) { g.appendChild(card(t)); });
      grid.appendChild(g);
    }
    function draw(still) {
      var text = search ? search.value.trim() : "";
      grid.textContent = ""; n = 0;
      grid.className = "hub-home" + (still ? " still" : "");
      if (text) {
        var hit = match(TOOLS[h], text);
        if (hit.length) section(hit.length === 1 ? "1 tool" : hit.length + " tools", hit);
        else grid.appendChild(el("p", "hub-none", "No tool matches “" + text + "”. Try a shorter word, like cut, colour or caption."));
        return;
      }
      if (cur) {
        var hero = row(cur, "hub-hero", open), txt = hero.querySelector(".hub-txt"), go2 = el("span", "hub-go");
        txt.insertBefore(el("span", "hub-kick", "Carry on with"), txt.firstChild);
        go2.innerHTML = icon("arrow");
        hero.insertBefore(go2, hero.querySelector(".hub-own"));
        grid.appendChild(hero);
      }
      section("Starred", TOOLS[h].filter(function (t) { return mine.indexOf(t.id) >= 0; }));
      var groups = [];
      TOOLS[h].forEach(function (t) { if (groups.indexOf(t.group) < 0) groups.push(t.group); });
      // a starred tool is shown once, at the top
      groups.forEach(function (g) { section(g, TOOLS[h].filter(function (t) { return t.group === g && mine.indexOf(t.id) < 0; })); });
    }
    if (search) {
      search.addEventListener("input", function () { draw(true); });
      search.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { var hit = match(TOOLS[h], search.value.trim()); if (search.value.trim() && hit.length) open(hit[0]); }
        else if (e.key === "Escape" && search.value) { e.stopPropagation(); search.value = ""; draw(true); }
      });
    }
    draw(false);
    var name = document.getElementById("hubHost");
    if (name) name.textContent = (h === "AEFT" ? "After Effects" : "Premiere Pro") + " · " + TOOLS[h].length + " tools";
  }

  // ---- sliders: the part before the thumb is filled with the accent. The fill follows the value however it is set
  // (dragged, typed, or set by a preset in code); a slider this can't follow keeps the plain look.
  function paintRange(r) {
    var min = parseFloat(r.min), max = parseFloat(r.max), v = parseFloat(r.value);
    if (isNaN(min)) min = 0;
    if (isNaN(max)) max = 100;
    var p = max > min && !isNaN(v) ? (v - min) / (max - min) * 100 : 0;
    r.style.setProperty("--fill", Math.max(0, Math.min(100, p)).toFixed(2) + "%");
  }
  function fillRanges() {
    try {
      var d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
      if (!d || !d.set || !d.configurable) return;
      Object.defineProperty(HTMLInputElement.prototype, "value", { configurable: true, enumerable: d.enumerable, get: d.get,
        set: function (v) { d.set.call(this, v); if (this.type === "range") paintRange(this); } });
      var all = function (root) { var l = root.querySelectorAll ? root.querySelectorAll("input[type=range]") : []; for (var i = 0; i < l.length; i++) paintRange(l[i]); };
      document.addEventListener("input", function (e) { if (e.target && e.target.type === "range") paintRange(e.target); }, true);
      new MutationObserver(function (list) {
        list.forEach(function (m) {
          if (m.type === "attributes") { if (m.target.type === "range") paintRange(m.target); return; }
          for (var i = 0; i < m.addedNodes.length; i++) { var n = m.addedNodes[i]; if (n.nodeType === 1) { if (n.type === "range") paintRange(n); all(n); } }
        });
      }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["min", "max", "value"] });
      all(document);
      document.documentElement.classList.add("hub-ranges");
    } catch (e) {}
  }

  function start() {
    fillRanges();
    var h = host(), p = page();
    if (p === "hub.html") {
      var to = last(h);
      // straight to the tool you used last, unless you asked for the home
      if (!/[?&]home=1/.test(location.search) && to && find(h, to)) { location.replace(to + (cs() ? "" : location.search)); return; }
      home(h);
      return;
    }
    var cur = find(h, p);
    if (!cur) return;
    if (inHub()) remember(h, p);
    switcher(h, cur);
  }

  // ---- the look picked in the HaloCut app (Appearance): the app keeps it in theme.json, and the panel follows it live
  function themeFile() {
    try {
      var req = window.cep_node ? window.cep_node.require : window.require;
      if (!req) return null;
      var os = req("os"), path = req("path");
      var dir = process.platform === "win32" ? path.join(process.env.APPDATA || "", "HaloCut") : path.join(os.homedir(), "Library/Application Support/HaloCut");
      return { fs: req("fs"), file: path.join(dir, "theme.json") };
    } catch (e) { return null; }
  }
  function wearTheme(t) {
    if (!t) return;
    var r = document.documentElement.style, ok = /^#[0-9a-f]{6}$/i;
    var rgb = function (hex) { var n = parseInt(hex.slice(1), 16); return (n >> 16) + ", " + ((n >> 8) & 255) + ", " + (n & 255); };
    if (ok.test(t.accent1)) { r.setProperty("--accent1", t.accent1); r.setProperty("--accent1-rgb", rgb(t.accent1)); }
    if (ok.test(t.accent2)) { r.setProperty("--accent2", t.accent2); r.setProperty("--accent2-rgb", rgb(t.accent2)); }
    if (ok.test(t.bg)) r.setProperty("--bg", t.bg);
    if (ok.test(t.glow)) r.setProperty("--bg-glow", t.glow);
  }
  function followTheme() {
    var tf = themeFile();
    if (!tf) return;
    var read = function () { try { wearTheme(JSON.parse(tf.fs.readFileSync(tf.file, "utf8"))); } catch (e) {} };
    read();
    try { tf.fs.watchFile(tf.file, { interval: 1500 }, read); } catch (e) {}
  }
  followTheme();

  window.HaloHub = { TOOLS: TOOLS, HUB_ID: HUB_ID, wearTheme: wearTheme, match: match, ICONS: ICONS, paintRange: paintRange };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
