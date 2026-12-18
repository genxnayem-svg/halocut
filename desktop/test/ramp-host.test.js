// pr.rampApply / pr.rampClear: eased Time Remapping keys on a pretend clip, in both of Premiere's speed units.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const R = require('../../extension/client/ramp-core');
const jsx = (f) => fs.readFileSync(path.join(__dirname, '../../extension/jsx', f), 'utf8');
const list = (a) => { Object.defineProperty(a, 'numItems', { get() { return a.length; } }); return a; };
const tracksOf = (a) => { Object.defineProperty(a, 'numTracks', { get() { return a.length; } }); return a; };

function prop(v) {
  return { displayName: 'Speed', v, keys: [], tv: false,
    getValue() { return this.v; }, setValue(x) { this.v = x; },
    isTimeVarying() { return this.tv; }, setTimeVarying(b) { this.tv = b; if (!b) this.keys = []; },
    find(t) { return this.keys.find((k) => Math.abs(k.t - t) < 1e-6); },
    getKeys() { return this.keys.slice().sort((a, b) => a.t - b.t).map((k) => ({ seconds: k.t })); },
    addKey(t) { if (!this.find(t.seconds)) this.keys.push({ t: t.seconds, v: this.v }); },
    setValueAtKey(t, x) { this.find(t.seconds).v = x; }, getValueAtKey(t) { return this.find(t.seconds).v; },
    removeKeyRange(a, b) { this.keys = this.keys.filter((k) => k.t < a.seconds - 1e-6 || k.t > b.seconds + 1e-6); },
    sorted() { return this.keys.slice().sort((a, b) => a.t - b.t); } };
}

let id = 0;
function clip(start, len, inPt, remap = true) {
  const speed = prop(remap === 'mult' ? 1 : 100);
  const comps = [{ matchName: 'AE.ADBE Motion', displayName: 'Motion', properties: list([prop(0)]) }];
  if (remap) comps.push({ matchName: 'AE.ADBE Time Remapping', displayName: 'Time Remapping', properties: list([speed]) });
  return { nodeId: 'c' + ++id, mediaType: 'Video', projectItem: { name: 'Shot.mov' }, components: list(comps), speed,
    start: { seconds: start }, end: { seconds: start + len }, inPoint: { seconds: inPt },
    isAdjustmentLayer: () => false };
}

function make(clips, at = 0) {
  const s = { name: 'HaloCut Test', _sel: [], _at: at, videoTracks: tracksOf([{ clips: list(clips), isLocked: () => false }]), audioTracks: tracksOf([]),
    getSelection() { return this._sel; }, getPlayerPosition() { return { seconds: this._at }; },
    getSettings: () => ({ videoFrameRate: { seconds: 1 / 25 } }) };
  const ctx = { BridgeTalk: { appName: 'premierepro' }, Time: function () { this.seconds = 0; },
    app: { version: '26', project: { activeSequence: s }, enableQE() {} }, qe: { project: {} } };
  vm.createContext(ctx);
  vm.runInContext(jsx('host.jsx'), ctx);
  vm.runInContext(jsx('premiere.jsx'), ctx);
  return { s, ctx, run: (t, a) => JSON.parse(ctx.EW.run(t, JSON.stringify(a || {}))) };
}

// ---- a 1 s Slow moment, from the playhead, on a clip that starts 10 s in and 3 s into its own shot
const dip = R.points('dip', 25);
let c = clip(10, 4, 3);
let P = make([c], 11);
P.s._sel = [c];
let r = P.run('pr.rampApply', { points: dip, seconds: 1, where: 'playhead' });
assert.ok(r.ok && /Speed ramp on 1 clip · down to 25% · 25 keyframes/.test(r.msg), r.msg);
assert.ok(c.speed.tv, 'Time Remapping is keyframed now');
let ks = c.speed.sorted();
assert.strictEqual(ks.length, 25, '24 samples: 25 keys');
assert.ok(Math.abs(ks[0].t - 4) < 1e-9, 'keys sit in clip time: in point + how far the playhead is into the clip');
assert.ok(Math.abs(ks[24].t - 5) < 1e-9, 'and run for the ramp’s length');
assert.strictEqual(ks[0].v, 100);
assert.strictEqual(ks[24].v, 100);
assert.strictEqual(ks[12].v, 25, 'slowest in the middle');
// eased, and never faster than normal or slower than asked
for (const k of ks) assert.ok(k.v >= 25 && k.v <= 100, String(k.v));
assert.ok(ks[1].v > 95 && ks[1].v < 100, 'leaves 100% gently: ' + ks[1].v);
for (let i = 1; i <= 12; i++) assert.ok(ks[i].v <= ks[i - 1].v, 'only slows on the way down');
for (let i = 13; i < 25; i++) assert.ok(ks[i].v >= ks[i - 1].v, 'and only speeds up on the way back');
// the same ramp again replaces the keys in that stretch instead of piling up
r = P.run('pr.rampApply', { points: dip, seconds: 1, where: 'playhead' });
assert.ok(r.ok && c.speed.sorted().length === 25, 'ramped twice: still 25 keys');

