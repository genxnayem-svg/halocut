// The download list: what was fetched from links, kept in downloads.json (on this computer only), newest first.
// An entry: { id, kind: 'video'|'audio', link, site, status: 'running'|'done'|'failed'|'stopped', pct, file, msg, at }
// © 2026 Imtayz Nayem
const fs = require('fs');
const path = require('path');

const MAX = 100;

class DownloadList {
  constructor(dir) {
    this.file = path.join(dir, 'downloads.json');
    this.items = [];
    try {
      const got = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (Array.isArray(got)) this.items = got.filter((d) => d && d.id && typeof d.link === 'string');
    } catch { /* nothing downloaded yet */ }
    // still "running" in the file: HaloCut was closed in the middle of it
    this.items.forEach((d) => { if (d.status === 'running') { d.status = 'stopped'; d.msg = 'HaloCut was closed'; d.pct = null; } });
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.items, null, 1));
    } catch { /* the download itself goes on */ }
  }

  get(id) { return this.items.find((d) => d.id === id) || null; }

  // A new one, at the top. Trying again takes the old line's place.
  start(kind, link, site) {
    this.items = this.items.filter((d) => !(d.kind === kind && d.link === link && d.status !== 'running' && d.status !== 'done'));
    const d = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, kind, link, site, status: 'running', pct: null, file: '', msg: '', at: Date.now() };
    this.items.unshift(d);
    // the oldest finished ones go when the list is full, never one that is running
    for (let i = this.items.length - 1; i >= 0 && this.items.length > MAX; i--) if (this.items[i].status !== 'running') this.items.splice(i, 1);
    this.save();
    return d;
  }

  set(id, patch) { const d = this.get(id); if (d) { Object.assign(d, patch); this.save(); } return d; }

  // Off the list (the file stays where it is). A running one has to be stopped first.
  remove(id) { const d = this.get(id); if (!d || d.status === 'running') return false; this.items = this.items.filter((x) => x !== d); this.save(); return true; }
  clear() { this.items = this.items.filter((d) => d.status === 'running'); this.save(); }

  // For the settings page: with the file's name, and whether it is still there
  view(exists = fs.existsSync) {
    return this.items.map((d) => ({ ...d, name: d.file ? path.basename(d.file) : '', there: !!d.file && exists(d.file) }));
  }
}

module.exports = { DownloadList, MAX };
