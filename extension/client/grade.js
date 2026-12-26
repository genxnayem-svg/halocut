/* HaloCut Grade panel: a clean grab of the frame, the grade previewed on it with scopes, then onto Lumetri Color.
 * © 2026 Imtayz Nayem */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var G = window.HaloGrade;
  var req = window.cep_node ? window.cep_node.require : window.require;
  // In the panel each control is labelled the way Lumetri labels it, so Saturation appears three times, once per
  // section. The status line has no section to sit under, so there a repeated label carries its section with it.
  var LABELS = {}, SECTION_OF = {}, seen = {};
  G.SECTIONS.forEach(function (s) { SECTION_OF[s.id] = s.name; });
  G.CONTROLS.forEach(function (c) { seen[c.label] = (seen[c.label] || 0) + 1; });
  G.CONTROLS.forEach(function (c) { LABELS[c.key] = seen[c.label] > 1 ? c.label + " (" + SECTION_OF[c.section] + ")" : c.label; });
  var VIEWS = [{ id: "after", name: "After" }, { id: "before", name: "Before" }, { id: "split", name: "Split" }];
  var PICKS = [{ id: "grey", name: "Grey" }, { id: "skin", name: "Skin" }, { id: "white", name: "White" }, { id: "black", name: "Black" }];
  var SCOPES = [{ id: "wave", name: "Waveform" }, { id: "parade", name: "Parade" }, { id: "vector", name: "Vectorscope" }, { id: "hist", name: "Histogram" }];
  var st = { p: G.values(), img: null, small: null, sample: null, view: "after", split: 0.5, falseColour: false, pick: null, scope: "wave",
    ref: null, info: null, look: null, busy: false, frame: { w: 1920, h: 1080 },
    lib: [], libPick: null, libFind: "", parts: ["light", "colour", "finish", "secondary"] };

  function say(t, busy) { $("gSum").className = "sum" + (busy ? " busy" : ""); $("gSumText").textContent = t; }
  function fmt(k, v) { return k === "exposure" || k === "vignette" ? (v > 0 ? "+" : "") + (+v).toFixed(2) : String(Math.round(v)); }
  // the same number for a box you can type in: no leading "+", which an input[type=number] will not take
  function typed(k, v) { return G.RANGES[k][2] < 1 ? String(+(+v).toFixed(2)) : String(Math.round(v)); }

  // ---- pictures --------------------------------------------------------------------------------
  function pixels(img, w, h) {
    var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    var g = c.getContext("2d"); g.drawImage(img, 0, 0, c.width, c.height);
    return g.getImageData(0, 0, c.width, c.height);
  }
  function blank(w, h) { return new ImageData(Math.max(1, w), Math.max(1, h)); }

  // A stand-in shot before one is grabbed: a person by a window, with a cold cast to fix.
  function standIn() {
    var c = document.createElement("canvas"); c.width = 960; c.height = 540;
    var g = c.getContext("2d"), sky = g.createLinearGradient(0, 0, 0, 540);
    sky.addColorStop(0, "#8fa9c9"); sky.addColorStop(0.55, "#c9d3df"); sky.addColorStop(1, "#5e6774");
    g.fillStyle = sky; g.fillRect(0, 0, 960, 540);
    g.fillStyle = "#3d4450"; g.fillRect(0, 380, 960, 160);
    g.fillStyle = "#e9eef4"; g.fillRect(560, 60, 300, 240); g.fillStyle = "#9fb4cc"; g.fillRect(575, 75, 130, 210); g.fillRect(715, 75, 130, 210);
    g.fillStyle = "#2c3a52"; g.beginPath(); g.ellipse(330, 520, 170, 210, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#c79c8e"; g.beginPath(); g.ellipse(330, 230, 78, 96, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#3a2a26"; g.beginPath(); g.ellipse(330, 168, 84, 52, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#a9a9ad"; g.fillRect(90, 300, 90, 120); g.fillStyle = "#ffffff"; g.fillRect(800, 420, 90, 40); g.fillStyle = "#101114"; g.fillRect(80, 430, 70, 50);
    var img = new Image(); img.src = c.toDataURL(); return img;
  }

  function setPicture(img, w, h) {
    st.img = img; st.frame = { w: w || img.naturalWidth || img.width, h: h || img.naturalHeight || img.height };
    st.small = null; st.sample = pixels(img, 256, 256 * st.frame.h / st.frame.w);
    st.fit = pixels(img, 96, 96 * st.frame.h / st.frame.w);
    draw();
  }

  // ---- the preview -----------------------------------------------------------------------------
  var FALSE = [[0.02, [74, 26, 122]], [0.1, [31, 79, 214]], [0.2, [42, 159, 216]], [0.42, null], [0.52, [59, 191, 90]], [0.6, null], [0.72, [233, 138, 176]], [0.92, null], [0.97, [244, 208, 63]], [2, [229, 50, 45]]];
  function falseColour(d) {
    for (var i = 0; i < d.length; i += 4) {
      var y = G.luma(d[i], d[i + 1], d[i + 2]) / 255, col = null;
      for (var k = 0; k < FALSE.length; k++) if (y < FALSE[k][0]) { col = FALSE[k][1]; break; }
      if (col) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; } else { var v = y * 255 * 0.85; d[i] = d[i + 1] = d[i + 2] = v; }
    }
  }

  var queued = false;
  function draw() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; paint(); scope(); }); }

  function paint() {
    var c = $("gStage"), dpr = window.devicePixelRatio || 1, W = c.clientWidth || 320, H = W * st.frame.h / st.frame.w;
    c.style.height = H + "px";
    var w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; st.small = null; }
    if (!st.img) return;
    if (!st.small) st.small = pixels(st.img, w, h);
    var g = c.getContext("2d"), out = blank(w, h);
    if (st.view === "before") out.data.set(st.small.data);
    else G.grade(st.small, st.p, out);
    if (st.view === "split") { // before on the left of the line, after on the right
      var cut = Math.round(w * st.split), s = st.small.data, o = out.data;
      for (var y = 0; y < h; y++) for (var x = 0; x < cut; x++) { var i = (y * w + x) * 4; o[i] = s[i]; o[i + 1] = s[i + 1]; o[i + 2] = s[i + 2]; }
    }
    if (st.falseColour) falseColour(out.data);
    g.putImageData(out, 0, 0);
    if (st.view === "split") {
      var lx = Math.round(w * st.split);
      g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(lx - dpr, 0, 2 * dpr, h);
      g.font = "600 " + 10 * dpr + "px -apple-system, sans-serif"; g.fillStyle = "rgba(0,0,0,.55)";
      g.fillRect(6 * dpr, 6 * dpr, 46 * dpr, 16 * dpr); g.fillRect(w - 46 * dpr, 6 * dpr, 40 * dpr, 16 * dpr);
      g.fillStyle = "#fff"; g.fillText("Before", 10 * dpr, 18 * dpr); g.fillText("After", w - 42 * dpr, 18 * dpr);
    }
  }

  // ---- scopes ------------------------------------------------------------------------------------
  function scope() {
    var c = $("gScope"), dpr = window.devicePixelRatio || 1, W = Math.round((c.clientWidth || 320) * dpr), H = Math.round(150 * dpr);
    c.width = W; c.height = H;
    var g = c.getContext("2d");
    g.fillStyle = "#07050a"; g.fillRect(0, 0, W, H);
    if (!st.sample) return;
    var src = st.sample, graded = G.grade(src, st.p, blank(src.width, src.height)), d = graded.data, n = src.width * src.height;
    var img = g.createImageData(W, H), o = img.data;
    function plot(x, y, r, gg, b) { // additive dots
      x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return;
      var i = (y * W + x) * 4; o[i] = Math.min(255, o[i] + r); o[i + 1] = Math.min(255, o[i + 1] + gg); o[i + 2] = Math.min(255, o[i + 2] + b); o[i + 3] = 255;
    }
    var pad = 6 * dpr, ih = H - pad * 2;
    if (st.scope === "wave" || st.scope === "parade") {
      var parade = st.scope === "parade", lanes = parade ? 3 : 1, lw = (W - pad * 2) / lanes, k = 26 * Math.max(1, 40000 / n);
      for (var p = 0; p < n; p++) {
        var x = p % src.width, r = d[p * 4] / 255, gg = d[p * 4 + 1] / 255, b = d[p * 4 + 2] / 255, fx = x / src.width * lw;
        if (!parade) { var yv = G.luma(r, gg, b); plot(pad + fx, pad + (1 - yv) * ih, k * 0.7, k, k * 0.75); continue; }
        plot(pad + fx, pad + (1 - r) * ih, k * 1.2, k * 0.15, k * 0.15);
        plot(pad + lw + fx, pad + (1 - gg) * ih, k * 0.15, k * 1.1, k * 0.2);
        plot(pad + 2 * lw + fx, pad + (1 - b) * ih, k * 0.25, k * 0.35, k * 1.3);
      }
      g.putImageData(img, 0, 0);
      g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 1; g.font = 9 * dpr + "px ui-monospace, Menlo, monospace"; g.fillStyle = "rgba(255,255,255,.35)";
      [0, 25, 50, 75, 100].forEach(function (v) { var yy = pad + (1 - v / 100) * ih; g.beginPath(); g.moveTo(pad, yy); g.lineTo(W - pad, yy); g.stroke(); g.fillText(String(v), 2, yy - 2); });
      if (parade) for (var l = 1; l < 3; l++) { g.beginPath(); g.moveTo(pad + l * lw, pad); g.lineTo(pad + l * lw, H - pad); g.stroke(); }
    } else if (st.scope === "vector") {
      var cx = W / 2, cy = H / 2, R = ih / 2, kv = 30 * Math.max(1, 40000 / n);
      for (var q = 0; q < n; q++) {
        var rr = d[q * 4] / 255, g2 = d[q * 4 + 1] / 255, b2 = d[q * 4 + 2] / 255, ch = G.chroma(rr, g2, b2);
        plot(cx + ch.cb * 2 * R * 1.6, cy - ch.cr * 2 * R * 1.6, kv * (0.4 + rr), kv * (0.4 + g2), kv * (0.4 + b2));
      }
      g.putImageData(img, 0, 0);
      g.strokeStyle = "rgba(255,255,255,.16)"; g.lineWidth = 1;
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      var a = G.SKIN_ANGLE * Math.PI / 180;
      g.strokeStyle = "rgba(255,170,120,.55)"; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy - Math.sin(a) * R); g.stroke();
      g.fillStyle = "rgba(255,255,255,.4)"; g.font = 9 * dpr + "px -apple-system, sans-serif";
      [["R", [1, 0, 0]], ["Y", [1, 1, 0]], ["G", [0, 1, 0]], ["C", [0, 1, 1]], ["B", [0, 0, 1]], ["M", [1, 0, 1]]].forEach(function (t) {
        var cc = G.chroma(t[1][0] * 0.75, t[1][1] * 0.75, t[1][2] * 0.75), tx = cx + cc.cb * 2 * R * 1.6, ty = cy - cc.cr * 2 * R * 1.6;
        g.strokeStyle = "rgba(255,255,255,.3)"; g.strokeRect(tx - 4 * dpr, ty - 4 * dpr, 8 * dpr, 8 * dpr); g.fillText(t[0], tx + 6 * dpr, ty + 3 * dpr);
      });
      g.fillStyle = "rgba(255,170,120,.7)"; g.fillText("skin", cx + Math.cos(a) * R * 0.9 - 24 * dpr, cy - Math.sin(a) * R * 0.9);
    } else {
      var bins = [new Float32Array(256), new Float32Array(256), new Float32Array(256)];
      for (var z = 0; z < n; z++) { bins[0][d[z * 4]]++; bins[1][d[z * 4 + 1]]++; bins[2][d[z * 4 + 2]]++; }
      var top = 1;
      for (var bi = 0; bi < 3; bi++) for (var v = 1; v < 255; v++) top = Math.max(top, bins[bi][v]);
      g.globalCompositeOperation = "lighter";
      ["rgba(229,60,60,.55)", "rgba(60,200,90,.55)", "rgba(70,120,240,.6)"].forEach(function (col, ci) {
        g.fillStyle = col; g.beginPath(); g.moveTo(pad, H - pad);
        for (var v2 = 0; v2 < 256; v2++) g.lineTo(pad + v2 / 255 * (W - pad * 2), H - pad - Math.min(1, bins[ci][v2] / top) * ih);
        g.lineTo(W - pad, H - pad); g.closePath(); g.fill();
      });
      g.globalCompositeOperation = "source-over";
    }
  }

  // ---- stage clicks: pickers and the split line ----------------------------------------------------
  function sampleAt(ev) {
    var c = $("gStage"), r = c.getBoundingClientRect(), s = st.small;
    if (!s) return null;
    var x = Math.round((ev.clientX - r.left) / r.width * (s.width - 1)), y = Math.round((ev.clientY - r.top) / r.height * (s.height - 1));
    var sum = [0, 0, 0], cnt = 0;
    for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
      var xx = Math.max(0, Math.min(s.width - 1, x + dx)), yy = Math.max(0, Math.min(s.height - 1, y + dy)), i = (yy * s.width + xx) * 4;
      sum[0] += s.data[i]; sum[1] += s.data[i + 1]; sum[2] += s.data[i + 2]; cnt++;
    }
    return sum.map(function (v) { return Math.round(v / cnt); });
  }
  var splitting = false;
  $("gStage").addEventListener("pointerdown", function (ev) {
    if (st.pick) {
      var rgb = sampleAt(ev);
      if (!rgb) return;
      var was = st.p;
      st.p = st.pick === "grey" ? G.neutralAt(st.p, rgb) : st.pick === "skin" ? G.skinAt(st.p, rgb) : st.pick === "white" ? G.whiteAt(st.p, rgb) : G.blackAt(st.p, rgb);
      var moved = G.ALL.filter(function (k) { return was[k] !== st.p[k]; }).map(function (k) { return LABELS[k] + " " + fmt(k, st.p[k]); });
      say(moved.length ? moved.join(" · ") : "Already there");
      st.look = null; refresh();
      return;
    }
    if (st.view === "split") { splitting = true; $("gStage").setPointerCapture(ev.pointerId); move(ev); }
  });
  function move(ev) { var r = $("gStage").getBoundingClientRect(); st.split = Math.max(0.02, Math.min(0.98, (ev.clientX - r.left) / r.width)); draw(); }
  $("gStage").addEventListener("pointermove", function (ev) { if (splitting) move(ev); });
  window.addEventListener("pointerup", function () { splitting = false; });

  // ---- controls ------------------------------------------------------------------------------------
  function chips(boxId, items, cur, pick) {
    var box = $(boxId); box.innerHTML = "";
    items.forEach(function (it) {
      var b = document.createElement("button"); b.textContent = it.name; b.className = it.id === cur ? "on" : "";
      b.addEventListener("click", function () { pick(it.id); refresh(); });
      box.appendChild(b);
    });
  }

  // Lumetri's own six sections. Each row is a slider that travels as far as Lumetri's does, next to a box you
  // can type a bigger number into — Lumetri accepts those too, and the slider simply sits at its end.
  function sliderRow(c) {
    var k = c.key, row = document.createElement("label"), name = document.createElement("span"),
      input = document.createElement("input"), num = document.createElement("input");
    name.textContent = c.label;
    input.type = "range"; input.min = c.slider[0]; input.max = c.slider[1]; input.step = c.slider[2]; input.id = "gs-" + k;
    num.type = "number"; num.className = "g-num"; num.min = c.hard[0]; num.max = c.hard[1]; num.step = c.slider[2]; num.id = "gn-" + k;
    row.title = c.preview ? "Double-click to reset" : "Double-click to reset · Premiere renders this one, the preview above does not";
    input.addEventListener("input", function () { st.p[k] = +input.value; st.look = null; sync(); draw(); });
    num.addEventListener("change", function () {
      var v = parseFloat(num.value);
      st.p[k] = isNaN(v) ? G.NEUTRAL[k] : Math.max(c.hard[0], Math.min(c.hard[1], v));
      st.look = null; sync(); draw();
    });
    row.addEventListener("dblclick", function (e) { if (e.target !== num) { st.p[k] = G.NEUTRAL[k]; st.look = null; refresh(); } });
    row.appendChild(name); row.appendChild(input); row.appendChild(num);
    return row;
  }
  function buildSliders() {
    var panel = $("gPanel"); panel.innerHTML = "";
    G.SECTIONS.forEach(function (sec) {
      var head = document.createElement("div"); head.className = "section"; head.textContent = sec.name;
      panel.appendChild(head);
      if (sec.note) { var p = document.createElement("p"); p.className = "g-note"; p.textContent = sec.note; panel.appendChild(p); }
      var mine = G.CONTROLS.filter(function (c) { return c.section === sec.id; });
      if (!mine.length) return;
      var box = document.createElement("div"); box.className = "sliders"; box.id = "gsec-" + sec.id;
      mine.forEach(function (c) { box.appendChild(sliderRow(c)); });
      panel.appendChild(box);
    });
  }
  function sync() {
    G.ALL.forEach(function (k) {
      var input = $("gs-" + k), num = $("gn-" + k); if (!input) return;
      if (+input.value !== st.p[k]) input.value = st.p[k];
      // plain digits, never fmt's leading "+": a number box refuses "+7.00" and goes blank
      if (document.activeElement !== num && parseFloat(num.value) !== st.p[k]) num.value = typed(k, st.p[k]);
      input.parentNode.className = st.p[k] !== G.NEUTRAL[k] ? "moved" : "";
    });
  }

  function refresh() {
    chips("gViews", VIEWS, st.view, function (id) { st.view = id; });
    chips("gPicks", PICKS, st.pick, function (id) { st.pick = st.pick === id ? null : id; });
    chips("gScopes", SCOPES, st.scope, function (id) { st.scope = id; });
    chips("gLooks", [{ id: "auto", name: "Auto" }].concat(G.LOOKS), st.look, function (id) {
      if (id === "auto" && !st.fit) return;
      // A look is a tone-and-colour recipe: it sets those twelve and leaves the rest of Lumetri as you had it,
      // the same twelve the Looks tools on the wheel write. Your vignette and HSL Secondary survive the click.
      var from = id === "auto" ? G.auto(st.fit) : G.look(id);
      for (var i = 0; i < G.KEYS.length; i++) st.p[G.KEYS[i]] = from[G.KEYS[i]];
      st.look = id;
    });
    $("gStage").className = st.pick ? "picking" : st.view === "split" ? "splitting" : "";
    $("gFalse").checked = st.falseColour;
    $("gMatch").disabled = !st.ref || !st.fit;
    sync(); draw();
  }
  $("gFalse").addEventListener("change", function () { st.falseColour = $("gFalse").checked; draw(); });

  // ---- Premiere -----------------------------------------------------------------------------------
  function run(tool, args) {
    if (!window.HaloBridge) return Promise.reject("Open this panel in Premiere Pro");
    return window.HaloBridge.run(tool, args || {}).then(function (r) { if (!r.ok) throw r.msg; return r; });
  }
  function exportFrame() {
    var path = req("path"), os = req("os"), fs = req("fs"), file = path.join(os.tmpdir(), "halocut-grade-" + Date.now() + ".png");
    return run("pr.exportFrame", { file: file }).then(function () {
      return new Promise(function (resolve, reject) {
        var tries = 0;
        (function wait() {
          var ok = false;
          try { ok = fs.statSync(file).size > 0; } catch (e) {}
          if (!ok) { if (++tries > 40) return reject("Premiere didn't write the frame"); return setTimeout(wait, 150); }
          setTimeout(function () { // read it as data, so the canvas can look at its pixels
            var img = new Image();
            img.onload = function () { resolve(img); };
            img.onerror = function () { reject("Couldn't read the frame"); };
            img.src = "data:image/png;base64," + fs.readFileSync(file).toString("base64");
          }, 60);
        })();
      });
    });
  }

  // The clip as shot: its Lumetri goes neutral for the grab and comes straight back.
  function grab() {
    if (st.busy) return;
    st.busy = true; say("Grabbing the frame at the playhead…", true);
    var info = null;
    run("pr.gradeRead", { neutral: true }).then(function (r) {
      info = r.data; st.info = info;
      if (!info.here) throw "No clip at the playhead";
      st.p = G.values(info.values); st.look = null;
      $("gName").textContent = info.here.name;
      return exportFrame();
    }).then(function (img) {
      setPicture(img); refresh();
      say(info.had ? "Read the clip's Lumetri Color · adjust, then Apply" : "No grade on this clip yet · adjust, then Apply");
    }).catch(function (m) { say(String(m)); })
      .then(function () {
        st.busy = false;
        if (info && info.had) return run("pr.gradeApply", { ids: [info.here.id], values: info.values, add: false }).catch(function (m) { say("Put the grade back by hand: " + m); });
      });
  }
  $("gGrab").addEventListener("click", grab);

  $("gApply").addEventListener("click", function () {
    if (st.busy) return;
    say("Writing to Lumetri Color…", true);
    run("pr.gradeRead").then(function (r) {
      if (!r.data.ids.length) throw "Select clips, or park the playhead on one";
      return run("pr.gradeApply", { ids: r.data.ids, values: st.p });
    }).then(function (r) { say(r.msg); }).catch(function (m) { say(String(m)); });
  });
  $("gReset").addEventListener("click", function () { st.p = G.values(); st.look = null; refresh(); say("Neutral · Apply to write it to the clip"); });

  // Documents › HaloCut › <sub> › <name>, made on the way. Returns the path, or null outside Premiere.
  function writeInto(sub, name, text) {
    if (!req) { say("Open this panel in Premiere Pro to save files"); return null; }
    var path = req("path"), fs = req("fs"), os = req("os"), dir = path.join(os.homedir(), "Documents", "HaloCut", sub);
    fs.mkdirSync(dir, { recursive: true });
    var file = path.join(dir, name);
    fs.writeFileSync(file, text, "utf8");
    return file;
  }

  $("gCube").addEventListener("click", function () {
    var name = "HaloCut " + (st.look ? st.look + " " : "") + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    try {
      var file = writeInto("LUTs", name + ".cube", G.cube(st.p, 33, name));
      if (file) say("Saved " + file + " · in Lumetri: Creative › Look › Browse");
    } catch (e) { say("Couldn't save the LUT: " + e.message); }
  });

  // ---- the colour library: grades you keep, copy off clips and paste onto many -----------------
  var LIB_KEY = "halocut.grades";

  function libLoad() { try { st.lib = G.clean(JSON.parse(localStorage.getItem(LIB_KEY) || "[]")); } catch (e) { st.lib = []; } }
  function libStore() {
    try { localStorage.setItem(LIB_KEY, JSON.stringify(st.lib)); return; } catch (e) {}
    var slim = st.lib.map(function (x) { var c = {}, k; for (k in x) c[k] = x[k]; c.thumb = ""; return c; }); // the pictures are what fill it up
    try { localStorage.setItem(LIB_KEY, JSON.stringify(slim)); st.lib = slim; } catch (e2) { say("Couldn't save your colours: no room left"); }
  }
  function libAt(id) { for (var i = 0; i < st.lib.length; i++) if (st.lib[i].id === id) return st.lib[i]; return null; }
  function chosen() { return libAt(st.libPick); }

  // A little picture of what the grade does, for colours copied off a clip with no frame to show:
  // a black-to-white ramp with a band of skin under it.
  var SWATCH = null;
  function swatchSource() {
    if (SWATCH) return SWATCH;
    var w = 48, h = 27, c = document.createElement("canvas"); c.width = w; c.height = h;
    var g = c.getContext("2d"), ramp = g.createLinearGradient(0, 0, w, 0);
    ramp.addColorStop(0, "#14141a"); ramp.addColorStop(0.5, "#8a8a92"); ramp.addColorStop(1, "#f2f2f4");
    g.fillStyle = ramp; g.fillRect(0, 0, w, h);
    g.fillStyle = "#c79c8e"; g.fillRect(0, h - 9, w, 9);
    SWATCH = g.getImageData(0, 0, w, h);
    return SWATCH;
  }
  function toUrl(out) {
    var c = document.createElement("canvas"); c.width = out.width; c.height = out.height;
    c.getContext("2d").putImageData(out, 0, 0);
    return c.toDataURL("image/jpeg", 0.72);
  }
  function swatch(p) { var s = swatchSource(); return toUrl(G.grade(s, G.values(p), blank(s.width, s.height))); }
  function thumbNow() { return st.fit ? toUrl(G.grade(st.fit, st.p, blank(st.fit.width, st.fit.height))) : swatch(st.p); }

  function libButtons() {
    var has = !!chosen();
    $("gLibPaste").disabled = !has;
    $("gLibCube").disabled = !has;
    $("gLibOut").disabled = !st.lib.length;
  }

  function libDraw() {
    var box = $("gLib"), shown = G.search(st.lib, st.libFind);
    box.innerHTML = "";
    $("gLibCount").textContent = !st.lib.length ? "" : shown.length === st.lib.length ? st.lib.length + " saved" : shown.length + " of " + st.lib.length;
    if (!shown.length) {
      var e = document.createElement("div"); e.className = "g-lib-empty";
      e.textContent = st.lib.length ? "Nothing here by that name" : "No saved colours yet · Save this colour, or Copy from clips";
      box.appendChild(e);
    }
    shown.forEach(function (s) {
      var tile = document.createElement("div"); tile.className = "g-still" + (s.id === st.libPick ? " on" : "");
      tile.setAttribute("data-id", s.id);
      tile.title = s.from ? "From " + s.from : s.name;
      var img = document.createElement("img"); img.alt = "";
      img.src = s.thumb || s._sw || (s._sw = swatch(s.values));
      var name = document.createElement("input"); name.value = s.name; name.readOnly = true; name.spellcheck = false;
      name.title = "Double-click to rename";
      var x = document.createElement("button"); x.className = "x"; x.textContent = "×"; x.title = "Forget this colour";
      tile.appendChild(img); tile.appendChild(name); tile.appendChild(x);
      if (s.lut) { var l = document.createElement("span"); l.className = "lut"; l.textContent = "LUT"; l.title = "This clip also had a LUT, and a script can't carry one across"; tile.appendChild(l); }
      tile.addEventListener("click", function (ev) {
        if (ev.target === x || (ev.target === name && !name.readOnly)) return;
        libChoose(s.id);
      });
      x.addEventListener("click", function (ev) {
        ev.stopPropagation();
        st.lib = G.drop(st.lib, s.id);
        if (st.libPick === s.id) st.libPick = null;
        libStore(); libDraw(); libButtons(); say("Forgot " + s.name);
      });
      name.addEventListener("dblclick", function () { name.readOnly = false; name.select(); });
      name.addEventListener("blur", function () {
        if (name.readOnly) return;
        name.readOnly = true;
        st.lib = G.rename(st.lib, s.id, name.value);
        libStore(); libDraw(); libButtons();
        var now = libAt(s.id); if (now) say("Renamed to " + now.name);
      });
      name.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") name.blur();
        else if (ev.key === "Escape") { name.value = s.name; name.readOnly = true; name.blur(); }
      });
      box.appendChild(tile);
    });
  }

  // Only the ring moves: drawing the grid again here would pull the tile out from under a
  // double-click, and renaming would never start.
  function libMark() {
    var tiles = $("gLib").getElementsByClassName("g-still");
    for (var i = 0; i < tiles.length; i++) tiles[i].className = "g-still" + (tiles[i].getAttribute("data-id") === st.libPick ? " on" : "");
  }

  function libChoose(id) {
    var s = libAt(id); if (!s) return;
    st.libPick = id; st.p = G.values(s.values); st.look = null;
    refresh(); libMark(); libButtons();
    say(s.name + " loaded · Paste on clips, or Apply for the clip at the playhead");
  }

  function partChips() {
    var box = $("gLibParts"); box.innerHTML = "";
    G.PARTS.forEach(function (p) {
      var b = document.createElement("button");
      b.textContent = p.name; b.className = st.parts.indexOf(p.id) >= 0 ? "on" : "";
      b.title = "Paste the " + p.name.toLowerCase() + " controls";
      b.addEventListener("click", function () {
        var i = st.parts.indexOf(p.id);
        if (i < 0) st.parts.push(p.id);
        else if (st.parts.length > 1) st.parts.splice(i, 1);
        else return say("Keep at least one part on");
        partChips();
      });
      box.appendChild(b);
    });
  }

  $("gLibFind").addEventListener("input", function () { st.libFind = $("gLibFind").value; libDraw(); });

  $("gLibSave").addEventListener("click", function () {
    var from = st.info && st.info.here ? st.info.here.name : "";
    var base = st.look ? st.look.charAt(0).toUpperCase() + st.look.slice(1) : from || "Colour";
    var s = G.still({ name: base, values: st.p, thumb: thumbNow(), from: from }, st.lib);
    st.lib = G.keep(st.lib, s); st.libPick = s.id;
    libStore(); libDraw(); libButtons();
    say("Saved as " + s.name);
  });

  $("gLibCopy").addEventListener("click", function () {
    say("Reading the colour off the clips…", true);
    run("pr.gradeReadMany").then(function (r) {
      var got = 0;
      r.data.clips.forEach(function (c) {
        if (!c.had) return;
        var s = G.still({ name: c.name, from: c.name, values: c.values, raw: c.values, lut: c.lut }, st.lib);
        s.thumb = swatch(s.values);
        st.lib = G.keep(st.lib, s); st.libPick = s.id; got++;
      });
      libStore(); libDraw(); libButtons();
      var skipped = r.data.clips.length - got;
      say("Copied " + got + (got === 1 ? " colour" : " colours") + (skipped ? " · " + skipped + " with no Lumetri Color left out" : ""));
    }).catch(function (m) { say(String(m)); });
  });

  $("gLibPaste").addEventListener("click", function () {
    var s = chosen(); if (!s) return;
    var vals = G.toPaste(s, st.parts), n = 0, k;
    for (k in vals) n++;
    if (!n) return say("Nothing to paste in those parts");
    say("Pasting " + s.name + "…", true);
    run("pr.gradeRead").then(function (r) {
      if (!r.data.ids.length) throw "Select clips, or park the playhead on one";
      return run("pr.gradeApply", { ids: r.data.ids, values: vals });
    }).then(function (r) {
      say(r.msg.replace(/^Graded/, s.name + " on") + (s.lut ? " · its LUT stays behind" : ""));
    }).catch(function (m) { say(String(m)); });
  });

  $("gLibCube").addEventListener("click", function () {
    var s = chosen(); if (!s) return;
    try {
      var name = G.fileName(s.name), file = writeInto("LUTs", name + ".cube", G.cube(G.values(s.values), 33, name));
      if (file) say("Saved " + file + " · in Lumetri: Creative › Look › Browse");
    } catch (e) { say("Couldn't save the LUT: " + e.message); }
  });

  $("gLibOut").addEventListener("click", function () {
    try {
      var name = G.fileName("HaloCut colours " + new Date().toISOString().slice(0, 10));
      var file = writeInto("Colours", name + ".json", G.toFile(st.lib));
      if (file) say("Saved " + st.lib.length + " colours to " + file);
    } catch (e) { say("Couldn't save the file: " + e.message); }
  });

  function takeFile(text) {
    var got;
    try { got = G.fromFile(text); } catch (e) { return say("That is not a HaloCut colours file"); }
    got.forEach(function (s) {
      var fresh = G.still({ name: s.name, values: s.values, raw: s.raw, lut: s.lut, from: s.from }, st.lib);
      st.lib = G.keep(st.lib, fresh);
    });
    libStore(); libDraw(); libButtons();
    say("Loaded " + got.length + (got.length === 1 ? " colour" : " colours"));
  }
  $("gLibIn").addEventListener("click", function () {
    if (window.cep && window.cep.fs && window.cep.fs.showOpenDialog && req) {
      var res = window.cep.fs.showOpenDialog(false, false, "HaloCut colours", "", ["json"]);
      if (!res || res.err || !res.data || !res.data.length) return;
      try { takeFile(req("fs").readFileSync(res.data[0], "utf8")); } catch (e) { say("Couldn't read that file: " + e.message); }
    } else $("gLibFile").click();
  });
  $("gLibFile").addEventListener("change", function () {
    var f = $("gLibFile").files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () { takeFile(rd.result); };
    rd.onerror = function () { say("Couldn't read that file"); };
    rd.readAsText(f);
    $("gLibFile").value = "";
  });

  // ---- match ----------------------------------------------------------------------------------------
  function useReference(img, label) {
    st.ref = G.stats(pixels(img, 96, 96 * (img.naturalHeight || img.height) / (img.naturalWidth || img.width)));
    $("gRef").innerHTML = ""; var t = new Image(); t.src = img.src; t.title = label; $("gRef").appendChild(t);
    refresh(); say("Reference set · press Match to it");
  }
  $("gRefGrab").addEventListener("click", function () {
    say("Grabbing the reference…", true);
    exportFrame().then(function (img) { useReference(img, "Frame at the playhead"); }).catch(function (m) { say(String(m)); });
  });
  $("gRefLoad").addEventListener("click", function () {
    if (window.cep && window.cep.fs && window.cep.fs.showOpenDialog && req) {
      var res = window.cep.fs.showOpenDialog(false, false, "Reference picture", "", ["png", "jpg", "jpeg", "tif", "tiff", "bmp"]);
      if (!res || res.err || !res.data || !res.data.length) return;
      var fs = req("fs"), file = res.data[0], ext = file.split(".").pop().toLowerCase(), img = new Image();
      img.onload = function () { useReference(img, file); };
      img.onerror = function () { say("Couldn't read that picture"); };
      img.src = "data:image/" + (ext === "jpg" ? "jpeg" : ext) + ";base64," + fs.readFileSync(file).toString("base64");
    } else $("gFile").click();
  });
  $("gFile").addEventListener("change", function () {
    var f = $("gFile").files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () { var img = new Image(); img.onload = function () { useReference(img, f.name); }; img.src = rd.result; };
    rd.readAsDataURL(f);
  });
  $("gMatch").addEventListener("click", function () {
    if (!st.ref || !st.fit) return;
    say("Matching…", true);
    setTimeout(function () { st.p = G.match(st.fit, st.ref); st.look = null; refresh(); say("Matched to the reference · Apply to write it"); }, 20);
  });

  window.addEventListener("resize", function () { st.small = null; draw(); });
  window.onHaloReady = function () { if (window.HaloBridge) grab(); };
  buildSliders();
  libLoad(); partChips(); libDraw(); libButtons();
  var demo = standIn();
  demo.onload = function () { if (!st.img) { setPicture(demo, 960, 540); refresh(); } };
  refresh();
  if (!window.HaloBridge) say("A stand-in shot: open this panel in Premiere Pro to grade yours");
})();
