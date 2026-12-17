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
const { spawn } = require('child_process');

const RELEASE = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/';
const ASSET = { darwin: 'yt-dlp_macos', win32: 'yt-dlp.exe', linux: 'yt-dlp_linux' };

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

const exe = (n) => (process.platform === 'win32' ? `${n}.exe` : n);
// ffmpeg on this computer, or '': HaloCut's own folder first, then the usual places and the PATH
function findFfmpeg(binDir, env = process.env, exists = fs.existsSync) {
  const home = os.homedir();
  const dirs = [binDir, ...(env.PATH || '').split(path.delimiter), '/opt/homebrew/bin', '/usr/local/bin', '/opt/local/bin',
    path.join(home, '.local/bin'), path.join(home, '.local/node/bin'), path.join(home, 'bin')];
  for (const d of dirs) { if (d && exists(path.join(d, exe('ffmpeg')))) return path.join(d, exe('ffmpeg')); }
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
    proc.on('error', (e) => { tidy(); resolve({ ok: false, msg: e.message }); });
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

module.exports = { linkOf, siteOf, blocked, choices, args, percentOf, reason, findFfmpeg, folderFor, progressLabel, PROJECT_FOLDER, sumFor, ensureTool, run, stop, ASSET, RELEASE };
