// Tool catalog and default Tool wheel layouts.
// A tool is either run by the Adobe bridge panel (kind "bridge") or sent as keystrokes (kind "keys").
// Keys use "mod" for Cmd on macOS and Ctrl on Windows.

const PR_LABELS = [
  ['Violet', '#a990dd'], ['Iris', '#e384e3'], ['Caribbean', '#00a3a3'], ['Lavender', '#e1a1ff'],
  ['Cerulean', '#00b2e1'], ['Forest', '#4b8f2f'], ['Rose', '#f05a8c'], ['Mango', '#ef9b1d'],
  ['Purple', '#9348c4'], ['Blue', '#3e5fd9'], ['Teal', '#31a6a1'], ['Magenta', '#e23bd6'],
  ['Tan', '#c7a37b'], ['Green', '#3b9e3e'], ['Brown', '#8e5d33'], ['Yellow', '#e2d63b'],
];

const PR_MARKERS = [
  ['Green', '#3fc46b'], ['Red', '#e4473c'], ['Purple', '#a35bd6'], ['Orange', '#f08b2a'],
  ['Yellow', '#e9d33c'], ['White', '#f0f0f0'], ['Blue', '#3e8ef0'], ['Cyan', '#3ed6e0'],
];

const tools = {
  // ---- Any app (keystrokes) ----
  'key.undo': { label: 'Undo', icon: 'undo', kind: 'keys', keys: 'mod+z' },
  'key.redo': { label: 'Redo', icon: 'redo', kind: 'keys', keys: 'mod+shift+z' },
  'key.play': { label: 'Play / stop', icon: 'play', kind: 'keys', keys: 'space' },
  'key.zoomIn': { label: 'Zoom in', icon: 'zoomIn', kind: 'keys', keys: 'equal' },
  'key.zoomOut': { label: 'Zoom out', icon: 'zoomOut', kind: 'keys', keys: 'minus' },
  'key.save': { label: 'Save', icon: 'save', kind: 'keys', keys: 'mod+s' },

  // ---- Premiere Pro ----
  'pr.cut': { label: 'Cut', hint: 'Targeted tracks at the playhead', icon: 'scissors', kind: 'bridge', app: 'PPRO' },
  'pr.cutAll': { label: 'Cut all tracks', icon: 'scissorsAll', kind: 'bridge', app: 'PPRO' },
  'pr.rippleDelete': { label: 'Ripple delete', icon: 'ripple', kind: 'bridge', app: 'PPRO' },
  'pr.delete': { label: 'Delete', hint: 'Leaves the gap', icon: 'trash', kind: 'bridge', app: 'PPRO' },
  'pr.toggleEnable': { label: 'Enable / disable', icon: 'eyeOff', kind: 'bridge', app: 'PPRO' },
  'pr.link': { label: 'Link', icon: 'link', kind: 'bridge', app: 'PPRO' },
  'pr.unlink': { label: 'Unlink', icon: 'unlink', kind: 'bridge', app: 'PPRO' },
  'pr.selectAtPlayhead': { label: 'Select at playhead', icon: 'select', kind: 'bridge', app: 'PPRO' },
  'pr.selectForward': { label: 'Select forward', icon: 'forward', kind: 'bridge', app: 'PPRO' },
  'pr.center': { label: 'Centre', icon: 'center', kind: 'bridge', app: 'PPRO' },
  'pr.scale100': { label: 'Scale 100%', icon: 'hundred', kind: 'bridge', app: 'PPRO' },
  'pr.fitFrame': { label: 'Fit frame', icon: 'fit', kind: 'bridge', app: 'PPRO' },
  'pr.fillFrame': { label: 'Fill frame', hint: 'No black bars', icon: 'fill', kind: 'bridge', app: 'PPRO' },
  'pr.fillWidth': { label: 'Fill width', icon: 'fillW', kind: 'bridge', app: 'PPRO' },
  'pr.fillHeight': { label: 'Fill height', icon: 'fillH', kind: 'bridge', app: 'PPRO' },
  'pr.punchIn': { label: 'Punch in', hint: '×1.2', icon: 'zoomIn', kind: 'bridge', app: 'PPRO' },
  'pr.punchOut': { label: 'Punch out', icon: 'zoomOut', kind: 'bridge', app: 'PPRO' },
  'pr.rotateCW': { label: 'Rotate +90°', icon: 'rotate', kind: 'bridge', app: 'PPRO', tool: 'pr.rotate', args: { degrees: 90 } },
  'pr.rotateCCW': { label: 'Rotate −90°', icon: 'rotateBack', kind: 'bridge', app: 'PPRO', tool: 'pr.rotate', args: { degrees: -90 } },
  'pr.flipH': { label: 'Flip horizontal', icon: 'flipH', kind: 'bridge', app: 'PPRO' },
  'pr.flipV': { label: 'Flip vertical', icon: 'flipV', kind: 'bridge', app: 'PPRO' },
  'pr.opacity50': { label: 'Opacity 50%', icon: 'opacity', kind: 'bridge', app: 'PPRO', tool: 'pr.opacity', args: { value: 50 } },
  'pr.opacity100': { label: 'Opacity 100%', icon: 'opacityFull', kind: 'bridge', app: 'PPRO', tool: 'pr.opacity', args: { value: 100 } },
  'pr.resetMotion': { label: 'Reset motion', icon: 'reset', kind: 'bridge', app: 'PPRO' },
  'pr.muteTargeted': { label: 'Mute targeted', icon: 'mute', kind: 'bridge', app: 'PPRO' },
  'pr.marker': { label: 'Add marker', icon: 'flag', kind: 'bridge', app: 'PPRO' },
  // Premiere's own Sequence > Close Gap: every gap at once (between the selected clips, inside In/Out, or on the
  // targeted tracks). Where the menu can't be reached (Windows, no Accessibility) HaloCut's own careful one runs.
  'pr.closeGaps': { label: 'Close gaps', hint: "Premiere's Close Gap: all at once", icon: 'ripple', kind: 'menu', path: ['Sequence', 'Close Gap'], fallback: 'pr.closeGaps', app: 'PPRO' },
  'pr.closeGapsSync': { label: 'Close empty gaps', hint: 'Only where every track is empty: sync is safe', icon: 'ripple', kind: 'bridge', tool: 'pr.closeGaps', app: 'PPRO' },
  'pr.muteClips': { label: 'Mute clips', hint: 'The selected clips with sound', icon: 'mute', kind: 'bridge', app: 'PPRO' },

  // Adjustment layers: over the selected clips, or the clip at the playhead
  'pr.adjust': { label: 'Adjustment layer', hint: 'Over the selected clips', icon: 'adjust', kind: 'bridge', app: 'PPRO', tool: 'pr.adjustment', args: {} },
  'pr.adjust.lumetri': { label: 'Lumetri', hint: 'Adjustment layer with Lumetri Color', icon: 'palette', kind: 'bridge', app: 'PPRO', tool: 'pr.adjustment', args: { effect: 'Lumetri Color' } },
  'pr.adjust.blur': { label: 'Blur', hint: 'Adjustment layer with Gaussian Blur', icon: 'fx', kind: 'bridge', app: 'PPRO', tool: 'pr.adjustment', args: { effect: 'Gaussian Blur' } },
  'pr.adjust.transform': { label: 'Transform', hint: 'Adjustment layer with Transform', icon: 'rotate', kind: 'bridge', app: 'PPRO', tool: 'pr.adjustment', args: { effect: 'Transform' } },
  'pr.adjust.crop': { label: 'Crop', hint: 'Adjustment layer with Crop, for bars', icon: 'fillW', kind: 'bridge', app: 'PPRO', tool: 'pr.adjustment', args: { effect: 'Crop' } },
  'pr.adjust.bw': { label: 'Black & White', hint: 'Adjustment layer with Black & White', icon: 'opacity', kind: 'bridge', app: 'PPRO', tool: 'pr.adjustment', args: { effect: 'Black & White' } },
  'pr.adjust.whole': { label: 'Whole sequence', hint: 'Adjustment layer over everything', icon: 'fill', kind: 'bridge', app: 'PPRO', tool: 'pr.adjustment', args: { whole: true } },

  // Speed
  'pr.reverse': { label: 'Reverse', hint: 'Plays the clip backwards', icon: 'reverse', kind: 'bridge', app: 'PPRO' },
  // chosen from Premiere's Clip menu, so it opens whatever shortcut you gave it (keys: for where menus can't be reached)
  'pr.key.speed': { label: 'Speed / Duration…', hint: "Premiere's speed window", icon: 'clock', kind: 'menu', path: ['Clip', 'Speed/Duration...'], keys: 'mod+r', app: 'PPRO' },
  'pr.key.rateStretch': { label: 'Rate Stretch', hint: 'Premiere tool · R', icon: 'trim', kind: 'keys', keys: 'r', app: 'PPRO' },
  // Time ramping. The points are HaloCut Motion's own presets (ramp-core: Slow moment at 25%); Premiere eases between them.
  'pr.ramp.dip': {
    label: 'Slow moment', hint: 'Time ramp · eases down to 25% and back, 1 s from the playhead', icon: 'ramp', listIcon: 'ramp',
    kind: 'bridge', app: 'PPRO', tool: 'pr.rampApply', args: { points: [[0, 100], [0.32, 25], [0.68, 25], [1, 100]], seconds: 1, where: 'playhead' },
  },
  'pr.ramp.clear': { label: 'Clear ramp', hint: 'Time ramp · takes the speed keyframes off the clip', icon: 'reset', kind: 'bridge', app: 'PPRO', tool: 'pr.rampClear' },

  // Colour: copy the Lumetri grade of one clip onto others
  'pr.colorCopy': { label: 'Copy colour', hint: 'The Lumetri Color of the clip at the playhead', icon: 'copy', kind: 'bridge', app: 'PPRO' },
  'pr.colorPaste': { label: 'Paste colour', hint: 'On the selected clips', icon: 'palette', kind: 'bridge', app: 'PPRO' },
  'pr.colorReset': { label: 'Reset colour', hint: 'Lumetri Color back to neutral', icon: 'reset', kind: 'bridge', app: 'PPRO' },
  // Saves the grade as a look of your own and puts it on this wheel (src/presets.js)
  'pr.lookSave': { label: 'Save this look', hint: 'The clip at the playhead, onto the wheel', icon: 'plus', kind: 'app', run: 'lookSave', app: 'PPRO' },
  // Wedding tools (src/wedding.js). The teaser and the Reel are always a copy: your sequence is never changed.
  'pr.beatCut.bar': { label: 'Cut on bars', hint: 'The selected clips, on every bar of the music', icon: 'scissors', kind: 'app', run: 'beatCut', args: { every: 'bar' }, app: 'PPRO' },
  'pr.beatCut.beat': { label: 'Cut on beats', hint: 'The selected clips, on every beat of the music', icon: 'wave', kind: 'app', run: 'beatCut', args: { every: 'beat' }, app: 'PPRO' },
  'pr.teaser': { label: 'Teaser from markers', hint: 'A new sequence: each marked moment, cut on the beat', icon: 'bolt', kind: 'app', run: 'teaser', app: 'PPRO' },
  'pr.reel': { label: 'Reel 9:16', hint: 'A tall copy of this sequence', icon: 'crop', kind: 'app', run: 'reel', app: 'PPRO' },
  // The clip's right-click commands, chosen from Premiere's Edit menu
  'pr.key.pasteAttributes': { label: 'Paste attributes…', hint: 'Effects and motion of the copied clip', icon: 'copy', kind: 'menu', path: ['Edit', 'Paste Attributes...'], keys: 'alt+mod+v', app: 'PPRO' },
  'pr.menu.removeAttributes': { label: 'Remove attributes…', hint: 'Takes effects and motion off the clip', icon: 'trash', kind: 'menu', path: ['Edit', 'Remove Attributes...'], app: 'PPRO' },
  'pr.menu.copy': { label: 'Copy', hint: 'The selected clips', icon: 'copy', kind: 'menu', path: ['Edit', 'Copy'], keys: 'mod+c', app: 'PPRO' },
  'pr.menu.cutClip': { label: 'Cut to clipboard', hint: 'Takes the selected clips away, to paste', icon: 'scissors', kind: 'menu', path: ['Edit', 'Cut'], keys: 'mod+x', app: 'PPRO' },
  'pr.menu.paste': { label: 'Paste', hint: 'At the playhead', icon: 'layers', kind: 'menu', path: ['Edit', 'Paste'], keys: 'mod+v', app: 'PPRO' },

  // Sequences
  'pr.key.newSequence': { label: 'New sequence…', hint: 'Premiere’s File › New › Sequence', icon: 'plus', kind: 'menu', path: ['File', 'New', 'Sequence...'], keys: 'mod+n', app: 'PPRO' },
  'pr.seqFromClip': { label: 'Sequence from clip', hint: 'Its size and frame rate, opened at once', icon: 'timeline', kind: 'bridge', app: 'PPRO' },
  'pr.seqDuplicate': { label: 'Duplicate sequence', hint: 'A copy, opened to work on', icon: 'layersEach', kind: 'bridge', app: 'PPRO' },
  'pr.key.exportFrame': { label: 'Export frame', hint: '⇧E', icon: 'save', kind: 'keys', keys: 'shift+e', app: 'PPRO' },
  'pr.key.render': { label: 'Render in to out', hint: 'Premiere’s Sequence › Render In to Out', icon: 'play', kind: 'menu', path: ['Sequence', 'Render In to Out'], keys: 'return', app: 'PPRO' },
  'pr.key.matchFrame': { label: 'Match frame', hint: 'Premiere’s Sequence › Match Frame', icon: 'copy', kind: 'menu', path: ['Sequence', 'Match Frame'], keys: 'f', app: 'PPRO' },
  // Premiere ships Clip › Nest with no shortcut at all, so a keystroke went nowhere: HaloCut clicks the menu item itself.
  // The id keeps its old name so saved wheels and shared layouts still find it.
  'pr.key.nest': { label: 'Nest…', hint: 'Premiere’s Clip › Nest: the selected clips into one sequence, effects and all', icon: 'layers', kind: 'menu', path: ['Clip', 'Nest...'], app: 'PPRO' },
  'pr.unnest': { label: 'Unnest', hint: 'The nest’s clips back on the timeline (a copy of the sequence is kept)', icon: 'layersEach', kind: 'bridge', app: 'PPRO', args: { keepCopy: true } },

  // Gain
  'pr.gain.zero': { label: '0 dB', hint: 'Volume back to as recorded', listIcon: 'reset', kind: 'bridge', app: 'PPRO', tool: 'pr.gain', args: { set: 0 } },
  'pr.key.audioGain': { label: 'Audio Gain…', hint: 'Premiere’s Clip › Audio Options › Audio Gain', icon: 'gain', kind: 'menu', path: ['Clip', 'Audio Options', 'Audio Gain...'], keys: 'g', app: 'PPRO' },
};

