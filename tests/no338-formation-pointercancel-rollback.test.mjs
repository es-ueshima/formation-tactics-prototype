'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const source = fs.readFileSync(new URL('../integrated-simulator.html', import.meta.url), 'utf8');
const start = source.indexOf('function formationPointerDown');
const end = source.indexOf('\nfunction formationPointerMove', start);
assert.ok(start >= 0 && end > start, 'formationPointerDown source found');
const fn = source.slice(start, end);
const cancelStart = source.indexOf("canvas.addEventListener('pointercancel'");
const cancelEnd = source.indexOf("\ncanvas.addEventListener('pointerup'", cancelStart);
assert.ok(cancelStart >= 0 && cancelEnd > cancelStart, 'pointercancel handler found');
const cancel = source.slice(cancelStart, cancelEnd);
const checks = [
  ['reform guard precedes Ctrl polyline branch', fn.indexOf('if(u.reformState?.active)') < fn.indexOf('if(e.ctrlKey||formationPolylineDraft)')],
  ['new line snapshots original preview', fn.includes('originalLines,hadPreview,straight')],
  ['line point edit snapshots original preview', fn.includes('index:nearest,lines,originalLines,hadPreview')],
  ['line move snapshots original preview', fn.includes('last:p,lines,originalLines,hadPreview')],
  ['resize snapshots original preview', fn.includes('corner:idx,lines,originalLines,hadPreview,box:b')],
  ['pointercancel restores prior preview', cancel.includes('if(cancelled.hadPreview)previewFormationLines(cancelled.originalLines||cancelled.lines)')],
  ['pointercancel clears only new preview when none existed', cancel.includes('else cancelFormationPreview()')],
];
for (const [name, ok] of checks) {
  assert.equal(ok, true, name);
  process.stdout.write('PASS ' + name + '\n');
}
process.stdout.write(checks.length + '/' + checks.length + ' PASS\n');
