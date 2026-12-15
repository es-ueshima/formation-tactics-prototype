'use strict';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../integrated-simulator.html', import.meta.url), 'utf8');
const source = [...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)][0]?.[1];
assert.ok(source, 'inline simulator script found');
const downStart = source.indexOf('function formationPointerDown');
const downEnd = source.indexOf('\\nfunction formationPointerMove', downStart);
const downSource = source.slice(downStart, downEnd);
const cancelStart = source.indexOf("canvas.addEventListener('pointercancel'");
const cancelEnd = source.indexOf("\\ncanvas.addEventListener('pointerup'", cancelStart);
const cancelSource = source.slice(cancelStart, cancelEnd);
const cancelBody = cancelSource.slice(cancelSource.indexOf('()=>{') + 5, cancelSource.lastIndexOf('});');

const clone = value => JSON.parse(JSON.stringify(value));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function makeEnv(hadPreview = true) {
  const original = [{ pts: [{ x: 10, y: 10 }, { x: 30, y: 30 }] }];
  return {
    units: [{ id: 'A', side: 'blue', routed: false, reformState: null, formationLines: clone(original) }],
    selected: 'A', formationPolylineDraft: null, formationMode: 'add',
    formationDrag: { kind: 'newLine', points: [{ x: 20, y: 20 }], lines: clone(original), originalLines: clone(original), hadPreview },
    formationPreview: hadPreview ? { lines: [{ pts: [{ x: 99, y: 99 }, { x: 120, y: 120 }] }] } : null,
    routeEdit: null, routePolylineDraft: null, drag: null,
    canvas: { setPointerCapture() {} }, say(message) { this.status = message; }, draw() {},
    point: event => event, cloneFormationLines: clone, dist,
    nearestFormationLine: () => ({ line: -1 }), formationBounds: () => null, formationHandles: () => [],
    previewFormationLines(lines) { this.formationPreview = { lines: clone(lines) }; },
    cancelFormationPreview() { this.formationPreview = null; this.formationDrag = null; }
  };
}
const makeDown = env => new Function('env', `with(env){return (${downSource})}`)(env);
const makeCancel = env => new Function('env', `with(env){return function(){${cancelBody}}}`)(env);
const original = [{ pts: [{ x: 10, y: 10 }, { x: 30, y: 30 }] }];

{
  const env = makeEnv(true);
  makeCancel(env)();
  assert.deepEqual(env.formationPreview.lines, original);
  assert.equal(env.formationDrag, null);
}
{
  const env = makeEnv(false);
  makeCancel(env)();
  assert.equal(env.formationPreview, null);
  assert.equal(env.formationDrag, null);
}
{
  const env = makeEnv(true);
  env.units[0].reformState = { active: true };
  makeDown(env)({ ctrlKey: true, pointerId: 1 }, { x: 50, y: 50 });
  assert.equal(env.formationPolylineDraft, null);
  assert.match(env.status, /再編が進行中/);
}
{
  const env = makeEnv(true);
  env.formationMode = 'edit';
  env.formationDrag = { kind: 'linePoint', lines: [{ pts: [{ x: 50, y: 50 }] }], originalLines: clone(original), hadPreview: true };
  makeCancel(env)();
  assert.deepEqual(env.formationPreview.lines, original);
}
process.stdout.write('4/4 PASS\\n');
