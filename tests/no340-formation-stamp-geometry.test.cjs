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
const production = ['formationBounds', 'createFormationStamp', 'scaleFormationLines', 'nearestFormationLine'].map(extractFunction).join('\\n');
const holder = { value: null };
const run = new Function('units', 'selected', 'rotate', 'previewFormationLines', 'dist', 'w', 'h', 'holder', `
  ${production}
  return {
    square() { holder.value = null; createFormationStamp('square'); return holder.value; },
    wedge() { holder.value = null; createFormationStamp('wedge'); return holder.value; },
    circle() { holder.value = null; createFormationStamp('circle'); return holder.value; },
    scale: scaleFormationLines,
    bounds: formationBounds,
    nearest: nearestFormationLine
  };
`);
const api = run([{ id: 'u', side: 'blue', routed: false, x: 300, y: 250, angle: 0 }], 'u', p => p,
  lines => { holder.value = lines; }, (a, b) => Math.hypot(a.x - b.x, a.y - b.y), 800, 600, holder);
const square = api.square();
assert.equal(square.length, 3);
assert.ok(square.every(l => l.pts.length === 2 && Math.abs(l.pts[0].x - l.pts[1].x) < 1e-8));
const wedge = api.wedge();
assert.equal(wedge.length, 3);
assert.ok(wedge.every(l => l.pts.length === 3 && l.pts[0].x < l.pts[1].x && l.pts[2].x < l.pts[1].x));
const circle = api.circle();
assert.equal(circle.length, 3);
assert.ok(circle.every(l => l.pts.length === 33 && Math.hypot(l.pts[0].x - l.pts[32].x, l.pts[0].y - l.pts[32].y) < 1e-7));
const scaled = api.bounds(api.scale([{ pts: [{ x: 100, y: 100 }, { x: 200, y: 200 }] }], 2));
assert.ok(Math.abs(scaled.x - 50) < 1e-8 && Math.abs(scaled.y - 50) < 1e-8);
assert.ok(Math.abs(scaled.w - 200) < 1e-8 && Math.abs(scaled.h - 200) < 1e-8);
const nearest = api.nearest({ x: 50, y: 3 }, [{ pts: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }] }]);
assert.equal(nearest.line, 0);
assert.equal(nearest.seg, 0);
assert.ok(nearest.d < 4);
process.stdout.write('5/5 PASS\\n');
