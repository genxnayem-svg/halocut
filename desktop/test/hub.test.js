// The panel's home: every tool has a group, an icon that exists and a description; search finds by any word.
// © 2026 Imtayz Nayem
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const client = path.join(__dirname, '../../extension/client');
const win = {};
const ctx = { window: win, location: { pathname: '/none.html', search: '' }, localStorage: { getItem: () => null, setItem() {} },
  document: { readyState: 'complete', documentElement: { style: { setProperty() {} } }, querySelector: () => null, getElementById: () => null } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(client, 'hub.js'), 'utf8'), ctx);
const H = win.HaloHub, js = fs.readFileSync(path.join(client, 'hub.js'), 'utf8');
for (const app of ['PPRO', 'AEFT']) {
  const ids = new Set();
  for (const t of H.TOOLS[app]) {
    assert.ok(t.name && t.hint && t.group && H.ICONS[t.icon], `${t.id}: name, description, group and icon`);
    assert.ok(js.includes(`"${t.group}": "`), `${t.group}: a colour`);
    assert.ok(fs.existsSync(path.join(client, t.page)), `${t.page} exists`);
    assert.ok(!ids.has(t.id)); ids.add(t.id);
  }
}
const names = (text) => H.match(H.TOOLS.PPRO, text).map((t) => t.name).join(',');
assert.strictEqual(names('caption'), 'Caption Styles');
assert.strictEqual(names('  MUSIC dips '), 'Podcast', 'any word, any case, anywhere in the description');
assert.strictEqual(names('organise'), 'Markers,Bins', 'a group name finds its tools');
assert.strictEqual(names('zzz'), '');
assert.strictEqual(H.match(H.TOOLS.PPRO, '').length, H.TOOLS.PPRO.length);
// a slider's fill is where its value sits between its ends
const fill = (min, max, value) => { let got = ''; H.paintRange({ min, max, value, style: { setProperty: (_k, v) => { got = v; } } }); return got; };
assert.strictEqual(fill('-60', '-20', '-40'), '50.00%');
assert.strictEqual(fill('', '', '25'), '25.00%', 'no ends given: 0 to 100');
assert.strictEqual(fill('0', '10', '99'), '100.00%');
assert.strictEqual(fill('5', '5', '5'), '0.00%');
// every tool page loads hub.css last (its finish has to win) and hub.js
for (const app of ['PPRO', 'AEFT']) for (const t of H.TOOLS[app]) {
  const page = fs.readFileSync(path.join(client, t.page), 'utf8'), sheets = page.match(/href="[\w-]+\.css"/g) || [];
  assert.strictEqual(sheets.at(-1), 'href="hub.css"', `${t.page}: hub.css last`);
  assert.ok(page.includes('src="hub.js"'), `${t.page}: hub.js`);
}
// the home page has what the script fills in
const html = fs.readFileSync(path.join(client, 'hub.html'), 'utf8');
for (const id of ['hubGrid', 'hubSearch', 'hubHost']) assert.ok(html.includes(`id="${id}"`), id);
console.log('hub ok ·', H.TOOLS.PPRO.length + H.TOOLS.AEFT.length, 'tools');