[25, 50, 75, 100, 150, 200, 400].forEach((p) => {
  // no icon: the wheel shows "200%" on the disc, so the speeds tell apart at a glance (listIcon: for the settings lists)
  tools[`pr.speed.${p}`] = {
    label: `${p}%`, hint: p < 100 ? 'Slower · clip speed' : p > 100 ? 'Faster · clip speed' : 'Normal speed',
    listIcon: p < 100 ? 'speedDown' : p > 100 ? 'speed' : 'reset', kind: 'bridge', app: 'PPRO', tool: 'pr.speed', args: { percent: p },
  };
});
[6, 3, 1, -1, -3, -6].forEach((db) => {
  tools[`pr.gain.${db > 0 ? 'up' : 'down'}${Math.abs(db)}`] = {
    label: `${db > 0 ? '+' : '−'}${Math.abs(db)} dB`, hint: db > 0 ? 'Louder · clip volume' : 'Quieter · clip volume',
    listIcon: db > 0 ? 'gainUp' : 'gainDown', kind: 'bridge', app: 'PPRO', tool: 'pr.gain', args: { db },
  };
});
const PR_MATTES = [
  ['Black', '#000000'], ['White', '#FFFFFF'], ['Grey', '#808080'], ['Red', '#E5322D'], ['Orange', '#FF7A1A'],
  ['Yellow', '#FFD400'], ['Green', '#1FB35A'], ['Blue', '#2D6FF0'], ['Purple', '#8E44EC'], ['Pink', '#FF4FA3'],
];
PR_MATTES.forEach(([name, color]) => {
  tools[`pr.matte.${name.toLowerCase()}`] = {
    label: `${name} matte`, hint: '5 s at the playhead, or over the selected clips', icon: 'square', tint: color === '#000000' ? '#3a3540' : color,
    kind: 'bridge', app: 'PPRO', tool: 'pr.matte', args: { color, name },
  };
});

