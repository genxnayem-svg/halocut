// HaloCut speed ramps: the presets, the speed at each point of the ramp, and how much shot a ramp uses.
const assert = require('node:assert');
const R = require('../../extension/client/ramp-core');
const { tools } = require('../src/tools');

assert.strictEqual(new Set(R.RAMPS.map((r) => r.id)).size, R.RAMPS.length, 'every preset has its own id');
assert.ok(R.RAMPS.length >= 6);
for (const r of R.RAMPS) {
  assert.ok(r.name && r.hint && R.RANGE[r.dir], r.id);
  assert.ok(r.shape.length >= 2 && r.shape[0][0] === 0 && r.shape[r.shape.length - 1][0] === 1, `${r.id}: runs from one end of the ramp to the other`);
  for (let i = 1; i < r.shape.length; i++) assert.ok(r.shape[i][0] > r.shape[i - 1][0], `${r.id}: in time order`);
  for (const [, which] of r.shape) assert.ok(which === 0 || which === 1, `${r.id}: normal speed, or the one you chose`);
}
for (const k of Object.keys(R.RANGE)) {
  const g = R.RANGE[k];
  assert.ok(g.min > 0 && g.min < g.start && g.start < g.max && g.label, k);
}

// the slider's number: kept inside the preset's range and on its step
assert.strictEqual(R.amount('dip', 25), 25);
assert.strictEqual(R.amount('dip', 2), 5, 'no slower than the range allows');
assert.strictEqual(R.amount('dip', 999), 90);
assert.strictEqual(R.amount('whip', 410), 400, 'on the step');
assert.strictEqual(R.amount('whip', 20), 150);
assert.strictEqual(R.amount('freeze', 0), 1);
assert.strictEqual(R.amount('dip'), R.RANGE.slow.start, 'nothing given: where the slider starts');
assert.strictEqual(R.look('not a ramp').id, R.RAMPS[0].id);

// the preset as speeds
assert.deepStrictEqual(R.points('dip', 25), [[0, 100], [0.32, 25], [0.68, 25], [1, 100]]);
assert.deepStrictEqual(R.points('slow', 50), [[0, 100], [1, 50]]);
assert.deepStrictEqual(R.points('catch', 25), [[0, 25], [1, 100]], 'Ramp in starts slow and catches up');

// eased, not a straight line: it leaves 100% gently and lands on the slow speed gently
const dip = R.points('dip', 25);
assert.strictEqual(R.speedAt(dip, 0), 100);
assert.strictEqual(R.speedAt(dip, 1), 100);
assert.strictEqual(R.speedAt(dip, 0.5), 25, 'flat in the middle');
assert.ok(R.speedAt(dip, 0.16) > 62.5 - 1 && R.speedAt(dip, 0.16) < 62.5 + 1, 'halfway through the ramp is halfway down');
assert.ok(R.speedAt(dip, 0.04) > 95, 'barely moved at the very start');
assert.ok(R.speedAt(dip, 0.28) < 30, 'nearly there at the end of the ramp');
for (let u = 0; u <= 0.32; u += 0.01) assert.ok(R.speedAt(dip, u) <= R.speedAt(dip, Math.max(0, u - 0.01)) + 1e-9, 'only ever slows on the way down');
const whole = R.curve(dip, 40);
assert.strictEqual(whole.length, 41);
assert.ok(whole.every(([, pct]) => pct >= 25 - 1e-9 && pct <= 100 + 1e-9), 'never faster or slower than asked');

// how much of the shot a ramp uses: a slow one less than its own length, a fast one more
assert.ok(R.mediaUsed(R.points('dip', 25)) < 0.6);
assert.ok(R.mediaUsed(R.points('whip', 400)) > 2.5);
assert.ok(Math.abs(R.mediaUsed([[0, 100], [1, 100]]) - 1) < 1e-9, 'normal speed uses its own length');

// the wheel's one-click ramp is the same preset
assert.deepStrictEqual(tools['pr.ramp.dip'].args.points, R.points('dip', 25), 'Slow moment on the wheel is ramp-core’s own');
assert.strictEqual(tools['pr.ramp.dip'].tool, 'pr.rampApply');
assert.strictEqual(tools['pr.ramp.clear'].tool, 'pr.rampClear');

console.log('ramp ok ·', R.RAMPS.length, 'speed ramps');
