// The Tool wheel takes anything from Premiere Pro: its tools and commands, every effect and transition, HaloCut's
// looks and commands, any shortcut. And the layout edits the settings page makes.
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const T = require('../src/tool-catalog');
const { tools, layouts } = require('../src/tools');
const { Config } = require('../src/config');
const ext = (f) => require(path.join(__dirname, '../../extension/client', f));
const cores = { command: ext('command-core.js'), toolbar: ext('toolbar-core.js'), grade: ext('grade-core.js'), motion: ext('motion-core.js'), trans: ext('trans-core.js') };
const effects = { video: ['Gaussian Blur', 'Crop', 'Twirl'], audio: ['DeNoise'], transitions: ['Cross Dissolve', 'Dip to Black', 'Iris Round'] };
const jsx = fs.readFileSync(path.join(__dirname, '../../extension/jsx/premiere.jsx'), 'utf8');

// ---- the catalog
const pr = T.build({ tools, app: 'PPRO', cores, effects, fps: 25 });
assert.strictEqual(new Set(pr.map((i) => i.id)).size, pr.length, 'ids are unique');
const by = (id) => pr.find((i) => i.id === id);
const inGroup = (g) => pr.filter((i) => i.group === g);
assert.strictEqual(inGroup('prtools').length, T.PR_TOOLS.length);
assert.strictEqual(inGroup('prcommands').length, T.PR_COMMANDS.length);
assert.deepStrictEqual(by('custom.PPRO.key:c').def, { label: 'Razor', hint: 'C', icon: 'scissors', kind: 'keys', keys: 'c', app: 'PPRO' });
assert.strictEqual(by('custom.PPRO.key:mod+k').label, 'Add Edit');
assert.ok(by('custom.PPRO.fx:Twirl') && by('custom.PPRO.afx:DeNoise').group === 'audio' && by('custom.PPRO.tr:Iris Round').group === 'transitions');
assert.deepStrictEqual(by('custom.PPRO.tr:Iris Round').def, { label: 'Iris Round', hint: 'On the selected clips', icon: 'transition', kind: 'bridge', app: 'PPRO', tool: 'pr.transition', args: { name: 'Iris Round', seconds: 1 } });
assert.ok(!by('custom.PPRO.tr:Dip to Black') && !by('custom.PPRO.tr:Cross Dissolve') && by('pr.tr.dipBlack'), "HaloCut's own Dip to Black and Cross Dissolve aren't listed twice");
// the ready-made looks are HaloCut's own tools now: listed once, under Looks
assert.strictEqual(pr.filter((i) => i.label === 'Warm').length, 1);
assert.strictEqual(by('pr.look.warm').group, 'looks');
{
  const { tools: own } = require('../src/tools'), G = require('../../extension/client/grade-core');
  for (const l of G.LOOKS) {
    const sent = own[`pr.look.${l.id}`].args.values, full = G.look(l.id);
    assert.deepStrictEqual(Object.keys(sent).slice().sort(), G.KEYS.slice().sort(),
      `${l.name}: writes the twelve tone and colour controls, naming nothing else, so the rest of Lumetri survives it`);
    for (const k of G.KEYS) assert.strictEqual(sent[k], full[k], `${l.name}: ${k} is what HaloCut Grade would set`);
  }
}
assert.ok(inGroup('looks').some((i) => i.id.startsWith('custom.PPRO.motion:')) && pr.some((i) => i.id.startsWith('custom.PPRO.cut:')));
assert.ok(by('custom.PPRO.cmd:closeGapHere') || by('custom.PPRO.cmd:gapHere'), 'HaloCut commands too');
assert.ok(!by('custom.PPRO.fx:Gaussian Blur') && by('pr.fx.blur'), "HaloCut's own Gaussian Blur isn't listed twice");
assert.ok(!pr.some((i) => i.def && i.def.tool === 'pr.punchIn' && JSON.stringify(i.def.args) === '{"factor":1.2}'), 'nor its Punch in');
assert.ok(!pr.some((i) => i.id.startsWith('ae.')), 'no After Effects tools on the Premiere wheel');
const mainJs = require('fs').readFileSync(require('path').join(__dirname, '../src/main.js'), 'utf8');
for (const it of pr) {
  const d = it.def || tools[it.id];
  assert.ok(d && d.label && it.label && it.icon, it.id);
  if (d.kind === 'bridge') assert.ok(jsx.includes(`T["${d.tool || it.id}"]`), `${it.id} → ${d.tool || it.id} exists in Premiere`);
  else if (d.kind === 'app') assert.ok(new RegExp(`APP_JOBS = .*\\b${d.run}:`).test(mainJs), `${it.id}: the app knows how to run it`);
  else if (d.kind === 'menu') {
    assert.ok(Array.isArray(d.path) && d.path.length >= 2 && d.path.every((x) => typeof x === 'string' && x), `${it.id}: a place in the menus`);
    assert.ok(d.keys === undefined || T.cleanKeys(d.keys) === d.keys, `${it.id}: its shortcut, when it has one`);
  } else assert.ok(T.cleanKeys(d.keys) && (!it.def || T.cleanKeys(d.keys) === d.keys), `${it.id}: HaloCut can press ${d.keys}`);
}
assert.doesNotThrow(() => JSON.stringify(pr));
console.log('catalog · Premiere Pro:', pr.length, 'things for the wheel');

