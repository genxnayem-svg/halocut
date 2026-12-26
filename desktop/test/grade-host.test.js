// pr.gradeRead / pr.gradeApply against a pretend Lumetri Color with Premiere's repeated control names.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const jsx = (f) => fs.readFileSync(path.join(__dirname, '../../extension/jsx', f), 'utf8');
const list = (a) => { Object.defineProperty(a, 'numItems', { get() { return a.length; } }); return a; };
const prop = (name, v) => ({ displayName: name, v, tv: false, getValue() { return this.v; }, setValue(x) { this.v = x; }, isTimeVarying() { return this.tv; } });
// Lumetri's own order, from Premiere 2027's Lumetri preset file: group headers, then the controls under them.
// Temperature, Tint, Contrast, Sharpen and Saturation each appear twice, Blur twice over, and "Correction" sits
// under HSL Secondary while "Basic Correction" opens the effect — every trap the lookup has to walk past.
const LUMETRI = [['Basic Correction'], ['Input LUT', 0], ['White Balance'], ['Temperature', 0], ['Tint', 0], ['Tone'], ['Exposure', 0],
  ['Contrast', 0], ['Highlights', 0], ['Shadows', 0], ['Whites', 0], ['Blacks', 0], ['Saturation', 100],
  ['Creative'], ['Look', 0], ['Intensity', 100], ['Adjustments'], ['Faded Film', 0], ['Sharpen', 0], ['Vibrance', 0], ['Saturation', 100], ['Tint Balance', 0],
  ['Curves'], ['RGB Curves'], ['Hue Saturation Curve'],
  ['Color Wheels'], ['Shadows', 0], ['Highlights', 0],
  ['HSL Secondary'], ['Key'], ['Set color', 0], ['Refine'], ['Denoise', 0], ['Blur', 0], ['Blur'],
  ['Correction'], ['Temperature', 0], ['Tint', 0], ['Contrast', 0], ['Sharpen', 0], ['Saturation', 100], ['Saturation'],
  ['Vignette'], ['Amount', 0], ['Midpoint', 50], ['Roundness', 0], ['Feather', 50]];
let id = 1;
function clip(start) {
  const comps = list([{ matchName: 'AE.ADBE Motion', displayName: 'Motion', properties: list([prop('Position', [0.5, 0.5]), prop('Scale', 100)]) }]);
  return { nodeId: 'c' + id++, name: 'Shot ' + id, mediaType: 'Video', projectItem: { name: 'Shot.mov' }, components: comps, start: { seconds: start }, end: { seconds: start + 5 }, inPoint: { seconds: 0 } };
}
const A = clip(0), B = clip(5);
const v1 = { clips: list([A, B]) };
const s = { videoTracks: [v1], audioTracks: [], _sel: [], _at: 1, getSelection() { return this._sel; }, getPlayerPosition() { return { seconds: this._at }; },
  getSettings: () => ({ videoFrameRate: { seconds: 0.04 } }), frameSizeHorizontal: 1920, frameSizeVertical: 1080 };
s.videoTracks.numTracks = 1; s.audioTracks.numTracks = 0;
let added = 0;
const qeSeqMock = { getVideoTrackAt: () => ({ numItems: v1.clips.length, getItemAt: (j) => ({ type: 'Clip', start: { secs: v1.clips[j].start.seconds },
  addVideoEffect() { added++; v1.clips[j].components.push({ matchName: 'AE.ADBE Lumetri', displayName: 'Lumetri Color', properties: list(LUMETRI.map(([n, v]) => prop(n, v))) }); } }) }) };
const ctx = { BridgeTalk: { appName: 'premierepro' }, Time: function () {}, app: { version: '26', project: { activeSequence: s }, enableQE() {} },
  qe: { project: { getActiveSequence: () => qeSeqMock, getVideoEffectByName: (n) => ({ name: n }) } } };
vm.createContext(ctx);
vm.runInContext(jsx('host.jsx'), ctx);
vm.runInContext(jsx('premiere.jsx'), ctx);
const run = (t, a) => JSON.parse(ctx.EW.run(t, JSON.stringify(a || {})));
const lum = (c) => c.components.find((x) => x.displayName === 'Lumetri Color').properties;

