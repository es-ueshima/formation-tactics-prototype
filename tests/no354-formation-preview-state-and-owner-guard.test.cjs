const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '..', 'integrated-simulator.html'), 'utf8');
function body(name) {
  const start = source.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, name + ' exists');
  const end = source.indexOf('\nfunction ', start + 10);
  return source.slice(start, end < 0 ? source.length : end);
}
test('preview rejects all active movement conflicts', () => {
  const fn = body('previewFormationLines');
  for (const key of ['routeDraft','routePolylineDraft','routeEdit','drag','globalMovePending']) assert.ok(fn.includes(key), key + ' guard');
  assert.match(fn, /formationPreview=\{unitId:u\.id,lines:cloned,layout\}/);
});
test('commit rejects movement drafts and pending reservation', () => {
  const fn = body('confirmFormationPreview');
  for (const key of ['routeDraft','routePolylineDraft','routeEdit','drag','globalMovePending']) assert.ok(fn.includes(key), key + ' guard');
});
test('commit binds preview to the original selected unit', () => {
  assert.match(body('confirmFormationPreview'), /formationPreview\.unitId!==u\.id/);
});
test('reform and invalid-layout guards remain in place', () => {
  assert.match(body('previewFormationLines'), /u\.reformState\?\.active/);
  assert.match(body('confirmFormationPreview'), /u\.reformState\?\.active/);
  assert.match(body('confirmFormationPreview'), /formationPreview\.layout\.invalid\.length/);
});
test('all primary creation routes still funnel through guarded preview', () => {
  for (const name of ['finishFormationPolyline','createFormationStamp','loadFormationPreset']) assert.ok(body(name).includes('previewFormationLines('), name);
});
