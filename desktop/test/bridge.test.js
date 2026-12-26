// Starts the bridge server, connects a fake panel and runs a tool round trip.
const assert = require('node:assert');
const WebSocket = require('ws');
const { Bridge } = require('../src/bridge');
const PORT = 47899; // not the real app's port

(async () => {
  const b = new Bridge(PORT);
  b.start();
  const missing = await b.run('AEFT', 'ping');
  assert.strictEqual(missing.ok, false);

  const ws = new WebSocket(`ws://127.0.0.1:${PORT}`);
  await new Promise((r) => ws.on('open', r));
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.type === 'run') ws.send(JSON.stringify({ type: 'result', id: m.id, ok: true, msg: `ran ${m.tool}`, data: m.args }));
  });
  const changed = new Promise((r) => b.once('change', r));
  ws.send(JSON.stringify({ type: 'hello', app: 'PPRO', appVersion: '26.0', panel: '0.1.0' }));
  await changed;
  assert.ok(b.isConnected('PPRO'));

  const res = await b.run('PPRO', 'pr.rotate', { degrees: 90 });
  assert.deepStrictEqual(res, { ok: true, msg: 'ran pr.rotate', data: { degrees: 90 } });

  // A status panel gets told what ran, and is never sent commands
  const watcher = new WebSocket(`ws://127.0.0.1:${PORT}`);
  await new Promise((r) => watcher.on('open', r));
  const seen = [];
  watcher.on('message', (raw) => seen.push(JSON.parse(raw)));
  watcher.send(JSON.stringify({ type: 'hello', role: 'status', app: 'PPRO' }));
  watcher.send(JSON.stringify({ type: 'status?' }));
  await new Promise((r) => setTimeout(r, 50));
  await b.run('PPRO', 'pr.cut');
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(seen.some((m) => m.type === 'status' && m.bridge.PPRO));
  assert.ok(seen.some((m) => m.type === 'ran' && m.tool === 'pr.cut' && m.ok));
  assert.ok(b.isConnected('PPRO'), 'status panel must not replace the bridge');
  watcher.close();

  // ---- two releases of one app at once -------------------------------------------------------
  // Premiere 2026 and 2027 both load the one panel out of the single CEP folder and both say "PPRO".
  // A tool must reach the one in front, not whichever connected last.
  const { majorOf } = require('../src/bridge');
  assert.strictEqual(majorOf('27.0.1'), 27);
  assert.strictEqual(majorOf('26.5.4'), 26);
  assert.strictEqual(majorOf('application'), null, 'After Effects has no release in its id, so nothing is preferred');
  assert.strictEqual(majorOf(undefined), null);

  const panel = async (app, appVersion) => {
    const w = new WebSocket(`ws://127.0.0.1:${PORT}`);
    await new Promise((r) => w.on('open', r));
    w.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.type === 'run') w.send(JSON.stringify({ type: 'result', id: m.id, ok: true, msg: appVersion, data: { ranIn: appVersion } }));
    });
    const done = new Promise((r) => b.once('change', r));
    w.send(JSON.stringify({ type: 'hello', app, appVersion, panel: '0.1.1' }));
    await done;
    return w;
  };
  // 2026 connects first, then 2027 — the old code would have thrown 2026 away
  const p26 = await panel('PPRO', '26.5.4');
  const p27 = await panel('PPRO', '27.0.1');
  // two, not three: this 26.5.4 panel stands in for the 26.0 one opened at the top of this test, because a panel
  // reconnecting from the same release replaces its own entry. Only a different release is kept beside it.
  assert.strictEqual(b.conns.filter((c) => c.app === 'PPRO').length, 2, 'one entry per release, both kept');

  b.setFront('PPRO', 'com.adobe.PremierePro.26');
  assert.strictEqual((await b.run('PPRO', 'pr.cut')).data.ranIn, '26.5.4', 'with 2026 in front the tool runs in 2026');
  b.setFront('PPRO', 'com.adobe.PremierePro.27');
  assert.strictEqual((await b.run('PPRO', 'pr.cut')).data.ranIn, '27.0.1', 'and in 2027 when that is in front');

  // Settings is told where a tool would land, and what else is open
  let st = b.status();
  assert.strictEqual(st.PPRO.appVersion, '27.0.1', 'the active one is the headline');
  assert.deepStrictEqual(st.PPRO.all.filter((x) => x.active).map((x) => x.appVersion), ['27.0.1']);
  assert.strictEqual(st.PPRO.all.length, 2, 'both releases are listed');

  // A front app with no release in its id (After Effects, or Windows's "premiere.exe") prefers nothing and
  // falls back to the newest connection, which is how it behaved before.
  b.setFront('AEFT', 'com.adobe.AfterEffects.application');
  assert.strictEqual(b.prefer.AEFT, undefined, 'nothing to prefer, so nothing is set');
  b.setFront('PPRO', 'adobe premiere pro.exe');
  assert.strictEqual(b.prefer.PPRO, 27, 'and a front app it cannot read leaves the last choice alone');

  // The release that is in front quitting falls back rather than failing
  p27.close();
  await new Promise((r) => b.once('change', r));
  assert.ok(b.isConnected('PPRO'), 'the other Premiere is still there');
  assert.strictEqual((await b.run('PPRO', 'pr.cut')).data.ranIn, '26.5.4', 'and the tool goes to it');
  // the 26.0 panel from the top was already replaced, so only this one is still holding PPRO open
  ws.close();
  p26.close();
  await new Promise((r) => b.once('change', r));
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(!b.isConnected('PPRO'), 'with every Premiere panel gone, nothing is connected');
  assert.deepStrictEqual(b.status(), {}, 'nothing connected, nothing reported');
  b.wss.close();
  console.log('bridge ok · one Premiere or two, a tool goes to the one in front');
})().catch((e) => { console.error(e); process.exit(1); });
