const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('integrated-simulator.html', 'utf8');
const handler = html.match(/document\.addEventListener\('keydown',e=>\{([\s\S]*?)\}\);/);
assert.ok(handler, 'global keyboard handler exists');
assert.match(handler[1], /e\.target\?\.closest\?\.\('input,textarea,select,button,\[contenteditable="true"\]'\)\)return;/,
  'keyboard shortcuts ignore focused controls');
assert.match(html, /if\(e\.ctrlKey\|\|formationPolylineDraft\)/, 'formation Ctrl polyline branch exists');
assert.match(html, /if\(e\.shiftKey\)d\.straight=true/, 'formation Shift straight mode latches');
assert.match(html, /if\(e\.ctrlKey\)\{if\(!formationPolylineDraft\)/, 'Ctrl click starts or extends formation polyline');
assert.match(html, /if\(routePolylineDraft\)finishRoutePolyline\(\);if\(formationPolylineDraft\)finishFormationPolyline\(\)/,
  'Enter and double-click finalize active polylines');
assert.match(html, /if\(routePolylineDraft\)\{routePolylineDraft=null/, 'Escape cancels route polyline');
assert.match(html, /if\(formationPolylineDraft\)\{formationPolylineDraft=null/, 'Escape cancels formation polyline');
assert.match(html, /if\(formationPolylineDraft\)\{formationPolylineDraft=null;say\('陣形折れ線をキャンセルしました。'\)\}/,
  'pointercancel cancels formation polyline');
assert.match(html, /\$\('stampSquare'\)\.onclick=\(\)=>\{setFormationMode\('resize'\);createFormationStamp\('square'\)\}/,
  'stamp selection resets draft state through mode transition');
console.log('No.346 source audit: 9/9 PASS');