// Ready-made looks, one click onto the selected clips (the same values as HaloCut Grade's).
// A look writes these twelve and names nothing else, so a clip's vignette, sharpening and HSL Secondary
// survive it. grade.test.js holds this list to HaloCut Grade's own, so the two can't drift apart.
const NEUTRAL = { exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0, temperature: 0, tint: 0, saturation: 100, vibrance: 0, faded: 0, vignette: 0 };
[['Clean', { contrast: 10, whites: 6, blacks: -6, vibrance: 18 }], ['Warm', { temperature: 18, tint: 4, contrast: 8, saturation: 106, vibrance: 8 }],
  ['Cool', { temperature: -20, tint: -3, contrast: 6, highlights: -8 }], ['Punchy', { contrast: 28, whites: 12, blacks: -14, shadows: 8, vibrance: 28 }],
  ['Faded', { contrast: -18, faded: 35, saturation: 82, highlights: -10, temperature: 6 }], ['Mono', { saturation: 0, contrast: 22, whites: 8, blacks: -10 }],
].forEach(([name, v]) => {
  tools[`pr.look.${name.toLowerCase()}`] = { label: name, hint: 'Look · on the selected clips', icon: 'palette', group: 'looks', kind: 'bridge', app: 'PPRO',
    tool: 'pr.gradeLook', args: { values: { ...NEUTRAL, ...v } } };
});

