const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('integrated-simulator.html', 'utf8');
assert.match(html, /function setFormationMode\(mode\)\{if\(mode!=='move'&&\(routeDraft\|\|routePolylineDraft\|\|routeEdit\|\|drag\|\|globalMovePending\)\)/,
  'formation edit mode cannot start while route edit/draft or movement reservation is active');
assert.match(html, /selectedUnit\?\.reformState\?\.active/,
  'formation edit mode cannot start during active reform');
assert.match(html, /function createFormationStamp\(type\)\{if\(routeDraft\|\|routePolylineDraft\|\|routeEdit\|\|drag\|\|globalMovePending\)/,
  'stamp generation has its own route state guard');
assert.match(html, /陣形スタンプを配置できません。/ ,
  'stamp guard provides clear feedback');
console.log('No.353 source audit: 4/4 PASS');
