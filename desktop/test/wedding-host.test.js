// Teaser, beat cuts and Reel on a pretend Premiere: the copy is edited, the sequence you had open never is.
// © 2026 Imtayz Nayem
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const jsx = (f) => fs.readFileSync(path.join(__dirname, '../../extension/jsx', f), 'utf8');
const TICKS = 254016000000, FD = 0.04;
let nid = 1;
const T = (sec) => ({ seconds: sec });
const media = (name) => ({ name, nodeId: 'pi' + nid++, _in: 0, _out: 600, getMediaPath: () => `/m/${name}`, getInPoint() { return T(this._in); }, getOutPoint() { return T(this._out); }, setInPoint(s) { this._in = s; }, setOutPoint(s) { this._out = s; } });
const prop = (v) => ({ v, getValue() { return this.v; }, setValue(x) { this.v = x; }, isTimeVarying: () => false });
class Clip {
  constructor(pi, s, e, i, mo) { Object.assign(this, { nodeId: 'ti' + nid++, projectItem: pi, name: pi.name, _s: s, _e: e, _i: i });
    const ps = [prop(mo ? mo[0] : [0.5, 0.5]), prop(mo ? mo[1] : 100)]; ps.numItems = 2;
    this.components = [{ matchName: 'AE.ADBE Motion', displayName: 'Motion', properties: ps }]; this.components.numItems = 1; }
  get start() { return T(this._s); } get end() { return T(this._e); } get inPoint() { return T(this._i); } get outPoint() { return T(this._i + this._e - this._s); }
  get mo() { return this.components[0].properties.map((p) => p.v); }
  remove() { this.tr.list = this.tr.list.filter((c) => c !== this); } move(t) { this._s += t.seconds; this._e += t.seconds; }
}
class Track {
  constructor(list, locked) { this.list = []; this.locked = !!locked; list.forEach((c) => this.add(c)); }
  add(c) { c.tr = this; this.list.push(c); }
  get clips() { const a = this.list.slice().sort((x, y) => x._s - y._s); a.numItems = a.length; return a; }
  isLocked() { return this.locked; } setLocked(v) { this.locked = !!v; }
  overwriteClip(pi, at) { this.add(new Clip(pi, at, at + pi._out - pi._in, pi._in)); }
  razor(t) { const c = this.list.find((x) => x._s < t - 1e-6 && x._e > t + 1e-6); if (c) { const e = c._e; c._e = t; this.add(new Clip(c.projectItem, t, e, c._i + t - c._s, c.mo)); } }
}
const tl = (a) => { a.numTracks = a.length; return a; };
const all = []; Object.defineProperty(all, 'numSequences', { get: () => all.length });
let active = null;
function mk(name, v, a, marks) {
  const s = { name, sequenceID: 's' + nid++, frameSizeHorizontal: 1920, frameSizeVertical: 1080, videoTracks: tl(v), audioTracks: tl(a), sel: [], _t: 0, marks,
    getSelection() { return this.sel; }, getPlayerPosition() { return { seconds: this._t, ticks: String(this._t * TICKS) }; }, setPlayerPosition(x) { this._t = Number(x) / TICKS; },
    getSettings: () => ({ videoFrameRate: { seconds: FD } }), setSettings(x) { this.frameSizeHorizontal = x.videoFrameWidth; this.frameSizeVertical = x.videoFrameHeight; },
    markers: { getFirstMarker: () => s.marks[0], getNextMarker: (m) => s.marks[s.marks.indexOf(m) + 1], deleteMarker: (m) => { s.marks = s.marks.filter((x) => x !== m); } },
    clone() { const c = (t) => new Track(t.list.map((x) => new Clip(x.projectItem, x._s, x._e, x._i, x.mo)), t.locked); mk(name + ' Copy', v.map(c), a.map(c), s.marks.map((m) => ({ ...m }))); return true; } };
  all.push(s); return s;
}
const A = media('A.mov'), B = media('B.mov'), song = media('song.mp3');
const marker = (t, comments = '') => ({ start: T(t), end: T(t), name: '', comments, guid: 'm' + nid++ });
const src = mk('Wedding', [new Track([new Clip(A, 0, 20, 5), new Clip(B, 20, 40, 0, [[0.25, 0.5], 150])], true)], [new Track([new Clip(A, 0, 20, 5), new Clip(B, 20, 40, 0)]), new Track([new Clip(song, 0, 40, 0)])],
  [marker(4), marker(6, 'HaloCut beat'), marker(30)]);
