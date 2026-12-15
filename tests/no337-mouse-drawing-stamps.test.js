'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'integrated-simulator.html'), 'utf8');

function extractFunction(name) {
  const start = source.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'missing function ' + name);
  const open = source.indexOf('{', start);
  let depth = 0, quote = null, escaped = false;
  for (let i = open; i < source.length; i++) {
    const c = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error('unclosed function ' + name);
}

const helpers = ['formationBounds', 'formationCorners', 'formationHandles', 'createFormationStamp', 'scaleFormationLines'].map(extractFunction).join('\n');
const captured = [];
const rotate = (p, a) => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });
const api = new Function('units', 'selected', 'rotate', 'previewFormationLines', 'w', 'h',
  helpers + '; return { formationBounds, formationHandles, createFormationStamp, scaleFormationLines };')(
  [{ id: 'A', side: 'blue', x: 300, y: 300, angle: 0 }], 'A', rotate, lines => captured.push(lines), 900, 600
);

const results = [];
function check(name, fn) { try { assert.ok(fn()); results.push({ name, ok: true }); } catch (error) { results.push({ name, ok: false, error: error.message }); } }

check('square stamp creates three parallel 2-point lines', () => {
  captured.length = 0; api.createFormationStamp('square');
  return captured[0].length === 3 && captured[0].every(line => line.pts.length === 2);
});
check('wedge stamp creates three 3-point V lines', () => {
  captured.length = 0; api.createFormationStamp('wedge');
  return captured[0].length === 3 && captured[0].every(line => line.pts.length === 3);
});
check('circle stamp creates three closed 33-point polylines', () => {
  captured.length = 0; api.createFormationStamp('circle');
  return captured[0].length === 3 && captured[0].every(line => line.pts.length === 33 &&
    Math.hypot(line.pts[0].x - line.pts[32].x, line.pts[0].y - line.pts[32].y) < 1e-8);
});
check('wheel scaling expands both stamp dimensions', () => {
  captured.length = 0; api.createFormationStamp('circle');
  const before = api.formationBounds(captured[0]);
  const after = api.formationBounds(api.scaleFormationLines(captured[0], 1.1));
  return after.w > before.w && after.h > before.h;
});
check('resize exposes four corner and four edge handles', () => api.formationHandles({ x: 0, y: 0, w: 100, h: 60 }).length === 8);
check('Shift, Ctrl, double-click, Enter and Escape input paths are wired', () =>
  source.includes('if(e.shiftKey)drag.straight=true') && source.includes('if(e.shiftKey)d.straight=true') &&
  source.includes('if(e.ctrlKey||routePolylineDraft)') &&
  source.includes("canvas.addEventListener('dblclick'") &&
  source.includes("e.key==='Enter'") && source.includes("e.key==='Escape'"));

check('stamp buttons enter resize mode so wheel and handles are immediately available', () =>
  source.includes("$('stampSquare').onclick=()=>{setFormationMode('resize');createFormationStamp('square')}") &&
  source.includes("$('stampWedge').onclick=()=>{setFormationMode('resize');createFormationStamp('wedge')}") &&
  source.includes("$('stampCircle').onclick=()=>{setFormationMode('resize');createFormationStamp('circle')}"));

check('Ctrl route drawing cannot bypass an existing uncommitted route draft', () =>
  source.includes("if(routeDraft){say('先に未確定の移動経路を確定または取消してください。');return}if(e.ctrlKey||routePolylineDraft)"));
check('new formation lines extend the current preview rather than discarding it', () =>
  source.includes("cloneFormationLines(formationPreview?.lines||u.formationLines||[])") &&
  source.includes("lines:cloneFormationLines(formationPreview?.lines||u.formationLines||[])"));

const passed = results.filter(x => x.ok).length;
console.log(JSON.stringify({ passed, total: results.length, results }, null, 2));
if (passed !== results.length) process.exitCode = 1;
