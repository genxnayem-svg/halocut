// HaloCut — talking to DaVinci Resolve.
// Resolve has no panel for HaloCut to live in, so this runs Blackmagic's own scripting API through a
// small Python helper: one job per run, JSON in, JSON out. Every answer is { ok, msg, data }, the same
// shape the Premiere bridge gives back, so the rest of the app doesn't care which app it is talking to.
// © 2026 Imtayz Nayem
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const WIN = process.platform === 'win32';
const SCRIPT = path.join(__dirname, '..', 'python', 'resolve-bridge.py');
const TIMEOUT = 20000;

// Where Blackmagic puts the scripting files. The helper looks too; this is so HaloCut can say what is
// missing before it spends a run finding out.
const API = WIN
  ? path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'Blackmagic Design', 'DaVinci Resolve', 'Support', 'Developer', 'Scripting')
  : '/Library/Application Support/Blackmagic Design/DaVinci Resolve/Developer/Scripting';
const LIB = WIN
  ? path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Blackmagic Design', 'DaVinci Resolve', 'fusionscript.dll')
  : '/Applications/DaVinci Resolve/DaVinci Resolve.app/Contents/Libraries/Fusion/fusionscript.so';

const fail = (msg) => ({ ok: false, msg, data: {} });

// Resolve's module is built for the system Python; a Homebrew one often can't load it.
function pythons() {
  if (WIN) return ['py', 'python'];
  return ['/usr/bin/python3', 'python3'];
}

function installed() {
  try { return fs.existsSync(API) && fs.existsSync(LIB); } catch (e) { return false; }
}

// One job. Never throws: a Resolve that is shut, or scripting left off, comes back as ok: false.
function run(cmd, args, opts) {
  const o = opts || {};
  if (!installed()) return Promise.resolve(fail("DaVinci Resolve's scripting files aren't on this computer: install Resolve, or open it once"));
  const tries = o.python ? [o.python] : pythons();
  const env = Object.assign({}, process.env, { RESOLVE_SCRIPT_API: API, RESOLVE_SCRIPT_LIB: LIB, PYTHONDONTWRITEBYTECODE: '1' });

  const once = (i) => new Promise((done) => {
    if (i >= tries.length) return done(fail('No Python on this computer to reach Resolve with'));
    // -I: HaloCut's own run, with nothing picked up from the folder it happens to be in
    const child = execFile(tries[i], ['-I', SCRIPT], { env, timeout: o.timeout || TIMEOUT, maxBuffer: 8 * 1024 * 1024 }, (err, out, errOut) => {
      if (err && (err.code === 'ENOENT' || err.code === 127)) return done(null); // that Python isn't there: try the next
      if (err && err.killed) return done(fail('Resolve took too long to answer'));
      const line = String(out || '').trim().split('\n').filter(Boolean).pop();
      if (!line) return done(fail(String(errOut || '').trim().split('\n').pop() || 'Resolve gave nothing back'));
      let r;
      try { r = JSON.parse(line); } catch (e) { return done(fail("Couldn't read what Resolve's bridge said")); }
      if (!r || typeof r.ok !== 'boolean') return done(fail("Resolve's bridge answered in a shape HaloCut doesn't know"));
      done({ ok: r.ok, msg: r.msg || '', data: r.data || {} });
    });
    try { child.stdin.end(JSON.stringify({ cmd, args: args || {} })); } catch (e) { done(fail("Couldn't send the job to Resolve")); }
  }).then((r) => (r === null ? once(i + 1) : r));

  return once(0);
}

const info = () => run('info', {});
const probe = () => run('probe', {});

module.exports = { run, info, probe, installed, API, LIB, SCRIPT, pythons };
