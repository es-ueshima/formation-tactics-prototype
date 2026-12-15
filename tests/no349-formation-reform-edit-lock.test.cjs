const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync('integrated-simulator.html', 'utf8');
assert.match(html, /function previewFormationLines\(lines\)\{const u=units\.find\(x=>x\.id===selected&&x\.side==='blue'&&!x\.routed\);if\(!u\)return;if\(u\.reformState\?\.active\)\{say\('戦闘中再編が進行中のため、陣形編集できません。停止してから操作してください。'\);return\}/,
  'preview creation is blocked during active reform');
assert.match(html, /if\(u\.reformState\?\.active\)\{say\('戦闘中再編が進行中のため、陣形配置を確定できません。停止してから操作してください。'\);return\}/,
  'formation commit is blocked if reform becomes active after preview');
assert.match(html, /function formationPointerDown\(e,p\)[\s\S]*?if\(u\.reformState\?\.active\)\{say\('戦闘中再編が進行中のため、陣形編集できません。停止してから操作してください。'\);return\}/,
  'direct pointer editing retains reform lock');
console.log('No.349 source audit: 3/3 PASS');
