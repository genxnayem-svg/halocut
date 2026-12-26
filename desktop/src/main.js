// HaloCut desktop app: tray/menu-bar app that owns the Tool wheel, mouse buttons
// and the bridge into Premiere Pro and After Effects.
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, spawn } = require('child_process');
const {
  app, BrowserWindow, Tray, Menu, ipcMain, screen, shell, nativeImage, systemPreferences, clipboard, dialog, Notification,
} = require('electron');

const { Bridge } = require('./bridge');
const { Config, toBackup, fromBackup, WHEEL_SCALE, NOTE_MS } = require('./config');
const { createInput, FrontApp, sendKeys, normMods, IS_MAC, IS_WIN } = require('./input');
const WinHelper = require('./win-helper');
const { tools } = require('./tools');
const { AppsHelper } = require('./apps');
const G = require('./wheel-geometry');
const OG = require('./options-geometry');
const commandKeys = require('./command-keys');
const TC = require('./tool-catalog');
const Macros = require('./macros');
const WheelShare = require('./wheel-share');
const Usage = require('./usage');
const QS = require('./quick-search');
const Downloader = require('./downloader');
const { DownloadList } = require('./download-list');
const Presets = require('./presets');
const Wedding = require('./wedding');
const AppWheels = require('./app-wheels');
const Updates = require('./updates');
const LS = require('./layout-sets');
const Look = require('./appearance');
const Backups = require('./backups');

const PRODUCT = 'HaloCut';
const COPYRIGHT = '© 2026 Imtayz Nayem';
const EXTENSION_ID = 'com.samistudio.halocut';
const WHEEL_SIZE = 2 * (Math.max(G.R.tools + 48, OG.R.rings[2][1] + 24));
const TAP_MS = 250;
const general = () => config.data.general || {};
const wheelScale = () => WHEEL_SCALE[general().wheelSize] || 1;
const noteMs = () => NOTE_MS[general().noteLength] || NOTE_MS.normal;

let config, bridge, input, front, tray, wheelWin, settingsWin, searchWin, apps;
let commandShortcuts = [], commandBusy = false; // HaloCut Command's shortcuts, saved by its panel
let inputError = null;
let inputReady = false;
let inputLimited = false; // listening without Accessibility: wheels open, but triggers also reach the app
let askedForAccess = false; // HaloCut asks macOS for Accessibility itself, once per launch
const seenButtons = new Set(); // mouse buttons pressed since start (Devices page)
let wheel = null; // state of the open wheel

if (!app.requestSingleInstanceLock()) app.quit();
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // the wheel's tick sound plays without a click first

// ---------------------------------------------------------------- windows

