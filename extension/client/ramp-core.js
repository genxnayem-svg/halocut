/* HaloCut speed ramps (time ramping): the presets, and the shape of the speed change.
 * A preset's shape is a list of [u, which]: u runs 0 → 1 across the ramp, which is 0 for normal
 * speed and 1 for the speed you chose. Premiere gets the points; it eases between them itself.
 * © 2026 Imtayz Nayem */
(function (root) {
  var NORMAL = 100;

  // Each preset's own slider: how slow, or how fast, the ramp goes.
  var RANGE = {
    slow: { min: 5, max: 90, step: 5, start: 25, label: "Slow to" },
    fast: { min: 150, max: 1000, step: 50, start: 400, label: "Speed to" },
    freeze: { min: 1, max: 20, step: 1, start: 4, label: "Almost stops at" },
  };

  var RAMPS = [
    { id: "slow", name: "Slow down", dir: "slow", hint: "Eases down, and stays slow", shape: [[0, 0], [1, 1]] },
    { id: "fast", name: "Speed up", dir: "fast", hint: "Eases up, and stays fast", shape: [[0, 0], [1, 1]] },
    { id: "dip", name: "Slow moment", dir: "slow", hint: "Slows for a moment, then back to normal", shape: [[0, 0], [0.32, 1], [0.68, 1], [1, 0]] },
    { id: "whip", name: "Fast moment", dir: "fast", hint: "Races for a moment, then back to normal", shape: [[0, 0], [0.3, 1], [0.7, 1], [1, 0]] },
    { id: "catch", name: "Ramp in", dir: "slow", hint: "Starts slow and catches up to normal", shape: [[0, 1], [1, 0]] },
    { id: "freeze", name: "Freeze and go", dir: "freeze", hint: "Almost stops, then runs again", shape: [[0, 0], [0.28, 1], [0.72, 1], [1, 0]] },
  ];

  function look(id) {
    for (var i = 0; i < RAMPS.length; i++) if (RAMPS[i].id === id) return RAMPS[i];
    return RAMPS[0];
  }
  function range(id) { return RANGE[look(id).dir]; }

  // The chosen speed, kept inside the preset's own range and on its step
  function amount(id, v) {
    var r = range(id), given = v === undefined || v === null || v === "" || isNaN(+v) ? r.start : +v;
    var n = Math.round(given / r.step) * r.step;
    return Math.max(r.min, Math.min(r.max, n));
  }

  // The preset as speeds: [[u, percent], …], for Premiere and for the graph
  function points(id, v) {
    var pct = amount(id, v);
    return look(id).shape.map(function (p) { return [p[0], p[1] ? pct : NORMAL]; });
  }

  function smooth(p) { return p * p * (3 - 2 * p); } // eased, so the speed change is a ramp and not a jump

  // The speed at u, eased between the points. The same easing Premiere is asked for.
  function speedAt(pts, u) {
    if (u <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      if (u > pts[i][0]) continue;
      var a = pts[i - 1], b = pts[i];
      if (a[1] === b[1] || b[0] === a[0]) return b[1];
      return a[1] + (b[1] - a[1]) * smooth((u - a[0]) / (b[0] - a[0]));
    }
    return pts[pts.length - 1][1];
  }

  // The whole curve, sampled: for drawing it, and for checking what Premiere will play
  function curve(pts, samples) {
    var n = samples || 24, out = [];
    for (var i = 0; i <= n; i++) out.push([i / n, speedAt(pts, i / n)]);
    return out;
  }

  // How much of the shot the ramp uses up: 1 = as long as the ramp itself. Under 1 the clip
  // shows less of the shot (slower), over 1 it needs more footage than the clip holds.
  function mediaUsed(pts, samples) {
    var c = curve(pts, samples || 48), sum = 0;
    for (var i = 1; i < c.length; i++) sum += ((c[i - 1][1] + c[i][1]) / 2 / NORMAL) * (c[i][0] - c[i - 1][0]);
    return sum;
  }

  var api = { NORMAL: NORMAL, RAMPS: RAMPS, RANGE: RANGE, look: look, range: range, amount: amount,
    points: points, speedAt: speedAt, curve: curve, mediaUsed: mediaUsed };
  if (typeof module === "object" && module.exports) module.exports = api;
  // in the panels Node is switched on, so `module` exists there too: the page still needs the global
  if (typeof window !== "undefined") window.HaloRamp = api; else if (typeof module !== "object") root.HaloRamp = api;
})(typeof self !== "undefined" ? self : this);
