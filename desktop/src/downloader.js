// Downloads a video, or just its sound as an MP3, from a link pasted into Quick search (YouTube, Instagram and the
// other sites yt-dlp reads). yt-dlp is a free, open tool: HaloCut fetches it from its own GitHub releases the first
// time, checks it against the release's published checksum, and keeps it in HaloCut's folder. Joining picture and sound
// and making an MP3 need ffmpeg; without one on the computer the video comes as one ready-made MP4 and the sound as M4A.
// It is saved in a "HaloCut Downloads" folder beside the open Premiere project, or in Downloads/HaloCut when there is none.
// Use it for your own uploads, links a client gave you and material you are licensed to use.
// © 2026 Imtayz Nayem
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { spawn } = require('child_process');

const RELEASE = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/';
const ASSET = { darwin: 'yt-dlp_macos', win32: 'yt-dlp.exe', linux: 'yt-dlp_linux' };

// ffmpeg, for Windows only. A Mac or a Linux box gets one from Homebrew or its own package manager and these builds
// carry none for macOS; a Windows PC almost never has ffmpeg at all, and without one YouTube cannot be saved whole,
// because YouTube hands the picture and the sound over separately. Same shape as yt-dlp above: the yt-dlp project's
// own ffmpeg release, checked against the checksum published beside it.
const FFMPEG_RELEASE = 'https://github.com/yt-dlp/FFmpeg-Builds/releases/latest/download/';
const FFMPEG_SUMS = 'checksums.sha256';
// the shared build: a small ffmpeg.exe next to the libraries it loads. The whole-in-one build is twice the download
// for the same thing, because it carries ffplay and ffprobe with every codec built into each of them again.
const FFMPEG_ASSET = { win32: 'ffmpeg-master-latest-win64-gpl-shared.zip' };
// out of that zip, only these: ffmpeg.exe, the ffprobe.exe yt-dlp reaches for beside it, and the libraries they
// load. Not ffplay, which is a video player of 23 MB that nothing here uses, and not the manuals.
const FFMPEG_WANTED = /(?:^|\/)bin\/(ffmpeg\.exe|ffprobe\.exe|[A-Za-z0-9_]+-\d+\.dll)$/;

const { linkOf, siteOf, blocked, choices } = require('./quick-search').links;

// What yt-dlp is asked. kind: 'video' | 'audio' · ffmpeg: its path, or '' when the computer has none
// tmp: where the unfinished parts go, so a stopped download leaves nothing in your folder
function args(kind, link, dir, ffmpeg, tmp) {
  const a = ['--no-playlist', '--no-mtime', '--windows-filenames', '--newline', '--no-warnings', '-P', dir,
    '-o', '%(title).90s [%(id)s].%(ext)s', '--print', 'after_move:filepath', '--progress', '--progress-template', 'download:PCT %(progress._percent_str)s'];
  if (tmp) a.push('-P', `temp:${tmp}`);
  if (ffmpeg) a.push('--ffmpeg-location', ffmpeg);
  if (kind === 'audio') {
    if (ffmpeg) a.push('-f', 'ba/b', '-x', '--audio-format', 'mp3', '--audio-quality', '0');
    else a.push('-f', 'ba[ext=m4a]/ba/b'); // no ffmpeg: the sound as the site has it (M4A opens in Premiere)
  } else if (ffmpeg) {
    // H.264 + AAC in an MP4, up to 1080p: what Premiere opens without trouble
    a.push('-f', 'bv*[vcodec^=avc1][height<=1080]+ba[ext=m4a]/b[ext=mp4]/bv*[height<=1080]+ba/b', '--merge-output-format', 'mp4', '--remux-video', 'mp4');
  } else {
    a.push('-f', 'b[ext=mp4]/b'); // no ffmpeg: the ready-made file with picture and sound together
  }
  a.push('--', link);
  return a;
}

// "PCT  42.3%" → 42 · the last line that is a file → the finished file
const percentOf = (line) => { const m = /^PCT\s+([\d.]+)%/.exec(line); return m ? Math.min(100, Math.round(parseFloat(m[1]))) : null; };
// yt-dlp's own words → something short to show
function reason(text) {
  const t = String(text || '');
  const err = (t.match(/ERROR:\s*(.+)/g) || []).pop() || t.trim().split('\n').pop() || 'it failed';
  if (/requested format is not available/i.test(err)) return 'NOFORMAT';
  if (/not a bot|too many requests|rate.?limit|429/i.test(err)) return 'the site is asking for a pause (too many requests): try again in a few minutes';
  if (/private|login required|sign in|cookies/i.test(err)) return 'that one is private or needs a sign-in';
  if (/unsupported url/i.test(err)) return "that site isn't one it can read";
  if (/not available|unavailable|removed/i.test(err)) return 'that video is not available';
  if (/drm/i.test(err)) return 'that one is copy-protected';
  if (/urlopen|timed out|network|resolve/i.test(err)) return 'no internet, or the site did not answer';
  return err.replace(/^ERROR:\s*(\[[^\]]+\]\s*)?/, '').slice(0, 140);
}