PR_MARKERS.forEach(([name, color], i) => {
  tools[`pr.marker.${name.toLowerCase()}`] = {
    label: `${name} marker`, icon: 'flag', tint: color, kind: 'bridge', app: 'PPRO', tool: 'pr.marker', args: { color: i },
  };
});
PR_LABELS.forEach(([name, color], i) => {
  tools[`pr.label.${name.toLowerCase()}`] = {
    label: name, icon: 'tag', tint: color, kind: 'bridge', app: 'PPRO', tool: 'pr.label', args: { index: i },
  };
});
[
  ['Gaussian Blur', 'blur'], ['Lumetri Color', 'color'], ['Warp Stabilizer', 'stabilize'],
  ['Crop', 'crop'], ['Ultra Key', 'key'], ['Drop Shadow', 'shadow'], ['Black & White', 'bw'],
].forEach(([name, icon]) => {
  tools[`pr.fx.${icon}`] = { label: name, icon: 'fx', kind: 'bridge', app: 'PPRO', tool: 'pr.effect', args: { name, kind: 'video' } };
});
// Transitions, 1 s at the end of each selected clip (the same as picking them from Premiere's list, so never listed twice)
[['Dip to Black', 'dipBlack'], ['Dip to White', 'dipWhite'], ['Cross Dissolve', 'cross'], ['Film Dissolve', 'film'], ['Additive Dissolve', 'additive']]
  .forEach(([name, key]) => {
    tools[`pr.tr.${key}`] = { label: name, hint: 'At the end of the selected clips', icon: 'transition', kind: 'bridge', app: 'PPRO', tool: 'pr.transition', args: { name, seconds: 1 } };
  });

