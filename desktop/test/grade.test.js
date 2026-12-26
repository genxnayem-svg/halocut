// HaloCut Grade model: neutral changes nothing, each slider moves the right way, pickers, Auto, Match and .cube.
const assert = require('node:assert');
const G = require('../../extension/client/grade-core');
const at = (p, rgb) => G.pixel(G.prepare(p), rgb[0], rgb[1], rgb[2]).map((v) => v * 255);
const near = (a, b, e) => a.every((v, i) => Math.abs(v - b[i]) <= e);

// neutral is a no-op
for (const c of [[0, 0, 0], [255, 255, 255], [128, 64, 200], [12, 240, 90], [200, 180, 170]]) assert.ok(near(at(G.values(), c), c, 0.75), `neutral keeps ${c}`);

// each slider moves the right way
const grey = [128, 128, 128], y = (px) => G.luma(px[0], px[1], px[2]);
assert.ok(y(at({ exposure: 1 }, grey)) > 170 && y(at({ exposure: -1 }, grey)) < 100, 'exposure in stops');
const warm = at({ temperature: 40 }, grey); assert.ok(warm[0] > warm[2] + 15, 'warmer: more red than blue');
const mag = at({ tint: 40 }, grey); assert.ok(mag[1] < mag[0] && mag[1] < mag[2], 'tint + is magenta');
assert.ok(y(at({ contrast: 50 }, [200, 200, 200])) > 200 && y(at({ contrast: 50 }, [50, 50, 50])) < 50, 'contrast spreads');
assert.ok(y(at({ highlights: -60 }, [210, 210, 210])) < 205 && Math.abs(y(at({ highlights: -60 }, [40, 40, 40])) - 40) < 3, 'highlights leave shadows');
assert.ok(y(at({ shadows: 60 }, [50, 50, 50])) > 60, 'shadows lift');
assert.ok(y(at({ blacks: -60 }, [20, 20, 20])) < 14 && y(at({ whites: 60 }, [220, 220, 220])) > 235);
assert.ok(y(at({ faded: 100 }, [0, 0, 0])) > 12, 'faded film lifts the blacks');
const mono = at({ saturation: 0 }, [200, 60, 60]); assert.ok(Math.abs(mono[0] - mono[1]) < 1 && Math.abs(mono[1] - mono[2]) < 1, 'saturation 0 is grey');
const dull = [140, 120, 110], vivid = [230, 30, 30];
const dv = at({ vibrance: 80 }, dull), vv = at({ vibrance: 80 }, vivid);
assert.ok((dv[0] - dv[2]) / (dull[0] - dull[2]) > (vv[0] - vv[2] + 1) / (vivid[0] - vivid[2]), 'vibrance lifts the dull colours more');
const corner = G.pixel(G.prepare({ vignette: -2 }), 128, 128, 128, 1, 1), middle = G.pixel(G.prepare({ vignette: -2 }), 128, 128, 128, 0, 0);
assert.ok(corner[0] < middle[0] * 0.8 && Math.abs(middle[0] * 255 - 128) < 1, 'vignette darkens the corners only');

// pickers
const bluish = [120, 130, 160];
const n = G.neutralAt(G.values(), bluish), np = at(n, bluish);
assert.ok(n.temperature > 0, 'a blue cast gets warmed');
assert.ok(Math.max(...np) - Math.min(...np) < 2.5, `picked grey comes out grey ${np}`);
const skin = [200, 170, 175]; // a little pink
const sk = G.skinAt(G.values(), skin), before = Math.abs(G.hueOf(at({}, skin).map((v) => v / 255)).angle - G.SKIN_ANGLE);
const after = Math.abs(G.hueOf(at(sk, skin).map((v) => v / 255)).angle - G.SKIN_ANGLE);
assert.ok(after < 3 && after < before, `skin onto the skin line (${before.toFixed(1)}° → ${after.toFixed(1)}°)`);
const wp = G.whiteAt(G.values(), [190, 190, 190]); assert.ok(wp.whites > 0 && Math.abs(y(at(wp, [190, 190, 190])) / 255 - 0.94) < 0.01);
const bp = G.blackAt(G.values(), [40, 40, 40]); assert.ok(bp.blacks < 0 && Math.abs(y(at(bp, [40, 40, 40])) / 255 - 0.04) < 0.01);

