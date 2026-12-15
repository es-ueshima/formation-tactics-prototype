const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('integrated-simulator.html', 'utf8');
assert.match(html, /function confirmFormationPreview\(\)\{if\(formationPolylineDraft\)[\s\S]*?if\(globalMovePending\)\{say\('移動指示の予約中は陣形配置を確定できません。予約完了後に操作してください。'\);return\}/,
  'formation commit is blocked while global movement scheduling is pending');
assert.match(html, /if\(globalMovePending\)return;const p=point\(e\);if\(formationMode!=='move'\)\{formationPointerDown/,
  'canvas formation pointer input is blocked while movement scheduling is pending');
assert.match(html, /b\.onclick=\(\)=>\{playInputActions\+\+;if\(routeDraft\)cancelRouteDraft\(\);cancelFormationPreview\(\);stateRevision\+\+;selected=b\.dataset\.unit/,
  'switching selected unit clears pending formation draft/preview');
console.log('No.348 source audit: 3/3 PASS');
