// Tells you when a newer HaloCut is out: asks GitHub for the latest release of HaloCut's repository and compares
// its version with this one. Nothing is downloaded on its own: when you choose Update, HaloCut fetches the installer
// from the release, checks it against the size and checksum GitHub lists for it, and opens it. A Mac asks for an
// administrator's password, then closes HaloCut and starts the new one. On Windows the installer asks who it is for
// and where it goes, so HaloCut stays running and lets the installer ask to close it.
// © 2026 Imtayz Nayem
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// "1.2.10" vs "1.2.9" → 1 · "v0.3" vs "0.3.0" → 0 · pre-releases ("0.3.0-beta") count as older than "0.3.0"
function compare(a, b) {
  const parse = (v) => {
    const [main, pre] = String(v || '').trim().replace(/^v/i, '').split('-');
    return { n: main.split('.').map((x) => parseInt(x, 10) || 0), pre: pre || '' };
  };
  const x = parse(a), y = parse(b);
  for (let i = 0; i < Math.max(x.n.length, y.n.length); i++) {
    const d = (x.n[i] || 0) - (y.n[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1;
  if (!y.pre) return -1;
  return x.pre > y.pre ? 1 : -1;
}

// "github:owner/name", "owner/name", "https://github.com/owner/name(.git)" or { url } → "owner/name", or '' when unset
function repoOf(repository) {
  const s = typeof repository === 'object' && repository ? repository.url : repository;
  const m = /(?:github:|github\.com[/:])?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(String(s || '').trim());
  return m && !/OWNER/.test(m[1]) ? `${m[1]}/${m[2]}` : '';
}

// The latest release → { newer, version, notes, page, download }
// download: on a Mac the .pkg if there is one, else the .dmg · on Windows the .exe, else the Windows .zip
function readRelease(rel, current, platform = process.platform) {
  if (!rel || rel.draft || !rel.tag_name) return { newer: false };
  const version = String(rel.tag_name).replace(/^v/i, '');
  const assets = rel.assets || [];
  const pick = (ext) => assets.find((a) => String(a.name).toLowerCase().endsWith(ext));
  const asset = platform === 'win32'
    ? pick('.exe') || assets.find((a) => /win.*\.zip$/i.test(String(a.name)))
    : pick('.pkg') || pick('.dmg');
  return {
    newer: compare(version, current) > 0, version, notes: String(rel.body || '').slice(0, 2000),
    page: rel.html_url || '', download: asset ? asset.browser_download_url : rel.html_url || '',
    // the installer itself, for Update: its name, size and "sha256:…" as GitHub lists them
    file: asset ? { name: String(asset.name), size: asset.size || 0, digest: String(asset.digest || '') } : null,
  };
}

// Only HaloCut's own installer, from its own repository's releases, is ever fetched and opened
const INSTALLER = /^HaloCut[\w.-]*\.(pkg|exe)$/;
const fromRepo = (url, repo) => !!repo && String(url).startsWith(`https://github.com/${repo}/releases/download/`);

// Fetches the installer into dir and checks it. onProgress(0..100). → { ok, file } | { ok: false, msg }
async function fetchInstaller({ url, repo, file, dir, fetchImpl = globalThis.fetch, onProgress }) {
  if (!file || !INSTALLER.test(file.name) || !fromRepo(url, repo)) return { ok: false, msg: 'this release has no installer to fetch' };
  const want = /^sha256:([0-9a-f]{64})$/i.exec(file.digest);
  if (!want) return { ok: false, msg: 'the release lists no checksum for the installer' };
  const out = path.join(dir, file.name), tmp = `${out}.part`;
  try {
    fs.rmSync(dir, { recursive: true, force: true }); // older installers go
    fs.mkdirSync(dir, { recursive: true });
    const res = await fetchImpl(url, { redirect: 'follow', headers: { 'User-Agent': 'HaloCut-update' } });
    if (!res.ok || !res.body) return { ok: false, msg: `GitHub said ${res.status}` };
    const hash = crypto.createHash('sha256'), fd = fs.openSync(tmp, 'w');
    let got = 0, last = -1;
    try {
      for await (const chunk of res.body) {
        const b = Buffer.from(chunk);
        fs.writeSync(fd, b); hash.update(b); got += b.length;
        const pct = file.size ? Math.min(100, Math.floor((got / file.size) * 100)) : 0;
        if (onProgress && pct !== last) { last = pct; onProgress(pct); }
      }
    } finally { fs.closeSync(fd); }
    if ((file.size && got !== file.size) || hash.digest('hex') !== want[1].toLowerCase()) {
      fs.rmSync(tmp, { force: true });
      return { ok: false, msg: 'the installer did not match its checksum, so it was not opened' };
    }
    fs.renameSync(tmp, out);
    return { ok: true, file: out };
  } catch (e) {
    try { fs.rmSync(tmp, { force: true }); } catch { /* nothing to remove */ }
    return { ok: false, msg: e.message };
  }
}

// Asks GitHub. fetchImpl: fetch (global in Electron). Never throws: { ok: false, msg } when it couldn't ask.
async function check({ repo, current, fetchImpl = globalThis.fetch, timeoutMs = 10000 }) {
  if (!repo) return { ok: false, msg: 'No GitHub repository set for updates' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'HaloCut-update-check' }, signal: ctrl.signal,
    });
    if (res.status === 404) return { ok: true, newer: false, msg: 'No releases yet' };
    if (!res.ok) return { ok: false, msg: `GitHub said ${res.status}` };
    return { ok: true, ...readRelease(await res.json(), current) };
  } catch (e) {
    return { ok: false, msg: e.name === 'AbortError' ? 'GitHub did not answer in time' : e.message };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { compare, repoOf, readRelease, check, fetchInstaller };