const exe = (n, platform = process.platform) => (platform === 'win32' ? `${n}.exe` : n);
// ffmpeg on this computer, or '': HaloCut's own folder first, then the usual places and the PATH.
// The places differ by system, so each list is its own: a PC keeps nothing in /usr/local/bin, and the PATH on
// Windows rarely has ffmpeg on it at all — winget, Scoop and Chocolatey each put it somewhere of their own.
function findFfmpeg(binDir, env = process.env, exists = fs.existsSync, platform = process.platform) {
  const P = platform === 'win32' ? path.win32 : path.posix; // so a Windows path is built Windows-fashion wherever this runs
  const home = os.homedir();
  const mine = [P.join(binDir, 'ffmpeg'), binDir]; // what HaloCut fetched itself wins
  const theirs = platform === 'win32'
    ? [P.join(env.LOCALAPPDATA || P.join(home, 'AppData', 'Local'), 'Microsoft', 'WinGet', 'Links'),
      P.join(home, 'scoop', 'shims'), P.join(env.ProgramData || 'C:\\ProgramData', 'chocolatey', 'bin'),
      P.join('C:\\ffmpeg', 'bin'), P.join(env.ProgramFiles || 'C:\\Program Files', 'ffmpeg', 'bin')]
    : ['/opt/homebrew/bin', '/usr/local/bin', '/opt/local/bin',
      P.join(home, '.local/bin'), P.join(home, '.local/node/bin'), P.join(home, 'bin')];
  for (const d of [...mine, ...(env.PATH || '').split(P.delimiter), ...theirs]) {
    if (d && exists(P.join(d, exe('ffmpeg', platform)))) return P.join(d, exe('ffmpeg', platform));
  }
  return '';
}

// Where a download goes: the folder picked in the settings, else a "HaloCut Downloads" folder beside the open
// Premiere project (projectPath, "" when none is open or it was never saved), else Downloads/HaloCut.
const PROJECT_FOLDER = 'HaloCut Downloads';
function folderFor({ dir, projectPath, downloads }) {
  if (dir) return dir;
  const p = String(projectPath || ''), cut = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'));
  if (cut > 0 && /\.prproj$/i.test(p)) return p.slice(0, cut) + p[cut] + PROJECT_FOLDER;
  return path.join(downloads, 'HaloCut');
}

// What the small label says while links download. jobs: [{ what: 'MP3' | 'video', pct: 0..100 | null }]
function progressLabel(jobs) {
  if (!jobs.length) return null;
  if (jobs.length === 1) {
    const j = jobs[0];
    return { text: j.pct === 100 ? `Finishing the ${j.what}…` : `Downloading the ${j.what}`, pct: j.pct };
  }
  const known = jobs.filter((j) => j.pct !== null);
  return { text: `Downloading ${jobs.length} files`, pct: known.length ? Math.round(known.reduce((n, j) => n + j.pct, 0) / jobs.length) : null };
}

