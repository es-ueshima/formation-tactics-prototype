/**
 * No.355 real-browser smoke/integration harness.
 * Prerequisite: npm install --no-save playwright && npx playwright install chromium
 * Run: node tests/browser/no355-formation-workflow.spec.mjs
 */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8' };
const server = http.createServer((req,res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  const file = path.resolve(root, '.' + pathname);
  if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err,data) => {
    if (err) { res.writeHead(404).end(String(err)); return; }
    res.writeHead(200, {'content-type':mime[path.extname(file)] || 'application/octet-stream'});
    res.end(data);
  });
});

let browser;
const results = [];
const record = (name, fn) => results.push({name, fn});
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  browser = await chromium.launch({headless:true});
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/integrated-simulator.html`);
  await page.waitForFunction(() => !!window.__generalBattleTest);
  await page.evaluate(() => window.__generalBattleTest.setUIMode('dev'));
  const state = () => page.evaluate(() => window.__generalBattleTest.getState());
  const unitA = async () => (await state()).units.find(u=>u.id==='A');
  const click = id => page.locator('#'+id).click();
  const assertPreview = async expected => assert.equal((await state()).hasFormationPreview, expected);

  await click('stampSquare');
  await assertPreview(true);
  await click('cancelFormation');
  await assertPreview(false);
  record('square stamp preview and cancel', async()=>{});
  
  await click('stampWedge');
  await assertPreview(true);
  await click('confirmFormation');
  await assertPreview(false);
  assert.ok((await state()).units.find(u=>u.id==='A').formationLineCount > 0);
  record('wedge stamp commit updates formation', async()=>{});

  await page.locator('#formationPresetName').fill('No355 browser preset');
  await click('saveFormationPreset');
  assert.equal(await page.locator('#formationPresetSelect').inputValue(), '0', 'saved preset should become selected');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('formation-tactics-presets-v1') || '[]'));
  assert.ok(saved.some(p=>p.name==='No355 browser preset'));
  await click('loadFormationPreset');
  await assertPreview(true);
  await click('cancelFormation');
  record('preset save, load preview, and cancel', async()=>{});

  await click('stampCircle');
  await assertPreview(true);
  await click('confirmFormation');
  await assertPreview(false);
  record('circle stamp commit', async()=>{});

  // Actual canvas pointer path: Ctrl-click creates vertices; Enter finishes.
  await page.evaluate(() => window.__generalBattleTest.setFormationMode('add'));
  const beforePolyline = await unitA();
  const slot = await page.evaluate(() => window.__generalBattleTest.getSoldierSlotsByUnitId('A')[0]);
  const canvas = await page.locator('canvas').boundingBox();
  const p1 = {x:Math.max(24,Math.min(canvas.width-24,slot.x)), y:Math.max(24,Math.min(canvas.height-24,slot.y))};
  const p2 = {x:Math.min(canvas.width-24,p1.x+90), y:Math.min(canvas.height-24,p1.y+55)};
  await page.mouse.click(canvas.x+p1.x,canvas.y+p1.y,{modifiers:['Control']});
  await page.mouse.click(canvas.x+p2.x,canvas.y+p2.y,{modifiers:['Control']});
  await page.keyboard.press('Enter');
  await assertPreview(true);
  await click('confirmFormation');
  await assertPreview(false);
  const afterPolyline = await unitA();
  assert.ok(afterPolyline.formationPointCount > beforePolyline.formationPointCount, 'Ctrl polyline should add formation points');
  record('Ctrl polyline vertices through real canvas pointer events', async()=>{});

  // Shift-drag creates a straight hand-drawn line through the real canvas.
  const beforeShift = await unitA();
  const start = {x:canvas.x+canvas.width*0.35,y:canvas.y+canvas.height*0.35};
  const end = {x:canvas.x+canvas.width*0.55,y:canvas.y+canvas.height*0.42};
  await page.keyboard.down('Shift');
  try {
    await page.mouse.move(start.x,start.y);
    await page.mouse.down();
    await page.mouse.move(end.x,end.y,{steps:8});
    await page.mouse.up();
  } finally {
    await page.keyboard.up('Shift');
  }
  await assertPreview(true);
  await click('confirmFormation');
  await assertPreview(false);
  const afterShift = await unitA();
  assert.ok(afterShift.formationLineCount > beforeShift.formationLineCount, 'Shift-drag should commit a straight formation line');
  record('Shift-drag straight formation line with held keyboard modifier', async()=>{});

  assert.deepEqual(pageErrors, [], 'browser console page errors');
  console.log(JSON.stringify({status:'PASS',checks:results.map(x=>x.name),pageErrors},null,2));
} catch (error) {
  console.error(JSON.stringify({status:'FAIL',message:String(error),completed:results.map(x=>x.name)},null,2));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