// a synthetic shot: a gradient with a coloured patch
function shot(w, h, cast) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = (j * w + i) * 4, v = 30 + (i / (w - 1)) * 190, patch = i > w * 0.6 && j < h * 0.4;
    data[k] = Math.min(255, (patch ? v * 1.2 : v) * cast[0]); data[k + 1] = Math.min(255, (patch ? v * 0.8 : v) * cast[1]); data[k + 2] = Math.min(255, (patch ? v * 0.6 : v) * cast[2]); data[k + 3] = 255;
  }
  return { data, width: w, height: h };
}
// Auto pulls a cast out and spreads the range
const cast = shot(64, 36, [0.85, 0.95, 1.15]), A = G.auto(cast), sa = G.stats(cast, A), s0 = G.stats(cast);
assert.ok(A.temperature > 0 && Math.abs(sa.cb) < Math.abs(s0.cb), 'auto warms a cold shot');
assert.ok(sa.p[6] > s0.p[6] && sa.p[0] < s0.p[0], 'auto spreads the range');

// Match: grade a shot with a known look, then match the plain shot to it
const plain = shot(64, 36, [1, 1, 1]), goal = G.values({ exposure: 0.4, contrast: 20, temperature: 25, saturation: 120 });
const ref = G.stats(plain, goal), m = G.match(plain, ref), got = G.stats(plain, m);
assert.ok(Math.abs(got.p[3] - ref.p[3]) < 0.02 && Math.abs(got.cb - ref.cb) < 0.01 && Math.abs(got.cr - ref.cr) < 0.01, `matched: ${JSON.stringify(m)}`);
assert.ok(m.temperature > 5, 'finds the warmth');

// .cube
const lut = G.cube(G.values(), 17).trim().split('\n');
assert.strictEqual(lut.length, 4 + 17 ** 3);
assert.strictEqual(lut[1], 'LUT_3D_SIZE 17');
assert.strictEqual(lut[4], '0.000000 0.000000 0.000000'); assert.strictEqual(lut[lut.length - 1], '1.000000 1.000000 1.000000');
assert.ok(lut[5].startsWith('0.06'), 'red changes fastest');
assert.deepStrictEqual(G.look('mono').saturation, 0);

// ---- the colour library ---------------------------------------------------------------------
assert.deepStrictEqual(G.PARTS.map((p) => p.id), ['light', 'colour', 'finish', 'secondary'], 'four parts, in the panel order');
const allKeys = G.partKeys();
for (const k of G.ALL) assert.ok(allKeys.includes(k), `${k} belongs to a part`);
assert.strictEqual(new Set(allKeys).size, allKeys.length, 'no key in two parts');
assert.strictEqual(allKeys.length, G.ALL.length, 'a part holds no key that is not a control');

// a still keeps the sliders, and the whole set read off the clip
const raw = { exposure: 0.4, temperature: 20, saturation: 120, sharpen: 30, midpoint: 42, roundness: 11 };
let one = G.still({ name: 'Shot 3', values: raw, raw, from: 'Shot 3.mov', lut: true, at: 1000 }, []);
assert.strictEqual(one.name, 'Shot 3');
assert.strictEqual(one.values.exposure, 0.4);
assert.strictEqual(one.values.contrast, 0, 'the rest come back neutral');
assert.strictEqual(one.values.sharpen, 30, 'every Lumetri control has a slider now, so a saved colour holds it');
assert.strictEqual(one.values.hslSaturation, 100, 'a control the clip never had is saved at its own neutral');
assert.strictEqual(Object.keys(one.values).length, G.ALL.length, 'a saved colour holds the whole panel');
assert.ok(one.lut && one.from === 'Shot 3.mov' && one.at === 1000);

// paste: everything, or only the parts that are ticked
const whole = G.toPaste(one);
assert.strictEqual(whole.sharpen, 30, 'raw controls travel on a full paste');
assert.strictEqual(whole.temperature, 20);
const lightOnly = G.toPaste(one, ['light']);
assert.deepStrictEqual(Object.keys(lightOnly), ['exposure'], 'only what the light part holds and the clip had');
assert.strictEqual(G.toPaste(one, ['colour']).temperature, 20);
assert.strictEqual(G.toPaste(one, ['colour']).sharpen, undefined);
assert.strictEqual(G.toPaste(one, ['finish']).midpoint, 42);
// no raw: the sliders stand in, and every key is written
const slidersOnly = G.toPaste(G.still({ name: 'x', values: { contrast: 15 } }, []), ['light']);
assert.strictEqual(slidersOnly.contrast, 15);
assert.strictEqual(slidersOnly.exposure, 0, 'a still with no raw writes its neutral too');

// names never collide
let lib = [];
lib = G.keep(lib, G.still({ name: 'Warm', at: 1 }, lib));
lib = G.keep(lib, G.still({ name: 'Warm', at: 2 }, lib));
lib = G.keep(lib, G.still({ name: 'Warm', at: 3 }, lib));
assert.deepStrictEqual(lib.map((s) => s.name), ['Warm 3', 'Warm 2', 'Warm'], 'newest first, each named apart');
assert.strictEqual(G.still({ name: '   ', at: 4 }, lib).name, 'Colour', 'a blank name gets one');

