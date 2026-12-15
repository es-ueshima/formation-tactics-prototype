const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('integrated-simulator.html', 'utf8');
assert.match(html, /formationPolylineDraft=\{unitId:u\.id,lines:/,
  'formation polyline draft stores originating unit id');
assert.match(html, /d\.unitId!==selected\|\|!units\.some\(u=>u\.id===d\.unitId&&u\.side==='blue'&&!u\.routed\)/,
  'formation polyline finalization validates selected and live friendly unit');
assert.match(html, /!d\.unit\|\|d\.unit\.id!==selected\|\|!units\.includes\(d\.unit\)\|\|d\.unit\.side!=='blue'\|\|d\.unit\.routed/,
  'route polyline finalization validates originating unit identity and status');
assert.match(html, /routePolylineDraft&&\(!routePolylineDraft\.unit\|\|routePolylineDraft\.unit\.id!==selected/,
  'route polyline continuation rejects stale unit binding');
console.log('No.351 source audit: 4/4 PASS');
