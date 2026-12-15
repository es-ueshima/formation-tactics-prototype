// No.334: execute the production friendly-fire slot tests from integrated-simulator.html.
// Run from repository root: node tests/no331-friendly-fire-overflow.test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'integrated-simulator.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
assert.ok(scripts.length, 'integrated simulator script exists');
const source = scripts[scripts.length - 1];

function extractFunction(name) {
  const start = source.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'function exists: ' + name);
  const open = source.indexOf('{', start);
  let depth = 0, state = 'code', escaped = false;
  for (let i = open; i < source.length; i++) {
    const c = source[i], next = source[i + 1];
    if (state === 'single' || state === 'double' || state === 'template') {
      if (escaped) { escaped = false; continue; }
      if (c === '\\') { escaped = true; continue; }
      if ((state === 'single' && c === "'") || (state === 'double' && c === '"') || (state === 'template' && c === '`')) state = 'code';
      continue;
    }
    if (state === 'line') { if (c === '\n') state = 'code'; continue; }
    if (state === 'block') { if (c === '*' && next === '/') { state = 'code'; i++; } continue; }
    if (c === "'") { state = 'single'; continue; }
    if (c === '"') { state = 'double'; continue; }
    if (c === '`') { state = 'template'; continue; }
    if (c === '/' && next === '/') { state = 'line'; i++; continue; }
    if (c === '/' && next === '*') { state = 'block'; i++; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error('unclosed function: ' + name);
}

const functionNames = [
  'ensureSlotHealth', 'syncSectionHpFromSlots', 'syncUnitSections',
  'applySectionDamage', 'soldierSlots', 'sectionCenter', 'attackPairs',
  'spreadFrontlinePressure', 'findFriendlyFireBlocker',
  'buildAttackResolution', 'applyFriendlyFireDamage', 'applyAttackResolutions', 'runFriendlyFireSlotTests'
];
const productionFunctions = functionNames.map(extractFunction).join('\n');
const fixtureGlobals = `
let units = [];
const COMBAT_PRESSURE_SCALE = .12, gapExpand = 0;
const sectionLocal = Array.from({length: 5}, () => ({x: 0, y: 0}));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rotate = (p, a) => ({x:p.x*Math.cos(a)-p.y*Math.sin(a), y:p.x*Math.sin(a)+p.y*Math.cos(a)});
const TROOP_PROFILES = {
  infantry:{attack:1,defense:1,reach:14,flank:1,frontGuard:1,ranged:false},
  shield:{attack:.9,defense:1,reach:14,flank:.9,frontGuard:.68,ranged:false},
  spear:{attack:1.12,defense:.92,reach:22,flank:1.05,frontGuard:1,ranged:false},
  bow:{attack:.82,defense:.82,reach:130,flank:1,frontGuard:1,ranged:true}
};
function troopMods(u){return TROOP_PROFILES[u?.troopType]||TROOP_PROFILES.infantry}
function generalMods(){return{attack:1,incoming:1}}
function supportPressureFactor(){return 1}
function sectionRows(){return 3}
function sectionCenterFallback(u){return{x:u.x,y:u.y}}
function applyFrontlinePush(){}\nfunction say(){}
`;
const result = new Function(fixtureGlobals + productionFunctions + '\nreturn runFriendlyFireSlotTests();')();
assert.equal(result.total, 21);
assert.equal(result.passed, 21, result.cases.filter(c => !c.ok).map(c => c.name).join(', '));
for (const test of result.cases) assert.equal(test.ok, true, test.name);
process.stdout.write('No.334 production-source friendly-fire tests: ' + result.passed + '/' + result.total + ' PASS\n');
for (const test of result.cases) process.stdout.write('PASS ' + test.name + '\n');