// the oldest fall off the end
let many = [];
for (let i = 0; i < 70; i++) many = G.keep(many, G.still({ name: 'C' + i, at: i + 1 }, many));
assert.strictEqual(many.length, G.MAX_STILLS);
assert.strictEqual(many[0].name, 'C69', 'the newest is kept');
assert.ok(!many.some((s) => s.name === 'C0'), 'the oldest is gone');
assert.strictEqual(G.keep([], G.still({ name: 'only' }, []), 3).length, 1);

// forget and rename
const keepId = lib[1].id;
assert.strictEqual(G.drop(lib, keepId).length, 2);
assert.ok(!G.drop(lib, keepId).some((s) => s.id === keepId));
assert.strictEqual(G.drop(lib, 'nope').length, 3, 'an id that is not there changes nothing');
assert.strictEqual(G.rename(lib, keepId, 'Sunset').find((s) => s.id === keepId).name, 'Sunset');
assert.strictEqual(G.rename(lib, keepId, 'Warm').find((s) => s.id === keepId).name, 'Warm 2', 'renaming onto a taken name steps aside');
assert.strictEqual(G.rename(lib, keepId, '').find((s) => s.id === keepId).name, 'Colour');
assert.strictEqual(G.rename(lib, keepId, 'Sunset')[0].name, lib[0].name, 'the others are untouched');

// search: every word has to turn up, in the name or in the clip it came from
const shelf = [G.still({ name: 'Warm wedding', at: 1 }, []), G.still({ name: 'Cold church', from: 'A001_C003.mov', at: 2 }, []), G.still({ name: 'Warm church', at: 3 }, [])];
assert.strictEqual(G.search(shelf, '').length, 3, 'nothing typed shows everything');
assert.strictEqual(G.search(shelf, '   ').length, 3);
assert.deepStrictEqual(G.search(shelf, 'warm').map((s) => s.name), ['Warm wedding', 'Warm church']);
assert.deepStrictEqual(G.search(shelf, 'warm church').map((s) => s.name), ['Warm church'], 'both words');
assert.deepStrictEqual(G.search(shelf, 'CHURCH').map((s) => s.name), ['Cold church', 'Warm church'], 'case is ignored');
assert.deepStrictEqual(G.search(shelf, 'a001').map((s) => s.name), ['Cold church'], 'the clip name counts');
assert.strictEqual(G.search(shelf, 'nothing here').length, 0);

// what comes back out of storage
assert.deepStrictEqual(G.clean(null), []);
assert.deepStrictEqual(G.clean([null, 5, {}, { id: 'a' }, { id: 'b', name: '' }]), [], 'rubbish is dropped');
const back = G.clean([{ id: 'a', name: 'Warm', at: 7, values: { exposure: 1 }, raw: { sharpen: 5 }, thumb: 'data:,', lut: 1, from: 'x' }]);
assert.strictEqual(back.length, 1);
assert.strictEqual(back[0].values.exposure, 1);
assert.strictEqual(back[0].raw.sharpen, 5);
assert.strictEqual(back[0].lut, true, 'kept as a yes or no');
assert.strictEqual(G.clean([{ id: 'a', name: 'n', thumb: 42 }])[0].thumb, '', 'a thumbnail that is not text goes');
assert.strictEqual(G.clean(many, 5).length, 5);

// the file people keep or pass on
const text = G.toFile(lib);
const doc = JSON.parse(text);
assert.strictEqual(doc.halocut, 'colours');
assert.strictEqual(doc.colours.length, 3);
assert.ok(!('thumb' in doc.colours[0]), 'pictures are left out of the file');
assert.deepStrictEqual(G.fromFile(text).map((s) => s.name), lib.map((s) => s.name));
assert.strictEqual(G.fromFile(text)[0].values.exposure, lib[0].values.exposure);
assert.deepStrictEqual(G.fromFile(JSON.stringify(doc.colours)).length, 3, 'a bare list is read too');
for (const bad of ['', 'not json', '{}', '{"colours":[]}', '[]', '{"colours":[{"no":"id"}]}'])
  assert.throws(() => G.fromFile(bad), `${JSON.stringify(bad)} is not a colours file`);

// a name a file can carry
assert.strictEqual(G.fileName('A001/C003: warm'), 'A001 C003 warm');
assert.strictEqual(G.fileName('  '), 'HaloCut colour');
assert.strictEqual(G.fileName(null), 'HaloCut colour');
assert.ok(G.fileName('x'.repeat(200)).length <= 60);

console.log(`grade ok · match ${JSON.stringify(m)} · ${G.PARTS.length} parts, ${G.MAX_STILLS} colours kept`);
