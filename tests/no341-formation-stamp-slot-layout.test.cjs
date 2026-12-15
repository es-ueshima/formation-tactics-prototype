'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync(new URL('../integrated-simulator.html', import.meta.url), 'utf8');
const script = [...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)].map(m => m[1]).filter(s => s.trim())[0];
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
      else if (c === '\\\\') escaped = true;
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
const production = names.map(extractFunction).join('\\n');
const holder = { value: null };
const run = new Function('units', 'selected', 'rotate', 'previewFormationLines', 'dist', 'w', 'h', 'holder', 'sectionRows', 'FORMATION_MIN_GAP', 'FORMATION_WARN_GAP', `
  ${production}
  const output = {};
  for (const type of ['square', 'wedge', 'circle']) {
    holder.value = null;
    createFormationStamp(type);
    output[type] = computeFormationLayout(units[0], holder.value);
  }
  return output;
`);
const unit = { id: 'A', side: 'blue', routed: false, x: 300, y: 250, angle: 0, hp: [100, 100, 100, 100, 100] };
const results = run([unit], 'A', p => p, lines => { holder.value = lines; },
  (a, b) => Math.hypot(a.x - b.x, a.y - b.y), 800, 600, holder, () => 3, 8, 10);
for (const type of ['square', 'wedge', 'circle']) {
  const layout = results[type];
  assert.equal(layout.slots.length, 15, `${type}: all 15 soldier slots generated`);
  assert.equal(layout.centers.size, 5, `${type}: all five live sections assigned`);
  assert.equal(layout.invalid.length, 0, `${type}: no overlapping soldier slots`);
}
assert.deepEqual(results.circle.counts, [2, 2, 1], 'circle rings share five sections evenly');
assert.ok(results.circle.minGap >= 8, 'circle layout respects minimum slot gap');
process.stdout.write('11/11 PASS\\n');
