const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('integrated-simulator.html', 'utf8');
assert.match(html, /b\.onclick=\(\)=>\{playInputActions\+\+;if\(routeDraft\)cancelRouteDraft\(\);routePolylineDraft=null;routeEdit=null;drag=null;cancelFormationPreview\(\);stateRevision\+\+;selected=b\.dataset\.unit/,
  'unit switch clears route polyline, route edit, freehand drag and formation draft/preview');
assert.match(html, /function reset\(\)\{[\s\S]*?formationPolylineDraft=null;routePolylineDraft=null;routeDraft=null;routeEdit=null/,
  'reset clears all active drawing drafts');
assert.match(html, /function setFormationMode\(mode\)\{[\s\S]*?routePolylineDraft=null;formationPolylineDraft=null;cancelFormationPreview\(\)/,
  'formation mode switch clears route and formation polyline drafts');
console.log('No.350 source audit: 3/3 PASS');