// without Premiere's list (not open yet) and without the extension: still its tools, commands and HaloCut's own
const bare = T.build({ tools, app: 'PPRO', cores: null });
assert.ok(bare.length === Object.values(tools).filter((t) => !t.app || t.app === 'PPRO').length + T.PR_TOOLS.length + T.PR_COMMANDS.length);
const ae = T.build({ tools, app: 'AEFT', cores, effects });
assert.ok(ae.every((i) => i.group === 'halocut' && (!tools[i.id].app || tools[i.id].app === 'AEFT')) && ae.some((i) => i.id === 'ae.precompose'));

// search
assert.strictEqual(T.search(pr, 'razor')[0].label, 'Razor');
assert.strictEqual(T.search(pr, 'gauss')[0].id, 'pr.fx.blur');
assert.strictEqual(T.search(pr, 'cross')[0].id, 'pr.tr.cross');
assert.ok(T.search(pr, 'ripple trim').every((i) => /ripple trim/i.test(i.label)) && T.search(pr, 'ripple trim').length === 2);
assert.ok(T.search(pr, '', 'transitions').every((i) => i.group === 'transitions'));
assert.ok(T.search(pr, 'twirl', 'audio').length === 0);

// shortcuts typed or recorded
assert.strictEqual(T.keysFromRecord({ kind: 'key', name: 'ArrowLeft', mods: ['cmd', 'shift'] }), 'shift+mod+left');
assert.strictEqual(T.keysFromRecord({ kind: 'key', name: 'N', mods: ['ctrl'] }, false), 'mod+n', 'Ctrl is the main key on Windows');
assert.strictEqual(T.keysFromRecord({ kind: 'key', name: 'Semicolon', mods: [] }), ';');
assert.strictEqual(T.cleanKeys(' Cmd + Shift + N '), 'shift+mod+n');
assert.strictEqual(T.cleanKeys('option+f5'), 'alt+f5');
assert.strictEqual(T.cleanKeys('hyper+x'), ''); assert.strictEqual(T.cleanKeys('mod+'), ''); assert.strictEqual(T.cleanKeys('mod+banana'), '');
assert.strictEqual(T.keysLabel('shift+mod+k'), '⇧⌘K'); assert.strictEqual(T.keysLabel('alt+x', false), 'Alt+X');
const own = T.keysItem('PPRO', 'Nest', 'alt+mod+n');
assert.deepStrictEqual(own, { id: 'custom.PPRO.key:alt+mod+n', label: 'Nest', hint: '⌥⌘N', group: 'keys', icon: 'keyboard', def: { label: 'Nest', hint: '⌥⌘N', icon: 'keyboard', kind: 'keys', keys: 'alt+mod+n', app: 'PPRO' } });

