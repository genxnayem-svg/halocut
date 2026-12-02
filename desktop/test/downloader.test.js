// A link pasted into Quick search: what is offered, what the download tool is asked, and how its answers are read.
// Nothing is fetched here: the network and the tool are stood in for.
// © 2026 Imtayz Nayem
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { EventEmitter } = require('events');
const D = require('../src/downloader');
const QS = require('../src/quick-search');

// a link, or not
assert.strictEqual(D.linkOf('  https://youtu.be/abc123 '), 'https://youtu.be/abc123');
assert.strictEqual(D.linkOf('www.instagram.com/reel/Cx1/'), 'https://www.instagram.com/reel/Cx1/');
for (const t of ['gaussian blur', 'blur', 'blur.fx', 'https://', 'ftp://x.y/z', 'file:///etc/passwd', 'https://youtu.be/a b', '']) assert.strictEqual(D.linkOf(t), '', t);
assert.strictEqual(D.siteOf('https://www.youtube.com/watch?v=1'), 'YouTube');
assert.strictEqual(D.siteOf('https://youtu.be/1'), 'YouTube');
assert.strictEqual(D.siteOf('https://www.instagram.com/p/1'), 'Instagram');
assert.strictEqual(D.siteOf('https://www.example.org/v/1'), 'example.org');
assert.strictEqual(D.siteOf('https://notyoutube.com/1'), 'notyoutube.com', 'a look-alike is not YouTube');
assert.ok(/copy-protected/.test(D.blocked('https://open.spotify.com/track/1')));
assert.strictEqual(D.blocked('https://youtu.be/1'), '');
assert.deepStrictEqual(D.choices('https://youtu.be/1').map((c) => c.id), ['dl:video', 'dl:audio']);
assert.strictEqual(QS.GROUP_TAG.download, 'Download');

// what the tool is asked
const A = (k, ff) => D.args(k, 'https://youtu.be/1', '/out', ff);
assert.deepStrictEqual(A('video', '/ff').slice(-2), ['--', 'https://youtu.be/1'], 'the link is last, after --, so it can never be read as an option');
assert.ok(A('video', '/ff').includes('--no-playlist'));
assert.ok(/avc1/.test(A('video', '/ff').join(' ')) && A('video', '/ff').includes('mp4'), 'H.264 in an MP4, for Premiere');
assert.ok(A('audio', '/ff').includes('mp3') && A('audio', '/ff').includes('-x'));
assert.ok(!A('audio', '').includes('-x') && !A('audio', '').includes('--ffmpeg-location'), 'no ffmpeg: nothing is converted');
assert.ok(A('video', '').includes('b[ext=mp4]/b'), 'no ffmpeg: the ready-made file');
assert.strictEqual(A('video', '/ff')[A('video', '/ff').indexOf('-P') + 1], '/out');

// reading its answers
assert.strictEqual(D.percentOf('PCT  42.3%'), 42);
assert.strictEqual(D.percentOf('PCT 100.0%'), 100);
assert.strictEqual(D.percentOf('/out/file.mp4'), null);
assert.ok(/private/.test(D.reason('ERROR: [instagram] x: This content is private. Login required')));
assert.ok(/pause/.test(D.reason("ERROR: [youtube] x: Sign in to confirm you're not a bot")));
assert.ok(/not available/.test(D.reason('ERROR: [youtube] x: Video unavailable')));
assert.ok(/can't read|isn't one/.test(D.reason('ERROR: Unsupported URL: https://x.y')));
assert.strictEqual(D.reason('ERROR: [generic] Something odd happened'), 'Something odd happened');

// ffmpeg: HaloCut's own folder first, then the usual places
const has = (list) => (p) => list.includes(p);
assert.strictEqual(D.findFfmpeg('/h/bin', { PATH: '/usr/bin' }, has(['/opt/homebrew/bin/ffmpeg'])), process.platform === 'win32' ? '' : '/opt/homebrew/bin/ffmpeg');
assert.strictEqual(D.findFfmpeg('/h/bin', { PATH: '' }, () => false), '');

// where it lands: the picked folder, else beside the open project, else Downloads/HaloCut
const dl = path.join('/u', 'Downloads');
assert.strictEqual(D.folderFor({ dir: '/picked', projectPath: '/jobs/a/Edit.prproj', downloads: dl }), '/picked');
assert.strictEqual(D.folderFor({ dir: '', projectPath: '/jobs/a b/Edit.prproj', downloads: dl }), '/jobs/a b/HaloCut Downloads');
assert.strictEqual(D.folderFor({ dir: '', projectPath: 'D:\\Jobs\\Edit.prproj', downloads: dl }), 'D:\\Jobs\\HaloCut Downloads');
assert.strictEqual(D.folderFor({ dir: '', projectPath: '', downloads: dl }), path.join(dl, 'HaloCut'));
assert.strictEqual(D.folderFor({ dir: '', projectPath: 'Untitled', downloads: dl }), path.join(dl, 'HaloCut'));

