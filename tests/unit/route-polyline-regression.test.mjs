#!/usr/bin/env node
/**
 * Source-level regression for Ctrl-click movement polyline completion.
 * Extracts the production functions from integrated-simulator.html.
 * Run: node tests/unit/route-polyline-regression.test.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const html = fs.readFileSync(path.join(ROOT, 'integrated-simulator.html'), 'utf8');
const lines = html.split(/\r?\n/);
const sourceLine = prefix => {
  const line = lines.find(value => value.startsWith(prefix));
  assert.ok(line, `production source not found: ${prefix}`);
  return line;
};

const sandbox = {
  messages: [],
  commitButton: { disabled: true },
  cancelButton: { disabled: true },
};
vm.createContext(sandbox);
vm.runInContext([
  sourceLine('const dist='),
  'let routePolylineDraft=null, selected="A", units=[], routeDraft=null;',
  'const say=message=>messages.push(message);',
  'const draw=()=>{};',
  'const $=id=>id==="commitRoute"?commitButton:cancelButton;',
  sourceLine('function simplifyRoutePoints('),
  sourceLine('function prepareRouteDraftForCommit('),
  sourceLine('function finishRoutePolyline('),
  'globalThis.api={',
  '  setContext:(nextSelected,nextUnits)=>{selected=nextSelected;units=nextUnits},',
  '  finish:draft=>{routePolylineDraft=draft;routeDraft=null;finishRoutePolyline();return {draft:routeDraft,polyline:routePolylineDraft,commitDisabled:commitButton.disabled,cancelDisabled:cancelButton.disabled,messages:[...messages]}},',
  '  prepare:prepareRouteDraftForCommit',
  '};',
].join('\n'), sandbox);

const unit = { id: 'A', side: 'blue', routed: false };
sandbox.api.setContext('A', [unit]);
const draft = {
  unit,
  anchor: { x: 0, y: -32 },
  anchorSection: 2,
  pivot: { x: 100, y: 100 },
  points: [
    { x: 100, y: 100 },
    { x: 200, y: 100 },
    { x: 200, y: 200 },
  ],
};

const completed = sandbox.api.finish(draft);
assert.ok(completed.draft, 'valid Ctrl polyline should become a route draft');
assert.equal(completed.polyline, null, 'completed polyline draft should be cleared');
assert.deepEqual(
  JSON.parse(JSON.stringify(completed.draft.route.pivot)),
  { x: 100, y: 100 },
  'the first Ctrl-clicked soldier position must remain the route pivot',
);
assert.deepEqual(
  JSON.parse(JSON.stringify(completed.draft.route.points)),
  [{ x: 200, y: 100 }, { x: 200, y: 200 }],
  'the pivot must not be duplicated as a route waypoint; later vertices must be preserved',
);
assert.ok(Math.abs(completed.draft.route.finalAngle - Math.PI) < 1e-9,
  'final formation angle must follow the last route segment relative to the grabbed anchor');
assert.equal(completed.commitDisabled, false);
assert.equal(completed.cancelDisabled, false);

const prepared = sandbox.api.prepare(completed.draft, 0.5);
assert.equal(prepared.simplification.before, 2);
assert.equal(prepared.simplification.after, 2);
assert.equal(prepared.simplification.removed, 0);
assert.ok(Math.abs(prepared.route.finalAngle - Math.PI) < 1e-9,
  'commit preparation must preserve the polyline final orientation');

sandbox.api.setContext('B', [unit]);
const wrongOwner = sandbox.api.finish(draft);
assert.equal(wrongOwner.draft, null, 'a draft owned by a different selected unit must be discarded');
assert.equal(wrongOwner.polyline, null);

sandbox.api.setContext('A', [unit]);
const tooShort = sandbox.api.finish({ ...draft, points: [{ x: 100, y: 100 }] });
assert.equal(tooShort.draft, null, 'a single-point polyline must not create a movement route');
assert.equal(tooShort.polyline, null);

process.stdout.write([
  'Route polyline regression: 3/3 PASS',
  'valid polyline: pivot retained, waypoints preserved, final orientation preserved',
  'wrong owner: discarded',
  'single-point polyline: rejected',
].join('\n') + '\n');