let r = run('pr.gradeRead');
assert.ok(r.ok && r.data.here.id === A.nodeId && !r.data.had, 'no Lumetri yet');
r = run('pr.gradeApply', { ids: [A.nodeId], values: { temperature: 20, saturation: 120, vibrance: 15, highlights: -30, vignette: -1.2, exposure: 0.4 } });
assert.ok(r.ok, r.msg); assert.strictEqual(added, 1, 'Lumetri added once');
const L = lum(A);
// by name and which one of that name, so inserting a control never silently re-points an assertion
const at = (props, name, k = 1) => { let n = 0; for (let i = 0; i < props.numItems; i++) if (props[i].displayName === name && ++n === k) return props[i]; throw new Error(`no ${name} #${k}`); };
const nth = (name, k) => at(L, name, k);
assert.strictEqual(nth('Temperature', 1).v, 20); assert.strictEqual(nth('Exposure', 1).v, 0.4);
assert.strictEqual(nth('Saturation', 1).v, 120, 'Basic saturation, not the Creative one'); assert.strictEqual(nth('Saturation', 2).v, 100);
assert.strictEqual(nth('Highlights', 1).v, -30, 'the Basic highlights, not the colour wheel'); assert.strictEqual(nth('Highlights', 2).v, 0);
assert.strictEqual(nth('Vibrance', 1).v, 15); assert.strictEqual(nth('Amount', 1).v, -1.2, 'vignette amount');

// a clean grab: values come back and the controls go neutral, then they're put back
r = run('pr.gradeRead', { neutral: true });
assert.ok(r.data.had && r.data.values.temperature === 20 && r.data.values.saturation === 120);
assert.ok(nth('Temperature', 1).v === 0 && nth('Saturation', 1).v === 100 && nth('Amount', 1).v === 0, 'neutral for the grab');
r = run('pr.gradeApply', { ids: [A.nodeId], values: r.data.values, add: false });
assert.ok(r.ok && nth('Temperature', 1).v === 20 && nth('Amount', 1).v === -1.2, 'put back');

// several clips at once; keyframed controls are left alone
s._sel = [A, B];
nth('Tint', 1).tv = true;
r = run('pr.gradeRead');
assert.deepStrictEqual(r.data.ids, [A.nodeId, B.nodeId]);
r = run('pr.gradeApply', { ids: r.data.ids, values: { tint: 9, contrast: 12 } });
assert.ok(r.ok && /Graded 2 clips/.test(r.msg) && /keyframed/.test(r.msg), r.msg);
assert.ok(nth('Tint', 1).v === 0 && nth('Contrast', 1).v === 12 && at(lum(B), 'Tint').v === 9);

// HaloCut Command's one-call look: the selection, else the clip at the playhead
s._sel = [];
s._at = 6;
r = run('pr.gradeLook', { values: { exposure: 0.7 } });
assert.ok(r.ok && at(lum(B), 'Exposure').v === 0.7 && nth('Exposure', 1).v === 0.4 && /Graded 1 clip/.test(r.msg), r.msg);
s._sel = [A];
r = run('pr.gradeLook', { values: { exposure: -0.2 } });
assert.ok(r.ok && nth('Exposure', 1).v === -0.2 && at(lum(B), 'Exposure').v === 0.7, r.msg);
s._sel = []; s._at = 99;
assert.ok(!run('pr.gradeLook', { values: { exposure: 1 } }).ok, 'nothing selected, nothing under the playhead');
// ---- pr.gradeReadMany: the colour library takes many colours in one go ----------------------
const addedBefore = added; // reading colour must never add a Lumetri Color of its own
s._sel = []; s._at = 1;
r = run('pr.gradeReadMany');
assert.ok(r.ok, r.msg);
assert.strictEqual(r.data.clips.length, 1, 'nothing selected: the clip at the playhead');
assert.strictEqual(r.data.clips[0].id, A.nodeId);
assert.ok(r.data.clips[0].had && r.data.clips[0].values.exposure === -0.2, 'its Lumetri values come back');
assert.strictEqual(r.data.clips[0].lut, false, 'no LUT on it');