// ---- After Effects ----
Object.assign(tools, {
  'ae.precompose': { label: 'Pre-compose', icon: 'layers', kind: 'bridge', app: 'AEFT' },
  'ae.precomposeEach': { label: 'Pre-comp each', icon: 'layersEach', kind: 'bridge', app: 'AEFT' },
  'ae.splitLayer': { label: 'Split layer', icon: 'scissors', kind: 'bridge', app: 'AEFT' },
  'ae.duplicate': { label: 'Duplicate', icon: 'copy', kind: 'bridge', app: 'AEFT' },
  'ae.trimToWorkArea': { label: 'Trim to work area', icon: 'trim', kind: 'bridge', app: 'AEFT' },
  'ae.newNull': { label: 'Null', icon: 'null', kind: 'bridge', app: 'AEFT' },
  'ae.nullParent': { label: 'Null + parent', icon: 'parent', kind: 'bridge', app: 'AEFT' },
  'ae.newAdjustment': { label: 'Adjustment', icon: 'adjust', kind: 'bridge', app: 'AEFT' },
  'ae.newSolid': { label: 'Solid', icon: 'square', kind: 'bridge', app: 'AEFT' },
  'ae.newText': { label: 'Text', icon: 'text', kind: 'bridge', app: 'AEFT' },
  'ae.newShape': { label: 'Shape', icon: 'shape', kind: 'bridge', app: 'AEFT' },
  'ae.newCamera': { label: 'Camera', icon: 'camera', kind: 'bridge', app: 'AEFT' },
  'ae.fitToComp': { label: 'Fit to comp', icon: 'fill', kind: 'bridge', app: 'AEFT' },
  'ae.fitWidth': { label: 'Fit width', icon: 'fillW', kind: 'bridge', app: 'AEFT' },
  'ae.fitHeight': { label: 'Fit height', icon: 'fillH', kind: 'bridge', app: 'AEFT' },
  'ae.centerLayer': { label: 'Centre in comp', icon: 'center', kind: 'bridge', app: 'AEFT' },
  'ae.freezeFrame': { label: 'Freeze frame', icon: 'freeze', kind: 'bridge', app: 'AEFT' },
  'ae.timeReverse': { label: 'Reverse', icon: 'reverse', kind: 'bridge', app: 'AEFT' },
  'ae.timeRemap': { label: 'Time remap', icon: 'clock', kind: 'bridge', app: 'AEFT' },
  'ae.easyEase': { label: 'Easy ease', icon: 'ease', kind: 'bridge', app: 'AEFT' },
  'ae.easeIn': { label: 'Ease in', icon: 'easeIn', kind: 'bridge', app: 'AEFT' },
  'ae.easeOut': { label: 'Ease out', icon: 'easeOut', kind: 'bridge', app: 'AEFT' },
  'ae.loopOut': { label: 'Loop', icon: 'loop', kind: 'bridge', app: 'AEFT' },
  'ae.pingPong': { label: 'Ping-pong', icon: 'pingpong', kind: 'bridge', app: 'AEFT' },
  'ae.wiggle': { label: 'Wiggle', icon: 'wiggle', kind: 'bridge', app: 'AEFT' },
  'ae.clearExpression': { label: 'Clear expression', icon: 'trash', kind: 'bridge', app: 'AEFT' },
  'ae.marker': { label: 'Marker', icon: 'flag', kind: 'bridge', app: 'AEFT' },
  'ae.toggleShy': { label: 'Shy', icon: 'eyeOff', kind: 'bridge', app: 'AEFT' },
  'ae.toggleMotionBlur': { label: 'Motion blur', icon: 'motionBlur', kind: 'bridge', app: 'AEFT' },
  'ae.toggle3D': { label: '3D layer', icon: 'cube', kind: 'bridge', app: 'AEFT' },
});

