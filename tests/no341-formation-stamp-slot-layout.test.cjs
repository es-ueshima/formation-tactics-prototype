'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../integrated-simulator.html'), 'utf8');
const script = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).filter(s => s.trim())[0];
assert.ok(script, 'integrated simulator inline script exists');
function extractFunction(name) {
  const start = script.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `${name} exists`);
  const open = script.indexOf('{', start);
  let depth = 0, quote = null, escaped = false;
  for (let i = open; i < script.length; i++) {
    const c = script[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return script.slice(start, i + 1);
  }
  assert.fail(`could not extract ${name}`);
}
const names = ['formationLineLength', 'formationPointAt', 'formationTangentAt', 'formationAngleDiff', 'createFormationStamp', 'computeFormationLayout'];
const production = names.map(extractFunction).join('\n');
const holder = { value: null };
const run = new Function('units', 'selected', 'rotate', 'previewFormationLines', 'dist', 'w', 'h', 'holder', 'sectionRows', 'FORMATION_MIN_GAP', 'FORMATION_WARN_GAP', `
  ${production}
  const output = [];
  for (const angle of [0, Math.PI / 4]) {
    for (let alive = 1; alive <= 5; alive++) {
      for (const type of ['square', 'wedge', 'circle']) {
        units[0].angle = angle;
        units[0].hp = Array.from({ length: 5 }, (_, i) => i < alive ? 100 : 0);
        holder.value = null;
        createFormationStamp(type);
        output.push({ angle, alive, type, layout: computeFormationLayout(units[0], holder.value) });
      }
    }
  }
  return output;
`);
const unit = { id: 'A', side: 'blue', routed: false, x: 300, y: 250, angle: 0, hp: [100, 100, 100, 100, 100] };
const results = run([unit], 'A', (p, a) => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) }),
  lines => { holder.value = lines; }, (a, b) => Math.hypot(a.x - b.x, a.y - b.y), 800, 600, holder, () => 3, 8, 10);
for (const item of results) {
  assert.equal(item.layout.slots.length, item.alive * 3, `${item.type}/angle=${item.angle}/alive=${item.alive}: slot count`);
  assert.equal(item.layout.centers.size, item.alive, `${item.type}/angle=${item.angle}/alive=${item.alive}: live sections assigned`);
  assert.equal(item.layout.invalid.length, 0, `${item.type}/angle=${item.angle}/alive=${item.alive}: no overlapping slots`);
}
const fullCircle = results.find(x => x.type === 'circle' && x.angle === 0 && x.alive === 5).layout;
assert.deepEqual(fullCircle.counts, [2, 2, 1], 'circle rings share five sections evenly');
assert.ok(fullCircle.minGap >= 8, 'circle layout respects minimum slot gap');
process.stdout.write('92/92 PASS\n');
