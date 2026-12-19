// The way in to DaVinci Resolve: the paths HaloCut looks in, and the bridge's JSON contract.
// Resolve itself is never needed here — the helper is driven into each of its answers on purpose.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const R = require('../src/resolve');

const WIN = process.platform === 'win32';

// the helper ships with the app, next to src
assert.ok(fs.existsSync(R.SCRIPT), 'the Resolve helper is there: ' + R.SCRIPT);
assert.strictEqual(path.basename(R.SCRIPT), 'resolve-bridge.py');
assert.ok(path.resolve(R.SCRIPT).includes(path.join('desktop', 'python')), 'it lives in desktop/python, which both packagers copy');

// Blackmagic's own places, per platform
assert.ok(R.API.includes('Blackmagic Design'), R.API);
assert.ok(R.LIB.endsWith(WIN ? 'fusionscript.dll' : 'fusionscript.so'), R.LIB);
assert.strictEqual(typeof R.installed(), 'boolean');

// Resolve's module is built for the system Python, so that one is tried first
const py = R.pythons();
assert.ok(py.length >= 1);
if (!WIN) assert.strictEqual(py[0], '/usr/bin/python3', 'the system Python first: a Homebrew one often cannot load Resolve');

// ---- the helper's contract: one JSON line out, whatever happens ------------------------------
let python = null;
for (const p of py) {
  try { execFileSync(p, ['-c', 'pass'], { stdio: 'ignore' }); python = p; break; } catch (e) { /* try the next */ }
}

if (!python) {
  console.log('resolve ok · paths only, no Python on this computer to drive the helper with');
} else {
  const ask = (stdin, env) => {
    const out = execFileSync(python, ['-I', R.SCRIPT], { input: stdin, env: Object.assign({}, process.env, env || {}), encoding: 'utf8' });
    const line = out.trim().split('\n').filter(Boolean).pop();
    const r = JSON.parse(line); // must always be one JSON line
    assert.strictEqual(typeof r.ok, 'boolean');
    assert.strictEqual(typeof r.msg, 'string');
    assert.ok(r.msg.length > 0, 'every answer says something a person can read');
    assert.ok(r.data && typeof r.data === 'object');
    return r;
  };

  // a job it doesn't have: turned down before it ever reaches for Resolve
  let r = ask(JSON.stringify({ cmd: 'nonsense' }));
  assert.strictEqual(r.ok, false);
  assert.ok(/No such Resolve job/.test(r.msg), r.msg);

  // nonsense on the way in
  r = ask('{not json');
  assert.strictEqual(r.ok, false);
  assert.ok(/couldn't read/i.test(r.msg), r.msg);

  // Resolve not installed: said plainly, not as a stack trace
  r = ask(JSON.stringify({ cmd: 'info' }), { RESOLVE_SCRIPT_API: path.join(__dirname, 'no-such-resolve') });
  assert.strictEqual(r.ok, false);
  assert.ok(/scripting files aren't on this computer/.test(r.msg), r.msg);

  // the library gone, with the folder there
  r = ask(JSON.stringify({ cmd: 'info' }), { RESOLVE_SCRIPT_LIB: path.join(__dirname, 'no-such-lib.so') });
  assert.strictEqual(r.ok, false);
  assert.ok(/scripting library/.test(r.msg) || /aren't on this computer/.test(r.msg), r.msg);

  // nothing at all on stdin still answers
  r = ask('');
  assert.strictEqual(typeof r.ok, 'boolean');

  console.log('resolve ok · bridge answers in JSON on every path, Resolve shut or not');
}