// the label while it downloads
assert.strictEqual(D.progressLabel([]), null);
assert.deepStrictEqual(D.progressLabel([{ what: 'MP3', pct: null }]), { text: 'Downloading the MP3', pct: null });
assert.deepStrictEqual(D.progressLabel([{ what: 'video', pct: 42 }]), { text: 'Downloading the video', pct: 42 });
assert.deepStrictEqual(D.progressLabel([{ what: 'MP3', pct: 100 }]), { text: 'Finishing the MP3…', pct: 100 });
assert.deepStrictEqual(D.progressLabel([{ what: 'MP3', pct: 50 }, { what: 'video', pct: null }]), { text: 'Downloading 2 files', pct: 25 });

assert.strictEqual(D.sumFor('aaa  yt-dlp\nBBB  yt-dlp_macos\nccc  yt-dlp.exe', 'yt-dlp_macos'), 'bbb');
assert.strictEqual(D.sumFor('aaa  yt-dlp', 'yt-dlp_macos'), '');

(async () => {
  // the tool is kept only when it matches the release's checksum
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'halocut-dl-'));
  const body = Buffer.from('#!/bin/sh\necho tool\n'), sum = crypto.createHash('sha256').update(body).digest('hex');
  const net = (sums) => async (url) => ({ ok: true, arrayBuffer: async () => (/SUMS$/.test(url) ? Buffer.from(sums) : body) });
  await assert.rejects(D.ensureTool(dir, { fetchImpl: net(`${'0'.repeat(64)}  yt-dlp_macos`), platform: 'darwin' }), /checksum/);
  assert.ok(!fs.existsSync(path.join(dir, 'yt-dlp')), 'a tool that does not match is not kept');
  const file = await D.ensureTool(dir, { fetchImpl: net(`${sum}  yt-dlp_macos`), platform: 'darwin' });
  assert.strictEqual(fs.readFileSync(file, 'utf8'), body.toString());
  let asked = 0;
  await D.ensureTool(dir, { fetchImpl: async () => { asked++; throw new Error('no'); }, platform: 'darwin' });
  assert.strictEqual(asked, 0, 'already there: not fetched again');
  await assert.rejects(D.ensureTool(dir, { fetchImpl: async () => ({ ok: false, status: 404 }), platform: 'darwin', fresh: true }), /404/);
  await assert.rejects(D.ensureTool(dir, { platform: 'sunos' }), /not set up/);

  // a run: progress, then the finished file; a failure says why
  const out = path.join(dir, 'clip.mp4');
  const fake = (lines, code, err) => () => {
    const p = new EventEmitter(); p.stdout = new EventEmitter(); p.stderr = new EventEmitter();
    setImmediate(() => { if (code === 0) fs.writeFileSync(out, 'x'); lines.forEach((l) => p.stdout.emit('data', Buffer.from(l))); if (err) p.stderr.emit('data', Buffer.from(err)); p.emit('close', code); });
    return p;
  };
  const seen = [];
  let r = await D.run({ tool: 't', kind: 'video', link: 'https://youtu.be/1', dir, ffmpeg: '', onProgress: (p) => seen.push(p), spawnImpl: fake(['PCT  10.0%\nPCT ', ' 55.5%\n', `PCT 100%\n${out}\n`], 0) });
  assert.deepStrictEqual(r, { ok: true, file: out });
  assert.deepStrictEqual(seen, [10, 56, 100]);
  r = await D.run({ tool: 't', kind: 'video', link: 'https://youtu.be/1', dir, ffmpeg: '', spawnImpl: fake([], 1, 'ERROR: [youtube] 1: Video unavailable\n') });
  assert.deepStrictEqual(r, { ok: false, msg: 'that video is not available' });
  const noFmt = 'ERROR: [youtube] 1: Requested format is not available. Use --list-formats\n';
  r = await D.run({ tool: 't', kind: 'video', link: 'https://youtu.be/1', dir, ffmpeg: '', spawnImpl: fake([], 1, noFmt) });
  assert.ok(/needs ffmpeg/.test(r.msg), 'without ffmpeg the reason is said');
  r = await D.run({ tool: 't', kind: 'video', link: 'https://youtu.be/1', dir, ffmpeg: '/ff', spawnImpl: fake([], 1, noFmt) });
  assert.ok(/no file of that kind/.test(r.msg));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('downloader ok');
})().catch((e) => { console.error(e); process.exit(1); });
