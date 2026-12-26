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

// ffmpeg: HaloCut's own folder first, then the usual places. The platform is passed in, so the Mac list and the
// Windows list are both checked wherever these tests run.
const has = (list) => (p) => list.includes(p);
const mac = (binDir, env, list) => D.findFfmpeg(binDir, env, has(list), 'darwin');
const win = (binDir, env, list) => D.findFfmpeg(binDir, env, has(list), 'win32');
const W = path.win32;
assert.strictEqual(mac('/h/bin', { PATH: '/usr/bin' }, ['/opt/homebrew/bin/ffmpeg']), '/opt/homebrew/bin/ffmpeg');
assert.strictEqual(mac('/h/bin', { PATH: '' }, []), '');
// the one HaloCut fetched itself wins over anything else on the computer
assert.strictEqual(mac('/h/bin', { PATH: '/usr/bin' }, ['/h/bin/ffmpeg/ffmpeg', '/usr/bin/ffmpeg']), '/h/bin/ffmpeg/ffmpeg');
assert.strictEqual(win('C:\\b', {}, [W.join('C:\\b', 'ffmpeg', 'ffmpeg.exe')]), W.join('C:\\b', 'ffmpeg', 'ffmpeg.exe'));
// a PC has none of the Mac places, and ffmpeg is hardly ever on its PATH: winget, Scoop and Chocolatey each hide it
assert.strictEqual(win('C:\\b', { PATH: '' }, ['/opt/homebrew/bin/ffmpeg']), '', 'the Mac places are not looked at on Windows');
assert.strictEqual(win('C:\\b', { LOCALAPPDATA: 'C:\\u\\AppData\\Local' }, [W.join('C:\\u\\AppData\\Local', 'Microsoft/WinGet/Links', 'ffmpeg.exe')]),
  W.join('C:\\u\\AppData\\Local', 'Microsoft/WinGet/Links', 'ffmpeg.exe'), 'winget');
assert.strictEqual(win('C:\\b', { ProgramData: 'C:\\ProgramData' }, [W.join('C:\\ProgramData', 'chocolatey/bin', 'ffmpeg.exe')]),
  W.join('C:\\ProgramData', 'chocolatey/bin', 'ffmpeg.exe'), 'chocolatey');
