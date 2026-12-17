// The download list on disk, and stopping a real running process. Nothing is fetched. © 2026 Imtayz Nayem
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { DownloadList, MAX } = require('../src/download-list');
const D = require('../src/downloader');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'halocut-list-'));

let l = new DownloadList(dir);
const a = l.start('video', 'https://x.y/1', 'x.y');
assert.ok(!l.remove(a.id), 'a running one stays');
l.set(a.id, { status: 'done', file: '/gone/clip.mp4' });
const b = l.start('audio', 'https://x.y/2', 'x.y');
assert.deepStrictEqual(l.view(() => false).map((d) => [d.name, d.there]), [['', false], ['clip.mp4', false]]);
l = new DownloadList(dir); // HaloCut closed and opened again
assert.deepStrictEqual(l.items.map((d) => d.status), ['stopped', 'done'], 'a cut-off download says so');
l.start('audio', 'https://x.y/2', 'x.y');
assert.strictEqual(l.items.length, 2, 'trying again takes the old line away');
assert.ok(!l.get(b.id));
l.clear();
assert.deepStrictEqual(l.items.map((d) => d.status), ['running'], 'clearing keeps what is running');
for (let i = 0; i < MAX + 20; i++) l.set(l.start('video', `https://x.y/n${i}`, 'x.y').id, { status: 'done' });
assert.ok(l.items.length === MAX && l.items.some((d) => d.status === 'running'));
fs.writeFileSync(path.join(dir, 'downloads.json'), '{broken');
assert.deepStrictEqual(new DownloadList(dir).items, []);
assert.ok(D.args('video', 'https://x.y/1', '/out', '/ff', '/tmp/j').includes('temp:/tmp/j'));

(async () => {
  if (process.platform !== 'win32') {
    // the tool starts a helper of its own: stopping has to end both, and clear the unfinished parts
    const tmp = path.join(dir, 'parts'), pidFile = path.join(dir, 'pid');
    fs.mkdirSync(tmp); fs.writeFileSync(path.join(tmp, 'x.part'), 'x');
    const r = await D.run({ tool: 't', kind: 'video', link: 'https://x.y/1', dir, ffmpeg: '', tmp,
      spawnImpl: (_t, _a, o) => spawn('/bin/sh', ['-c', `sleep 30 & echo $! > "${pidFile}"; wait`], o),
      onStart: (cancel) => setTimeout(cancel, 400) });
    assert.deepStrictEqual(r, { ok: false, cancelled: true, msg: 'Stopped' });
    await new Promise((ok) => setTimeout(ok, 200));
    assert.throws(() => process.kill(Number(fs.readFileSync(pidFile, 'utf8')), 0), 'its helper is gone too');
    assert.ok(!fs.existsSync(tmp));
  }
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('download list ok');
})().catch((e) => { console.error(e); process.exit(1); });