s._sel = [A, B];
r = run('pr.gradeReadMany');
assert.ok(r.ok && /2 clips/.test(r.msg), r.msg);
assert.deepStrictEqual(r.data.clips.map((c) => c.id), [A.nodeId, B.nodeId]);
assert.ok(r.data.clips.every((c) => c.had), 'both have been graded by now');
assert.strictEqual(r.data.clips[1].values.exposure, 0.7, "B's own exposure, not A's");
assert.strictEqual(r.data.clips[0].values.tint, 0, 'the keyframed tint reads as it stands');

// a LUT on the clip is reported, so a saved colour can say it stays behind
lum(A)[1].v = 1; // Input LUT
assert.strictEqual(run('pr.gradeReadMany').data.clips[0].lut, true, 'the Input LUT shows up');
lum(A)[1].v = 0;

// a clip with no Lumetri Color at all comes back had: false and is not counted
const C = clip(10);
v1.clips.push(C);
s._sel = [A, C];
r = run('pr.gradeReadMany');
assert.ok(r.ok && /1 clip/.test(r.msg), r.msg);
assert.strictEqual(r.data.clips.length, 2, 'it is still listed');
assert.strictEqual(r.data.clips[1].had, false);
assert.deepStrictEqual(r.data.clips[1].values, {});
assert.strictEqual(added, addedBefore, 'reading never adds Lumetri Color to a clip');

// none of them graded, and nothing selected at all
s._sel = [C];
assert.ok(!run('pr.gradeReadMany').ok, 'nothing to copy');
assert.ok(/no Lumetri Color/.test(run('pr.gradeReadMany').msg));
s._sel = []; s._at = 99;
assert.ok(!run('pr.gradeReadMany').ok, 'nothing selected, nothing under the playhead');
v1.clips.pop();

// ---- the panel and the host hold the same controls -------------------------------------------
// grade-core.js is the panel's list, LUMETRI in premiere.jsx is the host's, and they are written in two
// different languages, so nothing but this keeps them together. Every control the panel shows has to reach a
// real Lumetri control of its own, land its value there, and read back as the number it was given.
const G = require('../../extension/client/grade-core');
{
  s._sel = [A]; s._at = 1;
  for (let i = 0; i < L.numItems; i++) L[i].tv = false; // the keyframe test above left Tint time-varying
  // one value per control, all different and all inside what Lumetri accepts. Different matters: if two keys
  // pointed at the same Lumetri control, the second write would bury the first and the read-back would disagree.
  const want = {};
  G.CONTROLS.forEach((c, i) => { want[c.key] = Math.round((c.at + (i + 1) * (c.slider[2] < 1 ? 0.05 : 1)) * 100) / 100; });
  for (const c of G.CONTROLS) {
    assert.ok(want[c.key] >= c.hard[0] && want[c.key] <= c.hard[1], `${c.key}: the test's own value is in range`);
    assert.notStrictEqual(want[c.key], c.at, `${c.key}: and is not its neutral`);
  }
  assert.strictEqual(new Set(Object.values(want)).size, G.ALL.length, 'every control gets its own value');

  r = run('pr.gradeApply', { ids: [A.nodeId], values: want });
  assert.ok(r.ok, r.msg);
  assert.deepStrictEqual(r.data.missing, [], 'every control the panel shows exists in Lumetri');

  const back = run('pr.gradeRead').data.values;
  for (const c of G.CONTROLS) assert.strictEqual(back[c.key], want[c.key], `${c.key} reached a control of its own and came back`);
  assert.strictEqual(Object.keys(back).length, G.ALL.length, "the host reads exactly the panel's controls, no more");

  // the two neutral tables agree, so "back to neutral" means the same on both sides. A clean grab hands back
  // what was on the clip and leaves every control at the host's idea of neutral; that has to be the panel's.
  assert.deepStrictEqual(run('pr.gradeRead', { neutral: true }).data.values, back, 'the grab hands back what was there');
  const now = run('pr.gradeRead').data.values;
  for (const c of G.CONTROLS) assert.strictEqual(now[c.key], c.at, `${c.key}: the host's neutral is the panel's neutral`);
}

console.log('grade host ok ·', G.ALL.length + ' Lumetri controls, panel and host agree');
