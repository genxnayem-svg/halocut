/* HaloCut Caption Styles — looks, how words group into captions, the timed states that become pictures,
 * and where each word sits. Drawing happens in the panel; everything here is plain maths.
 * © 2026 Imtayz Nayem */
(function (root) {
  var SANS = "Inter, 'Helvetica Neue', Arial, sans-serif", SERIF = "Georgia, 'Times New Roman', serif", MONO = "'SF Mono', Menlo, Consolas, monospace";
  // The faces short videos use now come first in each list; when one is not on the computer the next one is used.
  var HEAVY = "Montserrat, Poppins, 'Avenir Next', 'Segoe UI', Arial, sans-serif";
  var TALL = "'Bebas Neue', Anton, Oswald, 'DIN Condensed', Impact, 'Arial Narrow', sans-serif";
  var COMIC = "'Komika Axis', Bangers, 'Luckiest Guy', 'Arial Rounded MT Bold', 'Comic Sans MS', sans-serif";
  var ROUND = "Fredoka, Nunito, 'Arial Rounded MT Bold', 'Varela Round', 'Segoe UI', sans-serif";
  var ELEGANT = "'Playfair Display', 'Cormorant Garamond', Didot, 'Bodoni 72', Baskerville, Georgia, serif";
  var SCRIPT = "'Great Vibes', 'Dancing Script', 'Snell Roundhand', 'Apple Chancery', 'Segoe Script', 'Brush Script MT', cursive";
  var TYPED = "'Courier Prime', 'American Typewriter', 'Courier New', monospace";
  var DARK = { color: "rgba(0,0,0,.55)", blur: 0.18, y: 0.06 }, SOFT = { color: "rgba(0,0,0,.5)", blur: 0.3, y: 0.04 };
  var INK = { color: "#000", width: 0.1 };
  // Colours people pick for captions, for the swatches under the colour pickers
  var COLOURS = [{ name: "White", hex: "#ffffff" }, { name: "Black", hex: "#111111" }, { name: "Yellow", hex: "#ffe600" }, { name: "Lime", hex: "#c6ff3d" },
    { name: "Green", hex: "#4be36b" }, { name: "Cyan", hex: "#39d5ff" }, { name: "Blue", hex: "#4b7bff" }, { name: "Purple", hex: "#a78bfa" },
    { name: "Pink", hex: "#ff5ca8" }, { name: "Red", hex: "#ff3b3b" }, { name: "Orange", hex: "#ff7a1a" }, { name: "Gold", hex: "#f2cf7e" }];
  // mode: line (whole caption), highlight (the spoken word stands out), karaoke (spoken words fill in),
  //       reveal (words appear as they're said), chunk (one to three big words at a time)
  // grad: [top, bottom] fills the letters with a gradient · active.glow: the spoken word glows in that colour
  var LOOKS = [
    { id: "viral", family: "Trending", name: "Viral yellow", mode: "chunk", words: 3, font: HEAVY, weight: 900, upper: true, size: 0.07, y: 0.66, fill: "#ffffff", stroke: INK, active: { fill: "#ffe600", scale: 1.1 }, motion: "pop" },
    { id: "lime-box", family: "Trending", name: "Lime box", mode: "highlight", font: HEAVY, weight: 800, size: 0.055, fill: "#ffffff", shadow: DARK, active: { bg: "#c6ff3d", fill: "#0b0b0b" }, motion: "pop" },
    { id: "tall", family: "Trending", name: "Tall caps", mode: "highlight", font: TALL, weight: 700, upper: true, size: 0.072, fill: "#ffffff", shadow: DARK, active: { fill: "#ff3b3b" }, motion: "pop" },
    { id: "comic", family: "Trending", name: "Comic pop", mode: "chunk", words: 2, font: COMIC, weight: 700, upper: true, size: 0.085, y: 0.64, fill: "#ffffff", stroke: { color: "#000", width: 0.13 }, active: { fill: "#ffdd00", scale: 1.12 }, motion: "pop" },
    { id: "glow", family: "Trending", name: "Glow word", mode: "highlight", font: HEAVY, weight: 800, size: 0.055, fill: "#ffffff", shadow: DARK, active: { fill: "#ffe14d", glow: "#ffb800", scale: 1.06 }, motion: "fade" },
    { id: "sunset", family: "Trending", name: "Sunset", mode: "chunk", words: 2, font: HEAVY, weight: 900, upper: true, size: 0.085, y: 0.64, fill: "#ffd23f", grad: ["#ffe45c", "#ff4f6d"], stroke: { color: "#000", width: 0.08 }, motion: "pop" },
    { id: "aqua", family: "Trending", name: "Aqua word", mode: "highlight", font: HEAVY, weight: 800, upper: true, size: 0.055, fill: "#ffffff", stroke: { color: "#000", width: 0.09 }, active: { fill: "#5ef2ff", grad: ["#7df9ff", "#4b7bff"], scale: 1.08 }, motion: "pop" },
    { id: "paper", family: "Trending", name: "White box", mode: "highlight", font: HEAVY, weight: 800, size: 0.055, fill: "#ffffff", shadow: DARK, active: { bg: "#ffffff", fill: "#111111" }, motion: "pop" },
    { id: "round", family: "Trending", name: "Soft round", mode: "reveal", font: ROUND, weight: 700, size: 0.052, fill: "#ffffff", shadow: SOFT, active: { fill: "#ff9de1" }, motion: "none" },
    { id: "typed", family: "Trending", name: "Typewriter", mode: "reveal", font: TYPED, weight: 700, size: 0.044, fill: "#ffffff", bg: { color: "rgba(0,0,0,.7)", pad: 0.34, radius: 0.1 }, motion: "none" },
    { id: "wed-serif", family: "Wedding", name: "Elegant serif", mode: "line", font: ELEGANT, weight: 500, size: 0.05, y: 0.84, fill: "#ffffff", shadow: SOFT, motion: "fade" },
    { id: "wed-italic", family: "Wedding", name: "Film italic", mode: "line", font: ELEGANT, weight: 500, italic: true, size: 0.048, y: 0.86, fill: "#fff3c9", shadow: SOFT, motion: "fade" },
    { id: "wed-script", family: "Wedding", name: "Script", mode: "line", font: SCRIPT, weight: 400, size: 0.075, y: 0.82, fill: "#ffffff", shadow: SOFT, motion: "fade" },
    { id: "wed-gold", family: "Wedding", name: "Gold serif", mode: "line", font: ELEGANT, weight: 600, size: 0.052, y: 0.84, fill: "#f2cf7e", grad: ["#fbe9b0", "#c9973f"], shadow: SOFT, motion: "fade" },
    { id: "wed-caps", family: "Wedding", name: "Quiet capitals", mode: "line", font: ELEGANT, weight: 500, upper: true, size: 0.036, y: 0.88, fill: "#ffffff", shadow: SOFT, motion: "fade" },
    { id: "wed-vows", family: "Wedding", name: "Vows, word by word", mode: "reveal", font: ELEGANT, weight: 500, italic: true, size: 0.05, y: 0.84, fill: "#ffffff", shadow: SOFT, active: { fill: "#f2cf7e" }, motion: "none" },
    { id: "clean", family: "Clean", name: "Clean", mode: "line", weight: 700, size: 0.05, fill: "#ffffff", shadow: DARK, motion: "fade" },
    { id: "subtle", family: "Clean", name: "Subtle", mode: "line", weight: 600, size: 0.042, y: 0.87, fill: "#f4f2f7", shadow: DARK, motion: "none" },
    { id: "serif", family: "Clean", name: "Serif", mode: "line", font: SERIF, weight: 700, italic: true, size: 0.052, fill: "#ffffff", shadow: DARK, motion: "fade" },
    { id: "yellow", family: "Highlight", name: "Yellow word", mode: "highlight", weight: 800, upper: true, size: 0.055, fill: "#ffffff", stroke: { color: "#000", width: 0.09 }, active: { fill: "#ffd43b", scale: 1.08 }, motion: "pop" },
    { id: "green", family: "Highlight", name: "Green word", mode: "highlight", weight: 800, upper: true, size: 0.055, fill: "#ffffff", stroke: { color: "#000", width: 0.09 }, active: { fill: "#4be36b", scale: 1.08 }, motion: "pop" },
    { id: "pink", family: "Highlight", name: "Pink word", mode: "highlight", weight: 800, upper: true, size: 0.055, fill: "#ffffff", stroke: { color: "#000", width: 0.09 }, active: { fill: "#ff5ca8", scale: 1.08 }, motion: "pop" },
    { id: "cyan", family: "Highlight", name: "Cyan word", mode: "highlight", weight: 800, upper: true, size: 0.055, fill: "#ffffff", stroke: { color: "#000", width: 0.09 }, active: { fill: "#39d5ff", scale: 1.08 }, motion: "pop" },
    { id: "red", family: "Highlight", name: "Red word", mode: "highlight", weight: 800, upper: true, size: 0.055, fill: "#ffffff", stroke: { color: "#000", width: 0.09 }, active: { fill: "#ff3b3b", scale: 1.08 }, motion: "pop" },
    { id: "orange", family: "Highlight", name: "Orange word", mode: "highlight", weight: 800, upper: true, size: 0.055, fill: "#ffffff", stroke: { color: "#000", width: 0.09 }, active: { fill: "#ff7a1a", scale: 1.08 }, motion: "pop" },
    { id: "box-orange", family: "Box", name: "Orange box", mode: "highlight", weight: 800, size: 0.055, fill: "#ffffff", shadow: DARK, active: { bg: "#ff7a1a" }, motion: "pop" },
    { id: "box-blue", family: "Box", name: "Blue box", mode: "highlight", weight: 800, size: 0.055, fill: "#ffffff", shadow: DARK, active: { bg: "#2f6bff" }, motion: "pop" },
    { id: "box-purple", family: "Box", name: "Purple box", mode: "highlight", weight: 800, size: 0.055, fill: "#ffffff", shadow: DARK, active: { bg: "#8b5cf6" }, motion: "pop" },
    { id: "box-red", family: "Box", name: "Red box", mode: "highlight", weight: 800, size: 0.055, fill: "#ffffff", shadow: DARK, active: { bg: "#ff3b3b" }, motion: "pop" },
    { id: "box-green", family: "Box", name: "Green box", mode: "highlight", weight: 800, size: 0.055, fill: "#ffffff", shadow: DARK, active: { bg: "#22c55e" }, motion: "pop" },
    { id: "box-yellow", family: "Box", name: "Yellow box", mode: "highlight", weight: 800, size: 0.055, fill: "#ffffff", shadow: DARK, active: { bg: "#ffe600", fill: "#111111" }, motion: "pop" },
    { id: "kara-gold", family: "Karaoke", name: "Gold fill", mode: "karaoke", weight: 800, size: 0.055, fill: "#ffd43b", dim: "#ffffff", stroke: { color: "#000", width: 0.08 }, motion: "fade" },
    { id: "kara-cyan", family: "Karaoke", name: "Cyan fill", mode: "karaoke", weight: 800, size: 0.055, fill: "#39d5ff", dim: "rgba(255,255,255,.6)", shadow: DARK, motion: "fade" },
    { id: "kara-pink", family: "Karaoke", name: "Pink fill", mode: "karaoke", weight: 800, size: 0.055, fill: "#ff5ca8", dim: "#ffffff", stroke: { color: "#000", width: 0.08 }, motion: "fade" },
    { id: "kara-green", family: "Karaoke", name: "Green fill", mode: "karaoke", weight: 800, size: 0.055, fill: "#4be36b", dim: "rgba(255,255,255,.6)", shadow: DARK, motion: "fade" },
    { id: "stack", family: "Bold", name: "Two at a time", mode: "chunk", words: 2, weight: 900, upper: true, size: 0.085, y: 0.62, fill: "#ffffff", stroke: { color: "#000", width: 0.1 }, motion: "pop" },
    { id: "one", family: "Bold", name: "One word", mode: "chunk", words: 1, weight: 900, upper: true, size: 0.1, y: 0.6, fill: "#ffe14d", stroke: { color: "#000", width: 0.1 }, motion: "pop" },
    { id: "three", family: "Bold", name: "Three, red word", mode: "chunk", words: 3, weight: 900, upper: true, size: 0.075, y: 0.62, fill: "#ffffff", stroke: { color: "#000", width: 0.1 }, active: { fill: "#ff4d4d" }, motion: "pop" },
    { id: "four", family: "Bold", name: "Four, green word", mode: "chunk", words: 4, weight: 900, upper: true, size: 0.065, y: 0.64, fill: "#ffffff", stroke: { color: "#000", width: 0.1 }, active: { fill: "#4be36b" }, motion: "pop" },
    { id: "outline", family: "Outline", name: "Black outline", mode: "line", weight: 800, size: 0.052, fill: "#ffffff", stroke: { color: "#000", width: 0.14 }, motion: "none" },
    { id: "neon", family: "Outline", name: "Neon glow", mode: "line", weight: 700, size: 0.052, fill: "#ffffff", shadow: { color: "rgba(54,194,255,.95)", blur: 0.45, y: 0 }, motion: "fade" },
    { id: "neon-pink", family: "Outline", name: "Pink neon", mode: "line", weight: 700, size: 0.052, fill: "#ffffff", shadow: { color: "rgba(255,70,170,.95)", blur: 0.45, y: 0 }, motion: "fade" },
    { id: "neon-green", family: "Outline", name: "Green neon", mode: "line", weight: 700, size: 0.052, fill: "#ffffff", shadow: { color: "rgba(80,255,130,.95)", blur: 0.45, y: 0 }, motion: "fade" },
    { id: "outline-white", family: "Outline", name: "White outline", mode: "line", weight: 800, size: 0.052, fill: "#111111", stroke: { color: "#ffffff", width: 0.14 }, motion: "none" },
    { id: "bubble-dark", family: "Bubble", name: "Dark bubble", mode: "line", weight: 700, size: 0.046, fill: "#ffffff", bg: { color: "rgba(14,11,18,.84)", pad: 0.42, radius: 0.36 }, motion: "rise" },
    { id: "bubble-light", family: "Bubble", name: "Light bubble", mode: "line", weight: 700, size: 0.046, fill: "#16121a", bg: { color: "#ffffff", pad: 0.42, radius: 0.36 }, motion: "rise" },
    { id: "bubble-brand", family: "Bubble", name: "Pink bubble", mode: "line", weight: 800, size: 0.046, fill: "#ffffff", bg: { color: "#e8457c", pad: 0.42, radius: 0.36 }, motion: "rise" },
    { id: "bubble-yellow", family: "Bubble", name: "Yellow bubble", mode: "line", weight: 800, size: 0.046, fill: "#111111", bg: { color: "#ffe600", pad: 0.42, radius: 0.36 }, motion: "rise" },
    { id: "bubble-blue", family: "Bubble", name: "Blue bubble", mode: "line", weight: 700, size: 0.046, fill: "#ffffff", bg: { color: "#2f6bff", pad: 0.42, radius: 0.36 }, motion: "rise" },
    { id: "type", family: "Reveal", name: "Word by word", mode: "reveal", weight: 700, size: 0.05, fill: "#ffffff", shadow: DARK, motion: "none" },
    { id: "type-pop", family: "Reveal", name: "Word pop", mode: "reveal", weight: 800, upper: true, size: 0.055, fill: "#ffffff", stroke: { color: "#000", width: 0.09 }, active: { fill: "#ffd43b", scale: 1.15 }, motion: "none" },
    { id: "type-box", family: "Reveal", name: "Bubble reveal", mode: "reveal", weight: 700, size: 0.046, fill: "#ffffff", bg: { color: "rgba(14,11,18,.84)", pad: 0.42, radius: 0.36 }, motion: "none" },
    { id: "lower", family: "Minimal", name: "lowercase", mode: "line", weight: 500, lower: true, size: 0.042, fill: "#ffffff", shadow: { color: "rgba(0,0,0,.4)", blur: 0.12, y: 0.04 }, motion: "fade" },
    { id: "mono", family: "Minimal", name: "Mono tag", mode: "line", font: MONO, weight: 600, size: 0.038, fill: "#ffffff", bg: { color: "rgba(0,0,0,.62)", pad: 0.3, radius: 0.12 }, motion: "none" },
  ];
  var FAMILIES = [];
  LOOKS.forEach(function (l) { if (FAMILIES.indexOf(l.family) < 0) FAMILIES.push(l.family); });

  function look(id) { for (var i = 0; i < LOOKS.length; i++) if (LOOKS[i].id === id) return LOOKS[i]; return LOOKS[0]; }

  // The look with your changes on top: { size, y, font, fill, accent, upper, lower, motion, maxChars, words }
  function styled(id, own) {
    var base = look(id), o = {}, k;
    for (k in base) o[k] = base[k];
    own = own || {};
    for (k in own) if (own[k] !== undefined && own[k] !== null && own[k] !== "") o[k] = own[k];
    if (own.fill) delete o.grad; // your colour, not the look's gradient
    if (own.accent) {
      o.active = {}; for (k in base.active || {}) o.active[k] = base.active[k];
      delete o.active.grad;
      if (base.mode === "karaoke") { o.fill = own.accent; delete o.grad; }
      else if (o.active.bg) o.active.bg = own.accent;
      else { o.active.fill = own.accent; if (o.active.glow) o.active.glow = own.accent; }
    }
    if (o.y === undefined) o.y = 0.8;
    o.font = o.font || SANS;
    return o;
  }

  function cased(text, L) { return L.upper ? text.toUpperCase() : L.lower ? text.toLowerCase() : text; }

  // Words → captions. Chunk looks: a few words at a time. Others: up to maxChars, a new caption after a stop or a pause.
  function group(words, L) {
    var lines = [], cur = null, maxChars = L.maxChars || 32, max = L.mode === "chunk" ? (L.words || 2) : 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i], prev = words[i - 1];
      var brk = !cur || (prev && w.start - prev.end > (max ? 0.35 : 0.6)) || (prev && /[.?!।]$/.test(prev.text))
        || (max ? cur.words.length >= max : (cur.text + " " + w.text).length > maxChars || w.end - cur.start > 3.5);
      if (brk) { cur = { start: w.start, end: w.end, text: w.text, words: [w] }; lines.push(cur); }
      else { cur.text += " " + w.text; cur.end = w.end; cur.words.push(w); }
    }
    return lines;
  }

  // The timeline of pictures: one per caption for line looks, one per spoken word otherwise.
  // Frame-snapped, in order, never overlapping. Each: { line, active, start, end, first }
  function states(lines, L, fps) {
    var out = [], snap = function (t) { return Math.round(t * fps) / fps; }, perWord = L.mode !== "line";
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i], next = lines[i + 1], end = ln.end + 0.4;
      if (next && next.start < end + 0.25) end = next.start; // close gaps: no flicker between captions
      if (!perWord) { push(i, -1, ln.start, end, true); continue; }
      for (var k = 0; k < ln.words.length; k++) push(i, k, k ? ln.words[k].start : ln.start, k < ln.words.length - 1 ? ln.words[k + 1].start : end, k === 0);
    }
    function push(line, active, s, e, first) {
      s = snap(s); e = snap(e);
      var last = out[out.length - 1];
      if (last && s < last.end) s = last.end;
      if (e - s < 1 / fps - 1e-9) { if (last && last.line === line && !first) { last.end = Math.max(last.end, e); } return; }
      out.push({ line: line, active: active, start: Math.round(s * 1e6) / 1e6, end: Math.round(e * 1e6) / 1e6, first: first });
    }
    return out;
  }

  function fontOf(L, px) { return (L.italic ? "italic " : "") + (L.weight || 700) + " " + Math.round(px) + "px " + (L.font || SANS); }

  // Where every word goes, in frame pixels: rows centred, at most `maxRows` (2), the block centred on y.
  // measure(text, font) → width in px.
  function layout(texts, L, frame, measure) {
    var size = L.size * frame.h, font = fontOf(L, size), maxW = frame.w * 0.84;
    // a little more than a space: heavy, outlined and boxed words need the room
    var space = measure(" ", font) + size * (0.08 + (L.stroke ? L.stroke.width : 0) + (L.active && L.active.bg ? 0.2 : 0));
    var words = texts.map(function (t) { var c = cased(t, L); return { text: c, w: measure(c, font) }; });
    var rows = [[]], widths = [0];
    for (var i = 0; i < words.length; i++) {
      var r = rows.length - 1, add = (rows[r].length ? space : 0) + words[i].w;
      if (rows[r].length && widths[r] + add > maxW && rows.length < (L.maxRows || 2)) { rows.push([]); widths.push(0); r++; add = words[i].w; }
      rows[r].push(i); widths[r] += add;
    }
    var lh = size * 1.2, top = L.y * frame.h - rows.length * lh / 2, box = null;
    rows.forEach(function (row, ri) {
      var x = (frame.w - widths[ri]) / 2, cy = top + lh * (ri + 0.5);
      row.forEach(function (wi, j) {
        if (j) x += space;
        words[wi].x = x; words[wi].y = cy; words[wi].row = ri; x += words[wi].w;
      });
      var rb = { x: (frame.w - widths[ri]) / 2, y: cy - lh / 2, w: widths[ri], h: lh };
      box = box ? { x: Math.min(box.x, rb.x), y: box.y, w: Math.max(box.x + box.w, rb.x + rb.w) - Math.min(box.x, rb.x), h: rb.y + rb.h - box.y } : rb;
    });
    return { size: size, font: font, words: words, rows: rows.length, lineHeight: lh, box: box || { x: frame.w / 2, y: L.y * frame.h, w: 0, h: 0 } };
  }

  // How each word looks in a state: hidden, its colour (or gradient), its scale, whether it sits in the word box, its glow.
  function wordLook(L, state, j) {
    var a = state.active, act = L.active || {};
    if (L.mode === "reveal" && j > a) return null;
    if (L.mode === "karaoke") return { fill: j <= a ? L.fill : L.dim, grad: j <= a && L.grad ? L.grad : null, scale: 1, box: null, glow: null };
    var on = j === a && L.mode !== "line";
    return { fill: on && act.fill ? act.fill : L.fill, grad: on && (act.grad || act.fill) ? act.grad || null : L.grad || null,
      scale: on && act.scale ? act.scale : 1, box: on && act.bg ? act.bg : null, glow: on && act.glow ? act.glow : null };
  }

  // .srt → words, spread over each caption by length (no word timings in an .srt).
  function fromSrt(text) {
    var words = [], blocks = String(text).replace(/\r/g, "").split(/\n\s*\n/);
    function sec(t) { var m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(t); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000 : null; }
    blocks.forEach(function (b) {
      var ls = b.split("\n").filter(function (l) { return l.trim(); }), ti = -1;
      for (var i = 0; i < ls.length; i++) if (ls[i].indexOf("-->") > 0) { ti = i; break; }
      if (ti < 0) return;
      var parts = ls[ti].split("-->"), s = sec(parts[0]), e = sec(parts[1]);
      var ws = ls.slice(ti + 1).join(" ").replace(/<[^>]+>/g, "").split(/\s+/).filter(Boolean);
      if (s === null || e === null || !ws.length) return;
      var total = 0; ws.forEach(function (w) { total += w.length + 1; });
      var t = s;
      ws.forEach(function (w) { var d = (e - s) * (w.length + 1) / total; words.push({ text: w, start: t, end: t + d }); t += d; });
    });
    return words;
  }

  // An edited caption: same timing, its new words spread over it when the count changed.
  function retext(line, text) {
    var ws = String(text).split(/\s+/).filter(Boolean);
    if (!ws.length) return null;
    if (ws.length === line.words.length) return ws.map(function (w, i) { return { text: w, start: line.words[i].start, end: line.words[i].end }; });
    var total = 0; ws.forEach(function (w) { total += w.length + 1; });
    var t = line.start;
    return ws.map(function (w) { var d = (line.end - line.start) * (w.length + 1) / total, o = { text: w, start: t, end: t + d }; t += d; return o; });
  }

  var api = { LOOKS: LOOKS, FAMILIES: FAMILIES, COLOURS: COLOURS, look: look, styled: styled, cased: cased, group: group, states: states,
    fontOf: fontOf, layout: layout, wordLook: wordLook, fromSrt: fromSrt, retext: retext };
  if (typeof module === "object" && module.exports) module.exports = api;
  // in the panels Node is switched on, so `module` exists there too: the page still needs the global
  if (typeof window !== "undefined") window.HaloStyles = api; else if (typeof module !== "object") root.HaloStyles = api;
})(typeof self !== "undefined" ? self : this);