function createWheelWindow() {
  wheelWin = new BrowserWindow({
    width: WHEEL_SIZE, height: WHEEL_SIZE, show: false, frame: false, transparent: true,
    resizable: false, movable: false, focusable: false, skipTaskbar: true, hasShadow: false,
    alwaysOnTop: true, fullscreenable: false, type: IS_MAC ? 'panel' : 'toolbar',
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  wheelWin.setAlwaysOnTop(true, 'screen-saver');
  wheelWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  wheelWin.setIgnoreMouseEvents(true);
  wheelWin.loadFile(path.join(__dirname, '../renderer/wheel.html'));
}

// Quick search: a panel that takes the typing while the editor stays the active app, so focus goes straight back
const SEARCH_SIZE = { width: 640, height: 470 };
function createSearchWindow() {
  searchWin = new BrowserWindow({
    ...SEARCH_SIZE, show: false, frame: false, transparent: true, resizable: false, movable: false, skipTaskbar: true,
    hasShadow: false, alwaysOnTop: true, fullscreenable: false, focusable: true, type: IS_MAC ? 'panel' : 'toolbar',
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  searchWin.setAlwaysOnTop(true, 'screen-saver');
  searchWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  searchWin.on('blur', () => closeSearch()); // clicked back into the editor
  searchWin.loadFile(path.join(__dirname, '../renderer/search.html'));
}

// page: open it on that page ('downloads'); clicks on the menu bar icon and the like pass other things, which are ignored
function openSettings(page) {
  const to = typeof page === 'string' ? page : '';
  if (settingsWin && !settingsWin.isDestroyed()) { settingsWin.show(); settingsWin.focus(); if (to) settingsWin.webContents.send('page', to); return; }
  settingsWin = new BrowserWindow({
    width: 1120, height: 720, minWidth: 900, minHeight: 600, title: PRODUCT,
    titleBarStyle: IS_MAC ? 'hiddenInset' : 'default', backgroundColor: '#17131b',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  settingsWin.loadFile(path.join(__dirname, '../renderer/settings.html'), to ? { hash: to } : {});
  if (IS_MAC) app.dock.show();
  settingsWin.on('closed', () => { settingsWin = null; if (IS_MAC) app.dock.hide(); });
}

function pushStatus() {
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('status', statusSnapshot());
  updateTray();
}

function statusSnapshot() {
  return {
    bridge: bridge.status(),
    frontApp: front.name,
    frontAppId: front.appId(),
    frontAppName: (() => { const a = (config.data.apps || []).find((x) => x.id === front.appId()); return a ? a.name : ''; })(),
    accessibility: IS_MAC ? systemPreferences.isTrustedAccessibilityClient(false) && inputReady : true,
    inputError,
    inputLimited,
    // Windows: why the trigger can't be taken over (the helper could not be built on this PC)
    limitedWhy: IS_WIN && inputLimited ? `Listening, limited: ${helperError || 'the input helper is missing'}, so your trigger also reaches the app underneath.` : '',
    canBlock: input ? input.canBlock() : false,
    seenButtons: [...seenButtons],
    version: app.getVersion(),
    // what the last check found, so the Updates card says the same thing as the menu-bar item
    update: update && update.newer ? { version: update.version, notes: update.notes, page: update.page } : null,
    updating,
    updateChecked: updateCheckedAt,
    updateError: updateError,
    paused: config.data.paused,
    extensionInstalled: fs.existsSync(extensionTarget()),
  };
}

// ---------------------------------------------------------------- tray

function updateTray() {
  if (!tray) return;
  const s = bridge.status();
  const dot = (id) => (s[id] ? '●' : '○');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: `${PRODUCT} ${app.getVersion()}`, enabled: false },
    { label: COPYRIGHT, enabled: false },
    { label: `${dot('PPRO')} Premiere Pro bridge`, enabled: false },
    { label: `${dot('AEFT')} After Effects bridge`, enabled: false },
    { type: 'separator' },
    ...(update && update.newer ? [{ label: updating ? `Updating to ${PRODUCT} ${update.version}…` : `Update to ${PRODUCT} ${update.version} and restart`, enabled: !updating, click: () => installUpdate() }, { type: 'separator' }] : []),
    { label: 'Open settings', click: () => openSettings() },
    { label: 'Downloads', click: () => openSettings('downloads') },
    { label: config.data.paused ? 'Resume controls' : 'Pause controls', click: togglePause },
    { label: 'Check for updates', click: () => checkUpdates(true) },
    { type: 'separator' },
    { label: `Quit ${PRODUCT}`, role: 'quit' },
  ]));
  if (IS_MAC) tray.setTitle(config.data.paused ? ' paused' : '');
}

function togglePause() {
  config.update({ paused: !config.data.paused });
  if (wheel) closeWheel();
  updateBlocking();
  pushStatus();
}

// ---------------------------------------------------------------- the wheel

// A tool by id: HaloCut's own, or one added on the settings page
const toolDef = (id) => tools[id] || (config.data.customTools || {})[id];
const allTools = () => ({ ...tools, ...(config.data.customTools || {}) });

// The layout the wheel shows: the saved one, plus a "Most used" segment when that is switched on (src/usage.js)
function liveLayout(appId, idx = 0) {
  const all = LS.list(config.data, appId), layout = all[idx] || all[0];
  if (!layout || !config.data.wheel.mostUsed) return layout;
  return Usage.withFavourites(layout, Usage.top(config.data.usage, appId, (id) => !!toolDef(id)), TC.MAX_SEGMENTS + 1);
}

// idx: which of the app's layouts (0 = the first); the wheel also gets how many there are, to say "scroll: 2 of 3"
// live: the layout as the wheel shows it (with "Most used"); the settings page edits the saved one
function resolvedLayout(appId, idx = 0, live = null) {
  const all = LS.list(config.data, appId), saved = all[idx] || all[0], layout = live || saved;
  if (!layout) return null;
  const info = (id) => {
    const t = toolDef(id) || { label: id, icon: 'dot' };
    return { id, label: t.label, icon: t.icon, tint: t.tint, hint: t.hint };
  };
  return {
    name: layout.name, index: all.indexOf(saved), count: all.length,
    segments: layout.segments.map((s) => ({
      name: s.name, icon: s.icon, color: s.color, main: info(s.main), tools: s.tools.map(info),
    })),
  };
}

// mode "tool": the Tool wheel (Premiere Pro / After Effects). mode "options": the Options wheel (any app).
function optionsFor(appId) {
  const w = config.data.options.wheels;
  return w[appId] || w.other;
}

function openWheel(source, mode = 'tool', ready = null) {
  if (config.data.paused || wheel) return;
  const appId = front.appId();
  const layoutIdx = mode === 'tool' ? LS.active(config.data, appId) : 0; // the layout used last
  const layout = mode === 'orbit' ? ready : mode === 'tool' ? liveLayout(appId, layoutIdx) : optionsFor(appId);
  if (!layout) return; // the Tool wheel lives in Premiere Pro, After Effects and the apps you added

  // the window grows or shrinks with the wheel size picked on the General page
  const scale = wheelScale(), size = Math.round(WHEEL_SIZE * scale);
  const p = screen.getCursorScreenPoint();
  const area = screen.getDisplayNearestPoint(p).bounds;
  const x = Math.round(Math.min(Math.max(p.x - size / 2, area.x), area.x + area.width - size));
  const y = Math.round(Math.min(Math.max(p.y - size / 2, area.y), area.y + area.height - size));

  wheel = { mode, appId, layout, layoutIdx, source, cx: p.x, cy: p.y, winX: x, winY: y, openSeg: -1, ringStep: 0, scale,
    hit: { seg: -1, tool: -1, ring: -1, slot: -1 }, openedAt: Date.now(), sticky: false };
  wheelWin.setBounds({ x, y, width: size, height: size });
  wheelWin.webContents.send('wheel:open', {
    mode, app: appId, center: { x: p.x - x, y: p.y - y }, scale, size, animation: general().animation || 'smooth', sound: general().sound || 'off',
    layout: mode === 'tool' ? resolvedLayout(appId, layoutIdx, layout) : mode === 'orbit' ? layout : null,
    rings: mode === 'options' ? layout.rings : null,
    accent: (config.data.appearance || {}).accent,
    disc: Look.theme(config.data.appearance).disc,
    glass: !!(config.data.appearance || {}).glass,
  });
  wheelWin.showInactive();
  if (mode === 'options') updateBlocking(); // middle click steps out a ring while it is open
  // several layouts: the scroll wheel switches between them while this wheel is open
  if (mode === 'tool' && LS.list(config.data, appId).length > 1 && input && input.setScroll) input.setScroll(true);
}

// Scrolled with the Tool wheel open: the next (or previous) layout, which is also the one it opens on next time
let lastLayoutStep = 0;
function stepLayout(dy) {
  if (!wheel || wheel.mode !== 'tool' || wheel.closing) return;
  const now = Date.now();
  if (now - lastLayoutStep < 220) return; // one notch, one layout
  const all = LS.list(config.data, wheel.appId);
  if (all.length < 2) return;
  lastLayoutStep = now;
  const idx = LS.step(all.length, wheel.layoutIdx, dy < 0 ? 1 : -1);
  wheel.layoutIdx = idx; wheel.layout = liveLayout(wheel.appId, idx); wheel.openSeg = -1;
  wheel.hit = { seg: -1, tool: -1, ring: -1, slot: -1 };
  config.update({ activeLayout: { ...(config.data.activeLayout || {}), [wheel.appId]: idx } });
  wheelWin.webContents.send('wheel:layout', resolvedLayout(wheel.appId, idx, wheel.layout));
  trackPointer(true);
}

// The Orbit switch needs the live list of apps first; tabs arrive after the wheel is up.
let orbitPending = null;
async function openOrbit(source) {
  if (config.data.paused || wheel || orbitPending || !apps) return;
  const pending = orbitPending = { source, released: false };
  const layout = await apps.layout(config.data.orbit);
  orbitPending = null;
  if (!layout || !layout.segments.length) return;
  openWheel(source, 'orbit', layout);
  if (!wheel) return;
  if (pending.released) { wheel.sticky = true; wheelWin.setIgnoreMouseEvents(false); } // tapped: stay open
  if (config.data.orbit.showTabs) {
    const changed = await apps.addTabs(layout);
    if (changed && wheel && wheel.layout === layout) wheelWin.webContents.send('wheel:layout', layout);
  }
}

function inCentre(h) { return wheel.mode === 'options' ? h.ring < 0 : h.seg < 0; }

function trackPointer(force = false) {
  if (!wheel || wheel.closing) return;
  const p = screen.getCursorScreenPoint();
  const dx = (p.x - wheel.cx) / wheel.scale, dy = (p.y - wheel.cy) / wheel.scale; // the wheel's own size, whatever it draws at
  if (wheel.mode === 'options') {
    const h = OG.hit(dx, dy, wheel.layout.rings, wheel.ringStep);
    if (force || h.ring !== wheel.hit.ring || h.slot !== wheel.hit.slot) {
      wheel.hit = h;
      wheelWin.webContents.send('wheel:hover', { ring: h.ring, slot: h.slot, ringStep: wheel.ringStep });
    }
    return;
  }
  const h = G.hit(dx, dy, wheel.layout, wheel.openSeg);
  if (h.seg >= 0) wheel.openSeg = h.seg;
  if (h.seg !== wheel.hit.seg || h.tool !== wheel.hit.tool) {
    wheel.hit = h;
    wheelWin.webContents.send('wheel:hover', { seg: h.seg, tool: h.tool, openSeg: wheel.openSeg });
  }
}

function closeWheel() {
  if (!wheel) return;
  const wasOptions = wheel.mode === 'options';
  wheel = null;
  if (input && input.setScroll) input.setScroll(false);
  wheelWin.setIgnoreMouseEvents(true);
  wheelWin.webContents.send('wheel:close');
  wheelWin.hide();
  if (wasOptions) updateBlocking();
}

// Trigger released (or a click while the wheel is stuck open).
function releaseWheel() {
  if (!wheel || wheel.closing) return;
  trackPointer();
  const quick = Date.now() - wheel.openedAt < TAP_MS;
  if (!wheel.sticky && quick && inCentre(wheel.hit) && config.data.wheel.tapToStick) {
    wheel.sticky = true; // stays open; the next click picks
    wheelWin.setIgnoreMouseEvents(false);
    return;
  }
  const appId = wheel.appId;
  if (wheel.mode === 'orbit') {
    const item = G.resolve(wheel.hit, wheel.layout);
    closeWheel();
    if (item) apps.switchTo(item.id);
    return;
  }
  if (wheel.mode === 'options') {
    const slot = OG.resolve(wheel.hit, wheel.layout.rings);
    if (!slot) { closeWheel(); return; }
    wheel.closing = true;
    closeWheel(); // the slot acts on the app in front, so get out of its way first
    runAction(slot.action, appId);
    return;
  }
  const toolId = G.resolve(wheel.hit, wheel.layout);
  if (!toolId) { closeWheel(); return; }
  wheel.closing = true;
  config.update({ usage: Usage.record(config.data.usage, appId, toolId, Date.now()) }); // for "Most used"
  runTool(toolId, appId, true);
}

function insideWheelWindow() {
  const p = screen.getCursorScreenPoint();
  const b = wheelWin.getBounds();
  return p.x >= b.x && p.y >= b.y && p.x < b.x + b.width && p.y < b.y + b.height;
}

// ---------------------------------------------------------------- running tools

// A tool that said no leaves a line in tool-problems.json (the last 60, on this computer only), so a tool that
// "doesn't work" can be looked up afterwards: which one, in which app, and what it answered.
function noteProblem(appId, toolId, label, msg) {
  try {
    const file = path.join(app.getPath('userData'), 'tool-problems.json');
    let list = [];
    try { list = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* none yet */ }
    if (!Array.isArray(list)) list = [];
    list.push({ at: new Date().toISOString(), app: appId, tool: toolId, label: label || '', msg: String(msg || '').slice(0, 300), version: app.getVersion() });
    fs.writeFileSync(file, JSON.stringify(list.slice(-60), null, 1));
  } catch { /* never in the way of the tool */ }
}

async function runTool(toolId, appId, fromWheel = false) {
  const t = toolDef(toolId);
  if (!t) return finish({ ok: false, msg: `Unknown tool ${toolId}` });

  // A macro: its steps one after another, stopping at the first that fails (src/macros.js)
  if (t.kind === 'macro') {
    if (fromWheel && (t.steps || []).some((st) => /^(keys|menu)$/.test((st.def || tools[st.id] || {}).kind))) { closeWheel(); fromWheel = false; }
    const r = await Macros.run(t, async (st) => {
      const d = st.def || toolDef(st.id);
      if (!d) return { ok: false, msg: 'that tool is gone' };
      if (d.kind === 'keys') { await wait(40); sendKeys(d.keys); return { ok: true }; }
      if (d.kind === 'menu') return runMenu(d, appId);
      if (d.kind === 'app') return runAppTool(d);
      return bridge.run(d.app || appId, d.tool || st.id, d.args || {}, d.label);
    }, wait);
    return finish(r);
  }

  if (t.kind === 'keys') {
    if (fromWheel) closeWheel();
    // Give the editor its focus back before typing into it.
    await new Promise((r) => setTimeout(r, 40));
    try { sendKeys(t.keys); return { ok: true, msg: t.label }; }
    catch (e) { return { ok: false, msg: e.message }; }
  }

  // A command from the app's menu bar: the wheel gets out of the way first, since it may open a dialog
  if (t.kind === 'menu') {
    if (fromWheel) closeWheel();
    await wait(60);
    return runMenu(t, appId);
  }

  // HaloCut's own longer jobs (a look onto the wheel, the wedding tools): they take a moment, so the wheel closes and
  // the small label at the bottom says how it goes
  if (t.kind === 'app') {
    if (fromWheel) closeWheel();
    const r = await runAppTool(t);
    if (!r.ok) noteProblem(appId, toolId, t.label, r.msg);
    say(r.ok ? r.msg : `${t.label}: ${r.msg}`, r.ok ? 4500 : 7000);
    return r;
  }

  const target = t.app || appId;
  const res = await bridge.run(target, t.tool || toolId, t.args || {}, t.label, t.tool === 'pr.gradeLook' ? 60000 : undefined); // a look on many clips takes a while
  return finish(res);

  function finish(r) {
    if (r && !r.ok) noteProblem(appId, toolId, t && t.label, r.msg);
    if (fromWheel) {
      // the note by the pointer can be switched off on the General page (a failure still shows)
      if (general().notes === false && r.ok) { closeWheel(); return r; }
      wheelWin.webContents.send('wheel:toast', { ok: r.ok, label: t ? t.label : toolId, msg: r.msg });
      setTimeout(() => { if (wheel && wheel.closing) closeWheel(); }, noteMs());
    }
    return r;
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- HaloCut's own jobs (kind 'app'): run → what does it. One at a time.
let jobRunning = '';
const APP_JOBS = { lookSave: () => saveLook(), beatCut: (a) => beatCut(a.every), teaser: () => makeTeaser(), reel: () => makeReel() };
async function runAppTool(t) {
  if (!APP_JOBS[t.run]) return { ok: false, msg: `Unknown tool ${t.run}` };
  if (!bridge.isConnected('PPRO')) return { ok: false, msg: 'Premiere Pro bridge not running: restart Premiere Pro' };
  if (jobRunning) return { ok: false, msg: `still busy with ${jobRunning}` };
  jobRunning = t.label;
  try { return await APP_JOBS[t.run](t.args || {}); } catch (e) { return { ok: false, msg: e.message }; } finally { jobRunning = ''; }
}

// The grade of the clip at the playhead → a look on the wheel you use, called Look 1, 2… until you rename it
async function saveLook() {
  const read = await bridge.run('PPRO', 'pr.gradeRead', {}, 'Save this look', 8000);
  if (!read.ok) return read;
  const customs = config.data.customTools || {};
  const m = Presets.fromGrade(Presets.nextName(customs), read.data, customs);
  if (!m.ok) return m;
  const all = LS.list(config.data, 'PPRO');
  const looks = all.findIndex((l) => l.segments.some((s) => /^looks/i.test(s.name) && s.tools.length < TC.MAX_TOOLS));
  const idx = looks >= 0 ? looks : LS.active(config.data, 'PPRO');
  const r = Presets.place(all[idx], m.id, m.def.label, TC);
  if (!r.ok) return r;
  config.update({ ...LS.set(config.data, 'PPRO', idx, r.layout), customTools: { ...customs, [m.id]: m.def } });
  delete searchCache.PPRO; // so Quick search finds it too
  tellSettings();
  return { ok: true, msg: `Saved "${m.def.label}" on ${r.seg}${read.data.lut ? ' (its LUT is not included)' : ''}` };
}

// The beat of the music on the timeline → { music, a } (a: HaloCut Beat's analysis), or { msg } when there is none
async function listenToMusic(info) {
  const music = Wedding.musicOf(info.audio);
  if (!music) return { msg: 'Put the music (MP3, WAV…) on the timeline first' };
  const client = path.join(extensionSource('extension'), 'client');
  const Beat = require(path.join(client, 'beat-core.js')), Sound = require(path.join(client, 'silence.js'));
  const ffmpeg = Downloader.findFfmpeg(path.join(app.getPath('userData'), 'bin'));
  if (!ffmpeg) return { music, msg: 'finding the beat needs ffmpeg, and this computer has none' };
  say(`Listening to ${music.name}…`);
  const levels = (filter) => new Promise((resolve, reject) => Sound.readLevels(ffmpeg, music.path, music.inPoint, music.outPoint, (e, l) => (e ? reject(e) : resolve(l)), filter));
  try {
    const [full, low] = await Promise.all([levels(), levels('lowpass=f=150').catch(() => null)]);
    const a = Beat.analyse(full, low);
    return a.beats.length > 4 && isFinite(a.bpm) ? { music, a, Beat } : { music, msg: 'no clear beat in that music' };
  } catch (e) { return { music, msg: `couldn't read the music: ${e.message}` }; }
}
const weddingInfo = () => bridge.run('PPRO', 'pr.weddingInfo', {}, 'Read the timeline', 20000);

async function beatCut(every) {
  const info = await weddingInfo();
  if (!info.ok) return info;
  if (!info.data.selected.some((c) => c.kind === 'video')) return { ok: false, msg: 'select the video clips to cut' };
  const h = await listenToMusic(info.data);
  if (!h.a) return { ok: false, msg: h.msg };
  const clips = info.data.selected.filter((c) => c.id !== h.music.id); // never the music itself
  const times = Wedding.onTimeline(h.music, h.Beat.pick(h.a, every));
  say('Cutting…');
  const r = await bridge.run('PPRO', 'pr.cutClipsAt', { clips, times }, 'Cut on the beat', 300000);
  return r.ok ? { ok: true, msg: `${r.msg} · ${Math.round(h.a.bpm)} BPM` } : r;
}

async function makeTeaser() {
  const info = await weddingInfo();
  if (!info.ok) return info;
  if (!Wedding.momentsOf(info.data).length) return Wedding.teaser(info.data, null); // says what to mark
  const h = await listenToMusic(info.data);
  if (h.music && !h.a) return { ok: false, msg: h.msg };
  const plan = Wedding.teaser(info.data, h.a || null);
  if (!plan.ok) return plan;
  say('Building the teaser…');
  const music = h.music ? { name: h.music.name, track: h.music.track, start: h.music.start, from: h.music.inPoint + plan.from } : null;
  const r = await bridge.run('PPRO', 'pr.teaserBuild', { id: info.data.id, name: `${info.data.name} Teaser`, pieces: plan.pieces, music }, 'Teaser from markers', 600000);
  return r.ok && plan.left ? { ...r, msg: `${r.msg} · ${plan.left} left out (too short)` } : r;
}

async function makeReel() {
  say('Making the Reel…');
  return bridge.run('PPRO', 'pr.reel', {}, 'Reel 9:16', 600000);
}

// Pastes text, then puts the clipboard back the way it was.
async function typeText(text) {
  const before = clipboard.readText();
  clipboard.writeText(text);
  await wait(30);
  sendKeys('mod+v');
  await wait(400);
  clipboard.writeText(before);
}

function launch(target) {
  if (/^https?:\/\//i.test(target)) return shell.openExternal(target);
  const expanded = target.replace(/^~(?=\/|$)/, os.homedir());
  if (expanded.includes('/') || expanded.includes('\\')) return shell.openPath(expanded);
  if (IS_MAC) return new Promise((r) => execFile('open', ['-a', expanded], () => r()));
  if (IS_WIN) return new Promise((r) => execFile('cmd', ['/c', 'start', '', expanded], { windowsHide: true }, () => r())); // by name, like Win+R
  return shell.openPath(expanded);
}

// Runs a button / Options wheel action. Returns { ok, msg }.
async function runAction(action, appId) {
  if (!action || action.type === 'none') return { ok: true };
  try {
    switch (action.type) {
      case 'tool': return await runTool(action.id, appId);
      case 'keys': await wait(30); sendKeys(action.keys); return { ok: true };
      case 'text': await typeText(action.text || ''); return { ok: true };
      case 'launch': await launch(action.target || ''); return { ok: true };
      case 'macro':
        for (const step of action.steps || []) {
          const r = await runAction(step, appId);
          if (r && r.ok === false) return r;
          await wait(step.delayMs || 60);
        }
        return { ok: true };
      default: return { ok: false, msg: `Unknown action ${action.type}` };
    }
  } catch (e) {
    return { ok: false, msg: e.message };
  }
}

// A HaloCut Command shortcut: its Premiere steps, one after another (a combo stops at the first that fails).
// What happened shows in the Command panel, which hears every result from the bridge.
async function runCommandShortcut(sc) {
  if (commandBusy) return;
  commandBusy = true;
  try { return await commandKeys.runSteps(sc, (tool, args, name) => bridge.run('PPRO', tool, args, name, 20000)); }
  finally { commandBusy = false; }
}

// Everything the Tool wheel's picker offers. For Premiere Pro that includes every effect and transition it has
// (asked for while it runs, remembered for when it doesn't) and HaloCut's looks and commands from the extension.
const EFFECTS_CACHE = () => path.join(app.getPath('userData'), 'premiere-effects.json');
function commandCores() {
  const dir = path.join(extensionSource('extension'), 'client');
  const load = (f) => require(path.join(dir, f));
  return { command: load('command-core.js'), toolbar: load('toolbar-core.js'), grade: load('grade-core.js'), motion: load('motion-core.js'), trans: load('trans-core.js') };
}
// ---- the app's own menu bar: every command it has, kept from the last time it was read (macOS)
const MENUS_CACHE = (appId) => path.join(app.getPath('userData'), `menus-${String(appId).replace(/[^\w.-]/g, '_')}.json`);
const menuBundle = (appId) => (appId === 'PPRO' ? /premiere ?pro/i : appId === 'AEFT' ? /aftereffects|after effects/i : null);
// The open app that appId stands for, as the helper lists it ({ pid, … }), or null
async function runningApp(appId) {
  if (!apps || !IS_MAC) return null;
  const r = await apps.running();
  if (!r) return null;
  const rx = menuBundle(appId), added = (config.data.apps || []).find((a) => a.id === appId);
  return r.apps.find((a) => (rx ? rx.test(a.bundleId) || rx.test(a.name) : added && a.bundleId === added.bundleId)) || null;
}
async function appMenus(appId, ask) {
  let menus = null;
  try { menus = JSON.parse(fs.readFileSync(MENUS_CACHE(appId), 'utf8')); } catch { /* not read yet */ }
  if (ask) {
    const a = await runningApp(appId);
    const live = a && await apps.menus(a.pid);
    if (live) { menus = live.map((m) => ({ path: m.path, keys: m.keys || '' })); try { fs.writeFileSync(MENUS_CACHE(appId), JSON.stringify(menus)); } catch { /* keep going */ } }
  }
  return menus || [];
}
// Chooses a menu command in the app (def: { app, path, keys? }). The app has to be open; HaloCut needs Accessibility.
// keys: the command's default shortcut, pressed instead where the menus can't be reached (Windows, no helper).
async function runMenu(def, appId) {
  // the other way to do it when the menu can't be reached: the shortcut, or HaloCut's own tool in the panel (def.fallback)
  const other = def.keys ? () => { sendKeys(def.keys); return { ok: true, msg: def.label }; }
    : def.fallback ? () => bridge.run(def.app || appId, def.fallback, def.args || {}, def.label, 60000) : null;
  if (!IS_MAC || !apps) return other ? other() : { ok: false, msg: 'Menu commands work on a Mac only for now' };
  const a = await runningApp(def.app || appId);
  if (!a) return other ? other() : { ok: false, msg: 'that app is not open' };
  const r = await apps.chooseMenu(a.pid, def.path || []);
  if (r.ok) return { ok: true, msg: def.label };
  // greyed out is an answer (nothing selected, nothing copied); anything else falls back
  return other && !/greyed out/.test(r.msg || '') ? other() : r;
}

// ask: false = only what is remembered (instant), for Quick search; true also asks Premiere for its current list
async function toolCatalog(appId, ask = true) {
  let effects = null, fps = 25, live = false, cores = null, note = '';
  if (appId === 'PPRO') {
    try { effects = JSON.parse(fs.readFileSync(EFFECTS_CACHE(), 'utf8')); } catch { /* not listed yet */ }
    if (ask && bridge.isConnected('PPRO')) {
      const r = await bridge.run('PPRO', 'pr.listEffects', {}, 'Effect list for the Tool wheel', 15000);
      if (r.ok && r.data) { effects = r.data; live = true; try { fs.writeFileSync(EFFECTS_CACHE(), JSON.stringify(effects)); } catch { /* keep going */ } }
      const c = await bridge.run('PPRO', 'pr.capsInfo', {}, 'Frame rate for the Tool wheel', 5000);
      if (c.ok && c.data && c.data.fps) fps = c.data.fps;
    }
    try { cores = commandCores(); } catch (e) { note = `HaloCut looks unavailable: ${e.message}`; }
    if (!effects) note = 'Open Premiere Pro (with HaloCut installed in it) to list every effect and transition it has.';
    else if (!live) note = 'Effects as Premiere Pro listed them last time. Open Premiere to refresh the list.';
  }
  const menus = await appMenus(appId, ask);
  const added = (config.data.apps || []).find((a) => a.id === appId);
  if (added) return { items: TC.build({ tools, app: appId, pack: AppWheels.commandsFor(added.bundleId), menus }), groups: TC.GROUPS, note: '', live: false };
  const items = TC.build({ tools, app: appId, cores, effects, fps, menus });
  // the looks you saved yourself, first among the looks
  const mine = Object.entries(config.data.customTools || {}).filter(([, t]) => t.own === 'look' && t.app === appId)
    .map(([id, t]) => ({ id, label: t.label, hint: t.hint || '', group: 'mylook', icon: 'palette', def: t }));
  return { items: mine.concat(items), groups: TC.GROUPS, note, live };
}

// ---------------------------------------------------------------- theme for the panels

// The Premiere / After Effects panel reads this file (and watches it), so it wears the look picked on the Appearance page.
let lastTheme = '';
function writeTheme() {
  try {
    const text = JSON.stringify(Look.theme(config.data.appearance).panel);
    if (text === lastTheme) return;
    lastTheme = text;
    fs.writeFileSync(path.join(app.getPath('userData'), 'theme.json'), text);
  } catch { /* the panel keeps its own colours */ }
}

// ---------------------------------------------------------------- updates

// Every copy of HaloCut asks GitHub for the newest release (desktop/package.json "repository"), a minute after it
// starts and every 6 hours. A newer one: a notification once per version, and an Update item in the menu bar.
const UPDATE_EVERY = 6 * 60 * 60 * 1000;
let update = null; // { newer, version, download, page, notes, file } from the last check
let updating = false;
let updateCheckedAt = 0, updateError = ''; // for the Updates card in Settings
const updateRepo = () => {
  try { return Updates.repoOf(require(path.join(__dirname, '../package.json')).repository); } catch { return ''; }
};
// Update: fetches the installer (the percent shows in the small label), checks it and opens it. The installer quits
// HaloCut, replaces it and starts the new one. A Mac asks for an administrator's password first; Windows asks nothing.
// When it can't be fetched, the download opens in the browser as before.
async function installUpdate() {
  if (updating || !update || !update.newer) return;
  updating = true;
  updateTray();
  pushStatus();
  dlJobs.set('update', { what: 'update', pct: null });
  showProgress();
  const r = await Updates.fetchInstaller({
    url: update.download, repo: updateRepo(), file: update.file, dir: path.join(app.getPath('userData'), 'updates'),
    onProgress: (pct) => { const j = dlJobs.get('update'); if (j && j.pct !== pct) { j.pct = pct; showProgress(); } },
  });
  dlJobs.delete('update');
  showProgress();
  updating = false;
  updateTray();
  pushStatus();
  if (!r.ok) {
    notify(`${PRODUCT}: update`, `Couldn't fetch it here (${r.msg}). The download is opening in your browser.`);
    shell.openExternal(update.download);
    return;
  }
  if (IS_MAC) {
    notify(`${PRODUCT} ${update.version}`, 'The installer is open. After the password, HaloCut closes and starts again by itself.');
    const failed = await shell.openPath(r.file);
    if (failed) shell.showItemInFolder(r.file);
  } else {
    // Since 0.2.16 the Windows installer asks who it is for and where it goes, so it is not done in a moment and
    // the person may still cancel it. HaloCut therefore stays running and lets the installer ask to close it,
    // rather than quitting itself after a second and leaving nothing behind if the install is called off.
    notify(`${PRODUCT} ${update.version}`, 'The installer is open. Follow it through, and HaloCut starts again at the end.');
    try { spawn(r.file, { detached: true, stdio: 'ignore' }).unref(); }
    catch { shell.showItemInFolder(r.file); }
  }
}
async function checkUpdates(asked = false) {
  const r = await Updates.check({ repo: updateRepo(), current: app.getVersion() });
  if (r.ok) update = r;
  updateCheckedAt = Date.now();
  updateError = r.ok ? '' : r.msg || 'could not check';
  updateTray();
  pushStatus();
  if (r.ok && r.newer && (asked || config.data.updateToldFor !== r.version)) {
    config.update({ updateToldFor: r.version }); // once per version, unless you ask
    if (Notification.isSupported()) {
      const n = new Notification({ title: `${PRODUCT} ${r.version} is ready`, body: 'Click to update. HaloCut closes and starts again by itself; your settings stay.' });
      n.on('click', () => installUpdate());
      n.show();
    }
  } else if (asked && Notification.isSupported()) {
    new Notification({ title: PRODUCT, body: r.ok ? `You have the newest version (${app.getVersion()})` : `Couldn't check for updates: ${r.msg}` }).show();
  }
  return r;
}

// ---------------------------------------------------------------- Quick search

const APP_NAMES = { PPRO: 'Premiere Pro', AEFT: 'After Effects' };
const searchCache = {}; // appId → { items, byId, note, at }
let search = null; // { appId } while the window is up
const searchOpen = () => !!(searchWin && !searchWin.isDestroyed() && searchWin.isVisible());

// The catalog to search: what is remembered opens at once; Premiere's own list is asked for in the background
// (at most every 10 minutes) and is there the next time.
async function searchItems(appId) {
  const keep = (c) => {
    const byId = {};
    c.items.forEach((it) => { byId[it.id] = it; });
    return (searchCache[appId] = { items: c.items, byId, note: c.note, at: Date.now() });
  };
  const have = searchCache[appId] || keep(await toolCatalog(appId, false));
  // once after HaloCut starts (the app's menus, and Premiere's effects when it is connected), then every 10 minutes
  if (Date.now() - have.at > 10 * 60 * 1000 || (!have.asked && (appId !== 'PPRO' || bridge.isConnected('PPRO') || !have.items.some((i) => i.group === 'menus')))) {
    have.asked = true;
    toolCatalog(appId, true).then((c) => { keep(c).asked = true; }).catch(() => { /* try again next time */ });
  }
  return have;
}

async function openSearch(appId, extra = {}) {
  if (config.data.paused || !searchWin || searchWin.isDestroyed()) return;
  const c = await searchItems(appId);
  search = { appId };
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  searchWin.setBounds(QS.place(area, SEARCH_SIZE));
  searchWin.webContents.send('search:open', {
    app: appId, appName: APP_NAMES[appId] || appId, items: c.items.map((it) => QS.slim(it, it.def || toolDef(it.id))),
    recent: (config.data.search || {}).recent || [], note: c.note, error: extra.error || '', query: extra.query || '',
  });
  searchWin.show();
  searchWin.focus();
  updateBlocking(); // while it is up, keys go to the box, not to shortcuts
}

function closeSearch() {
  if (!searchOpen()) return;
  searchWin.hide();
  search = null;
  updateBlocking();
}

// ---- downloads: a link pasted into Quick search → a video (MP4) or its sound (MP3) in the Downloads folder, and,
// with Premiere open, in the project's "HaloCut Downloads" bin (src/downloader.js; General: config.download)
const downloads = new Set(); // links being fetched right now
// the small label at the bottom of the screen: "Downloading the MP3 · 42%" (renderer/progress.html). It takes no clicks or keys.
const dlJobs = new Map(); // kind + link → { what, pct }
let progressWin = null, progressReady = false;
// a line in that label from HaloCut's own jobs; ms: how long it stays (none: until the next one). It goes before downloads.
let saying = '', sayTimer = null;
function say(text, ms = 0) {
  saying = text;
  clearTimeout(sayTimer);
  if (ms) sayTimer = setTimeout(() => { saying = ''; showProgress(); }, ms);
  showProgress();
}
function showProgress() {
  const job = Downloader.progressLabel([...dlJobs.values()]);
  if (IS_MAC && tray && !config.data.paused) tray.setTitle(job && job.pct !== null ? ` ${job.pct}%` : '');
  const label = saying ? { text: saying, pct: null } : job;
  if (!label) { if (progressWin && !progressWin.isDestroyed()) progressWin.hide(); return; }
  if (!progressWin || progressWin.isDestroyed()) {
    progressReady = false;
    progressWin = new BrowserWindow({ width: 560, height: 70, show: false, frame: false, transparent: true, resizable: false, movable: false,
      focusable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, webPreferences: { contextIsolation: true, nodeIntegration: false } });
    progressWin.setAlwaysOnTop(true, 'screen-saver');
    progressWin.setIgnoreMouseEvents(true);
    if (IS_MAC) progressWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    progressWin.webContents.once('did-finish-load', () => { progressReady = true; showProgress(); });
    progressWin.loadFile(path.join(__dirname, '..', 'renderer', 'progress.html'));
    return;
  }
  if (!progressReady) return;
  progressWin.webContents.executeJavaScript(`set(${JSON.stringify(label.text)}, ${label.pct === null ? 'null' : label.pct})`).catch(() => {});
  if (!progressWin.isVisible()) {
    const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    progressWin.setBounds({ x: Math.round(area.x + (area.width - 560) / 2), y: area.y + area.height - 90, width: 560, height: 70 });
    progressWin.showInactive();
  }
}
const notify = (title, body, click) => {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, silent: true });
  if (click) n.on('click', click);
  n.show();
};
// The list on the Downloads page (src/download-list.js), and what is needed to stop the ones running: id → cancel()
let dlList = null;
const dlCancel = new Map();
let dlTold = 0;
// percent: told to the page at most 4 times a second; anything else at once
function tellDownloads(quiet = false) {
  if (!settingsWin || settingsWin.isDestroyed() || (quiet && Date.now() - dlTold < 250)) return;
  dlTold = Date.now();
  settingsWin.webContents.send('downloads', dlList.view());
}
function tellSettings() { if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('config', { config: config.data, tools: allTools() }); }
function stopDownload(id) {
  const d = dlList.get(id), cancel = dlCancel.get(id);
  if (!d || d.status !== 'running' || !cancel) return { ok: false, msg: 'that one is not running' };
  cancel();
  return { ok: true, msg: 'Stopping the download' };
}
async function startDownload(kind, link) {
  const what = kind === 'audio' ? 'MP3' : 'video', site = Downloader.siteOf(link);
  const no = Downloader.blocked(link);
  if (no) return { ok: false, msg: no };
  if (downloads.has(kind + link)) return { ok: false, msg: 'that one is already downloading' };
  downloads.add(kind + link);
  const set = config.data.download || {}, binDir = path.join(app.getPath('userData'), 'bin');
  const key = kind + link;
  dlJobs.set(key, { what, pct: null });
  showProgress();
  const entry = dlList.start(kind, link, site);
  let cancelled = false, cancelRun = null;
  // Stop reaches the ffmpeg fetch as well as the download itself: without this, pressing it during a 90 MB
  // fetch would look like nothing happened until the fetch finished on its own.
  const stopFetch = new AbortController();
  dlCancel.set(entry.id, () => { cancelled = true; stopFetch.abort(); if (cancelRun) cancelRun(); });
  tellDownloads();
  // the rest goes on while you edit; the notification says how it went
  (async () => {
    let r;
    try {
      const tool = await Downloader.ensureTool(binDir);
      let ffmpeg = Downloader.findFfmpeg(binDir);
      // Windows ships no ffmpeg, and YouTube hands the picture and the sound over separately, so without one
      // nothing from there can be saved whole. Fetch it once, here, where the progress is in plain sight.
      // If it cannot be fetched the download still goes ahead with whatever it can manage on its own.
      if (!ffmpeg && !cancelled && Downloader.FFMPEG_ASSET[process.platform]) {
        // on the dock as well as in the list, the same as the download's own progress
        const tell = (pct, msg) => { const j = dlJobs.get(key); if (j) j.pct = pct; entry.pct = pct;
          dlList.set(entry.id, { pct, msg }); showProgress(); tellDownloads(true); };
        tell(null, 'Getting ffmpeg · one time, about 90 MB');
        ffmpeg = await Downloader.ensureFfmpeg(binDir, { signal: stopFetch.signal, onProgress: (pct) => tell(pct, `Getting ffmpeg · one time, ${pct}%`) })
          .catch((e) => { console.warn(`ffmpeg could not be fetched: ${e.message}`); return ''; });
        tell(null, '');
      }
      // beside the project that is open in Premiere, unless a folder was picked (or no saved project is open)
      let projectPath = '';
      if (!set.dir && bridge.isConnected('PPRO')) {
        const pr = await bridge.run('PPRO', 'pr.projectPath', {}, 'Find the project folder', 8000).catch(() => null);
        projectPath = (pr && pr.ok && pr.data && pr.data.path) || '';
      }
      const dir = Downloader.folderFor({ dir: set.dir, projectPath, downloads: app.getPath('downloads') });
      const onProgress = (pct) => { const j = dlJobs.get(key); if (j && j.pct !== pct) { j.pct = pct; entry.pct = pct; showProgress(); tellDownloads(true); } };
      const tmp = path.join(app.getPath('temp'), `halocut-dl-${entry.id}`);
      r = cancelled ? { ok: false, cancelled: true, msg: 'Stopped' }
        : await Downloader.run({ tool, kind, link, dir, ffmpeg, tmp, onProgress, onStart: (c) => { cancelRun = c; } });
      if (r.ok && kind === 'audio' && !ffmpeg && !/\.mp3$/i.test(r.file)) r.note = 'Saved as it came (not MP3): this computer has no ffmpeg to convert it.';
    } catch (e) { r = { ok: false, msg: e.message }; }
    downloads.delete(kind + link);
    dlJobs.delete(key);
    dlCancel.delete(entry.id);
    showProgress();
    dlList.set(entry.id, r.ok ? { status: 'done', pct: 100, file: r.file, msg: r.note || '' } : { status: r.cancelled ? 'stopped' : 'failed', pct: null, msg: r.cancelled ? '' : r.msg });
    tellDownloads();
    if (r.cancelled) return;
    if (!r.ok) { notify(`${PRODUCT}: download failed`, `${site}: ${r.msg}`); return; }
    let where = '';
    if (set.import !== false && bridge.isConnected('PPRO')) {
      const imp = await bridge.run('PPRO', 'pr.importDownload', { file: r.file }, 'Import the download', 30000);
      where = imp.ok ? ' It is in the HaloCut Downloads bin in Premiere.' : '';
    }
    notify(`${PRODUCT}: ${what} downloaded`, `${path.basename(r.file)}.${where}${r.note ? ' ' + r.note : ''} Click to show the file.`, () => shell.showItemInFolder(r.file));
  })();
  return { ok: true, msg: `Downloading the ${what}` };
}

// Runs a pick on the selected clips. Window first out of the way (keys go to the editor); a failure brings it back
// with what went wrong, so you can select a clip and press Return again.
async function runSearchPick({ id, query }) {
  const appId = search ? search.appId : front.appId();
  if (/^dl:(video|audio)$/.test(id)) { // a pasted link
    closeSearch();
    const link = Downloader.linkOf(query);
    const r = link ? await startDownload(id.slice(3), link) : { ok: false, msg: 'that is not a link' };
    if (!r.ok) openSearch(appId, { error: `Download: ${r.msg}`, query });
    return r;
  }
  const c = searchCache[appId], it = c && c.byId[id];
  closeSearch();
  if (!it) return { ok: false, msg: 'That is gone from the list: search again' };
  const def = it.def || toolDef(it.id);
  if (!def) return { ok: false, msg: `Unknown tool ${it.id}` };
  config.update({ search: { ...config.data.search, recent: QS.addRecent((config.data.search || {}).recent, it.id) } });
  let r;
  try {
    if (def.kind === 'keys') { await wait(80); sendKeys(def.keys); r = { ok: true, msg: it.label }; }
    else if (def.kind === 'menu') { await wait(80); r = await runMenu(def, appId); }
    else if (def.kind === 'app') r = await runTool(it.id, appId);
    else r = await bridge.run(def.app || appId, def.tool || it.id, def.args || {}, def.label || it.label, 20000);
  } catch (e) { r = { ok: false, msg: e.message }; }
  if (!r.ok) { if (def.kind !== 'app') noteProblem(appId, it.id, it.label, r.msg); openSearch(appId, { error: `${it.label}: ${r.msg}`, query }); }
  return r;
}

// ---------------------------------------------------------------- input wiring

const PERMISSION_OFF = /(Accessibility|Input Monitoring) is off/;

const sameInput = (a, b) => !!a && !!b && a.kind === b.kind && a.name === b.name;
const sameMods = (a, b) => normMods(a.mods).join() === normMods(b.mods).join();
const isAdobe = (appId) => appId === 'PPRO' || appId === 'AEFT';
// Premiere Pro, After Effects and every app added in Settings have a Tool wheel
const hasToolWheel = (appId) => (isAdobe(appId) || AppWheels.isAdded(appId)) && !!config.data.layouts[appId];

function profileFor(appId) {
  return config.data.profiles[appId] || config.data.profiles.other || {};
}

// What the helper should swallow right now, so the app under the pointer never sees it.
function updateBlocking() {
  if (!input) return;
  if (config.data.paused) { input.setBlocking([]); return; }
  const appId = front.appId();
  const list = [];
  const add = (t) => { if (t && !list.some((x) => sameInput(x, t) && sameMods(x, t))) list.push(t); };
  const searchTriggers = (config.data.search || {}).triggers || [];
  if (searchOpen()) { searchTriggers.forEach(add); input.setBlocking(list); return; } // typing goes to the search box
  if (isAdobe(appId)) searchTriggers.forEach(add);
  if (hasToolWheel(appId)) config.data.wheel.triggers.forEach(add);
  config.data.options.triggers.forEach(add); // the Options wheel works everywhere
  if (apps) config.data.orbit.triggers.forEach(add);
  if (wheel && wheel.mode === 'options') add({ kind: 'mouse', name: 'middle', mods: [], delayMs: 0 });
  if (appId === 'PPRO') commandShortcuts.forEach((sc) => add(sc.trigger));
  for (const [name, action] of Object.entries(profileFor(appId))) {
    if (action && action.type !== 'none') add({ kind: 'mouse', name, mods: [], delayMs: 0 });
  }
  input.setBlocking(list);
}

let recordWaiter = null;

function recordInput() {
  if (recordWaiter) recordWaiter(null);
  return new Promise((resolve) => {
    const timer = setTimeout(() => finish(null), 15000);
    function finish(value) {
      clearTimeout(timer);
      recordWaiter = null;
      input.cancelRecord();
      resolve(value);
    }
    recordWaiter = finish;
    input.record();
  });
}

// The built helper for this platform, or null. macOS: built with the app. Windows: built on the PC at first start.
let helperError = null;
function helperFile(name) {
  if (IS_MAC) return app.isPackaged ? path.join(process.resourcesPath, name) : path.join(__dirname, '../build', name);
  if (!IS_WIN) return null;
  const sources = app.isPackaged ? path.join(process.resourcesPath, 'win') : path.join(__dirname, '../helper/win');
  const r = WinHelper.ensure(name, sources, app.getPath('userData'));
  if (!r.file) { helperError = r.error; console.warn(r.error); }
  return r.file;
}

function wireInput() {
  input = createInput(helperFile('ew-input'));
  input.on('front', (f) => front.set(f.name, f.id)); // Windows: the helper watches the app in front
  let holdTimer = null, holdSource = null;

  // Ask macOS for Accessibility from HaloCut itself: that puts the right HaloCut in the list (once per launch)
  const askForAccess = () => {
    if (askedForAccess || !IS_MAC) return;
    askedForAccess = true;
    try { systemPreferences.isTrustedAccessibilityClient(true); } catch { /* the list still opens from Settings */ }
  };
  input.on('ready', (info = {}) => {
    inputReady = true; inputError = null; inputLimited = !!info.listenOnly || (IS_WIN && !input.canBlock());
    if (inputLimited) askForAccess(); // works now, but can't swallow the trigger yet
    updateBlocking(); pushStatus();
  });
  let toldAboutPermission = false;
  input.on('error', (e) => {
    inputReady = false; inputError = e.message; pushStatus();
    if (/Accessibility is off/.test(e.message)) askForAccess();
    // macOS won't let HaloCut see the mouse and keys (usually after a new install): no wheel can open, so say so once
    if (!toldAboutPermission && PERMISSION_OFF.test(e.message)) { toldAboutPermission = true; openSettings(); }
  });
  input.on('recorded', (t) => recordWaiter && recordWaiter(t));
  input.on('recordCancelled', () => recordWaiter && recordWaiter(null));
  input.on('move', () => { if (wheel) trackPointer(); });
  input.on('scroll', (ev) => stepLayout(ev.dy));

  input.on('press', (ev) => {
    if (ev.kind === 'mouse' && !ev.repeat) {
      seenButtons.add(ev.name);
      if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('input', ev);
    }
    if (config.data.paused || ev.repeat) return;
    const isSearchKey = () => ((config.data.search || {}).triggers || []).some((t) => t && sameInput(t, ev) && sameMods(t, ev));
    if (searchOpen()) { if (isSearchKey()) closeSearch(); return; } // the box has the keyboard
    if (wheel && ev.kind === 'key' && ev.name === 'Escape') { closeWheel(); return; }
    if (wheel && wheel.sticky && ev.kind === 'mouse' && ev.name === 'left') {
      if (insideWheelWindow()) releaseWheel(); else closeWheel();
      return;
    }
    if (wheel && wheel.mode === 'options' && ev.kind === 'mouse' && ev.name === 'middle') {
      wheel.ringStep = (wheel.ringStep + 1) % 3; // middle click steps out to the next ring
      trackPointer(true);
      return;
    }
    if (wheel) return;

    const appId = front.appId();
    const matches = (list) => list.find((t) => t && sameInput(t, ev) && sameMods(t, ev));
    if (isAdobe(appId) && isSearchKey()) { openSearch(appId); return; }
    const toolTrig = hasToolWheel(appId) && matches(config.data.wheel.triggers);
    const optTrig = !toolTrig && matches(config.data.options.triggers);
    const orbitTrig = !toolTrig && !optTrig && apps && matches(config.data.orbit.triggers);
    const trig = toolTrig || optTrig || orbitTrig;
    if (trig) {
      const source = { kind: ev.kind, name: ev.name };
      const mode = toolTrig ? 'tool' : optTrig ? 'options' : 'orbit';
      const open = () => (mode === 'orbit' ? openOrbit(source) : openWheel(source, mode));
      clearTimeout(holdTimer);
      holdSource = source;
      if (trig.delayMs > 0) holdTimer = setTimeout(open, trig.delayMs);
      else open();
      return;
    }
    const sc = appId === 'PPRO' && commandKeys.find(commandShortcuts, ev);
    if (sc) { runCommandShortcut(sc); return; }
    if (ev.kind !== 'mouse' || ev.mods.length) return;
    const action = profileFor(appId)[ev.name];
    if (!action || action.type === 'none') return;
    if (action.type === 'wheel') { openWheel({ kind: 'mouse', name: ev.name }); return; }
    if (action.type === 'options') { openWheel({ kind: 'mouse', name: ev.name }, 'options'); return; }
    if (action.type === 'orbit') { openOrbit({ kind: 'mouse', name: ev.name }); return; }
    runAction(action, appId);
  });

  input.on('release', (ev) => {
    if (wheel && sameInput(wheel.source, ev)) { releaseWheel(); return; }
    if (orbitPending && sameInput(orbitPending.source, ev)) { orbitPending.released = true; return; }
    if (sameInput(holdSource, ev)) { clearTimeout(holdTimer); holdSource = null; } // tapped before the delay
  });

  try { input.start(); }
  catch (e) { inputError = e.message; }
}

// ---------------------------------------------------------------- extension install

// The Adobe extension that ships with HaloCut: the bridge (Premiere Pro + After Effects).
const EXTENSIONS = [{ id: EXTENSION_ID, folder: 'extension' }];

function extensionSource(folder) {
  return app.isPackaged ? path.join(process.resourcesPath, folder) : path.join(__dirname, '../..', folder);
}

function extensionsDir() {
  return IS_MAC
    ? path.join(os.homedir(), 'Library/Application Support/Adobe/CEP/extensions')
    : path.join(process.env.APPDATA || '', 'Adobe/CEP/extensions');
}

function extensionTarget(id = EXTENSION_ID) { return path.join(extensionsDir(), id); }

function allowUnsignedPanels() {
  // Unsigned (development) panels need PlayerDebugMode. A signed .zxp build won't need this.
  // Premiere Pro / After Effects 2022–2027 use CEP 11 and 12; the later numbers are for the releases after them
  for (const v of [9, 10, 11, 12, 13, 14, 15, 16]) {
    if (IS_MAC) execFile('defaults', ['write', `com.adobe.CSXS.${v}`, 'PlayerDebugMode', '1']);
    else execFile('reg', ['add', `HKCU\\Software\\Adobe\\CSXS.${v}`, '/v', 'PlayerDebugMode', '/t', 'REG_SZ', '/d', '1', '/f']);
  }
}

function installExtension() {
  fs.mkdirSync(extensionsDir(), { recursive: true });
  for (const { id, folder } of EXTENSIONS) {
    const src = extensionSource(folder), dst = extensionTarget(id);
    if (!fs.existsSync(src)) continue;
    fs.rmSync(dst, { recursive: true, force: true });
    if (app.isPackaged) fs.cpSync(src, dst, { recursive: true });
    else fs.symlinkSync(src, dst, 'junction'); // development: edits show up after reopening the panel
  }
  allowUnsignedPanels();
  pushStatus();
  return { ok: true, msg: `Installed. Restart Premiere Pro / After Effects: the bridge starts by itself.` };
}

// ---------------------------------------------------------------- IPC

function wireIpc() {
  ipcMain.handle('settings:get', () => ({
    config: config.data, tools: allTools(), geometry: G.R, status: statusSnapshot(), platform: process.platform,
  }));
  ipcMain.handle('settings:set', (_e, patch) => { config.update(patch); if (patch && patch.appearance) writeTheme(); updateBlocking(); pushStatus(); return config.data; });
  ipcMain.handle('settings:record', () => recordInput());
  ipcMain.handle('settings:checkUpdates', () => checkUpdates(true));
  ipcMain.handle('settings:installUpdate', () => { installUpdate(); return { ok: true }; });
  // the release page HaloCut itself found, never an address handed over by the page
  ipcMain.handle('settings:openUpdatePage', () => { if (update && update.page) shell.openExternal(update.page); return { ok: true }; });
  ipcMain.handle('search:run', (_e, pick) => runSearchPick(pick || {}));
  ipcMain.handle('search:close', () => closeSearch());
  ipcMain.handle('settings:quit', () => app.quit());
  ipcMain.handle('settings:orbitPreview', async () => {
    if (!apps) return null;
    const layout = await apps.layout(config.data.orbit);
    if (layout && config.data.orbit.showTabs) await apps.addTabs(layout);
    return layout;
  });
  // Orbit switch: the apps open now (to pin or hide) and the apps installed (to pin)
  ipcMain.handle('settings:orbitApps', async () => {
    if (!apps) return null;
    const r = await apps.running();
    if (!r) return null;
    const open = await Promise.all(r.apps.map(async (a) => ({ name: a.name, bundleId: a.bundleId, path: a.path, image: await apps.icon(a.path) })));
    const icons = {};
    for (const p of config.data.orbit.pinned || []) icons[p.bundleId] = await apps.icon(p.path);
    return { open, icons };
  });
  ipcMain.handle('settings:installedApps', () => (apps ? apps.installed() : []));
  ipcMain.handle('settings:resetOptions', (_e, appId) => { config.resetOptions(appId); return config.data; });
  ipcMain.handle('settings:runSlot', async (_e, action, appId) => {
    if (action && action.type === 'keys') return { ok: true, msg: 'Keystrokes run in the app in front: try it from the wheel' };
    return runAction(action, appId);
  });
  ipcMain.handle('settings:resetLayout', (_e, appId) => {
    const added = (config.data.apps || []).find((a) => a.id === appId);
    if (!added) { config.resetLayout(appId); return config.data; }
    const s = AppWheels.starter(added); // an added app goes back to the wheel it started with
    config.update({ layouts: { ...config.data.layouts, [appId]: s.layout }, customTools: { ...(config.data.customTools || {}), ...s.customTools } });
    return config.data;
  });
  // An app of your own: its tab, Tool wheel, Options wheel and buttons. app: { bundleId, name, path }
  ipcMain.handle('settings:addApp', (_e, appInfo) => {
    const r = AppWheels.add(config.data, appInfo);
    if (r.patch) config.update(r.patch);
    front.setApps(config.data.apps);
    updateBlocking(); pushStatus();
    return { ok: r.ok, msg: r.msg, id: r.id, config: config.data };
  });
  ipcMain.handle('settings:removeApp', (_e, id) => {
    const r = AppWheels.remove(config.data, id);
    if (r.patch) config.update(r.patch);
    front.setApps(config.data.apps);
    updateBlocking(); pushStatus();
    return { ok: r.ok, msg: r.msg, config: config.data };
  });
  ipcMain.handle('settings:layout', (_e, appId, idx) => resolvedLayout(appId, idx || 0));
  ipcMain.handle('settings:catalog', (_e, appId) => toolCatalog(appId));
  // The Lumetri Color of the clip at Premiere's playhead, to save as a look of your own (src/presets.js)
  ipcMain.handle('settings:readGrade', async () => {
    if (!bridge.isConnected('PPRO')) return { ok: false, msg: 'Open Premiere Pro with the HaloCut panel first' };
    return bridge.run('PPRO', 'pr.gradeRead', {}, 'Colour for a look of your own', 8000);
  });
  ipcMain.handle('settings:install', () => {
    try { return installExtension(); } catch (e) { return { ok: false, msg: e.message }; }
  });
  ipcMain.handle('settings:test', (_e, toolId, appId) => runTool(toolId, appId));
  ipcMain.handle('settings:permissions', () => {
    if (IS_MAC) {
      // the pane for whichever permission is still missing: Accessibility first, then Input Monitoring
      const ax = systemPreferences.isTrustedAccessibilityClient(true);
      const pane = ax && /Input Monitoring/.test(inputError || '') ? 'Privacy_ListenEvent' : 'Privacy_Accessibility';
      shell.openExternal(`x-apple.systempreferences:com.apple.preference.security?${pane}`);
    }
  });
  // Downloads page
  ipcMain.handle('settings:downloads', () => dlList.view());
  ipcMain.handle('settings:dlStart', async (_e, kind, text) => {
    const link = Downloader.linkOf(text);
    if (!link) return { ok: false, msg: 'That is not a link' };
    return startDownload(kind === 'audio' ? 'audio' : 'video', link);
  });
  ipcMain.handle('settings:dlStop', (_e, id) => stopDownload(id));
  ipcMain.handle('settings:dlAgain', (_e, id) => { const d = dlList.get(id); return d ? startDownload(d.kind, d.link) : { ok: false, msg: 'That one is gone from the list' }; });
  ipcMain.handle('settings:dlShow', (_e, id) => {
    const d = dlList.get(id);
    if (!d || !d.file || !fs.existsSync(d.file)) return { ok: false, msg: 'The file was moved or deleted' };
    shell.showItemInFolder(d.file);
    return { ok: true, msg: '' };
  });
  ipcMain.handle('settings:dlRemove', (_e, id) => { if (id) dlList.remove(id); else dlList.clear(); tellDownloads(); return dlList.view(); });
  // pick a folder for every download; auto: back to "beside the open project"
  ipcMain.handle('settings:dlFolder', async (_e, auto) => {
    let dir = '';
    if (!auto) {
      const r = await dialog.showOpenDialog(settingsWin, { title: 'Folder for downloads', defaultPath: (config.data.download || {}).dir || app.getPath('downloads'), properties: ['openDirectory', 'createDirectory'] });
      if (r.canceled || !r.filePaths.length) return { ok: false, msg: 'Folder not changed' };
      dir = r.filePaths[0];
    }
    config.update({ download: { ...(config.data.download || {}), dir } });
    return { ok: true, msg: dir ? `Downloads go to ${path.basename(dir)}` : 'Downloads go beside the open project', config: config.data };
  });
  ipcMain.handle('settings:openConfig', () => shell.showItemInFolder(config.file));
  // General page
  ipcMain.handle('settings:loginItem', (_e, on) => {
    if (on !== undefined) { app.setLoginItemSettings({ openAtLogin: !!on, openAsHidden: true }); config.update({ general: { ...general(), openAtLogin: !!on } }); }
    return { openAtLogin: app.getLoginItemSettings().openAtLogin, packaged: app.isPackaged };
  });
  // Saved copies of the settings (userData/backups): one press, no file dialog. See also the daily one at start.
  ipcMain.handle('settings:saveNow', () => {
    try {
      const file = Backups.save(app.getPath('userData'), toBackup(config.data, app.getVersion()), 'saved');
      return { ok: true, msg: `Settings saved · ${Backups.list(app.getPath('userData')).length} copies kept`, file };
    } catch (e) { return { ok: false, msg: `Couldn't save a copy: ${e.message}` }; }
  });
  ipcMain.handle('settings:restore', async () => {
    const dir = Backups.dirOf(app.getPath('userData'));
    fs.mkdirSync(dir, { recursive: true });
    const r = await dialog.showOpenDialog(settingsWin, { title: 'Restore saved HaloCut settings', defaultPath: dir, properties: ['openFile'], filters: [{ name: 'HaloCut settings', extensions: ['json'] }] });
    if (r.canceled || !r.filePaths.length) return { ok: false, msg: 'Nothing restored' };
    try {
      Backups.save(app.getPath('userData'), toBackup(config.data, app.getVersion()), 'before-restore'); // so a restore can be undone
      config.replace(fromBackup(fs.readFileSync(r.filePaths[0], 'utf8')));
    } catch (e) { return { ok: false, msg: e.message }; }
    if (wheel) closeWheel();
    front.setApps(config.data.apps); writeTheme();
    updateBlocking(); pushStatus();
    return { ok: true, msg: `Restored ${path.basename(r.filePaths[0])}`, config: config.data };
  });
  ipcMain.handle('settings:export', async () => {
    const r = await dialog.showSaveDialog(settingsWin, { title: 'Save HaloCut settings', defaultPath: path.join(app.getPath('documents'), `HaloCut settings ${new Date().toISOString().slice(0, 10)}.json`),
      filters: [{ name: 'HaloCut settings', extensions: ['json'] }] });
    if (r.canceled || !r.filePath) return { ok: false, msg: 'Not saved' };
    fs.writeFileSync(r.filePath, toBackup(config.data, app.getVersion()));
    return { ok: true, msg: `Saved to ${path.basename(r.filePath)}` };
  });
  // One Tool wheel layout as a file (src/wheel-share.js): save the one being edited, or load one as a new layout
  ipcMain.handle('settings:exportWheel', async (_e, appId, idx) => {
    const layout = LS.list(config.data, appId)[idx || 0];
    if (!layout) return { ok: false, msg: 'No wheel to save' };
    const added = (config.data.apps || []).find((a) => a.id === appId);
    const appName = APP_NAMES[appId] || (added && added.name) || appId;
    const r = await dialog.showSaveDialog(settingsWin, { title: 'Save this wheel', defaultPath: path.join(app.getPath('documents'), `${layout.name.replace(/[\\/:]/g, '-')}.halocut-wheel.json`),
      filters: [{ name: 'HaloCut wheel', extensions: ['json'] }] });
    if (r.canceled || !r.filePath) return { ok: false, msg: 'Not saved' };
    fs.writeFileSync(r.filePath, WheelShare.toFile(layout, config.data.customTools, appId, appName, app.getVersion()));
    return { ok: true, msg: `Saved to ${path.basename(r.filePath)}` };
  });
  ipcMain.handle('settings:importWheel', async (_e, appId) => {
    const all = LS.list(config.data, appId);
    if (!all.length) return { ok: false, msg: 'No Tool wheel for this app' };
    if (all.length >= LS.MAX_LAYOUTS) return { ok: false, msg: `Up to ${LS.MAX_LAYOUTS} layouts: delete one first` };
    const r = await dialog.showOpenDialog(settingsWin, { title: 'Load a wheel', properties: ['openFile'], filters: [{ name: 'HaloCut wheel', extensions: ['json'] }] });
    if (r.canceled || !r.filePaths.length) return { ok: false, msg: 'Nothing loaded' };
    let got;
    try { got = WheelShare.fromFile(fs.readFileSync(r.filePaths[0], 'utf8'), appId, tools, config.data.customTools); } catch (e) { return { ok: false, msg: e.message }; }
    if (!got.ok) return got;
    let name = got.layout.name, n = 2;
    while (all.some((l) => l.name === name)) name = `${got.layout.name} ${n++}`;
    got.layout.name = name;
    const extras = ((config.data.extraLayouts || {})[appId] || []).concat([got.layout]);
    config.update({ extraLayouts: { ...(config.data.extraLayouts || {}), [appId]: extras }, customTools: { ...(config.data.customTools || {}), ...got.customTools } });
    return { ok: true, msg: got.msg, index: all.length, config: config.data };
  });
  ipcMain.handle('settings:import', async () => {
    const r = await dialog.showOpenDialog(settingsWin, { title: 'Load HaloCut settings', properties: ['openFile'], filters: [{ name: 'HaloCut settings', extensions: ['json'] }] });
    if (r.canceled || !r.filePaths.length) return { ok: false, msg: 'Nothing loaded' };
    try {
      config.replace(fromBackup(fs.readFileSync(r.filePaths[0], 'utf8')));
    } catch (e) { return { ok: false, msg: e.message }; }
    if (wheel) closeWheel();
    updateBlocking(); pushStatus();
    return { ok: true, msg: `Loaded ${path.basename(r.filePaths[0])}`, config: config.data };
  });
  ipcMain.handle('settings:reset', () => {
    if (wheel) closeWheel();
    config.reset();
    updateBlocking(); pushStatus();
    return { ok: true, msg: 'Everything is back to how HaloCut starts', config: config.data };
  });
  ipcMain.on('wheel:click', () => { if (wheel && wheel.sticky) releaseWheel(); });
}

// The app was called EditWheel before 0.2: bring its settings along once.
function carryOverSettings() {
  const now = path.join(app.getPath('userData'), 'config.json');
  const before = path.join(app.getPath('appData'), 'EditWheel', 'config.json');
  if (!fs.existsSync(now) && fs.existsSync(before)) {
    fs.mkdirSync(path.dirname(now), { recursive: true });
    fs.copyFileSync(before, now);
  }
}

// ---------------------------------------------------------------- start

app.whenReady().then(() => {
  if (IS_MAC) app.dock.hide();
  carryOverSettings();
  config = new Config(app.getPath('userData'));
  dlList = new DownloadList(app.getPath('userData'));
  bridge = new Bridge();
  bridge.on('change', () => {
    pushStatus();
    // Premiere's panel is up: have its whole effect list ready for the first ⌥Space
    if (bridge.isConnected('PPRO')) searchItems('PPRO').catch(() => { /* asked again on the next ⌥Space */ });
  });
  bridge.on('error', (e) => { inputError = `Bridge port busy: ${e.message}`; pushStatus(); });
  bridge.start();

  front = new FrontApp();
  front.setApps(config.data.apps);
  // Which Premiere is in front decides which Premiere a tool reaches, while both are open
  front.on('change', () => { bridge.setFront(front.appId(), front.bundleId); updateBlocking(); pushStatus(); });
  front.start();
  commandKeys.watch((list) => { commandShortcuts = list; updateBlocking(); });

  // macOS: a black shape the menu bar tints itself. Windows: the logo in colour, and a click opens Settings.
  const trayIcon = IS_MAC
    ? nativeImage.createFromPath(path.join(__dirname, '../assets/trayTemplate.png'))
    : nativeImage.createFromPath(path.join(__dirname, '../assets/logo-128.png')).resize({ width: 32, height: 32, quality: 'best' });
  if (IS_MAC) trayIcon.setTemplateImage(true);
  tray = new Tray(trayIcon);
  tray.setToolTip(PRODUCT);
  if (!IS_MAC) tray.on('click', () => openSettings());
  updateTray();

  const appsHelper = helperFile('ew-apps');
  if (appsHelper) {
    try { apps = new AppsHelper(appsHelper); apps.start(); }
    catch (e) { apps = null; console.warn(e.message); } // no Orbit switch
  }

  writeTheme();
  try { Backups.save(app.getPath('userData'), toBackup(config.data, app.getVersion()), 'auto'); } catch { /* no copy today */ } // one a day
  createWheelWindow();
  createSearchWindow();
  wireIpc();
  wireInput();
  if (general().showOnStart !== false) openSettings();
  setTimeout(() => checkUpdates(), 60 * 1000);
  setInterval(() => checkUpdates(), UPDATE_EVERY);
});

app.on('second-instance', () => openSettings());
app.on('window-all-closed', (e) => e.preventDefault()); // keep running in the tray
app.on('before-quit', () => {
  dlCancel.forEach((cancel) => { try { cancel(); } catch { /* already gone */ } }); // nothing keeps downloading on its own
  try { input && input.stop(); } catch { /* already stopped */ }
  if (apps) apps.stop();
});
