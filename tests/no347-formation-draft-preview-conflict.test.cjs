const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('integrated-simulator.html', 'utf8');
assert.match(html, /function cancelFormationPreview\(\)\{formationDrag=null;formationPolylineDraft=null;formationPreview=null;/,
  'cancel preview also clears pending polyline draft');
assert.match(html, /function confirmFormationPreview\(\)\{if\(formationPolylineDraft\)\{say\('折れ線の確定または取消を先に行ってください。'\);return\}/,
  'cannot commit stale preview while polyline draft is pending');
assert.match(html, /保存データを確認してください。'\);return\}formationDrag=null;formationPolylineDraft=null;const lines=preset\.lines\.map/,
  'valid preset load replaces draft only after validation');
console.log('No.347 source audit: 3/3 PASS');