// ---- editing a layout
let L = JSON.parse(JSON.stringify(layouts.PPRO));
const before = JSON.stringify(L);
let r = T.addTool(L, 0, 'custom.PPRO.key:c', 'Razor');
assert.ok(r.ok && r.layout.segments[0].tools.at(-1) === 'custom.PPRO.key:c' && new RegExp('Added Razor to ' + L.segments[0].name).test(r.msg), r.msg);
assert.strictEqual(JSON.stringify(L), before, 'the layout passed in is never changed');
L = r.layout;
r = T.addTool(L, 0, 'custom.PPRO.key:c', 'Razor');
assert.ok(!r.ok && new RegExp('already in ' + L.segments[0].name).test(r.msg));
let full = L;
for (let i = 0; full.segments[0].tools.length < T.MAX_TOOLS; i++) full = T.addTool(full, 0, 'x' + i).layout;
r = T.addTool(full, 0, 'one-more');
assert.ok(!r.ok && /full/.test(r.msg));
r = T.setMain(L, 0, 'custom.PPRO.key:c');
assert.ok(r.ok && r.layout.segments[0].main === 'custom.PPRO.key:c');
r = T.removeTool(r.layout, 0, r.layout.segments[0].tools.length - 1);
assert.ok(r.ok && r.layout.segments[0].main === r.layout.segments[0].tools[0], 'removing the main tool makes the first one main');
r = T.moveTool(L, 0, 0, 1);
assert.deepStrictEqual(r.layout.segments[0].tools.slice(0, 2), [L.segments[0].tools[1], L.segments[0].tools[0]]);
assert.ok(!T.moveTool(L, 0, 0, -1).ok, "can't move past the start");
r = T.addSegment(L, 'Effects', 'custom.PPRO.fx:Twirl', 'fx');
const seg = r.layout.segments.at(-1);
assert.ok(r.ok && seg.name === 'Effects' && seg.main === 'custom.PPRO.fx:Twirl' && seg.tools.length === 1 && seg.icon === 'fx');
assert.ok(!L.segments.some((s) => s.color === seg.color), 'a colour no other segment has');
let many = r.layout;
while (many.segments.length < T.MAX_SEGMENTS) many = T.addSegment(many, 'S', 'x').layout;
assert.ok(!T.addSegment(many, 'S', 'x').ok);
r = T.removeTool(r.layout, r.layout.segments.length - 1, 0);
assert.ok(!r.ok && /delete the segment/.test(r.msg), 'a segment keeps one tool');
r = T.moveSegment(L, 0, 1);
assert.deepStrictEqual(r.layout.segments.slice(0, 2).map((s) => s.name), [L.segments[1].name, L.segments[0].name]);
assert.ok(T.removeSegment(L, 0).layout.segments.length === L.segments.length - 1);
assert.ok(!T.removeSegment({ segments: [L.segments[0]] }, 0).ok, 'one segment stays');
assert.strictEqual(T.renameSegment(L, 0, '  Cut it up and make it shorter ').layout.segments[0].name, 'Cut it up and ma');
assert.ok(!T.renameSegment(L, 0, '  ').ok);
assert.notStrictEqual(T.recolorSegment(L, 0).layout.segments[0].color, L.segments[0].color);

