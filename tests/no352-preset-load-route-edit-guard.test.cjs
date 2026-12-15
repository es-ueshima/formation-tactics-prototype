const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('integrated-simulator.html', 'utf8');
assert.match(html, /function loadFormationPreset\(\)\{if\(routeDraft\|\|routePolylineDraft\|\|routeEdit\|\|drag\|\|globalMovePending\)/,
  'preset load is blocked while any route edit/draft or movement reservation is active');
assert.match(html, /移動経路の編集中または予約中は陣形プリセットを呼び出せません/,
  'blocked preset load explains how to proceed');
assert.match(html, /function setFormationMode\(mode\)\{[\s\S]*?routeEdit=null;drag=null;routePolylineDraft=null;formationPolylineDraft=null;cancelFormationPreview\(\)/,
  'switching formation mode clears pending drawing state');
console.log('No.352 source audit: 3/3 PASS');