[
  ['Centre', 0.5, 0.5, 'anchorC'], ['Top left', 0, 0, 'anchorTL'], ['Top', 0.5, 0, 'anchorT'],
  ['Top right', 1, 0, 'anchorTR'], ['Right', 1, 0.5, 'anchorR'], ['Bottom right', 1, 1, 'anchorBR'],
  ['Bottom', 0.5, 1, 'anchorB'], ['Bottom left', 0, 1, 'anchorBL'], ['Left', 0, 0.5, 'anchorL'],
].forEach(([name, x, y, icon]) => {
  tools[`ae.anchor.${icon.slice(6).toLowerCase()}`] = {
    label: `Anchor ${name.toLowerCase()}`, icon, kind: 'bridge', app: 'AEFT', tool: 'ae.anchor', args: { x, y },
  };
});
[
  ['Gaussian Blur', 'ADBE Gaussian Blur 2'], ['Glow', 'ADBE Glo2'], ['Fill', 'ADBE Fill'],
  ['Drop Shadow', 'ADBE Drop Shadow'], ['Tint', 'ADBE Tint'], ['Curves', 'ADBE CurvesCustom'],
  ['Lumetri Color', 'ADBE Lumetri'], ['Transform', 'ADBE Geometry2'],
].forEach(([name, matchName]) => {
  tools[`ae.fx.${name.toLowerCase().replace(/\W+/g, '')}`] = {
    label: name, icon: 'fx', kind: 'bridge', app: 'AEFT', tool: 'ae.effect', args: { matchName, name },
  };
});

// ---- Default layouts: segments around the ring, each with its own tools ----

