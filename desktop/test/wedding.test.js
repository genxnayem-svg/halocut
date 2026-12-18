// Planning: which music, which moments, every teaser cut on a beat; looks onto the wheel; the one-time wheel upgrade.
// © 2026 Imtayz Nayem
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const W = require('../src/wedding');
const P = require('../src/presets');
const TC = require('../src/tool-catalog');
const { Config, defaults } = require('../src/config');
const { tools, layouts, previousLayouts, WEDDING } = require('../src/tools');

const au = (p, s, e, selected) => ({ path: p, start: s, end: e, selected });
assert.strictEqual(W.musicOf([au('/a/cam.MOV', 0, 900), au('/a/s.mp3', 0, 60), au('/a/l.WAV', 0, 200)]).path, '/a/l.WAV', 'camera sound is not music');
assert.strictEqual(W.musicOf([au('/a/s.mp3', 0, 60, true), au('/a/l.wav', 0, 200)]).path, '/a/s.mp3', 'the selected one wins');
assert.strictEqual(W.musicOf([au('/a/cam.mov', 0, 9)]), null);

// 100 BPM at 25 fps: a beat is 15 frames; the first bar starts on beat 1 (0.9 s)
const a = { bpm: 100, bar: 1, beats: Array.from({ length: 40 }, (_, i) => 0.3 + i * 0.6) }, fd = 0.04;
const m = (at, c0, c1, long = 0) => ({ start: at, end: at + long, clip: [c0, c1] });
let r = W.teaser({ fd, markers: [m(50, 40, 60), m(10, 8, 11), m(90, 90, 90.1), m(70, 69, 80, 1.2), m(51, 40, 60)] }, a);
assert.ok(r.ok && r.left === 1 && Math.abs(r.from - 0.9) < 1e-9, JSON.stringify(r));
const f = (x) => Math.round(x / fd);
assert.deepStrictEqual(r.pieces.map((p) => [f(p.start), f(p.end)]), [[200, 275], [1250, 1310], [1310, 1370], [1750, 1780]].map((p, i) => (i === 0 ? [215, 275] : p)),
  'in time order, kept inside their clips, never overlapping, a marker with a length keeps it');
// every cut lands on a beat of the music
let t = 0;
const grid = a.beats.map((b) => f(b - 0.9));
for (const p of r.pieces) { t += f(p.end) - f(p.start); assert.ok(grid.some((g) => Math.abs(g - t) <= 0), `cut at frame ${t} is on a beat`); }
// past the end of the known beats the tempo carries on
r = W.teaser({ fd, markers: Array.from({ length: 20 }, (_, i) => m(i * 10, i * 10, i * 10 + 9)) }, a);
assert.ok(r.pieces.length === 20 && r.pieces.every((p) => f(p.end) - f(p.start) === 60));
// no music: two seconds each; no markers: the middles of the selected clips; nothing marked: says what to do
assert.deepStrictEqual(W.teaser({ fd, markers: [m(10, 0, 20)] }, null).pieces.map((p) => [f(p.start), f(p.end)]), [[250, 300]]);
r = W.teaser({ fd, markers: [], selected: [{ kind: 'video', start: 0, end: 10 }, { kind: 'video', start: 10, end: 20 }] }, null);
assert.deepStrictEqual(r.pieces.map((p) => [f(p.start), f(p.end)]), [[100, 150], [350, 400]]);
assert.ok(/press M/.test(W.teaser({ markers: [] }, null).msg));

// looks: named by themselves, onto the Looks segment, a new one when it is missing, Colour when the wheel is full
assert.strictEqual(P.nextName({ a: { own: 'look', label: 'Look 1' }, b: { label: 'Look 2' } }), 'Look 2');
let p = P.place(layouts.PPRO, 'custom.x', 'Look 1', TC);
assert.ok(p.ok && p.seg === 'Looks' && p.layout.segments.find((s) => s.name === 'Looks').tools.includes('custom.x'));
const bare = { segments: layouts.PPRO.segments.filter((s) => s.name !== 'Looks') };
assert.strictEqual(P.place(bare, 'custom.x', 'Look 1', TC).layout.segments.at(-1).name, 'Looks');
const full = { segments: bare.segments.concat([{ name: 'a', tools: ['x'] }, { name: 'b', tools: ['x'] }]) };
assert.strictEqual(P.place(full, 'custom.x', 'Look 1', TC).seg, 'Colour');
let many = layouts.PPRO;
for (let i = 0; i < 30; i++) { const q = P.place(many, `custom.l${i}`, `Look ${i}`, TC); assert.ok(q.ok || /full/.test(q.msg)); if (q.ok) many = q.layout; }
assert.ok(many.segments.length <= TC.MAX_SEGMENTS && many.segments.every((s) => s.tools.length <= TC.MAX_TOOLS));

// every id on the default wheel exists, and fits
for (const s of layouts.PPRO.segments) { assert.ok(s.tools.length <= TC.MAX_TOOLS, s.name); s.tools.forEach((id) => assert.ok(tools[id], id)); }
// upgrade: the old default moves on, a changed wheel gets the new tools once, taken off they stay off
const load = (cfg) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'halocut-cfg-')); fs.writeFileSync(path.join(d, 'config.json'), JSON.stringify(cfg)); const c = new Config(d); c.save(); const again = new Config(d); fs.rmSync(d, { recursive: true, force: true }); return again.data; };
// the newest earlier default that still has no wedding tools (0.2.11's)
const preWedding = previousLayouts.PPRO.filter((l) => !JSON.stringify(l).includes('pr.teaser')).at(-1);
let d = defaults(); d.layouts.PPRO = JSON.parse(JSON.stringify(preWedding)); d.upgrades = { removeAttributes: true };
assert.ok(!JSON.stringify(d.layouts.PPRO).includes('pr.teaser'));
assert.deepStrictEqual(load(d).layouts.PPRO, layouts.PPRO);
d = defaults(); d.layouts.PPRO = JSON.parse(JSON.stringify(preWedding)); d.layouts.PPRO.segments[0].name = 'Mine'; d.upgrades = { removeAttributes: true };
const up = load(d).layouts.PPRO.segments;
assert.strictEqual(up.filter((s) => s.name === 'Looks').length, 1);
assert.ok(up[0].name === 'Mine' && WEDDING.every((id) => up.find((s) => s.name === 'Sequence').tools.includes(id)));
d.upgrades.looks = true;
assert.ok(!load(d).layouts.PPRO.segments.some((s) => s.name === 'Looks'), 'taken off, it stays off');
console.log('wedding ok');