active = src;
const ctx = { BridgeTalk: { appName: 'premierepro' }, Time: function () { this.seconds = 0; }, ProjectItemType: { BIN: 2 },
  app: { version: '27', enableQE() {}, project: { get activeSequence() { return active; }, sequences: all, openSequence(id) { const s = all.find((x) => x.sequenceID === id); if (s && !ctx.stuck) active = s; } } },
  qe: { project: { getActiveSequence: () => ({ CTI: { get timecode() { return active._t; } }, getVideoTrackAt: (i) => active.videoTracks[i], getAudioTrackAt: (i) => active.audioTracks[i] }) } } };
vm.createContext(ctx); vm.runInContext(jsx('host.jsx'), ctx); vm.runInContext(jsx('premiere.jsx'), ctx);
const run = (t, a) => JSON.parse(ctx.EW.run(t, JSON.stringify(a || {})));
const r2 = (x) => Math.round(x * 100) / 100;
const shot = (s) => JSON.stringify([s.videoTracks, s.audioTracks].map((ts) => ts.map((t) => t.clips.map((c) => [c.name, r2(c._s), r2(c._e), r2(c._i), c.mo]))));
const before = shot(src);

let r = run('pr.weddingInfo');
assert.ok(r.ok && r.data.markers.length === 2 && r.data.audio.length === 3, r.msg);
assert.deepStrictEqual(r.data.markers[1].clip, [20, 40]);

// the copy can't be opened: nothing at all is touched
const build = { id: src.sequenceID, name: 'Wedding Teaser', pieces: [{ start: 4, end: 6.4 }, { start: 30, end: 32.4 }], music: { name: 'song.mp3', track: 1, start: 0, from: 1.5 } };
ctx.stuck = true;
assert.ok(!run('pr.teaserBuild', build).ok && shot(src) === before && active === src);
ctx.stuck = false;
r = run('pr.teaserBuild', build);
assert.ok(r.ok, r.msg);
assert.strictEqual(shot(src), before, 'the original is untouched');
assert.strictEqual(active.name, 'Wedding Teaser');
assert.strictEqual(active.marks.length, 0);
assert.deepStrictEqual(active.videoTracks[0].clips.map((c) => [c.name, r2(c._s), r2(c._e), r2(c._i)]), [['A.mov', 0, 2.4, 9], ['B.mov', 2.4, 4.8, 10]], 'also from a locked track');
assert.deepStrictEqual(active.audioTracks[0].clips.map((c) => [r2(c._s), r2(c._i)]), [[0, 9], [2.4, 10]], 'its sound stays with it');
assert.deepStrictEqual(active.audioTracks[1].clips.map((c) => [r2(c._s), r2(c._e), r2(c._i)]), [[0, 4.8, 1.5]], 'the music runs through in one piece, from the bar');
assert.deepStrictEqual([song._in, song._out], [0, 600], 'the music file keeps its own in and out');
assert.ok(!run('pr.teaserBuild', build).ok, 'another sequence in front: refused');

// Reel without Auto Reframe: a copy, 1080×1920, filling the frame, each clip's place kept
active = src;
r = run('pr.reel');
assert.ok(r.ok && active.frameSizeHorizontal === 1080 && src.frameSizeHorizontal === 1920 && shot(src) === before, r.msg);
assert.strictEqual(active.videoTracks[0].clips[0].mo[1], 177.78);
assert.ok(Math.abs(active.videoTracks[0].clips[1].mo[0][0] - (0.5 - 0.25 * 1920 * (1920 / 1080) / 1080)) < 1e-9);
assert.ok(!run('pr.reel').ok, 'already tall');
// with it, Premiere's own is used
active = src;
src.autoReframeSequence = (n, d, _p, name) => mk(name, [new Track([])], [new Track([])], []);
r = run('pr.reel'); delete src.autoReframeSequence;
assert.ok(r.ok && /Auto Reframe/.test(r.msg) && active.name === 'Wedding Reel 9x16');

// beat cuts: only the clips given, only inside them
active = src; src.videoTracks[0].setLocked(false);
r = run('pr.cutClipsAt', { clips: [{ kind: 'video', track: 0, start: 0, end: 20 }], times: [0, 5, 10, 20, 25] });
assert.ok(r.ok && /2 beats/.test(r.msg), r.msg);
assert.deepStrictEqual(src.videoTracks[0].clips.map((c) => r2(c._s)), [0, 5, 10, 20]);
assert.strictEqual(src.audioTracks[1].clips.length, 1, 'the music is not cut');
console.log('wedding host ok');