// ---- custom tools: kept while something uses them, saved with the settings
const customs = { 'custom.PPRO.key:c': by('custom.PPRO.key:c').def, 'custom.PPRO.fx:Twirl': by('custom.PPRO.fx:Twirl').def, 'custom.PPRO.key:q': by('custom.PPRO.key:q').def };
const conf = { layouts: { PPRO: L }, options: {}, profiles: { PPRO: { mouse4: { type: 'tool', id: 'custom.PPRO.key:q' } } } };
assert.deepStrictEqual(Object.keys(T.prune(customs, conf)), ['custom.PPRO.key:c', 'custom.PPRO.key:q'], 'Twirl is on nothing any more');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'halocut-conf-'));
const c1 = new Config(dir);
assert.deepStrictEqual(c1.data.customTools, {});
c1.update({ layouts: { ...c1.data.layouts, PPRO: L }, customTools: customs });
const c2 = new Config(dir);
assert.deepStrictEqual(c2.data.customTools, customs); assert.ok(c2.data.layouts.PPRO.segments[0].tools.includes('custom.PPRO.key:c'));
fs.rmSync(dir, { recursive: true });
// commands from the app's own menu bar: found by name or by menu, chosen by their path
{
  const menus = [
    { path: ['Edit', 'Remove Attributes...'], enabled: true, keys: '' },
    { path: ['Edit', 'Paste Attributes...'], enabled: false, keys: 'alt+mod+v' },
    { path: ['Clip', 'Video Options', 'Frame Hold Options…'], keys: '' },
    { path: ['Window', 'Workspaces', 'Editing'], keys: 'alt+shift+5' },
    { path: ['Window', 'Timelines', 'My secret sequence'], keys: '' }, // an open sequence, not a command
    { path: ['Window', 'Effects'], keys: 'shift+7' },
    { path: ['Edit'], keys: '' }, { path: ['Edit', ''], keys: '' }, null,
    { path: ['Edit', 'Remove Attributes...'], keys: '' }, // twice
  ];
  const items = T.build({ tools: {}, app: 'PPRO', cores: null, menus });
  const m = items.filter((i) => i.group === 'menus');
  assert.deepStrictEqual(m.map((i) => i.label), ['Remove Attributes', 'Paste Attributes', 'Frame Hold Options', 'Editing', 'Effects']);
  const ra = T.search(items, 'remove attr')[0];
  assert.strictEqual(ra.id, 'custom.PPRO.menu:Edit > Remove Attributes...');
  assert.deepStrictEqual(ra.def, { label: 'Remove Attributes', hint: 'Edit', icon: 'list', kind: 'menu', app: 'PPRO', path: ['Edit', 'Remove Attributes...'] });
  assert.strictEqual(T.search(items, 'video options hold')[0].label, 'Frame Hold Options', 'found by the menu it is in');
  assert.strictEqual(m[1].hint, 'Edit · ⌥⌘V');
  assert.ok(T.GROUPS.some((g) => g.id === 'menus'));
  // an added app gets its menus too; with none read yet, nothing is added
  assert.strictEqual(T.build({ tools: {}, app: 'app.x', menus }).filter((i) => i.group === 'menus').length, 5);
  assert.strictEqual(T.build({ tools: {}, app: 'PPRO', cores: null }).filter((i) => i.group === 'menus').length, 0);
}

// the clip's right-click commands are HaloCut tools from the start (no menu reading needed), found in a search
{
  const items = T.build({ tools, app: 'PPRO', cores: null });
  for (const [q, id] of [['remove attributes', 'pr.menu.removeAttributes'], ['paste attributes', 'pr.key.pasteAttributes'], ['copy', 'pr.menu.copy'], ['cut to clipboard', 'pr.menu.cutClip'], ['speed / duration', 'pr.key.speed']]) {
    assert.ok(T.search(items, q).some((i) => i.id === id), `${q} → ${id}`);
  }
  assert.deepStrictEqual(tools['pr.key.speed'].path, ['Clip', 'Speed/Duration...']);
  assert.ok(layouts.PPRO.segments.some((sg) => sg.tools.includes('pr.menu.removeAttributes')), 'on the default wheel');
  // a wheel saved before: Remove attributes joins Paste attributes once, and stays off when taken off again
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'halocut-up-'));
  const old = JSON.parse(JSON.stringify(layouts.PPRO));
  old.name = 'Mine';
  old.segments.forEach((sg) => { sg.tools = sg.tools.filter((t) => t !== 'pr.menu.removeAttributes'); });
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ layouts: { PPRO: old } }));
  let c = new Config(dir);
  const seg = () => c.data.layouts.PPRO.segments.find((sg) => sg.tools.includes('pr.key.pasteAttributes'));
  assert.strictEqual(seg().tools[seg().tools.indexOf('pr.key.pasteAttributes') + 1], 'pr.menu.removeAttributes');
  seg().tools = seg().tools.filter((t) => t !== 'pr.menu.removeAttributes');
  c.save();
  c = new Config(dir);
  assert.ok(!seg().tools.includes('pr.menu.removeAttributes'), 'not put back');
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log('tool catalog ok · layout edits, shortcuts and saved tools');
