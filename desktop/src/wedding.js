// Wedding tools: cut the selected clips on the beat, and a teaser from the marked moments with every cut on the beat.
// This file only plans (which music, which times); extension/jsx/premiere.jsx does the cutting. © 2026 Imtayz Nayem
const SOUND = /\.(mp3|wav|m4a|aac|aif|aiff|flac|ogg|wma)$/i;

// The music on the timeline: the selected sound file, else the longest one. Camera sound (a .mov) is never taken for music.
function musicOf(audio) {
  const files = (audio || []).filter((a) => SOUND.test(a.path));
  const pool = files.some((a) => a.selected) ? files.filter((a) => a.selected) : files;
  return pool.slice().sort((x, y) => (y.end - y.start) - (x.end - x.start))[0] || null;
}

// Beats (seconds from the clip's start) → times on the timeline, only where the music plays
const onTimeline = (music, beats) => beats.map((t) => music.start + t).filter((t) => t >= music.start - 1e-6 && t <= music.end + 1e-6);

// The moments for a teaser: the sequence markers, else two or more selected video clips (each one's middle)
function momentsOf(info) {
  const marks = (info.markers || []).filter((m) => m.clip).map((m) => ({ at: m.start, long: m.end - m.start, clip: m.clip }));
  if (marks.length) return marks;
  const sel = (info.selected || []).filter((c) => c.kind === 'video');
  return sel.length > 1 ? sel.map((c) => ({ at: (c.start + c.end) / 2, long: 0, clip: [c.start, c.end], middle: true })) : [];
}

const BEATS = 4; // a moment without a length of its own plays one bar
const PLAIN_SECONDS = 2; // and this long when there is no music

// a: the analysis of the music ({ bpm, beats, bar }) or null · fd: one frame in seconds
// → { ok, msg, pieces: [{ start, end }], from (where in the music the teaser starts), left (moments left out) }
function teaser(info, a) {
  const fd = info.fd || 0.04, moments = momentsOf(info).sort((x, y) => x.at - y.at);
  if (!moments.length) return { ok: false, msg: 'Mark the moments first: park on each one and press M (or select two clips or more)' };
  const usable = a && a.beats.length > 4 && a.bpm > 0;
  const period = usable ? 60 / a.bpm : 0, first = usable ? a.beats[Math.min(a.bar || 0, a.beats.length - 1)] : 0;
  // beat k of the teaser, in whole frames from its start: every piece ends exactly where a beat lands
  const beat = (k) => {
    const i = (a.bar || 0) + k, last = a.beats.length - 1;
    const t = i <= last ? a.beats[i] : a.beats[last] + (i - last) * period;
    return Math.round((t - first) / fd);
  };
  const pieces = [];
  let k = 0, prev = 0, left = 0;
  for (const m of moments) {
    const lo = Math.max(Math.ceil(m.clip[0] / fd - 0.01), prev), hi = Math.floor(m.clip[1] / fd + 0.01);
    let n = 0, len = 0;
    if (usable) {
      n = m.long > 0.3 ? Math.min(16, Math.max(1, Math.round(m.long / period))) : BEATS;
      while (n > 0 && beat(k + n) - beat(k) > hi - lo) n--;
      len = n > 0 ? beat(k + n) - beat(k) : 0;
    } else len = Math.min(hi - lo, Math.round((m.long > 0.3 ? m.long : PLAIN_SECONDS) / fd));
    if (len < Math.max(2, 0.2 / fd)) { left++; continue; } // the clip is too short, or the last moment already used it
    let start = Math.round(m.at / fd) - (m.middle ? Math.floor(len / 2) : 0);
    start = Math.max(lo, Math.min(start, hi - len));
    pieces.push({ start: start * fd, end: (start + len) * fd });
    prev = start + len; k += n;
  }
  if (!pieces.length) return { ok: false, msg: 'The marked clips are too short for a teaser' };
  return { ok: true, pieces, from: first, left };
}

module.exports = { musicOf, onTimeline, momentsOf, teaser };