// ---- where it sits: the clip's start, its end, and the playhead clamped inside the clip
c = clip(10, 4, 3); P = make([c], 11); P.s._sel = [c];
P.run('pr.rampApply', { points: dip, seconds: 1.5, where: 'start' });
assert.ok(Math.abs(c.speed.sorted()[0].t - 3) < 1e-9, 'at the clip’s start');
assert.strictEqual(c.speed.keys.length, 37, 'a longer ramp gets more keys, so the curve stays smooth');
c = clip(10, 4, 3); P = make([c], 11); P.s._sel = [c];
P.run('pr.rampApply', { points: dip, seconds: 1.5, where: 'end' });
ks = c.speed.sorted();
assert.ok(Math.abs(ks[0].t - 5.5) < 1e-9 && Math.abs(ks.at(-1).t - 7) < 1e-9, 'ends with the clip');
c = clip(10, 4, 3); P = make([c], 13.8); P.s._sel = [c];
P.run('pr.rampApply', { points: dip, seconds: 1, where: 'playhead' });
assert.ok(Math.abs(c.speed.sorted().at(-1).t - 7) < 1e-9, 'a playhead near the end: the ramp still fits inside the clip');
// a clip shorter than the ramp: the ramp is squeezed into it
c = clip(10, 0.6, 0); P = make([c], 10); P.s._sel = [c];
P.run('pr.rampApply', { points: dip, seconds: 2, where: 'playhead' });
assert.ok(Math.abs(c.speed.sorted().at(-1).t - 0.6) < 1e-9, 'no longer than the clip');

// ---- a fast ramp says so, and the ramp goes on every selected clip
const a = clip(0, 3, 0), b = clip(3, 3, 0);
P = make([a, b], 0); P.s._sel = [a, b];
r = P.run('pr.rampApply', { points: R.points('whip', 400), seconds: 1, where: 'start' });
assert.ok(r.ok && /on 2 clips · up to 400% · 50 keyframes/.test(r.msg), r.msg);
assert.strictEqual(a.speed.sorted()[12].v, 400);
assert.strictEqual(b.speed.sorted()[12].v, 400);
// Ramp in: slow at the first key, normal at the last
c = clip(0, 3, 0); P = make([c], 0); P.s._sel = [c];
P.run('pr.rampApply', { points: R.points('catch', 25), seconds: 1, where: 'start' });
ks = c.speed.sorted();
assert.ok(ks[0].v === 25 && ks[24].v === 100, 'starts slow, catches up');

// ---- clearing
r = P.run('pr.rampClear');
assert.ok(r.ok && /cleared on 1 clip/.test(r.msg) && !c.speed.tv && c.speed.v === 100 && c.speed.keys.length === 0, r.msg);
assert.ok(!P.run('pr.rampClear').ok, 'nothing to clear');

// ---- when Premiere gives this speed as a multiplier (1 = normal), the keys are written that way
c = clip(0, 3, 0, 'mult'); P = make([c], 0); P.s._sel = [c];
r = P.run('pr.rampApply', { points: dip, seconds: 1, where: 'start' });
ks = c.speed.sorted();
assert.ok(r.ok && ks[0].v === 1 && Math.abs(ks[12].v - 0.25) < 1e-9, 'multiplier: ' + ks[12].v);
assert.ok(/down to 25%/.test(r.msg), 'and it still says 25% to you: ' + r.msg);
P.run('pr.rampClear');
assert.strictEqual(c.speed.v, 1, 'back to normal in the same unit');

// ---- nothing to ramp
c = clip(0, 3, 0, false); P = make([c], 0); P.s._sel = [c];
r = P.run('pr.rampApply', { points: dip, seconds: 1, where: 'start' });
assert.ok(!r.ok && /no Time Remapping/.test(r.msg), r.msg);
P = make([clip(0, 3, 0)], 50);
assert.ok(!P.run('pr.rampApply', { points: dip, seconds: 1, where: 'playhead' }).ok, 'playhead past everything');
P = make([clip(0, 3, 0)], 1);
assert.ok(!P.run('pr.rampApply', { seconds: 1 }).ok, 'no points');

console.log('ramp host ok · Slow moment on a 4 s clip, both speed units');
