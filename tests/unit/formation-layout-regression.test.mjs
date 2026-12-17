#!/usr/bin/env node
/**
 * Source-level regression for mixed closed/open formation lines.
 * Uses the production layout functions extracted from integrated-simulator.html.
 * Run: node tests/unit/formation-layout-regression.test.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const html = fs.readFileSync(path.join(ROOT, 'integrated-simulator.html'), 'utf8');
const lines = html.split(/\r?\n/);
const sourceLine = (prefix) => {
  const line = lines.find(value => value.startsWith(prefix));
  assert.ok(line, `production source not found: ${prefix}`);
  return line;
};

const distSource = sourceLine('const dist=');
const sectionRowsSource = sourceLine('function sectionRows(');
const helperSources = [
  sourceLine('function formationLineLength('),
  sourceLine('function formationPointAt('),
  sourceLine('function formationTangentAt('),
  sourceLine('function formationAngleDiff('),
  sourceLine('function computeFormationLayout('),
];
const constantsMatch = html.match(/const FORMATION_MIN_GAP=(\d+),FORMATION_WARN_GAP=(\d+);/);
assert.ok(constantsMatch, 'formation spacing constants not found in production source');

const sandbox = { gapExpand: 36 };
vm.createContext(sandbox);
vm.runInContext([
  distSource,
  `const FORMATION_MIN_GAP=${constantsMatch[1]},FORMATION_WARN_GAP=${constantsMatch[2]};`,
  sectionRowsSource,
  ...helperSources,
  'globalThis.computeFormationLayout = computeFormationLayout;',
].join('\n'), sandbox);

const compute = sandbox.computeFormationLayout;
const unit = { id: 'A', x: 316.8, y: 201.28, angle: 0, hp: [100, 100, 100, 100, 100] };
const circleLines = [.5, .28, .06].map(radius => {
  const pts = [];
  for (let i = 0; i <= 32; i++) {
    const angle = i / 32 * Math.PI * 2;
    pts.push({
      x: unit.x + Math.cos(angle) * 150 * radius,
      y: unit.y + Math.sin(angle) * 150 * radius,
    });
  }
  return { pts };
});

// Match the canvas-relative vertices used by the No.355 browser workflow.
const canvasWidth = unit.x / .22;
const canvasHeight = unit.y / .34;
const openLine = {
  pts: [
    { x: canvasWidth * .48, y: canvasHeight * .48 },
    { x: canvasWidth * .58, y: canvasHeight * .58 },
  ],
};

const circleOnly = compute(unit, circleLines);
assert.equal(circleOnly.slots.length, 15, 'circle stamp should retain all 15 soldier slots');
assert.equal(circleOnly.invalid.length, 0, 'circle stamp should not overlap itself');
assert.deepEqual(Array.from(circleOnly.counts), [2, 2, 1], 'all-closed stamps should retain equal line allocation');

const mixed = compute(unit, [...circleLines, openLine]);
assert.equal(mixed.slots.length, 15, 'mixed circle/polyline layout should retain all 15 soldier slots');
assert.equal(mixed.invalid.length, 0, 'closed circles must not duplicate endpoints when an open line is present');
assert.ok(mixed.minGap >= 8, `mixed layout must respect minimum gap; got ${mixed.minGap}`);
assert.deepEqual(Array.from(mixed.counts), [3, 1, 0, 1], 'mixed line allocation should remain deterministic');

process.stdout.write([
  'Formation layout regression: 2/2 PASS',
  `circle-only: slots=${circleOnly.slots.length}, invalid=${circleOnly.invalid.length}, minGap=${circleOnly.minGap.toFixed(2)}, counts=${circleOnly.counts.join(',')}`,
  `mixed circle + open polyline: slots=${mixed.slots.length}, invalid=${mixed.invalid.length}, minGap=${mixed.minGap.toFixed(2)}, counts=${mixed.counts.join(',')}`,
].join('\n') + '\n');