const AEFT_LAYOUT = {
  name: 'After Effects · Default',
  segments: [
    { name: 'Comp', icon: 'layers', color: '#ff7a45', main: 'ae.precompose',
      tools: ['ae.precompose', 'ae.precomposeEach', 'ae.splitLayer', 'ae.duplicate', 'ae.trimToWorkArea'] },
    { name: 'New', icon: 'plus', color: '#ff5d7a', main: 'ae.nullParent',
      tools: ['ae.nullParent', 'ae.newNull', 'ae.newAdjustment', 'ae.newSolid', 'ae.newText', 'ae.newShape', 'ae.newCamera'] },
    { name: 'Fit', icon: 'fill', color: '#e5489a', main: 'ae.fitToComp',
      tools: ['ae.fitToComp', 'ae.fitWidth', 'ae.fitHeight', 'ae.centerLayer'] },
    { name: 'Anchor', icon: 'anchorC', color: '#c44bd6', main: 'ae.anchor.c',
      tools: Object.keys(tools).filter((k) => k.startsWith('ae.anchor.')) },
    { name: 'Time', icon: 'clock', color: '#8f5cf0', main: 'ae.freezeFrame',
      tools: ['ae.freezeFrame', 'ae.timeReverse', 'ae.timeRemap'] },
    { name: 'Keys', icon: 'ease', color: '#5a7cf5', main: 'ae.easyEase',
      tools: ['ae.easyEase', 'ae.easeIn', 'ae.easeOut', 'ae.loopOut', 'ae.pingPong', 'ae.wiggle', 'ae.clearExpression'] },
    { name: 'Effects', icon: 'fx', color: '#3fb0e8', main: 'ae.fx.gaussianblur',
      tools: Object.keys(tools).filter((k) => k.startsWith('ae.fx.')) },
    { name: 'Layer', icon: 'cube', color: '#36c9a8', main: 'ae.marker',
      tools: ['ae.marker', 'ae.toggleShy', 'ae.toggleMotionBlur', 'ae.toggle3D', 'key.undo', 'key.play'] },
  ],
};

// On the wheel since 0.2.12 (config.js adds them once to a wheel you changed)
const WEDDING = ['pr.beatCut.bar', 'pr.beatCut.beat', 'pr.teaser', 'pr.reel'];
const LOOKS = ['pr.lookSave', 'pr.look.clean', 'pr.look.warm', 'pr.look.cool', 'pr.look.punchy', 'pr.look.faded', 'pr.look.mono'];

const layouts = {
  PPRO: {
    name: 'Premiere Pro · Default',
    segments: [
      { name: 'Adjustment', icon: 'adjust', color: '#ff7a45', main: 'pr.adjust',
        tools: ['pr.adjust', 'pr.adjust.lumetri', 'pr.adjust.blur', 'pr.adjust.transform', 'pr.adjust.crop', 'pr.adjust.bw', 'pr.adjust.whole'] },
      { name: 'Timeline', icon: 'timeline', color: '#ff5d7a', main: 'pr.cut',
        tools: ['pr.cut', 'pr.cutAll', 'pr.rippleDelete', 'pr.delete', 'pr.closeGaps', 'pr.selectAtPlayhead', 'pr.selectForward',
          'pr.toggleEnable', 'pr.link', 'pr.unlink', 'key.zoomIn', 'key.zoomOut'] },
      { name: 'Speed', icon: 'speed', color: '#e5489a', main: 'pr.key.speed',
        tools: ['pr.key.speed', 'pr.speed.25', 'pr.speed.50', 'pr.speed.75', 'pr.speed.100', 'pr.speed.150', 'pr.speed.200', 'pr.speed.400',
          'pr.reverse', 'pr.key.rateStretch', 'pr.ramp.dip', 'pr.ramp.clear'] },
      { name: 'Effects', icon: 'fx', color: '#c44bd6', main: 'pr.fx.blur',
        tools: ['pr.fx.blur', 'pr.fx.color', 'pr.fx.stabilize', 'pr.fx.crop', 'pr.fx.key', 'pr.fx.shadow', 'pr.fx.bw',
          'pr.tr.dipBlack', 'pr.tr.dipWhite', 'pr.tr.cross', 'pr.tr.film', 'pr.tr.additive'] },
      { name: 'Color matte', icon: 'square', color: '#8f5cf0', main: 'pr.matte.black',
        tools: PR_MATTES.map(([name]) => `pr.matte.${name.toLowerCase()}`) },
      { name: 'Gain', icon: 'gain', color: '#3fb0e8', main: 'pr.gain.up3',
        tools: ['pr.gain.up3', 'pr.gain.up6', 'pr.gain.up1', 'pr.gain.down1', 'pr.gain.down3', 'pr.gain.down6', 'pr.gain.zero',
          'pr.muteClips', 'pr.key.audioGain'] },
      { name: 'Colour', icon: 'palette', color: '#36c9a8', main: 'pr.colorCopy',
        tools: ['pr.colorCopy', 'pr.colorPaste', 'pr.colorReset', 'pr.fx.color', 'pr.key.pasteAttributes', 'pr.menu.removeAttributes'] },
      { name: 'Sequence', icon: 'timeline', color: '#7bc950', main: 'pr.key.newSequence',
        tools: ['pr.key.newSequence', 'pr.seqFromClip', 'pr.seqDuplicate', 'pr.key.nest', 'pr.unnest', 'pr.key.exportFrame', 'pr.key.render', 'pr.key.matchFrame',
          ...WEDDING] },
      { name: 'Looks', icon: 'palette', color: '#f2b63c', main: 'pr.lookSave', tools: LOOKS },
    ],
  },
  AEFT: AEFT_LAYOUT,
};