async function fetchBuffer(url, fetchImpl) {
  const res = await fetchImpl(url, { redirect: 'follow', headers: { 'User-Agent': 'HaloCut-downloader' } });
  if (!res.ok) throw new Error(`the download tool could not be fetched (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

// The line of the release's checksum list for a file → its sha256
function sumFor(list, name) {
  const line = String(list).split('\n').find((l) => l.trim().split(/\s+/)[1] === name);
  return line ? line.trim().split(/\s+/)[0].toLowerCase() : '';
}

// yt-dlp in HaloCut's folder, fetched and checked the first time (fresh: fetch it again, for "Update") → its path
async function ensureTool(binDir, { fetchImpl = globalThis.fetch, platform = process.platform, fresh = false } = {}) {
  const name = ASSET[platform];
  if (!name) throw new Error('downloads are not set up for this kind of computer');
  const file = path.join(binDir, platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
  if (!fresh && fs.existsSync(file)) return file;
  const [data, sums] = await Promise.all([fetchBuffer(RELEASE + name, fetchImpl), fetchBuffer(`${RELEASE}SHA2-256SUMS`, fetchImpl)]);
  const want = sumFor(sums.toString('utf8'), name), got = crypto.createHash('sha256').update(data).digest('hex');
  if (!want || want !== got) throw new Error('the download tool did not match its checksum, so it was not kept');
  fs.mkdirSync(binDir, { recursive: true });
  const tmp = `${file}.part`;
  fs.writeFileSync(tmp, data, { mode: 0o755 });
  fs.renameSync(tmp, file);
  return file;
}

// ---- taking ffmpeg out of its zip ------------------------------------------------------------------
// Just enough of the zip format to lift a few named files out of a big one, read straight off the disk so a
// 90 MB download and a 120 MB library never have to sit in memory together. The list of what is inside sits at
// the end of the file; each entry says where its own bytes start and how they are packed.
const EOCD = 0x06054b50, CEN = 0x02014b50, LOC = 0x04034b50;

function zipList(fd, size, readImpl = fs.readSync) {
  const span = Math.min(size, 1024 * 1024); // the listing of a zip this shape is a few tens of kilobytes
  const tail = Buffer.alloc(span);
  readImpl(fd, tail, 0, span, size - span);
  let end = -1;
  for (let i = tail.length - 22; i >= 0; i--) if (tail.readUInt32LE(i) === EOCD) { end = i; break; }
  if (end < 0) throw new Error('the ffmpeg download is not a zip, so it was not kept');
  const count = tail.readUInt16LE(end + 10), at = tail.readUInt32LE(end + 16), bytes = tail.readUInt32LE(end + 12);
  const base = size - span;
  if (at < base) { // the listing starts before the piece we read: take it on its own
    const cen = Buffer.alloc(bytes);
    readImpl(fd, cen, 0, bytes, at);
    return readCentral(cen, count);
  }
  return readCentral(tail.subarray(at - base, at - base + bytes), count);
}
function readCentral(cen, count) {
  const out = [];
  let p = 0;
  for (let i = 0; i < count && p + 46 <= cen.length; i++) {
    if (cen.readUInt32LE(p) !== CEN) throw new Error('the ffmpeg download is damaged, so it was not kept');
    const nlen = cen.readUInt16LE(p + 28), elen = cen.readUInt16LE(p + 30), clen = cen.readUInt16LE(p + 32);
    out.push({ name: cen.toString('utf8', p + 46, p + 46 + nlen), method: cen.readUInt16LE(p + 10),
      csize: cen.readUInt32LE(p + 20), usize: cen.readUInt32LE(p + 24), offset: cen.readUInt32LE(p + 42) });
    p += 46 + nlen + elen + clen;
  }
  return out;
}
// One entry out of the open zip and onto the disk as `to`
function zipOut(fd, e, to, readImpl = fs.readSync) {
  const head = Buffer.alloc(30);
  readImpl(fd, head, 0, 30, e.offset);
  if (head.readUInt32LE(0) !== LOC) throw new Error(`${e.name} is not where the ffmpeg download says it is`);
  const start = e.offset + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
  const packed = Buffer.alloc(e.csize);
  readImpl(fd, packed, 0, e.csize, start);
  let data;
  if (e.method === 0) data = packed;
  else if (e.method === 8) data = zlib.inflateRawSync(packed);
  else throw new Error(`${e.name} is packed in a way HaloCut cannot open`);
  if (data.length !== e.usize) throw new Error(`${e.name} came out the wrong size, so it was not kept`);
  fs.writeFileSync(to, data);
}

// ffmpeg in HaloCut's own folder, fetched and checked the first time → its path. Windows only; elsewhere the
// computer's own ffmpeg is used, and this throws rather than pretending. onProgress(0..100) for the fetch.
async function ensureFfmpeg(binDir, { fetchImpl = globalThis.fetch, platform = process.platform, onProgress, signal } = {}) {
  const asset = FFMPEG_ASSET[platform];
  if (!asset) throw new Error('HaloCut fetches ffmpeg on Windows only: install ffmpeg on this computer to join picture and sound');
  const dir = path.join(binDir, 'ffmpeg'), exePath = path.join(dir, 'ffmpeg.exe');
  if (fs.existsSync(exePath)) return exePath;
  fs.mkdirSync(binDir, { recursive: true });
  const zipPath = path.join(binDir, `${asset}.part`);
  try {
    const res = await fetchImpl(FFMPEG_RELEASE + asset, { redirect: 'follow', signal, headers: { 'User-Agent': 'HaloCut-downloader' } });
    if (!res || !res.ok) throw new Error(`ffmpeg could not be fetched (${res ? res.status : 'no answer'})`);
    const total = Number(res.headers.get('content-length') || 0), hash = crypto.createHash('sha256');
    let had = 0;
    const out = fs.createWriteStream(zipPath);
    for await (const chunk of res.body) {
      if (signal && signal.aborted) throw new Error('stopped');
      const b = Buffer.from(chunk);
      hash.update(b);
      had += b.length;
      if (!out.write(b)) await new Promise((r) => out.once('drain', r));
      if (onProgress && total) onProgress(Math.min(99, Math.round(had / total * 100)));
    }
    await new Promise((r, bad) => { out.end(r); out.on('error', bad); });
    const sums = await fetchBuffer(FFMPEG_RELEASE + FFMPEG_SUMS, fetchImpl);
    const want = sumFor(sums.toString('utf8'), asset);
    if (!want || want !== hash.digest('hex')) throw new Error('the ffmpeg download did not match its checksum, so it was not kept');

    const fd = fs.openSync(zipPath, 'r');
    try {
      const wanted = zipList(fd, fs.statSync(zipPath).size).filter((e) => FFMPEG_WANTED.test(e.name));
      if (!wanted.some((e) => /ffmpeg\.exe$/i.test(e.name))) throw new Error('the ffmpeg download held no ffmpeg, so it was not kept');
      fs.mkdirSync(dir, { recursive: true });
      for (const e of wanted) zipOut(fd, e, path.join(dir, path.basename(e.name)));
    } finally { fs.closeSync(fd); }
    if (onProgress) onProgress(100);
    return exePath;
  } finally { fs.rmSync(zipPath, { force: true }); }
}

// Ends the tool and everything it started (it runs ffmpeg, and on a Mac a second copy of itself)
function stop(proc, platform = process.platform) {
  if (!proc || !proc.pid) return;
  if (platform === 'win32') { spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { windowsHide: true }).on('error', () => {}); return; }
  const kill = (sig) => { try { process.kill(-proc.pid, sig); } catch { /* already gone */ } };
  kill('SIGTERM');
  setTimeout(() => { if (proc.exitCode === null && proc.signalCode === null) kill('SIGKILL'); }, 3000).unref();
}

// Runs one download. onProgress(0..100) · onStart(cancel): call cancel() to stop it.
// → { ok, file } | { ok: false, msg, cancelled? }
function run({ tool, kind, link, dir, ffmpeg, tmp, onProgress, onStart, spawnImpl = spawn }) {
  return new Promise((resolve) => {
    try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { resolve({ ok: false, msg: `can't write to ${dir}` }); return; }
    // a group of its own (not on Windows), so stopping it stops its helpers too
    const proc = spawnImpl(tool, args(kind, link, dir, ffmpeg, tmp), { windowsHide: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '', file = '', cancelled = false;
    const tidy = () => { if (tmp) { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* left for the system to clear */ } } };
    if (onStart) onStart(() => { cancelled = true; stop(proc); });
    const take = (chunk) => {
      out += chunk;
      const lines = out.split(/\r?\n/);
      out = lines.pop();
      for (const l of lines) {
        const p = percentOf(l);
        if (p !== null) { if (onProgress) onProgress(p); } else if (l.trim() && path.isAbsolute(l.trim())) file = l.trim();
      }
    };
    proc.stdout.on('data', (d) => take(d.toString()));
    proc.stderr.on('data', (d) => { err = (err + d.toString()).slice(-4000); });
    // The tool is there but will not start. On Windows that is nearly always the virus scanner taking it away
    // after it was fetched, and "spawn ENOENT" tells nobody that. Drop what is left of it, so the next download
    // fetches a fresh one instead of failing the same way for ever.
    proc.on('error', (e) => {
      tidy();
      if (!/ENOENT|EACCES|EPERM/.test(e.code || e.message)) { resolve({ ok: false, msg: e.message }); return; }
      try { fs.rmSync(tool, { force: true }); } catch { /* it is already gone, which is the usual case */ }
      resolve({ ok: false, msg: process.platform === 'win32'
        ? 'the download tool would not start, and Windows Security is the usual reason: allow yt-dlp.exe, then try the link again'
        : 'the download tool would not start: try the link again and HaloCut will fetch it afresh' });
    });
    proc.on('close', (code) => {
      take('\n');
      tidy();
      if (cancelled) resolve({ ok: false, cancelled: true, msg: 'Stopped' });
      else if (code === 0 && file && fs.existsSync(file)) resolve({ ok: true, file });
      else {
        // sites that keep picture and sound apart (YouTube) can't be saved whole without ffmpeg to join them
        const why = reason(err);
        resolve({ ok: false, msg: why !== 'NOFORMAT' ? why : ffmpeg ? 'the site has no file of that kind for this link'
          : 'this site needs ffmpeg to put the picture and sound together, and this computer has none: install ffmpeg, or use Download MP3' });
      }
    });
  });
}

module.exports = { linkOf, siteOf, blocked, choices, args, percentOf, reason, findFfmpeg, folderFor, progressLabel, PROJECT_FOLDER,
  sumFor, ensureTool, ensureFfmpeg, zipList, zipOut, run, stop, ASSET, RELEASE, FFMPEG_ASSET, FFMPEG_RELEASE, FFMPEG_WANTED };
