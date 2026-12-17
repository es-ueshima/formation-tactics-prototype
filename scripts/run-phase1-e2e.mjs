#!/usr/bin/env node
/**
 * One-command Windows/Git Bash browser verification.
 * Requirements: Node.js 22+, npm, internet access for first-time Playwright/Chromium setup.
 * Run from any directory: node scripts/run-phase1-e2e.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACTS = path.join(ROOT, 'artifacts', 'phase1');
fs.mkdirSync(ARTIFACTS, { recursive: true });
const summaryPath = path.join(ARTIFACTS, 'summary.txt');
const summary = [];
const isWindows = process.platform === 'win32';

function run(label, command, args, logName) {
  summary.push(`RUN: ${label}`);
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    shell: isWindows,
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024,
  });
  const output = [result.stdout || '', result.stderr || ''].filter(Boolean).join('');
  fs.writeFileSync(path.join(ARTIFACTS, logName), output, 'utf8');
  if (output) process.stdout.write(output);
  if (result.error) process.stderr.write(`${label}: ${result.error.message}\n`);
  const code = result.status ?? 1;
  summary.push(code === 0 ? `PASS: ${label}` : `FAIL: ${label} (exit ${code})`);
  fs.writeFileSync(summaryPath, summary.join('\n') + '\n', 'utf8');
  return code === 0;
}

function writeSummary() {
  fs.writeFileSync(summaryPath, summary.join('\n') + '\n', 'utf8');
}

const nodeVersion = process.versions.node;
const nodeMajor = Number(nodeVersion.split('.')[0]);
summary.push(`Started: ${new Date().toISOString()}`);
const git = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8', shell: isWindows });
summary.push(`Commit: ${git.status === 0 ? git.stdout.trim() : 'unavailable'}`);
summary.push(`Node.js: ${nodeVersion}`);
if (nodeMajor < 22) {
  summary.push('FAIL: Node.js 22 or newer is required for Playwright 1.66.0.');
  summary.push('OVERALL: FAIL OR INCOMPLETE');
  writeSummary();
  console.error('Node.js 22 or newer is required. Update Node.js and rerun.');
  process.exit(1);
}
writeSummary();

// Run independent checks even if an earlier suite fails, so one regression does not
// hide the result of the other browser suite.
const layoutOk = run('Formation layout regression (Node only)', 'node', ['tests/unit/formation-layout-regression.test.mjs'], 'formation-layout.log');
const routeOk = run('Route polyline regression (Node only)', 'node', ['tests/unit/route-polyline-regression.test.mjs'], 'route-polyline.log');
const installOk = run('Node Playwright 1.66.0 install', 'npm', ['install', '--no-save', '--package-lock=false', 'playwright@1.66.0'], 'node-install.log');
const browserInstallOk = installOk && run('Chromium install for Playwright 1.66.0', 'npx', ['playwright', 'install', 'chromium'], 'browser-install.log');
let no355 = false;
let integrated = false;
if (browserInstallOk) {
  no355 = run('No.355 Node browser workflow', 'node', ['tests/browser/no355-formation-workflow.spec.mjs'], 'no355.log');
  integrated = run('Integrated Chromium E2E', 'node', ['scripts/run-integrated-e2e.mjs'], 'integrated-e2e.log');
}
const ok = layoutOk && routeOk && installOk && browserInstallOk && no355 && integrated;
summary.push(ok ? 'OVERALL: BOTH BROWSER TEST SUITES COMPLETED' : 'OVERALL: FAIL OR INCOMPLETE');
writeSummary();
process.stdout.write('\n' + summary.join('\n') + '\n');
process.exit(ok ? 0 : 1);