// Premiere's earlier defaults, oldest first. A saved layout that is still exactly one of them moves to the new default
// (see config.js): before 0.2.1, then 0.2.1 (only effects on the Effects segment), then 0.2.2 (no Colour, no Sequence).
const RAMP = ['pr.ramp.dip', 'pr.ramp.clear'];
const before = (names) => layouts.PPRO.segments.filter((sg) => !names.includes(sg.name))
  .map((sg) => ({ ...sg, tools: sg.tools.filter((id) => !WEDDING.includes(id) && !RAMP.includes(id)) }));
const previousLayouts = {
  PPRO: [{
    name: 'Premiere Pro · Default',
    segments: [
      { name: 'Edit', icon: 'scissors', color: '#ff7a45', main: 'pr.cut',
        tools: ['pr.cut', 'pr.cutAll', 'pr.rippleDelete', 'pr.delete', 'pr.toggleEnable', 'pr.link', 'pr.unlink', 'pr.selectAtPlayhead', 'pr.selectForward'] },
      { name: 'Frame', icon: 'fill', color: '#ff5d7a', main: 'pr.fillFrame',
        tools: ['pr.fillFrame', 'pr.fitFrame', 'pr.fillWidth', 'pr.fillHeight', 'pr.scale100', 'pr.center', 'pr.punchIn', 'pr.punchOut'] },
      { name: 'Transform', icon: 'rotate', color: '#e5489a', main: 'pr.resetMotion',
        tools: ['pr.resetMotion', 'pr.rotateCW', 'pr.rotateCCW', 'pr.flipH', 'pr.flipV', 'pr.opacity50', 'pr.opacity100'] },
      { name: 'Effects', icon: 'fx', color: '#c44bd6', main: 'pr.fx.blur',
        tools: ['pr.fx.blur', 'pr.fx.color', 'pr.fx.stabilize', 'pr.fx.crop', 'pr.fx.key', 'pr.fx.shadow', 'pr.fx.bw'] },
      { name: 'Markers', icon: 'flag', color: '#8f5cf0', main: 'pr.marker',
        tools: Object.keys(tools).filter((k) => k.startsWith('pr.marker.')) },
      { name: 'Labels', icon: 'tag', color: '#5a7cf5', main: 'pr.label.violet',
        tools: Object.keys(tools).filter((k) => k.startsWith('pr.label.')) },
      { name: 'Playback', icon: 'play', color: '#3fb0e8', main: 'key.play',
        tools: ['key.play', 'key.undo', 'key.redo', 'key.zoomIn', 'key.zoomOut', 'pr.muteTargeted', 'key.save'] },
    ],
  }, {
    ...layouts.PPRO,
    segments: before(['Colour', 'Sequence', 'Looks'])
      .map((sg) => (sg.name === 'Effects' ? { ...sg, tools: sg.tools.filter((id) => !id.startsWith('pr.tr.')) } : sg)),
  }, {
    // 0.2.2: before the Colour and Sequence segments
    ...layouts.PPRO,
    segments: before(['Colour', 'Sequence', 'Looks']),
  }, {
    // up to 0.2.11: before the Looks segment and the wedding tools
    ...layouts.PPRO,
    segments: before(['Looks']),
  }, {
    // up to 0.2.12: before the speed ramps joined the Speed segment
    ...layouts.PPRO,
    segments: layouts.PPRO.segments.map((sg) => ({ ...sg, tools: sg.tools.filter((id) => !RAMP.includes(id)) })),
  }],
};

// A second Premiere layout out of the box: the tools the first wheel had before 0.2.1 (scroll with the wheel open)
const extraLayouts = {
  PPRO: [{
    name: 'Premiere Pro · Classic',
    segments: previousLayouts.PPRO[0].segments.filter((sg) => ['Frame', 'Transform', 'Markers', 'Labels', 'Playback'].includes(sg.name)),
  }],
};

module.exports = { WEDDING, LOOKS, RAMP, tools, layouts, previousLayouts, extraLayouts };