assert.strictEqual(win('C:\\b', {}, ['C:\\ffmpeg\\bin\\ffmpeg.exe']), 'C:\\ffmpeg\\bin\\ffmpeg.exe', 'the folder people unzip it into');
// only Windows is fetched for: elsewhere the computer's own ffmpeg is used, and it says so rather than pretending
assert.ok(D.FFMPEG_ASSET.win32 && !D.FFMPEG_ASSET.darwin && !D.FFMPEG_ASSET.linux);
assert.ok(D.FFMPEG_WANTED.test('ffmpeg-master-latest-win64-gpl-shared/bin/ffmpeg.exe'));
assert.ok(D.FFMPEG_WANTED.test('ffmpeg-master-latest-win64-gpl-shared/bin/avcodec-63.dll'));
assert.ok(D.FFMPEG_WANTED.test('ffmpeg-master-latest-win64-gpl-shared/bin/ffprobe.exe'), 'yt-dlp reaches for ffprobe too');
for (const skip of ['ffmpeg-master-latest-win64-gpl-shared/bin/ffplay.exe',
  'ffmpeg-master-latest-win64-gpl-shared/doc/ffmpeg-all.html', 'ffmpeg-master-latest-win64-gpl-shared/LICENSE.txt'])
  assert.ok(!D.FFMPEG_WANTED.test(skip), `${skip} is not fetched out`);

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
  // ---- ffmpeg out of its zip -------------------------------------------------------------------
  // Against a zip this test builds and the system zips for real, so the reader is held to the format itself
  // and not to a picture of it. One packed file, one stored file, and files that must be left behind.
  {
    const { execFileSync } = require('child_process');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'halocut-zip-'));
    const top = 'ffmpeg-master-latest-win64-gpl-shared';
    fs.mkdirSync(path.join(root, top, 'bin'), { recursive: true });
    fs.mkdirSync(path.join(root, top, 'doc'), { recursive: true });
    const exeBody = 'MZ' + 'ffmpeg'.repeat(5000);          // packs down well
    const dllBody = crypto.randomBytes(40000).toString('binary'); // barely packs at all: often stored as it is
    fs.writeFileSync(path.join(root, top, 'bin/ffmpeg.exe'), exeBody, 'binary');
    fs.writeFileSync(path.join(root, top, 'bin/avcodec-63.dll'), dllBody, 'binary');
    fs.writeFileSync(path.join(root, top, 'bin/ffplay.exe'), 'not wanted');
    fs.writeFileSync(path.join(root, top, 'doc/ffmpeg-all.html'), '<html>not wanted</html>');
    const zipPath = path.join(root, 'ff.zip');
    execFileSync('zip', ['-qry', zipPath, top], { cwd: root });

    const fd = fs.openSync(zipPath, 'r');
    const all = D.zipList(fd, fs.statSync(zipPath).size);
    assert.ok(all.length >= 4, 'every entry is listed');
    const wanted = all.filter((e) => D.FFMPEG_WANTED.test(e.name));
    assert.deepStrictEqual(wanted.map((e) => path.basename(e.name)).sort(), ['avcodec-63.dll', 'ffmpeg.exe']);
    const out = path.join(root, 'out');
    fs.mkdirSync(out);
    for (const e of wanted) D.zipOut(fd, e, path.join(out, path.basename(e.name)));
    fs.closeSync(fd);
    assert.strictEqual(fs.readFileSync(path.join(out, 'ffmpeg.exe'), 'binary'), exeBody, 'the packed one comes back byte for byte');
    assert.strictEqual(fs.readFileSync(path.join(out, 'avcodec-63.dll'), 'binary'), dllBody, 'and the stored one too');
    assert.deepStrictEqual(fs.readdirSync(out).sort(), ['avcodec-63.dll', 'ffmpeg.exe'], 'and nothing else was taken out');

    // the whole fetch: checksum checked, zip opened, ffmpeg kept, the zip cleared away
    const zipBytes = fs.readFileSync(zipPath);
    const sum = crypto.createHash('sha256').update(zipBytes).digest('hex');
    const asset = D.FFMPEG_ASSET.win32;
    const answer = (body) => ({ ok: true, status: 200, headers: { get: () => String(body.length) },
      body: (async function* () { yield body.subarray(0, 10); yield body.subarray(10); })(),
      arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.length) });
    const serve = (sums) => async (url) => (url.endsWith('.sha256') ? answer(Buffer.from(sums)) : answer(zipBytes));

    const binDir = path.join(root, 'bin');
    const seenPct = [];
    const got = await D.ensureFfmpeg(binDir, { platform: 'win32', fetchImpl: serve(`${sum}  ${asset}\n`), onProgress: (p) => seenPct.push(p) });
    assert.strictEqual(got, path.join(binDir, 'ffmpeg', 'ffmpeg.exe'));
    assert.strictEqual(fs.readFileSync(got, 'binary'), exeBody);
    assert.ok(fs.existsSync(path.join(binDir, 'ffmpeg', 'avcodec-63.dll')), 'the library it loads came too');
    assert.ok(seenPct.length && seenPct[seenPct.length - 1] === 100, 'the progress ends at 100');
    assert.deepStrictEqual(fs.readdirSync(binDir).filter((f) => f.endsWith('.part')), [], 'the zip is not left behind');
    // the second time it is already there: nothing is fetched at all
    const again = await D.ensureFfmpeg(binDir, { platform: 'win32', fetchImpl: () => { throw new Error('should not fetch twice'); } });
    assert.strictEqual(again, got);

    // Stop reaches it: the fetch gives up between chunks and keeps nothing
  {
    const stop = new AbortController();
    const slow = () => async () => ({ ok: true, status: 200, headers: { get: () => String(zipBytes.length) },
      body: (async function* () { yield zipBytes.subarray(0, 10); stop.abort(); yield zipBytes.subarray(10); })() });
    const dir3 = path.join(root, 'bin3');
    await assert.rejects(D.ensureFfmpeg(dir3, { platform: 'win32', fetchImpl: slow(), signal: stop.signal }), /stopped/);
    assert.ok(!fs.existsSync(path.join(dir3, 'ffmpeg', 'ffmpeg.exe')), 'a stopped fetch leaves no ffmpeg');
    assert.deepStrictEqual(fs.existsSync(dir3) ? fs.readdirSync(dir3).filter((f) => f.endsWith('.part')) : [], [], 'nor a half-fetched zip');
  }

  // a checksum that does not match keeps nothing
    const other = path.join(root, 'bin2');
    await assert.rejects(D.ensureFfmpeg(other, { platform: 'win32', fetchImpl: serve(`${'0'.repeat(64)}  ${asset}\n`) }), /checksum/);
    assert.ok(!fs.existsSync(path.join(other, 'ffmpeg', 'ffmpeg.exe')), 'and no ffmpeg is left');
    assert.deepStrictEqual(fs.existsSync(other) ? fs.readdirSync(other).filter((f) => f.endsWith('.part')) : [], [], 'nor the half-checked zip');
    // and a computer HaloCut does not fetch for says so plainly
    await assert.rejects(D.ensureFfmpeg(other, { platform: 'darwin' }), /Windows only/);
    fs.rmSync(root, { recursive: true, force: true });
  }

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

  // the tool is there but will not start: the usual Windows reason is said, and what is left of it is dropped
  // so the next link fetches a fresh one rather than failing the same way for ever
  const toolPath = path.join(dir, 'yt-dlp-stand-in');
  fs.writeFileSync(toolPath, 'x');
  const wontStart = () => { const p = new EventEmitter(); p.stdout = new EventEmitter(); p.stderr = new EventEmitter();
    setImmediate(() => { const e = new Error('spawn yt-dlp ENOENT'); e.code = 'ENOENT'; p.emit('error', e); }); return p; };
  r = await D.run({ tool: toolPath, kind: 'video', link: 'https://youtu.be/1', dir, ffmpeg: '', spawnImpl: wontStart });
  assert.ok(!r.ok && /would not start/.test(r.msg), r.msg);
  assert.ok(!/ENOENT/.test(r.msg), 'and not in the words the system used');
  assert.ok(!fs.existsSync(toolPath), 'the tool that would not start is dropped');
  // any other reason is passed on as it came
  const odd = () => { const p = new EventEmitter(); p.stdout = new EventEmitter(); p.stderr = new EventEmitter();
    setImmediate(() => p.emit('error', new Error('something else entirely'))); return p; };
  r = await D.run({ tool: 't', kind: 'video', link: 'https://youtu.be/1', dir, ffmpeg: '', spawnImpl: odd });
  assert.strictEqual(r.msg, 'something else entirely');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('downloader ok');
})().catch((e) => { console.error(e); process.exit(1); });
