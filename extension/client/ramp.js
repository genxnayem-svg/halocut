/* HaloCut Speed ramp: pick a ramp, see the speed curve, write it as Premiere's Time Remapping keys.
 * © 2026 Imtayz Nayem */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var R = window.HaloRamp;
  if (!R || !$("rPresets")) return;
  var st = { id: "dip", amount: R.range("dip").start, seconds: 1, where: "playhead" };

  function saved(key, fallback) { try { var v = JSON.parse(localStorage.getItem(key)); return v === null ? fallback : v; } catch (e) { return fallback; } }
  function store() { try { localStorage.setItem("halocut.ramp", JSON.stringify(st)); } catch (e) {} }
  function say(text, busy) { $("rSum").className = "sum" + (busy ? " busy" : ""); $("rSumText").textContent = text; }

  function presets() {
    var box = $("rPresets");
    box.innerHTML = "";
    R.RAMPS.forEach(function (p) {
      var b = document.createElement("button");
      b.textContent = p.name;
      b.title = p.hint;
      b.className = p.id === st.id ? "on" : "";
      b.addEventListener("click", function () {
        if (st.id !== p.id && R.look(st.id).dir !== p.dir) st.amount = R.range(p.id).start;
        st.id = p.id; st.amount = R.amount(p.id, st.amount);
        refresh();
      });
      box.appendChild(b);
    });
  }

  // ---- the graph: speed over the ramp, on a log scale so 25% and 400% both read -------------
  function draw() {
    var c = $("rGraph"), dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    if (!W) return;
    if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    var g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    var pad = 10, x0 = pad + 22, x1 = W - pad, y0 = pad, y1 = H - pad - 10;
    var lo = Math.log(4), hi = Math.log(1100);
    function y(pct) { return y1 - ((Math.log(Math.max(4, pct)) - lo) / (hi - lo)) * (y1 - y0); }
    // the lines for normal speed and for the speed you chose
    [[100, "rgba(255,255,255,.22)", "100%"], [st.amount, "rgba(var(--accent1-rgb), .45)", st.amount + "%"]].forEach(function (m) {
      g.strokeStyle = m[1];
      g.beginPath(); g.moveTo(x0, y(m[0])); g.lineTo(x1, y(m[0])); g.stroke();
      g.fillStyle = m[1]; g.font = "9px ui-monospace, Menlo, monospace"; g.textAlign = "right"; g.textBaseline = "middle";
      g.fillText(m[2], x0 - 4, y(m[0]));
    });
    // the ramp sits inside the clip: a little normal speed before and after it
    var pts = R.points(st.id, st.amount), c0 = R.curve(pts, 60), lead = 0.12;
    function X(u) { return x0 + (lead + u * (1 - lead * 2)) * (x1 - x0); }
    g.strokeStyle = "rgba(255,255,255,.1)";
    g.beginPath(); g.moveTo(X(0), y0); g.lineTo(X(0), y1); g.moveTo(X(1), y0); g.lineTo(X(1), y1); g.stroke();
    var grad = g.createLinearGradient(x0, 0, x1, 0);
    grad.addColorStop(0, "#5a4bd6"); grad.addColorStop(0.5, "#b0428f"); grad.addColorStop(1, "#ff8a3d");
    g.strokeStyle = grad; g.lineWidth = 2; g.lineJoin = "round";
    g.beginPath();
    g.moveTo(x0, y(c0[0][1]));
    for (var i = 0; i < c0.length; i++) g.lineTo(X(c0[i][0]), y(c0[i][1]));
    g.lineTo(x1, y(c0[c0.length - 1][1]));
    g.stroke();
    g.lineWidth = 1;
    // the ramp's length, kept out of the curve's way: above it when the speed drops, below when it climbs
    g.fillStyle = "rgba(255,255,255,.45)"; g.textAlign = "center"; g.textBaseline = "top";
    g.fillText(st.seconds.toFixed(1) + " s", (X(0) + X(1)) / 2, st.amount < 100 ? y0 : y1 + 2);
  }

  // ---- the two sliders --------------------------------------------------------------------
  function controls() {
    var r = R.range(st.id), el = $("rAmount");
    $("rAmountName").textContent = r.label;
    el.min = r.min; el.max = r.max; el.step = r.step; el.value = st.amount;
    $("rAmountOut").textContent = st.amount + " %";
    $("rLen").value = st.seconds;
    $("rLenOut").textContent = st.seconds.toFixed(1) + " s";
    $("rWhere").value = st.where;
    var used = R.mediaUsed(R.points(st.id, st.amount));
    $("rNote").textContent = used > 1.05
      ? "Uses about " + (Math.round(used * 10) / 10) + "× the ramp's length of the shot: with nothing left after the clip's out point, Premiere holds the last frame."
      : "Uses about " + (Math.round(used * 100)) + "% of the ramp's length of the shot, so you see less of it.";
  }

  $("rAmount").addEventListener("input", function () { st.amount = R.amount(st.id, $("rAmount").value); controls(); draw(); store(); });
  $("rLen").addEventListener("input", function () { st.seconds = +$("rLen").value; controls(); draw(); store(); });
  $("rWhere").addEventListener("change", function () { st.where = $("rWhere").value; store(); });

  // ---- Premiere ---------------------------------------------------------------------------
  function run(tool, args) {
    if (!window.HaloBridge) return say("Open this panel in Premiere Pro to ramp a clip");
    say("Writing the ramp…", true);
    window.HaloBridge.run(tool, args || {}).then(function (res) { say(res.msg); });
  }
  $("rApply").addEventListener("click", function () {
    run("pr.rampApply", { points: R.points(st.id, st.amount), seconds: st.seconds, where: st.where });
  });
  $("rClear").addEventListener("click", function () { run("pr.rampClear"); });

  function refresh() { presets(); controls(); draw(); store(); }

  var keep = saved("halocut.ramp", null);
  if (keep && R.look(keep.id).id === keep.id) {
    st.id = keep.id; st.amount = R.amount(keep.id, keep.amount);
    st.seconds = Math.max(0.2, Math.min(4, +keep.seconds || 1));
    st.where = keep.where === "start" || keep.where === "end" ? keep.where : "playhead";
  }
  refresh();
  window.addEventListener("resize", draw);
  if (!window.HaloBridge) say("A stand-in preview: open this panel in Premiere Pro to ramp a clip");
})();
