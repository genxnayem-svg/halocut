// Local WebSocket server the Adobe panels connect to.
// "bridge" clients (one per running copy of an app, hidden, start with the app) run commands.
// "status" clients (the visible HaloCut panel) only receive status and a log of what ran.
//
// Two releases of the same app can run side by side — Premiere 2026 and 2027 both load the one panel out of the
// single CEP folder, and both say they are "PPRO". So a connection is kept per release, not per app, and a tool
// goes to the release that is in front (`prefer`). Keeping one "PPRO" meant the last panel to connect won, and a
// click in 2027 could run in 2026, where nothing was open: "Open a sequence first", from the wrong Premiere.
const { EventEmitter } = require('events');
const { WebSocketServer } = require('ws');

const PORT = 47820;

// "27.0.1" or "27" -> 27; anything without a number -> null, which matches nothing and prefers nothing
function majorOf(v) {
  const m = /^(\d+)/.exec(String(v == null ? '' : v).trim());
  return m ? +m[1] : null;
}

class Bridge extends EventEmitter {
  constructor(port = PORT) {
    super();
    this.port = port;
    this.conns = []; // one per connected panel, oldest first: { ws, app, major, info }
    this.prefer = {}; // app id -> the release in front, e.g. { PPRO: 27 }
    this.watchers = new Set(); // status panels
    this.pending = new Map();
    this.nextId = 1;
  }

  start() {
    this.wss = new WebSocketServer({ host: '127.0.0.1', port: this.port });
    this.wss.on('error', (err) => this.emit('error', err));
    this.wss.on('connection', (ws) => {
      let appId = null;
      ws.on('message', (raw) => {
        let msg;
        try { msg = JSON.parse(raw); } catch { return; }
        if (msg.type === 'hello') {
          if (msg.role === 'status') {
            this.watchers.add(ws);
          } else {
            appId = msg.app;
            // one panel per release: a reconnect from the same release replaces its own entry, not another's
            const major = majorOf(msg.appVersion);
            this.conns = this.conns.filter((c) => c.ws !== ws && !(c.app === appId && c.major === major));
            this.conns.push({ ws, app: appId, major, info: msg });
            this.emit('change', this.status());
            this.broadcastStatus();
          }
        } else if (msg.type === 'status?') {
          ws.send(JSON.stringify({ type: 'status', bridge: this.status() }));
        } else if (msg.type === 'result' && this.pending.has(msg.id)) {
          const { resolve, timer, meta } = this.pending.get(msg.id);
          clearTimeout(timer);
          this.pending.delete(msg.id);
          const res = { ok: msg.ok, msg: msg.msg, data: msg.data };
          this.tell({ type: 'ran', ...meta, ok: res.ok, msg: res.msg });
          resolve(res);
        }
      });
      ws.on('close', () => {
        this.watchers.delete(ws);
        if (this.conns.some((c) => c.ws === ws)) {
          this.conns = this.conns.filter((c) => c.ws !== ws);
          this.emit('change', this.status());
          this.broadcastStatus();
        }
      });
    });
  }

  tell(obj) {
    const text = JSON.stringify(obj);
    for (const w of this.watchers) if (w.readyState === 1) w.send(text);
  }

  broadcastStatus() { this.tell({ type: 'status', bridge: this.status() }); }

  // Which release of an app a tool goes to: the one in front if it is connected, else the one that connected
  // last. With a single copy running — nearly always — this is simply that copy.
  pick(appId) {
    const mine = this.conns.filter((c) => c.app === appId);
    if (!mine.length) return null;
    const want = this.prefer[appId];
    return (want != null && mine.find((c) => c.major === want)) || mine[mine.length - 1];
  }

  // The release of each app that is in front, from the app ids HaloCut already watches
  // ("com.adobe.PremierePro.27" -> { PPRO: 27 }). Called as the front app changes.
  setFront(appId, bundleId) {
    const major = majorOf(String(bundleId || '').split('.').pop());
    const was = this.prefer[appId];
    if (appId && major != null) this.prefer[appId] = major;
    if (this.prefer[appId] !== was) this.broadcastStatus();
  }

  status() {
    const out = {};
    for (const app of new Set(this.conns.map((c) => c.app))) {
      const active = this.pick(app), mine = this.conns.filter((c) => c.app === app);
      out[app] = { appVersion: active.info.appVersion, panel: active.info.panel,
        // every release of this app that is connected, so Settings can say which one a tool would reach
        all: mine.map((c) => ({ appVersion: c.info.appVersion, active: c === active })) };
    }
    return out;
  }

  isConnected(appId) { return !!this.pick(appId); }

  run(appId, tool, args = {}, label = tool, timeoutMs = 8000) {
    const client = this.pick(appId);
    if (!client) {
      const name = appId === 'PPRO' ? 'Premiere Pro' : 'After Effects';
      return Promise.resolve({ ok: false, msg: `${name} bridge not running: restart ${name}` });
    }
    const id = this.nextId++;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        resolve({ ok: false, msg: 'No answer from the bridge' });
      }, timeoutMs);
      this.pending.set(id, { resolve, timer, meta: { app: appId, tool, label, appVersion: client.info.appVersion } });
      client.ws.send(JSON.stringify({ type: 'run', id, tool, args, label }));
    });
  }
}

module.exports = { Bridge, PORT, majorOf };
