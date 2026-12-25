/**
 * No.355 real-browser smoke/integration harness.
 * Prerequisite: Node.js 22+, npm install --no-save playwright@1.66.0 && npx playwright install chromium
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
let context;
let page;
const pageErrors = [];
const consoleErrors = [];
const failedRequests = [];
const results = [];
const artifactsDir = path.join(root, 'artifacts', 'browser-e2e');
fs.mkdirSync(artifactsDir, { recursive: true });
const record = (name, fn) => results.push({name, fn});
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const executable = process.env.CHROMIUM_PATH || undefined;
  browser = await chromium.launch({
    headless:true,
    ...(executable ? {executablePath:executable} : {}),
    args: process.platform === 'linux' ? ['--no-sandbox'] : []
  });
  context = await browser.newContext({viewport:{width:1440,height:900}});
  await context.tracing.start({screenshots:true,snapshots:true,sources:true});
  page = await context.newPage();
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('console', message => { if(message.type()==='error') consoleErrors.push(message.text()); });
  page.on('requestfailed', request => failedRequests.push(`${request.url()}: ${request.failure()?.errorText || 'unknown'}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/integrated-simulator.html`);
  await page.waitForFunction(() => !!window.__generalBattleTest);
  await page.evaluate(() => { window.__NativeMoveWorker = window.Worker; });
  await page.evaluate(() => window.__generalBattleTest.setUIMode('dev'));
  const state = () => page.evaluate(() => window.__generalBattleTest.getState());
  const unitA = async () => (await state()).units.find(u=>u.id==='A');
  const click = id => page.locator('#'+id).click();
  const slotScreenPoint = async (box, slot) => {
    // Slot coordinates are in the simulator's logical canvas space. Convert
    // them to CSS screen coordinates using the canvas logical dimensions,
    // not the CSS display dimensions (the canvas may be vertically scaled).
    const size = await page.locator('canvas').evaluate(el => ({
      width:el.width,
      height:el.height
    }));
    return {x:box.x + slot.x * box.width / size.width, y:box.y + slot.y * box.height / size.height};
  };
  const assertPreview = async expected => { const actual=(await state()).hasFormationPreview; assert.equal(actual,expected,`formation preview expected ${expected}, got ${actual}; state=${JSON.stringify(await state())}`); };
  // Simulate genuine canvas dimension changes. resize() intentionally ignores
  // ResizeObserver callbacks when the measured dimensions have not changed.
  await page.evaluate(() => {
    const canvas=document.querySelector('#field'),rect=canvas.getBoundingClientRect();
    let generation=0;
    window.__forceCanvasResize=()=>{
      generation++;
      const factor=1+generation*.08,width=rect.width*factor,height=rect.height*factor;
      Object.defineProperty(canvas,'getBoundingClientRect',{configurable:true,value:()=>({...rect,width,height,right:rect.left+width,bottom:rect.top+height})});
      window.__generalBattleTest.resize();
      return {generation,width,height};
    };
  });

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
  const canvas = await page.locator('canvas').boundingBox();
  // Formation polylines do not require a soldier hit; use stable canvas-relative points.
  const p1 = {x:canvas.width*0.48, y:canvas.height*0.48};
  const p2 = {x:canvas.width*0.58, y:canvas.height*0.58};
  await page.evaluate(() => {
    window.__no355PointerTrace = [];
    document.querySelector('#field').addEventListener('pointerdown', e => {
      window.__no355PointerTrace.push({ctrlKey:e.ctrlKey, pointerType:e.pointerType, x:e.offsetX, y:e.offsetY});
    }, true);
  });
  await page.keyboard.down('Control');
  let firstFormationVertex;
  try {
    await page.mouse.click(canvas.x+p1.x,canvas.y+p1.y);
    firstFormationVertex = await page.evaluate(() => window.__generalBattleTest.getFormationPolylineDraftInfo());
  } finally {
    await page.keyboard.up('Control');
  }
  const firstPointerDiagnostics = await page.evaluate(() => ({
    trace: window.__no355PointerTrace,
    state: window.__generalBattleTest.getState(),
    selected: window.__generalBattleTest.getSelected(),
    status: document.querySelector('#status')?.textContent
  }));
  assert.ok(firstFormationVertex && firstFormationVertex.points.length === 1,
    'first Ctrl-click should start a formation polyline draft; diagnostics=' + JSON.stringify(firstPointerDiagnostics));
  await page.keyboard.down('Control');
  let secondFormationVertex;
  try {
    await page.mouse.click(canvas.x+p2.x,canvas.y+p2.y);
    secondFormationVertex = await page.evaluate(() => window.__generalBattleTest.getFormationPolylineDraftInfo());
  } finally {
    await page.keyboard.up('Control');
  }
  assert.ok(secondFormationVertex && secondFormationVertex.points.length >= 2, 'second Ctrl-click should append a formation polyline vertex');
  await page.keyboard.press('Enter');
  await assertPreview(true);
  const polylinePreview = await page.evaluate(() => window.__generalBattleTest.getFormationPreviewInfo());
  assert.equal(await page.locator('#confirmFormation').isEnabled(), true,
    'mixed closed-circle and open-polyline layout should remain committable; preview=' + JSON.stringify(polylinePreview) + '; status=' + await page.locator('#formationStatus').innerText());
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

  // Starting a Ctrl movement polyline from a different friendly unit must
  // synchronize the selected-unit highlight with the actual owner.
  await page.evaluate(() => window.__generalBattleTest.setFormationMode('move'));
  await click('reset');
  await page.locator('[data-unit="B"]').click();
  const selectionCanvas = await page.locator('canvas').boundingBox();
  const selectionSlotA = await page.evaluate(() => {
    const api = window.__generalBattleTest;
    const own = api.getSoldierSlotsByUnitId('A');
    const others = ['B','C'].flatMap(id => api.getSoldierSlotsByUnitId(id));
    return own.map(slot => ({
      ...slot,
      nearestOtherDistance: Math.min(...others.map(other => Math.hypot(slot.x-other.x, slot.y-other.y)))
    })).sort((a,b) => b.nearestOtherDistance-a.nearestOtherDistance)[0];
  });
  assert.ok(selectionSlotA && selectionSlotA.nearestOtherDistance > 25,
    'Test setup must click an unambiguous A slot; slot='+JSON.stringify(selectionSlotA));
  const selectionClick = await slotScreenPoint(selectionCanvas, selectionSlotA);
  // Capture the exact browser pointer coordinates and independently recompute
  // the nearest live soldier slot before the simulator's handler processes it.
  await page.evaluate(() => {
    window.__no355SelectionPointer = [];
    const canvas = document.querySelector('canvas');
    canvas.addEventListener('pointerdown', e => {
      const rect = canvas.getBoundingClientRect();
      const p = {x:(e.clientX-rect.left), y:(e.clientY-rect.top)};
      const api = window.__generalBattleTest;
      const nearest = ['A','B','C'].flatMap(id =>
        api.getSoldierSlotsByUnitId(id).map(slot => ({
          unitId:id, slotId:slot.id, x:slot.x, y:slot.y,
          distance:Math.hypot(p.x-slot.x,p.y-slot.y)
        }))
      ).sort((a,b)=>a.distance-b.distance).slice(0,5);
      window.__no355SelectionPointer.push({
        ctrlKey:e.ctrlKey, client:{x:e.clientX,y:e.clientY},
        button:e.button, buttons:e.buttons, target:e.target?.tagName || null,
        rect:{x:rect.left,y:rect.top,width:rect.width,height:rect.height},
        logical:{x:(e.clientX-rect.left)*canvas.width/rect.width,y:(e.clientY-rect.top)*canvas.height/rect.height},
        before:api.getState(),
        actual:api.getPointerHitForTest(e),
        local:p, nearest
      });
    }, true);
  });
  await page.keyboard.down('Control');
  try {
    await page.mouse.click(selectionClick.x,selectionClick.y);
  } finally {
    await page.keyboard.up('Control');
  }
  const selectionAfterPolylineStart = await page.evaluate(() => ({
    selected: window.__generalBattleTest.getSelected(),
    aActive: document.querySelector('[data-unit="A"]').classList.contains('active'),
    bActive: document.querySelector('[data-unit="B"]').classList.contains('active'),
    draft: window.__generalBattleTest.getRoutePolylineDraftInfo(),
    routeDraft: window.__generalBattleTest.getRouteDraftInfo(),
    status: document.querySelector('#status')?.textContent || '',
    formationMode: window.__generalBattleTest.getState()?.formationMode ?? null,
    pointer: window.__no355SelectionPointer
  }));
  assert.equal(selectionAfterPolylineStart.selected,'A','Ctrl-click should select the unit owning the clicked slot; observed='+JSON.stringify(selectionAfterPolylineStart)+'; click='+JSON.stringify({point:selectionClick,canvas:selectionCanvas,slot:selectionSlotA}));
  assert.equal(selectionAfterPolylineStart.aActive,true,'Ctrl-click owner must be highlighted as selected');
  assert.equal(selectionAfterPolylineStart.bActive,false,'previous unit highlight must be cleared');
  assert.equal(selectionAfterPolylineStart.draft.unitId,'A');
  await page.locator('[data-unit="B"]').click();
  assert.equal(await page.evaluate(() => window.__generalBattleTest.getRoutePolylineDraftInfo()),null,'switching away from the draft owner must clear the unfinished polyline');
  await page.locator('[data-unit="A"]').click();
  record('Ctrl movement polyline owner selection synchronizes active unit highlight', async()=>{});

  // Movement Ctrl polyline: start from a real friendly slot, finish with Enter.
  await page.evaluate(() => window.__generalBattleTest.setFormationMode('move'));
  await click('reset');
  const routeCanvas = await page.locator('canvas').boundingBox();
  const routeSlotA = await page.evaluate(() => window.__generalBattleTest.getSoldierSlotsByUnitId('A')[0]);
  const routeStart = await slotScreenPoint(routeCanvas, routeSlotA);
  // Reattach diagnostics after reset and capture at document level so the
  // trace also reveals clicks intercepted by an overlay or a replaced canvas.
  await page.evaluate(() => {
    window.__no355MovementPointer = [];
    document.addEventListener('pointerdown', e => {
      const canvas = document.querySelector('canvas');
      const rect = canvas?.getBoundingClientRect();
      window.__no355MovementPointer.push({
        ctrlKey:e.ctrlKey,
        target:e.target?.tagName || null,
        targetId:e.target?.id || null,
        client:{x:e.clientX,y:e.clientY},
        canvasRect:rect ? {x:rect.left,y:rect.top,width:rect.width,height:rect.height} : null,
        canvasIsTarget:e.target===canvas
      });
    }, true);
  });
  // Keep Control explicitly held across the pointer event. The modifier
  // option on mouse.click was not reflected in this post-reset pointerdown.
  await page.keyboard.down('Control');
  await page.mouse.click(routeStart.x,routeStart.y);
  await page.keyboard.up('Control');
  const routePolylineStartState = await page.evaluate(() => ({
    draft:window.__generalBattleTest.getRoutePolylineDraftInfo(),
    selected:window.__generalBattleTest.getSelected(),
    state:window.__generalBattleTest.getState(),
    movementPointer:window.__no355MovementPointer,
    selectionPointer:window.__no355SelectionPointer,
    hit:window.__no355SelectionPointer?.at(-1)?.actual || null,
    status:document.querySelector('#status')?.textContent || ''
  }));
  assert.equal(routePolylineStartState.draft?.unitId,'A',
    'Ctrl movement polyline should start on A slot; observed='+JSON.stringify({
      routeCanvas,routeSlotA,routeStart,routePolylineStartState
    }));
  await page.keyboard.down('Control');
  await page.mouse.click(routeStart.x+110,routeStart.y+65);
  await page.keyboard.up('Control');
  await page.keyboard.press('Enter');
  assert.equal((await state()).hasRouteDraft,true,'Enter should finish movement Ctrl polyline into route preview');
  assert.ok((await page.evaluate(() => window.__generalBattleTest.getRouteDraftInfo())).points.length >= 1);
  await click('stampSquare');
  assert.equal((await state()).formationMode,'move','formation stamp must not switch mode during route draft');
  await assertPreview(false);
  assert.equal((await state()).hasRouteDraft,true,'formation edit attempt must preserve route draft');
  await click('cancelRouteDraft');
  assert.equal((await state()).hasRouteDraft,false);
  record('movement Ctrl polyline, Enter finish, formation-edit exclusion, cancel', async()=>{});

  // A unit switch while a movement polyline is unfinished must discard its owner-bound draft.
  const routeSlotA2 = await page.evaluate(() => window.__generalBattleTest.getSoldierSlotsByUnitId('A')[0]);
  const routeStart2 = await slotScreenPoint(routeCanvas, routeSlotA2);
  await page.keyboard.down('Control');
  try {
    await page.mouse.click(routeStart2.x,routeStart2.y);
  } finally {
    await page.keyboard.up('Control');
  }
  assert.ok(await page.evaluate(() => window.__generalBattleTest.getRoutePolylineDraftInfo()),
    'Ctrl-click should start an owner-bound movement polyline before switching units');
  await page.locator('[data-unit="B"]').click();
  assert.equal(await page.evaluate(() => window.__generalBattleTest.getRoutePolylineDraftInfo()),null,'unit switch should discard movement polyline draft');
  record('unit switch clears unfinished movement polyline', async()=>{});

  // Shift-drag from a real soldier creates a movement route draft.
  await page.locator('[data-unit="A"]').click();
  const routeSlotA3 = await page.evaluate(() => window.__generalBattleTest.getSoldierSlotsByUnitId('A')[0]);
  const shiftRouteStart = await slotScreenPoint(routeCanvas, routeSlotA3);
  await page.keyboard.down('Shift');
  try {
    await page.mouse.move(shiftRouteStart.x,shiftRouteStart.y);
    await page.mouse.down();
    await page.mouse.move(shiftRouteStart.x+130,shiftRouteStart.y+40,{steps:8});
    await page.mouse.up();
  } finally {
    await page.keyboard.up('Shift');
  }
  assert.equal((await state()).hasRouteDraft,true,'Shift-drag should create movement route preview');
  assert.ok((await page.evaluate(() => window.__generalBattleTest.getRouteDraftInfo())).points.length >= 1);
  await click('cancelRouteDraft');
  record('movement Shift-drag creates cancellable route preview', async()=>{});


  // Reservation vs. formation commit, then stale Worker response isolation.
  await click('reset');
  await page.evaluate(() => {
    const workers=[];
    window.__fakeMoveWorkers=workers;
    window.__FakeMoveWorkerClass=class {
      constructor(url){this.url=url;this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
      fail(){this.onerror?.()}
    };
    window.Worker=window.__FakeMoveWorkerClass;
  });
  const baselineA = await unitA();
  const linesA = await page.evaluate(() => window.__generalBattleTest.getFormationLines('A'));
  await page.evaluate(lines => window.__generalBattleTest.previewFormationLines(lines), linesA);
  await assertPreview(true);
  const moveCanvas = await page.locator('canvas').boundingBox();
  const moveSlot = await page.evaluate(() => window.__generalBattleTest.getSoldierSlotsByUnitId('A')[0]);
  const moveStart = await slotScreenPoint(moveCanvas, moveSlot);
  await page.keyboard.down('Shift');
  try {
    await page.mouse.move(moveStart.x,moveStart.y);
    await page.mouse.down();
    await page.mouse.move(moveStart.x+145,moveStart.y+35,{steps:8});
    await page.mouse.up();
  } finally { await page.keyboard.up('Shift'); }
  assert.equal((await state()).hasRouteDraft,true);
  await click('commitRoute');
  assert.equal((await state()).movementPending,true,'route reservation should be pending');
  const pendingBeforeConfirm = await page.evaluate(() => window.__generalBattleTest.getGlobalMovePending());
  assert.ok(pendingBeforeConfirm?.taskId);
  await page.evaluate(() => window.__generalBattleTest.confirmFormationPreview());
  assert.equal((await state()).hasFormationPreview,true,'formation preview must remain uncommitted while movement is pending');
  assert.equal((await unitA()).formationLineCount,baselineA.formationLineCount,'formation data must not change during pending reservation');
  await page.evaluate(() => {
    const w=window.__fakeMoveWorkers.at(-1), id=w.message.taskId;
    w.reply({taskId:id,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
  });
  assert.equal((await state()).movementPending,false,'successful reservation should clear pending');
  assert.equal((await state()).hasRouteDraft,false,'successful reservation should commit the route draft');
  assert.equal((await state()).globalMovement.status,'scheduled');
  await assertPreview(true);
  record('formation commit blocked during movement reservation; preview preserved', async()=>{});

  // Start two subsequent reservations. A late response from the terminated
  // older worker must not clear or overwrite the newer pending task.
  await page.evaluate(() => {
    window.__generalBattleTest.requestGlobalMoveSchedule(null,false);
    window.__generalBattleTest.requestGlobalMoveSchedule(null,false);
  });
  const workerPair = await page.evaluate(() => window.__fakeMoveWorkers.slice(-2).map(w=>({message:w.message,terminated:w.terminated})));
  assert.equal(workerPair[0].terminated,true,'superseded worker should be terminated');
  assert.equal(workerPair[1].terminated,false);
  const latestPending = await page.evaluate(() => window.__generalBattleTest.getGlobalMovePending());
  await page.evaluate(() => {
    const old=window.__fakeMoveWorkers.at(-2), id=old.message.taskId;
    old.reply({taskId:id,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
  });
  assert.equal((await page.evaluate(() => window.__generalBattleTest.getGlobalMovePending())).taskId,latestPending.taskId,'stale response must not clear newer pending task');
  await page.evaluate(() => {
    const w=window.__fakeMoveWorkers.at(-1), id=w.message.taskId;
    w.reply({taskId:id,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
  });
  assert.equal((await state()).movementPending,false);
  record('stale movement Worker response cannot overwrite newer reservation', async()=>{});

  // A failed new draft reservation must not erase an already valid schedule.
  const failureCanvas = await page.locator('canvas').boundingBox();
  const failureSlot = await page.evaluate(() => window.__generalBattleTest.getSoldierSlotsByUnitId('A')[0]);
  const failureStart = await slotScreenPoint(failureCanvas, failureSlot);
  await page.keyboard.down('Shift');
  try {
    await page.mouse.move(failureStart.x,failureStart.y);
    await page.mouse.down();
    await page.mouse.move(failureStart.x+115,failureStart.y+70,{steps:8});
    await page.mouse.up();
  } finally { await page.keyboard.up('Shift'); }
  assert.equal((await state()).hasRouteDraft,true);
  const validScheduleBeforeFailure = await page.evaluate(() => window.__generalBattleTest.getGlobalMoveSchedule());
  await click('commitRoute');
  const failedDraftWorker = await page.evaluate(() => {
    const w=window.__fakeMoveWorkers.at(-1);
    w.reply({taskId:w.message.taskId,ok:false,reason:'no-safe-order',conflict:{unitA:'A',unitB:'B',distance:3,time:4}});
    return {pending:window.__generalBattleTest.getGlobalMovePending(),schedule:window.__generalBattleTest.getGlobalMoveSchedule()};
  });
  assert.equal(failedDraftWorker.pending,null,'failed draft reservation should leave pending state');
  assert.equal(failedDraftWorker.schedule.active,true,'failed candidate must preserve valid prior schedule');
  assert.equal(failedDraftWorker.schedule.status,'candidate-blocked');
  assert.deepEqual(failedDraftWorker.schedule.routeIds,validScheduleBeforeFailure.routeIds);
  assert.equal((await state()).hasRouteDraft,true,'failed candidate draft should remain editable');
  record('failed draft reservation preserves prior valid schedule', async()=>{});

  // Worker errors on a candidate draft likewise preserve the prior schedule.
  const scheduleBeforeCandidateError = await page.evaluate(() => ({
    schedule:window.__generalBattleTest.getGlobalMoveSchedule(),
    route:window.__generalBattleTest.getRoutes().find(r=>r.id==='A').route
  }));
  await click('commitRoute');
  const erroredDraftWorker = await page.evaluate(() => {
    const w=window.__fakeMoveWorkers.at(-1);
    w.fail();
    return {
      pending:window.__generalBattleTest.getGlobalMovePending(),
      schedule:window.__generalBattleTest.getGlobalMoveSchedule(),
      route:window.__generalBattleTest.getRoutes().find(r=>r.id==='A').route
    };
  });
  assert.equal(erroredDraftWorker.pending,null);
  assert.equal(erroredDraftWorker.schedule.active,true,'candidate Worker error should not destroy prior schedule');
  assert.equal(erroredDraftWorker.schedule.status,'candidate-blocked');
  assert.equal(erroredDraftWorker.schedule.lastError,'worker-error');
  assert.equal(erroredDraftWorker.route.globalStartAt,scheduleBeforeCandidateError.route.globalStartAt,'candidate Worker error must preserve the previous route start');
  assert.equal((await state()).hasRouteDraft,true,'candidate draft should remain available after Worker error');
  record('candidate Worker error preserves prior schedule and editable draft', async()=>{});
  await click('cancelRouteDraft');
  const afterCandidateCancel = await page.evaluate(() => {
    const w=window.__fakeMoveWorkers.at(-1);
    if(w&&!w.terminated)w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
    return window.__generalBattleTest.getGlobalMovePending();
  });
  assert.equal(afterCandidateCancel,null,'cancelling failed candidate should re-reserve the prior route without leaving pending');

  // A stale onerror from a superseded worker must not clear the newer task.
  await page.evaluate(() => {
    window.__generalBattleTest.requestGlobalMoveSchedule(null,false);
    window.__generalBattleTest.requestGlobalMoveSchedule(null,false);
  });
  const errorPair = await page.evaluate(() => window.__fakeMoveWorkers.slice(-2).map(w=>({message:w.message,terminated:w.terminated})));
  assert.equal(errorPair[0].terminated,true);
  assert.equal(errorPair[1].terminated,false);
  await page.evaluate(() => window.__fakeMoveWorkers.at(-2).fail());
  assert.ok(await page.evaluate(() => window.__generalBattleTest.getGlobalMovePending()),'stale onerror must not clear latest pending');
  await page.evaluate(() => {
    const w=window.__fakeMoveWorkers.at(-1);
    w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
  });
  assert.equal((await state()).movementPending,false);
  record('stale Worker onerror cannot clear newer reservation', async()=>{});

  // Route replacement while a reservation is pending: the canvas remains
  // editable, committing supersedes the old Worker, and late success/error
  // from that Worker cannot alter the new route reservation.
  const existingRoute = await page.evaluate(() => window.__generalBattleTest.getRoutes().find(r=>r.id==='A').route);
  assert.ok(existingRoute && existingRoute.points.length);
  await page.evaluate(() => window.__generalBattleTest.requestGlobalMoveSchedule(null,false));
  const supersededRouteTaskId = await page.evaluate(() => window.__fakeMoveWorkers.at(-1).message.taskId);
  await page.evaluate(() => window.__generalBattleTest.setUnit('A',{routeCompletedAt:999}));
  const routeMid = {
    x: (existingRoute.pivot.x + existingRoute.points[0].x) / 2,
    y: (existingRoute.pivot.y + existingRoute.points[0].y) / 2
  };
  const routeBox = await page.locator('canvas').boundingBox();
  const routeCanvasSize = await page.locator('canvas').evaluate(el => ({width:el.width,height:el.height}));
  const routeMidScreen = {x:routeBox.x+routeMid.x*routeBox.width/routeCanvasSize.width,y:routeBox.y+routeMid.y*routeBox.height/routeCanvasSize.height};
  await page.mouse.move(routeMidScreen.x,routeMidScreen.y);
  await page.mouse.down();
  await page.mouse.move(routeMidScreen.x+35,routeMidScreen.y+45,{steps:5});
  await page.mouse.up();
  assert.equal((await state()).hasRouteDraft,true,'route edit should produce a draft while reservation is pending');
  assert.equal((await state()).routeDraftSharesCommittedPivot,false,'edited route draft must own an independent pivot so resize cannot scale the committed pivot twice');
  assert.equal((await state()).movementPending,true,'editing alone must not silently replace the pending reservation');
  assert.equal((await unitA()).routeCompletedAt,999,'an uncommitted edit must not clear the old marker');
  await click('commitRoute');
  const replacementPending = await page.evaluate(() => window.__generalBattleTest.getGlobalMovePending());
  assert.ok(replacementPending && replacementPending.taskId);
  assert.notEqual(replacementPending.taskId, supersededRouteTaskId);
  const supersededRouteWorkerTerminated = await page.evaluate(taskId => window.__fakeMoveWorkers.find(w=>w.message.taskId===taskId)?.terminated, supersededRouteTaskId);
  assert.equal(supersededRouteWorkerTerminated,true,'committing edited route must terminate old Worker');
  assert.equal((await state()).hasRouteDraft,true,'draft remains visible until the replacement Worker accepts it');
  assert.equal((await unitA()).routeCompletedAt,null,'committing a replacement route must clear the old arrival marker immediately');
  await page.evaluate(() => {
    const old=window.__fakeMoveWorkers.at(-2),id=old.message.taskId;
    old.reply({taskId:id,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
    old.fail();
  });
  assert.equal((await page.evaluate(() => window.__generalBattleTest.getGlobalMovePending())).taskId,replacementPending.taskId,'late old success/error must not clear replacement pending');
  assert.equal((await page.evaluate(() => window.__generalBattleTest.getRoutes().find(r=>r.id==='A').route.points[0].x)),existingRoute.points[0].x,'old Worker must not apply its route');
  await page.evaluate(() => {
    const w=window.__fakeMoveWorkers.at(-1);
    w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
  });
  assert.equal((await state()).movementPending,false);
  assert.equal((await state()).globalMovement.status,'scheduled');
  const editedRoute = await page.evaluate(() => window.__generalBattleTest.getRoutes().find(r=>r.id==='A').route);
  assert.notEqual(editedRoute.points[0].x,existingRoute.points[0].x,'latest Worker should commit edited route');
  record('route edit committed during pending reservation supersedes stale Worker success/error', async()=>{});

  // Cancelling a route-edit draft while the previous reservation is pending
  // must retain the old route and re-reserve it rather than committing draft.
  const stableRoute = await page.evaluate(() => window.__generalBattleTest.getRoutes().find(r=>r.id==='A').route);
  await page.evaluate(() => window.__generalBattleTest.requestGlobalMoveSchedule(null,false));
  const pendingBeforeCancel = await page.evaluate(() => window.__generalBattleTest.getGlobalMovePending());
  const cancelMid = {
    x:(stableRoute.pivot.x+stableRoute.points[0].x)/2,
    y:(stableRoute.pivot.y+stableRoute.points[0].y)/2
  };
  const cancelMidScreen = {x:routeBox.x+cancelMid.x*routeBox.width/routeCanvasSize.width,y:routeBox.y+cancelMid.y*routeBox.height/routeCanvasSize.height};
  await page.mouse.move(cancelMidScreen.x,cancelMidScreen.y);
  await page.mouse.down();
  await page.mouse.move(cancelMidScreen.x-30,cancelMidScreen.y+38,{steps:5});
  await page.mouse.up();
  assert.equal((await state()).hasRouteDraft,true);
  await click('cancelRouteDraft');
  const afterEditCancel = await page.evaluate(() => ({
    route:window.__generalBattleTest.getRoutes().find(r=>r.id==='A').route,
    pending:window.__generalBattleTest.getGlobalMovePending(),
    workers:window.__fakeMoveWorkers.slice(-2).map(w=>({terminated:w.terminated,message:w.message}))
  }));
  assert.deepEqual(afterEditCancel.route.points,stableRoute.points,'cancelling edit must preserve the committed route');
  assert.equal(afterEditCancel.pending,null,'cancelling edit should cancel the transient pending reservation');
  assert.equal((await state()).movementPending,false,'cancelled edit must leave no Worker reservation pending');
  assert.equal((await state()).globalMovement.status,'scheduled','the previously committed route schedule should remain active');
  assert.equal(afterEditCancel.workers[0].terminated,true,'cancel should terminate pending reservation based on old route');
  assert.deepEqual(afterEditCancel.route.points,stableRoute.points,'the active schedule must still reference the preserved route');
  record('cancelling route edit preserves prior route and re-reserves it', async()=>{});

  // pointercancel during a route edit must discard only the transient edit.
  // The committed route and its in-flight reservation remain authoritative.
  const routeBeforePointerCancel = await page.evaluate(() => window.__generalBattleTest.getRoutes().find(r=>r.id==='A').route);
  await page.evaluate(() => window.__generalBattleTest.requestGlobalMoveSchedule(null,false));
  const pointerCancelPending = await page.evaluate(() => window.__generalBattleTest.getGlobalMovePending());
  const pointerCancelWorker = await page.evaluate(() => window.__fakeMoveWorkers.at(-1));
  const pointerCancelMid = {
    x:(routeBeforePointerCancel.pivot.x+routeBeforePointerCancel.points[0].x)/2,
    y:(routeBeforePointerCancel.pivot.y+routeBeforePointerCancel.points[0].y)/2
  };
  const pointerCancelMidScreen = {x:routeBox.x+pointerCancelMid.x*routeBox.width/routeCanvasSize.width,y:routeBox.y+pointerCancelMid.y*routeBox.height/routeCanvasSize.height};
  await page.mouse.move(pointerCancelMidScreen.x,pointerCancelMidScreen.y);
  await page.mouse.down();
  await page.mouse.move(pointerCancelMidScreen.x+28,pointerCancelMidScreen.y-34,{steps:4});
  assert.equal((await state()).hasRouteEdit,true);
  await page.locator('canvas').evaluate(canvas => canvas.dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,bubbles:true})));
  await page.mouse.up();
  const afterPointerCancel = await page.evaluate(() => ({
    route:window.__generalBattleTest.getRoutes().find(r=>r.id==='A').route,
    pending:window.__generalBattleTest.getGlobalMovePending(),
    state:window.__generalBattleTest.getState()
  }));
  assert.equal(afterPointerCancel.state.hasRouteEdit,false);
  assert.equal(afterPointerCancel.state.hasRouteDraft,false);
  assert.deepEqual(afterPointerCancel.route.points,routeBeforePointerCancel.points,'pointercancel must not mutate committed route');
  assert.equal(afterPointerCancel.pending.taskId,pointerCancelPending.taskId,'pointercancel must retain the existing reservation');
  assert.equal(pointerCancelWorker.terminated,false,'pointercancel must not terminate the valid Worker');
  await page.evaluate(() => {
    const w=window.__fakeMoveWorkers.at(-1);
    w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
  });
  record('pointercancel discards route edit and preserves pending reservation', async()=>{});

  // Switching selected units with an uncommitted route draft must discard
  // that draft, cancel its Worker, and replan only from committed routes.
  const routeBeforeUnitSwitch = await page.evaluate(() => window.__generalBattleTest.getRoutes().find(r=>r.id==='A').route);
  await page.evaluate(() => window.__generalBattleTest.requestGlobalMoveSchedule(null,false));
  const unitSwitchOldWorkerTaskId = await page.evaluate(() => window.__fakeMoveWorkers.at(-1).message.taskId);
  const unitSwitchMid = {
    x:(routeBeforeUnitSwitch.pivot.x+routeBeforeUnitSwitch.points[0].x)/2,
    y:(routeBeforeUnitSwitch.pivot.y+routeBeforeUnitSwitch.points[0].y)/2
  };
  const unitSwitchMidScreen = {
    x:routeBox.x+unitSwitchMid.x*routeBox.width/routeCanvasSize.width,
    y:routeBox.y+unitSwitchMid.y*routeBox.height/routeCanvasSize.height
  };
  await page.mouse.move(unitSwitchMidScreen.x,unitSwitchMidScreen.y);
  await page.mouse.down();
  await page.mouse.move(unitSwitchMidScreen.x-26,unitSwitchMidScreen.y-31,{steps:4});
  await page.mouse.up();
  assert.equal((await state()).hasRouteDraft,true);
  assert.equal((await page.evaluate(() => window.__generalBattleTest.getRouteDraftInfo())).unitId,'A');
  await page.locator('[data-unit="B"]').click();
  const afterUnitSwitch = await page.evaluate(() => ({
    selected:window.__generalBattleTest.getSelected(),
    route:window.__generalBattleTest.getRoutes().find(r=>r.id==='A').route,
    draft:window.__generalBattleTest.getRouteDraftInfo(),
    pending:window.__generalBattleTest.getGlobalMovePending(),
    state:window.__generalBattleTest.getState()
  }));
  assert.equal(afterUnitSwitch.selected,'B');
  assert.equal(afterUnitSwitch.draft,null,'unit switch must discard draft owned by prior unit');
  assert.deepEqual(afterUnitSwitch.route.points,routeBeforeUnitSwitch.points,'unit switch must preserve prior committed route');
  assert.equal(afterUnitSwitch.pending,null,'unit switch should cancel the transient reservation for the discarded draft');
  assert.equal(afterUnitSwitch.state.globalMovement.status,'scheduled','the previously committed route schedule should remain active');
  const unitSwitchOldWorkerTerminated = await page.evaluate(taskId => window.__fakeMoveWorkers.find(w=>w.message.taskId===taskId)?.terminated, unitSwitchOldWorkerTaskId);
  assert.equal(unitSwitchOldWorkerTerminated,true,'unit switch must invalidate old pending Worker');
  assert.equal((await state()).movementPending,false,'discarding the draft must leave no transient Worker pending');
  record('unit switch discards prior unit draft and replans committed route only', async()=>{});

  // forceInvalidate is used after troop/general parameter changes: unlike a
  // normal candidate draft, a failed replacement must stop the old schedule.
  await page.evaluate(() => window.__generalBattleTest.requestGlobalMoveSchedule(null,false,true));
  const forcedFailure = await page.evaluate(() => {
    const w=window.__fakeMoveWorkers.at(-1);
    w.reply({taskId:w.message.taskId,ok:false,reason:'no-safe-order',conflict:{unitA:'A',unitB:'B',distance:2,time:3}});
    return {pending:window.__generalBattleTest.getGlobalMovePending(),schedule:window.__generalBattleTest.getGlobalMoveSchedule()};
  });
  assert.equal(forcedFailure.pending,null);
  assert.equal(forcedFailure.schedule.active,false,'forceInvalidate failure must stop old schedule');
  assert.equal(forcedFailure.schedule.status,'blocked');
  record('forceInvalidate no-safe-order stops previous schedule', async()=>{});

  // A forced replacement that errors must also invalidate the old schedule.
  await page.evaluate(() => window.__generalBattleTest.requestGlobalMoveSchedule(null,false,true));
  const forcedError = await page.evaluate(() => {
    window.__fakeMoveWorkers.at(-1).fail();
    return {pending:window.__generalBattleTest.getGlobalMovePending(),schedule:window.__generalBattleTest.getGlobalMoveSchedule()};
  });
  assert.equal(forcedError.pending,null);
  assert.equal(forcedError.schedule.active,false,'forceInvalidate Worker error must stop old schedule');
  assert.equal(forcedError.schedule.reason,'worker-error');
  record('forceInvalidate Worker error stops previous schedule', async()=>{});

  // Worker construction failure follows the same forced-invalidation safety
  // contract and must not leave a phantom pending reservation.
  const unavailable = await page.evaluate(() => {
    window.Worker=class {constructor(){throw new Error('simulated worker unavailable')}};
    window.__generalBattleTest.requestGlobalMoveSchedule(null,false,true);
    const result={pending:window.__generalBattleTest.getGlobalMovePending(),schedule:window.__generalBattleTest.getGlobalMoveSchedule()};
    window.Worker=window.__FakeMoveWorkerClass;
    return result;
  });
  assert.equal(unavailable.pending,null);
  assert.equal(unavailable.schedule.active,false);
  assert.equal(unavailable.schedule.reason,'worker-unavailable');
  record('forceInvalidate Worker construction failure stops previous schedule', async()=>{});
  // No formation preview is active here; the cancel control is intentionally disabled.

  // If an in-flight draft reservation is superseded by a reschedule with
  // no committed routes, the old pending state must be cleared and the
  // editable draft controls restored.
  await click('reset');
  const emptyCanvas = await page.locator('canvas').boundingBox();
  const emptySlot = await page.evaluate(() => window.__generalBattleTest.getSoldierSlotsByUnitId('A')[0]);
  const emptyStart = await slotScreenPoint(emptyCanvas, emptySlot);
  await page.keyboard.down('Shift');
  try {
    await page.mouse.move(emptyStart.x,emptyStart.y);
    await page.mouse.down();
    await page.mouse.move(emptyStart.x+135,emptyStart.y+42,{steps:8});
    await page.mouse.up();
  } finally { await page.keyboard.up('Shift'); }
  assert.equal((await state()).hasRouteDraft,true);
  await click('commitRoute');
  assert.equal((await state()).movementPending,true);
  await page.evaluate(() => window.__generalBattleTest.requestGlobalMoveSchedule(null,false));
  assert.equal((await state()).movementPending,false,'empty reschedule must clear superseded pending task');
  assert.equal((await state()).hasRouteDraft,true,'uncommitted route draft must be preserved');
  assert.equal(await page.locator('#commitRoute').isDisabled(),false,'commit button should be restored');
  assert.equal(await page.locator('#cancelRouteDraft').isDisabled(),false,'cancel button should be restored');
  await click('cancelRouteDraft');
  record('empty reschedule clears stale pending state and restores draft controls', async()=>{});

  // Cancelling a pending draft must invalidate its Worker and restore the
  // prior running state when the reservation had paused an active match.
  await click('reset');
  const cancelCanvas = await page.locator('canvas').boundingBox();
  const cancelSlot = await page.evaluate(() => window.__generalBattleTest.getSoldierSlotsByUnitId('A')[0]);
  const cancelStart = await slotScreenPoint(cancelCanvas, cancelSlot);
  await page.keyboard.down('Shift');
  try {
    await page.mouse.move(cancelStart.x,cancelStart.y);
    await page.mouse.down();
    await page.mouse.move(cancelStart.x+125,cancelStart.y+48,{steps:8});
    await page.mouse.up();
  } finally { await page.keyboard.up('Shift'); }
  await page.evaluate(() => window.__generalBattleTest.setRunning(true));
  await click('commitRoute');
  assert.equal((await state()).movementPending,true);
  assert.equal((await state()).running,false,'reservation should pause a running match');
  await click('cancelRouteDraft');
  assert.equal((await state()).movementPending,false);
  assert.equal((await state()).hasRouteDraft,false);
  assert.equal((await state()).running,true,'cancelling pending draft should restore prior running state');
  record('cancel pending route draft restores prior running state', async()=>{});
  await page.evaluate(() => window.__generalBattleTest.setRunning(false));

  // No.363: every re-reservation must rebuild Worker input from the latest
  // controls/unit state; new results replace old schedule timing.
  await click('reset');
  await page.evaluate(() => {
    const workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){this.url=url;this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
      fail(){this.onerror?.()}
    };
    const api=window.__generalBattleTest;
    const a=api.getState().units.find(u=>u.id==='A');
    api.setUnit('A',{route:{pivot:{x:a.x,y:a.y},anchor:{x:0,y:-32},points:[{x:a.x+140,y:a.y+55}],index:0,finalAngle:0,settling:false}});
    api.requestGlobalMoveSchedule(null,false);
  });
  const firstPayload = await page.evaluate(() => window.__fakeMoveWorkers.at(-1).message);
  assert.equal(firstPayload.units[0].moveSpeed,70);
  assert.equal(firstPayload.units[0].turnSpeed,1.25);
  assert.equal(firstPayload.units[0].moveMod,1);
  assert.equal(firstPayload.units[0].turnMod,1);
  await page.evaluate(() => {
    const w=window.__fakeMoveWorkers.at(-1),id=w.message.taskId;
    w.reply({taskId:id,ok:true,order:[0,1,2],delays:[2,3,4],durations:[8,9,10],end:14,minGap:31});
    window.__generalBattleTest.requestGlobalMoveSchedule(null,false);
  });
  const oldSchedule = await page.evaluate(() => window.__generalBattleTest.getGlobalMoveSchedule());
  assert.deepEqual(oldSchedule.delays,[2,3,4]);
  assert.deepEqual(oldSchedule.durations,[8,9,10]);
  await page.evaluate(() => {const el=document.querySelector('#moveSpeed');el.value='95';el.dispatchEvent(new Event('change',{bubbles:true}));});
  const afterMoveSpeed = await page.evaluate(() => window.__fakeMoveWorkers.at(-1).message);
  assert.equal(afterMoveSpeed.units[0].moveSpeed,95);
  assert.equal(afterMoveSpeed.units[0].turnSpeed,1.25);
  await page.evaluate(() => {const el=document.querySelector('#turnSpeed');el.value='0.75';el.dispatchEvent(new Event('change',{bubbles:true}));});
  const afterTurnSpeed = await page.evaluate(() => window.__fakeMoveWorkers.at(-1).message);
  assert.equal(afterTurnSpeed.units[0].moveSpeed,95);
  assert.equal(afterTurnSpeed.units[0].turnSpeed,0.75);
  await page.evaluate(() => {const el=document.querySelector('#troopType');el.value='lightCavalry';el.dispatchEvent(new Event('change',{bubbles:true}));});
  const afterTroop = await page.evaluate(() => window.__fakeMoveWorkers.at(-1).message);
  assert.ok(Math.abs(afterTroop.units[0].moveMod-1.35)<1e-9);
  assert.ok(Math.abs(afterTroop.units[0].turnMod-1.12)<1e-9);
  await page.evaluate(() => {const el=document.querySelector('#playerGeneral');el.value='defensive';el.dispatchEvent(new Event('change',{bubbles:true}));});
  const finalWorkerState = await page.evaluate(() => {
    const workers=window.__fakeMoveWorkers,latest=workers.at(-1);
    return {message:latest.message,terminated:workers.slice(0,-1).map(w=>w.terminated),taskIds:workers.map(w=>w.message.taskId)};
  });
  assert.equal(finalWorkerState.message.units[0].moveSpeed,95);
  assert.equal(finalWorkerState.message.units[0].turnSpeed,0.75);
  assert.ok(Math.abs(finalWorkerState.message.units[0].moveMod-1.215)<1e-9);
  assert.ok(Math.abs(finalWorkerState.message.units[0].turnMod-1.008)<1e-9);
  assert.ok(finalWorkerState.terminated.every(Boolean));
  assert.equal(new Set(finalWorkerState.taskIds).size,finalWorkerState.taskIds.length);
  assert.equal('delays' in finalWorkerState.message,false);
  assert.equal('durations' in finalWorkerState.message,false);
  await page.evaluate(() => {
    const w=window.__fakeMoveWorkers.at(-1),id=w.message.taskId;
    w.reply({taskId:id,ok:true,order:[2,0,1],delays:[4,5,6],durations:[11,12,13],end:19,minGap:37});
  });
  const replacementSchedule = await page.evaluate(() => ({pending:window.__generalBattleTest.getGlobalMovePending(),schedule:window.__generalBattleTest.getGlobalMoveSchedule()}));
  assert.equal(replacementSchedule.pending,null);
  assert.deepEqual(replacementSchedule.schedule.delays,[4,5,6]);
  assert.deepEqual(replacementSchedule.schedule.durations,[11,12,13]);
  assert.equal(replacementSchedule.schedule.end,19);
  assert.deepEqual(replacementSchedule.schedule.order,[2,0,1]);
  assert.equal(replacementSchedule.schedule.minGap,37);
  record('consecutive speed, turn, troop and general changes rebuild Worker input and replace old timing', async()=>{});

  // No.364: compare real Worker trajectory duration with live moveBlue execution.
  await page.evaluate(() => {
    window.Worker=window.__NativeMoveWorker;
    const api=window.__generalBattleTest;
    api.reset();
    const a=api.getUnitRefForTest('A');
    // This case measures one unit's live route duration, not deployment
    // congestion. Move the two stationary formations clear of the route.
    for(const [id,x,y] of [['B',900,500],['C',1100,500]]){
      const u=api.getUnitRefForTest(id),dx=x-u.x,dy=y-u.y;
      api.setUnit(id,{x,y,formationSlots:u.formationSlots.map(s=>({...s,x:s.x+dx,y:s.y+dy}))});
    }
    api.setUnit('A',{route:{
      pivot:{x:a.x,y:a.y-32},anchor:{x:0,y:-32},
      points:[{x:a.x+150,y:a.y-92}],index:0,finalAngle:Math.atan2(-60,150)-Math.atan2(-32,0),settling:false
    }});
    api.requestGlobalMoveSchedule(null,false);
  });
  await page.waitForFunction(() => !window.__generalBattleTest.getGlobalMovePending(),null,{timeout:10000});
  const planned = await page.evaluate(() => {
    const s=window.__generalBattleTest.getGlobalMoveSchedule();
    return {schedule:s,elapsed:window.__generalBattleTest.getState().elapsed,route:window.__generalBattleTest.getRoutes().find(u=>u.id==='A').route};
  });
  assert.equal(planned.schedule.status,'scheduled');
  assert.ok(planned.schedule.active);
  assert.ok(planned.schedule.durations[0]>0);
  const moveDelay=planned.schedule.delays[0];
  const plannedDuration=planned.schedule.durations[0];
  await page.evaluate(() => window.__generalBattleTest.setRunning(true));
  let live=null,completedElapsed=null;
  for(let i=0;i<2400;i++){
    await page.evaluate(() => window.__generalBattleTest.step(1/60));
    live=await page.evaluate(() => {
      const api=window.__generalBattleTest;
      const state=api.getState();
      return {elapsed:state.elapsed,route:api.getRoutes().find(u=>u.id==='A').route,schedule:api.getGlobalMoveSchedule(),unit:state.units.find(u=>u.id==='A')};
    });
    if(!live.route){completedElapsed=live.elapsed;break;}
  }
  assert.equal(live.route,null,'production moveBlue should finish the route');
  // routeCompletedAt records the movement's actual arrival tick. The route
  // object is cleared by the following schedule/state reconciliation, so the
  // first observed null route can lag arrival by one or more fixed ticks.
  const routeCompletedAt=live.unit.routeCompletedAt;
  assert.ok(Number.isFinite(routeCompletedAt),
    'live moveBlue should record the route arrival tick: '+JSON.stringify({completedElapsed,unit:live.unit,schedule:live.schedule}));
  const actualDuration=routeCompletedAt-planned.schedule.startElapsed-moveDelay;
  assert.ok(Math.abs(actualDuration-plannedDuration)<=1/60+1e-6,
    'live route arrival should match Worker prediction within one fixed tick: '+JSON.stringify({actualDuration,plannedDuration,difference:actualDuration-plannedDuration,startElapsed:planned.schedule.startElapsed,moveDelay,routeCompletedAt,routeRemovalObservedAt:completedElapsed,routeAtCompletion:live.route,unit:live.unit}));
  await page.evaluate(() => window.__generalBattleTest.step(1/60));
  live=await page.evaluate(() => ({schedule:window.__generalBattleTest.getGlobalMoveSchedule()}));
  assert.equal(live.schedule.active,false,'schedule should become inactive after all routes complete');
  assert.equal(live.schedule.status,'complete','schedule status should reflect route completion');
  await page.evaluate(() => window.__generalBattleTest.setRunning(false));
  record('real Worker schedule duration matches live moveBlue completion', async()=>{});


  // No.365: staggered multi-unit reservations must publish the true last-arrival time.
  await page.evaluate(() => {
    const api=window.__generalBattleTest;
    api.reset();
    const route=(x,y,ex,ey)=>({pivot:{x,y},anchor:{x:0,y:0},points:[{x:ex,y:ey}],index:0,finalAngle:Math.atan2(ey-y,ex-x),settling:false});
    const a=api.getState().units.find(u=>u.id==='A'),b=api.getState().units.find(u=>u.id==='B'),c=api.getState().units.find(u=>u.id==='C');
    const slotsA=api.getSoldierSlotsByUnitId('A'),slotsB=api.getSoldierSlotsByUnitId('B'),slotsC=api.getSoldierSlotsByUnitId('C');
    const ax=100,ay=100,bx=300,by=-100,cx=1000,cy=1000;
    api.setUnit('A',{x:ax,y:ay,angle:0,formationSlots:slotsA.map(s=>({...s,x:s.x+ax-a.x,y:s.y+ay-a.y})),route:route(ax,ay,500,ay)});
    api.setUnit('B',{x:bx,y:by,angle:0,formationSlots:slotsB.map(s=>({...s,x:s.x+bx-b.x,y:s.y+by-b.y})),route:route(bx,by,bx,300)});
    // C is intentionally stationary and outside both trajectories. Keep this
    // fixture independent of the current canvas aspect ratio and default spawn layout.
    api.setUnit('C',{x:cx,y:cy,formationSlots:slotsC.map(s=>({...s,x:s.x+cx-c.x,y:s.y+cy-c.y})),route:null});
    api.requestGlobalMoveSchedule(null,false);
  });
  await page.waitForFunction(() => !window.__generalBattleTest.getGlobalMovePending(),null,{timeout:10000});
  const multiPlan=await page.evaluate(()=>{
    const s=window.__generalBattleTest.getGlobalMoveSchedule();
    return {s};
  });
  assert.equal(multiPlan.s.status,'scheduled');
  assert.deepEqual(multiPlan.s.routeIds.slice().sort(),['A','B']);
  assert.ok(Math.abs(multiPlan.s.end-Math.max(...multiPlan.s.routeIds.map(id=>{
    const i=['A','B','C'].indexOf(id);return multiPlan.s.delays[i]+multiPlan.s.durations[i];
  })))<1e-8,'schedule.end must equal the latest delayed route completion');
  assert.ok(multiPlan.s.delays[0]!==multiPlan.s.delays[1],
    'crossing routes should require different departure delays in this deterministic fixture');
  record('two crossing routes use distinct departure delays and schedule.end equals the last arrival', async()=>{});

  // A routed unit must be removed from the next reservation; it must not
  // cause the remaining unit to be reported complete prematurely.
  await page.evaluate(() => {
    const api=window.__generalBattleTest;
    const workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){this.url=url;this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    const route=(x,y,ex,ey)=>({pivot:{x,y},anchor:{x:0,y:0},points:[{x:ex,y:ey}],index:0,finalAngle:Math.atan2(ey-y,ex-x),settling:false});
    const a=api.getState().units.find(u=>u.id==='A'),b=api.getState().units.find(u=>u.id==='B');
    api.setUnit('A',{route:route(a.x,a.y,a.x+160,a.y)});
    api.setUnit('B',{route:route(b.x,b.y,b.x+80,b.y+90)});
    api.requestGlobalMoveSchedule(null,false);
    const first=workers.at(-1);first.reply({taskId:first.message.taskId,ok:true,order:[0,1,2],delays:[0,1,0],durations:[5,3,0],end:5,minGap:20});
    api.setUnit('A',{routed:true});
    api.updateGlobalMovementSchedule();
  });
  const replanPayload=await page.evaluate(()=>window.__fakeMoveWorkers.at(-1).message);
  assert.equal(replanPayload.units[0].route,null,'routed A must be excluded from replan');
  assert.ok(replanPayload.units[1].route,'still-active B must remain in replan');
  await page.evaluate(()=>{
    const w=window.__fakeMoveWorkers.at(-1);
    w.reply({taskId:w.message.taskId,ok:true,order:[1,0,2],delays:[0,0,0],durations:[0,3,0],end:3,minGap:22});
  });
  const afterRout=await page.evaluate(()=>window.__generalBattleTest.getGlobalMoveSchedule());
  assert.deepEqual(afterRout.routeIds,['B']);
  assert.equal(afterRout.status,'scheduled');
  await page.evaluate(()=>{
    const api=window.__generalBattleTest;
    api.setUnit('B',{routed:true});
    api.updateGlobalMovementSchedule();
  });
  const allRouted=await page.evaluate(()=>window.__generalBattleTest.getGlobalMoveSchedule());
  assert.ok(allRouted,'rout invalidation should retain an interruption record for diagnostics');
  assert.equal(allRouted.active,false,'all routed units must stop the reservation');
  assert.equal(allRouted.status,'interrupted','rout invalidation is an interruption, not successful completion');
  assert.equal(allRouted.reason,'rout-no-valid-routes','the interruption reason should identify that no routed unit remains eligible');
  assert.notEqual(allRouted.status,'complete');
  record('mid-route rout replans only surviving units and does not create false completion', async()=>{});

  // No.366: pending replan is stable across ticks, superseded only by a new state change.
  await page.evaluate(() => {
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){this.url=url;this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    const route=(x,y,ex,ey)=>({pivot:{x,y},anchor:{x:0,y:0},points:[{x:ex,y:ey}],index:0,finalAngle:Math.atan2(ey-y,ex-x),settling:false});
    for(const [id,dx,dy] of [['A',120,0],['B',0,120],['C',-120,0]]) {
      const u=api.getState().units.find(v=>v.id===id);
      api.setUnit(id,{route:route(u.x,u.y,u.x+dx,u.y+dy)});
    }
    api.requestGlobalMoveSchedule(null,false);
  });
  const worker1=await page.evaluate(()=>window.__fakeMoveWorkers[0]);
  await page.evaluate(()=>{
    const api=window.__generalBattleTest;
    api.setUnit('A',{routed:true});
    api.updateGlobalMovementSchedule();
  });
  const firstPending=await page.evaluate(()=>window.__generalBattleTest.getGlobalMovePending());
  assert.ok(firstPending,'first state transition should create a pending replacement');
  const workerCountAfterFirst=await page.evaluate(()=>window.__fakeMoveWorkers.length);
  await page.evaluate(()=>window.__generalBattleTest.updateGlobalMovementSchedule());
  const stablePending=await page.evaluate(()=>({pending:window.__generalBattleTest.getGlobalMovePending(),count:window.__fakeMoveWorkers.length}));
  assert.equal(stablePending.count,workerCountAfterFirst,'unchanged state must not repeatedly restart the Worker');
  assert.equal(stablePending.pending.taskId,firstPending.taskId,'unchanged state keeps the same pending task');
  await page.evaluate(()=>{
    const api=window.__generalBattleTest;
    api.setUnit('B',{routed:true});
    api.updateGlobalMovementSchedule();
  });
  const secondPending=await page.evaluate(()=>({pending:window.__generalBattleTest.getGlobalMovePending(),count:window.__fakeMoveWorkers.length}));
  assert.ok(secondPending.count>workerCountAfterFirst,'a second state transition must supersede the pending reservation');
  assert.notEqual(secondPending.pending.taskId,firstPending.taskId);
  await page.evaluate(()=>{
    const old=window.__fakeMoveWorkers[0];
    old.reply({taskId:old.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
  });
  const afterStale=await page.evaluate(()=>window.__generalBattleTest.getGlobalMovePending());
  assert.equal(afterStale.taskId,secondPending.pending.taskId,'stale response cannot replace the newest pending task');
  await page.evaluate(()=>{
    const api=window.__generalBattleTest;
    api.setUnit('C',{routed:true});
    const current=window.__fakeMoveWorkers.at(-1);
    current.reply({taskId:current.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
  });
  const afterInFlightChange=await page.evaluate(()=>({pending:window.__generalBattleTest.getGlobalMovePending(),schedule:window.__generalBattleTest.getGlobalMoveSchedule()}));
  assert.equal(afterInFlightChange.pending,null,'response built from an outdated state must be rejected and no-route reservation cleared');
  assert.equal(afterInFlightChange.schedule,null,'outdated response must not publish a false schedule');
  record('pending replan deduplicates stable ticks, supersedes on new state, and rejects stale-in-flight state', async()=>{});

  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){this.url=url;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      fail(){this.onerror?.()}
    };
    api.reset();
    const route=(x,y,ex,ey)=>({pivot:{x,y},anchor:{x:0,y:0},points:[{x:ex,y:ey}],index:0,finalAngle:Math.atan2(ey-y,ex-x),settling:false});
    for(const [id,dx,dy] of [['A',100,0],['B',0,100]]) {
      const u=api.getState().units.find(v=>v.id===id);
      api.setUnit(id,{route:route(u.x,u.y,u.x+dx,u.y+dy)});
    }
    api.requestGlobalMoveSchedule(null,false);
    api.setUnit('A',{routed:true});
    api.updateGlobalMovementSchedule();
    api.setUnit('B',{routed:true});
    window.__fakeMoveWorkers.at(-1).fail();
  });
  const afterStaleError=await page.evaluate(()=>({pending:window.__generalBattleTest.getGlobalMovePending(),count:window.__fakeMoveWorkers.length,schedule:window.__generalBattleTest.getGlobalMoveSchedule()}));
  assert.equal(afterStaleError.pending,null,'latest state has no remaining routes');
  assert.equal(afterStaleError.schedule,null,'stale Worker error must not publish blocked status over the newer no-route state');
  record('Worker error arriving after another state change follows the latest state instead of invalidating it',async()=>{});

  // No.367: a route disappearing because its unit routed is not a successful arrival.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    const u=api.getState().units.find(v=>v.id==='A');
    const route={pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+100,y:u.y}],index:0,finalAngle:0,settling:false};
    api.setUnit('A',{route});
    api.requestGlobalMoveSchedule(null,false);
    const w=workers.at(-1);
    w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[2,0,0],end:2,minGap:20});
    api.setUnit('A',{route:null,routed:true});
    api.updateGlobalMovementSchedule();
  });
  const routedRouteLoss=await page.evaluate(()=>({schedule:window.__generalBattleTest.getGlobalMoveSchedule(),status:document.querySelector('#status').textContent,marker:window.__generalBattleTest.getState().units.find(v=>v.id==='B').routeCompletedAt}));
  assert.ok(routedRouteLoss.schedule,'routed route loss should retain an interruption record for diagnostics');
  assert.equal(routedRouteLoss.schedule.active,false,'routed unit must stop the movement reservation');
  assert.equal(routedRouteLoss.schedule.status,'interrupted','rout invalidation is an interruption, not successful completion');
  assert.equal(routedRouteLoss.schedule.reason,'rout-no-valid-routes','the interruption reason should identify that no routed unit remains eligible');
  assert.notEqual(routedRouteLoss.status,'移動完了','routed unit must never be announced as arrived');

  // A route disappearing without rout remains a genuine movement completion.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    const u=api.getState().units.find(v=>v.id==='A');
    api.setUnit('A',{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+100,y:u.y}],index:0,finalAngle:0,settling:false}});
    api.requestGlobalMoveSchedule(null,false);
    const w=workers.at(-1);
    w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[2,0,0],end:2,minGap:20});
    api.setUnit('A',{route:null,routed:false,routeCompletedAt:api.getState().elapsed});
    api.updateGlobalMovementSchedule();
  });
  const naturalCompletion=await page.evaluate(()=>window.__generalBattleTest.getGlobalMoveSchedule());
  assert.equal(naturalCompletion.status,'complete','only non-routed route completion is successful arrival');
  record('routed route loss is not completion; natural route completion remains complete',async()=>{});



  // No.368: a completed reservation must not leak into the next one-unit order.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    const makeRoute=(id,dx,dy)=>{const u=api.getState().units.find(v=>v.id===id);return{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false}};
    const reply=(w,delays,durations,end)=>w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays,durations,end,minGap:18});
    api.setUnit('A',{route:makeRoute('A',100,0)});
    api.setUnit('B',{route:makeRoute('B',0,100)});
    api.requestGlobalMoveSchedule(null,false);
    reply(workers.at(-1),[0,1,2],[3,0,0],3);
    api.setUnit('A',{route:null,routeCompletedAt:api.getState().elapsed});
    api.setUnit('B',{route:null,routeCompletedAt:api.getState().elapsed});
    api.updateGlobalMovementSchedule();
    const completed=api.getGlobalMoveSchedule();
    window.__no368Completed=completed;
    // Start a new reservation for A only, after the previous schedule is complete.
    api.setUnit('A',{route:makeRoute('A',140,20)});
    api.requestGlobalMoveSchedule(null,false);
    reply(workers.at(-1),[4,0,0],[6,0,0],10);
  });
  const freshA=await page.evaluate(()=>({previous:window.__no368Completed,current:window.__generalBattleTest.getGlobalMoveSchedule()}));
  assert.equal(freshA.previous.status,'complete','the first reservation should reach complete before the next order');
  assert.ok(Number.isFinite(freshA.previous.completedAt),'the previous schedule records its completion time');
  assert.equal(freshA.current.status,'scheduled','a new one-unit order starts with scheduled status');
  assert.deepEqual(freshA.current.routeIds,['A'],'the new schedule contains only A, not old route IDs');
  assert.equal(freshA.current.completedAt,undefined,'completedAt from the previous schedule must not leak');
  assert.equal(freshA.current.interruptedAt,undefined,'interruptedAt from the previous schedule must not leak');
  assert.deepEqual(freshA.current.delays,[4,0,0],'new delays replace old delays');
  assert.deepEqual(freshA.current.durations,[6,0,0],'new durations replace old durations');
  assert.equal(freshA.current.end,10,'new end replaces old end');
  record('new A-only reservation replaces completed schedule metadata and route set',async()=>{});

  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.setUnit('A',{route:null});
    const u=api.getState().units.find(v=>v.id==='B');
    api.setUnit('B',{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x-120,y:u.y+30}],index:0,finalAngle:Math.atan2(30,-120),settling:false}});
    api.requestGlobalMoveSchedule(null,false);
    workers.at(-1).reply({taskId:workers.at(-1).message.taskId,ok:true,order:[0,1,2],delays:[0,2,0],durations:[0,5,0],end:7,minGap:16});
  });
  const freshB=await page.evaluate(()=>window.__generalBattleTest.getGlobalMoveSchedule());
  assert.equal(freshB.status,'scheduled','a subsequent B-only order remains scheduled');
  assert.deepEqual(freshB.routeIds,['B'],'the next reservation replaces A rather than accumulating stale route IDs');
  assert.deepEqual(freshB.delays,[0,2,0]);
  assert.deepEqual(freshB.durations,[0,5,0]);
  assert.equal(freshB.end,7);
  record('successive one-unit reservation replaces prior one-unit schedule cleanly',async()=>{});

  await page.evaluate(()=>{
    const api=window.__generalBattleTest;
    api.setUnit('B',{route:null});
    api.updateGlobalMovementSchedule();
    api.requestGlobalMoveSchedule(null,false);
  });
  const afterEmpty=await page.evaluate(()=>window.__generalBattleTest.getGlobalMoveSchedule());
  assert.equal(afterEmpty,null,'a no-route request after completion clears the previous schedule');
  record('empty route request clears completed schedule instead of retaining stale metadata',async()=>{});



  // No.369: distinguish a pause, natural completion, and rout interruption.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    const u=api.getState().units.find(v=>v.id==='A');
    const route={pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+120,y:u.y}],index:0,finalAngle:0,settling:false};
    api.setUnit('A',{route});
    api.requestGlobalMoveSchedule(null,false);
    const w=workers.at(-1);
    w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[4,0,0],end:4,minGap:18});
    api.setRunning(false);
    api.updateGlobalMovementSchedule();
    window.__no369Paused=api.getGlobalMoveSchedule();
    api.setUnit('A',{routed:true,route:null});
    api.updateGlobalMovementSchedule();
  });
  const routResult=await page.evaluate(()=>({paused:window.__no369Paused,current:window.__generalBattleTest.getGlobalMoveSchedule(),status:document.querySelector('#status').textContent}));
  assert.equal(routResult.paused.status,'scheduled','manual pause preserves the active movement reservation');
  assert.equal(routResult.paused.active,true,'manual pause does not deactivate the reservation');
  assert.equal(routResult.current.status,'interrupted','rout with no remaining routes is recorded as interrupted, not complete');
  assert.equal(routResult.current.active,false,'an interrupted schedule is inactive');
  assert.equal(routResult.current.reason,'rout-no-valid-routes','the interruption reason is explicit');
  assert.ok(Number.isFinite(routResult.current.interruptedAt),'the interruption timestamp is recorded');
  assert.equal(routResult.current.completedAt,undefined,'an interrupted schedule has no completion timestamp');
  assert.ok(routResult.status.includes('移動予約を中断しました'),`the visible status says movement reservation was interrupted; actual=${JSON.stringify(routResult.status)}; schedule=${JSON.stringify(routResult.current)}`);
  record('pause preserves schedule; rout without remaining routes records visible interruption',async()=>{});


  // No.370: one unit routs during a multi-unit reservation; survivors are replanned.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    const makeRoute=(id,dx,dy)=>{const u=api.getState().units.find(v=>v.id===id);return{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false}};
    api.setUnit('A',{route:makeRoute('A',120,0)});
    api.setUnit('B',{route:makeRoute('B',0,140)});
    api.requestGlobalMoveSchedule(null,false);
    const first=workers.at(-1);
    first.reply({taskId:first.message.taskId,ok:true,order:[0,1,2],delays:[0,2,0],durations:[5,6,0],end:8,minGap:18});
    window.__no370Initial=api.getGlobalMoveSchedule();
    // A routs while B is still travelling. The old reservation must be superseded.
    api.setUnit('A',{route:null,routed:true});
    api.updateGlobalMovementSchedule();
    window.__no370ReplanMessage=workers.at(-1)?.message||null;
    window.__no370ReplanCount=workers.length;
    if(workers.length>1){
      const next=workers.at(-1);
      next.reply({taskId:next.message.taskId,ok:true,order:[1],delays:[0,1.5,0],durations:[0,4.5,0],end:6,minGap:18});
    }
  });
  const survivorReplan=await page.evaluate(()=>({
    initial:window.__no370Initial,
    message:window.__no370ReplanMessage,
    count:window.__no370ReplanCount,
    schedule:window.__generalBattleTest.getGlobalMoveSchedule()
  }));
  assert.deepEqual(survivorReplan.initial.routeIds,['A','B'],'initial reservation contains both units');
  assert.ok(survivorReplan.count>=2,'rout state change starts a replacement reservation');
  assert.deepEqual(survivorReplan.message.units.filter(u=>u.route).map(u=>u.id),['B'],'the replacement Worker receives only the surviving unit');
  assert.equal(survivorReplan.schedule.status,'scheduled','surviving route remains scheduled, not interrupted or complete');
  assert.deepEqual(survivorReplan.schedule.routeIds,['B'],'routed A is excluded from the new schedule');
  assert.deepEqual(survivorReplan.schedule.order,[1],'the survivor keeps its returned Worker order');
  assert.deepEqual(survivorReplan.schedule.delays,[0,1.5,0],'survivor delay comes from the replacement plan');
  assert.deepEqual(survivorReplan.schedule.durations,[0,4.5,0],'survivor duration comes from the replacement plan');
  assert.equal(survivorReplan.schedule.end,6,'schedule end is recalculated for the survivor');
  assert.equal(survivorReplan.schedule.interruptedAt,undefined,'partial rout does not interrupt the surviving reservation');
  await page.evaluate(()=>{
    const api=window.__generalBattleTest;
    api.setUnit('B',{route:null,routed:false,routeCompletedAt:api.getState().elapsed});
    api.updateGlobalMovementSchedule();
  });
  const survivorComplete=await page.evaluate(()=>window.__generalBattleTest.getGlobalMoveSchedule());
  assert.equal(survivorComplete.status,'complete','surviving unit natural arrival completes the replacement schedule');
  assert.ok(Number.isFinite(survivorComplete.completedAt),'completion timestamp is recorded after survivor arrival');
  record('single-unit rout replans only survivors and preserves their eventual completion',async()=>{});


  // No.371: a survivor that disappears during replan must not be treated as arrived.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    const route=id=>{const u=api.getState().units.find(v=>v.id===id);return{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+100,y:u.y+20}],index:0,finalAngle:0,settling:false}};
    api.setUnit('A',{route:route('A')});
    api.setUnit('B',{route:route('B')});
    api.requestGlobalMoveSchedule(null,false);
    const first=workers.at(-1);
    first.reply({taskId:first.message.taskId,ok:true,order:[0,1],delays:[0,1,0],durations:[3,4,0],end:5,minGap:18});
    api.setUnit('A',{route:null,routed:true});
    api.updateGlobalMovementSchedule();
    const replanning=workers.at(-1);
    api.setUnit('B',{route:null,routed:true});
    api.updateGlobalMovementSchedule();
    window.__no371Stale={old:replanning,count:workers.length};
    replanning.reply({taskId:replanning.message.taskId,ok:true,order:[1],delays:[0,0,0],durations:[0,4,0],end:4,minGap:18});
  });
  const bothRouted=await page.evaluate(()=>({count:window.__no371Stale.count,oldTerminated:window.__no371Stale.old.terminated,schedule:window.__generalBattleTest.getGlobalMoveSchedule(),pending:window.__generalBattleTest.getGlobalMovePending()}));
  assert.equal(bothRouted.count,2,'the second rout leaves no valid route, so state evaluation must not create an empty Worker');
  assert.equal(bothRouted.oldTerminated,true,'the now-stale survivor Worker is terminated');
  assert.equal(bothRouted.schedule.status,'interrupted','all routed units leave an interrupted schedule');
  assert.equal(bothRouted.schedule.reason,'rout-no-valid-routes','the interruption reason identifies that no route survives');
  assert.equal(bothRouted.pending,null,'no obsolete Worker reservation remains pending');
  record('second rout during survivor replan invalidates stale Worker result and interrupts reservation',async()=>{});

  // Manual route removal is not natural arrival; only moveBlue's completion marker is.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    const u=api.getState().units.find(v=>v.id==='B');
    api.setUnit('B',{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+90,y:u.y}],index:0,finalAngle:0,settling:false},routeCompletedAt:api.getState().elapsed});
    api.requestGlobalMoveSchedule(null,false);
    const w=workers.at(-1);
    w.reply({taskId:w.message.taskId,ok:true,order:[1],delays:[0,0,0],durations:[0,3,0],end:3,minGap:18});
    window.__no372MarkerAfterNewRoute=api.getState().units.find(v=>v.id==='B').routeCompletedAt;
    api.setUnit('B',{route:null,routed:false});
    api.updateGlobalMovementSchedule();
  });
  const manualRemoval=await page.evaluate(()=>({schedule:window.__generalBattleTest.getGlobalMoveSchedule(),status:document.querySelector('#status').textContent,marker:window.__generalBattleTest.getState().units.find(v=>v.id==='B').routeCompletedAt}));
  assert.equal(manualRemoval.marker,null,'a newly accepted route clears the previous arrival marker');
  assert.equal(manualRemoval.schedule.status,'interrupted','manual route removal cannot be mistaken for natural completion');
  assert.equal(manualRemoval.schedule.reason,'route-removed','manual route removal has a distinct interruption reason');
  assert.ok(Number.isFinite(manualRemoval.schedule.interruptedAt),'manual route removal records interruption time');
  assert.ok(manualRemoval.status.includes('移動予約を中断しました'),'manual route removal is visible as interruption: actual='+JSON.stringify(manualRemoval));
  record('manual route removal is distinguished from natural arrival',async()=>{});




  // No.372: arrival markers are transient, never serialized into a scenario.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest;
    api.reset();
    api.setUnit('A',{route:null,routeCompletedAt:api.getState().elapsed});
    api.saveScenario();
    window.__no372SavedScenario=JSON.parse(document.querySelector('#scenarioData').value);
    api.reset();
    api.setUnit('A',{routeCompletedAt:12345});
    api.loadScenario();
  });
  const scenarioMarkerAudit=await page.evaluate(()=>({savedHasMarker:Object.prototype.hasOwnProperty.call(window.__no372SavedScenario.units.find(u=>u.id==='A'),'routeCompletedAt'),loaded:window.__generalBattleTest.getState().units.find(u=>u.id==='A').routeCompletedAt}));
  assert.equal(scenarioMarkerAudit.savedHasMarker,false,'scenario JSON omits transient routeCompletedAt');
  assert.equal(scenarioMarkerAudit.loaded,null,'scenario load resets arrival marker instead of restoring old match state');
  record('route arrival marker is omitted from saves and cleared on scenario load',async()=>{});

  await page.evaluate(()=>{
    const api=window.__generalBattleTest;
    api.setUnit('A',{routeCompletedAt:9876});
    api.reset();
  });
  const resetMarker=await page.evaluate(()=>window.__generalBattleTest.getState().units.every(u=>u.routeCompletedAt===null));
  assert.equal(resetMarker,true,'reset initializes all unit arrival markers to null');
  record('new battle reset clears all prior route arrival markers',async()=>{});


  // No.373: loading an earlier scenario invalidates an in-flight worker and rewinds elapsed time safely.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    api.setRunning(true);
    api.step(2);
    api.setRunning(false);
    api.saveScenario();
    window.__no373Scenario=document.querySelector('#scenarioData').value;
    window.__no373SavedElapsed=api.getState().elapsed;
    const u=api.getState().units.find(v=>v.id==='A');
    api.setUnit('A',{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+100,y:u.y+10}],index:0,finalAngle:0,settling:false},routeCompletedAt:api.getState().elapsed});
    api.requestGlobalMoveSchedule(null,false);
    window.__no373OldWorker=workers.at(-1);
    api.setRunning(true);
    api.step(4);
    api.setRunning(false);
    api.loadScenario();
    window.__no373LoadedElapsed=api.getState().elapsed;
    window.__no373OldWorker.reply({taskId:window.__no373OldWorker.message.taskId,ok:true,order:[0],delays:[0,0,0],durations:[1,0,0],end:1,minGap:18});
  });
  const rewindAudit=await page.evaluate(()=>({savedElapsed:window.__no373SavedElapsed,loadedElapsed:window.__no373LoadedElapsed,elapsed:window.__generalBattleTest.getState().elapsed,pending:window.__generalBattleTest.getGlobalMovePending(),schedule:window.__generalBattleTest.getGlobalMoveSchedule(),markers:window.__generalBattleTest.getState().units.map(u=>u.routeCompletedAt),oldWorkerTerminated:window.__no373OldWorker.terminated}));
  assert.ok(rewindAudit.savedElapsed<4,'the saved scenario represents an earlier elapsed time');
  assert.equal(rewindAudit.loadedElapsed,rewindAudit.savedElapsed,'scenario load restores the saved elapsed time');
  assert.equal(rewindAudit.elapsed,rewindAudit.savedElapsed,'stale worker response cannot advance or overwrite the loaded timeline');
  assert.equal(rewindAudit.pending,null,'scenario load clears the in-flight reservation');
  assert.equal(rewindAudit.schedule,null,'stale worker response cannot recreate a movement schedule');
  assert.ok(rewindAudit.markers.every(v=>v===null),'scenario time rewind leaves all arrival markers cleared');
  assert.equal(rewindAudit.oldWorkerTerminated,true,'scenario load terminates the old movement worker');
  record('scenario time rewind invalidates pending worker and stale response',async()=>{});

  // No.376: resizing while a movement reservation is pending must invalidate the old
  // worker and submit the proportionally transformed world-space route to a new worker.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    const u=api.getState().units.find(v=>v.id==='A');
    const route={pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+120,y:u.y+40}],index:0,finalAngle:0,settling:false};
    api.setUnit('A',{route});
    api.requestGlobalMoveSchedule(null,false);
    const old=workers.at(-1),before=old.message.units.find(v=>v.id==='A').route.points[0];
    const canvas=document.querySelector('#field'),rect=canvas.getBoundingClientRect(),logicalBefore={width:canvas.width,height:canvas.height,dpr:window.devicePixelRatio||1};
    Object.defineProperty(canvas,'getBoundingClientRect',{configurable:true,value:()=>({...rect,width:rect.width*1.25,height:rect.height*1.2,right:rect.left+rect.width*1.25,bottom:rect.top+rect.height*1.2})});
    api.resize();
    const latest=workers.at(-1);
    window.__no376Resize={old,latest,before,after:latest.message.units.find(v=>v.id==='A').route.points[0],taskId:latest.message.taskId,rectBefore:{width:rect.width,height:rect.height},logicalBefore,logicalAfter:{width:canvas.width,height:canvas.height,dpr:window.devicePixelRatio||1}};
  });
  const resizeAudit=await page.evaluate(()=>({oldTerminated:window.__no376Resize.old.terminated,workers:window.__no376Resize.latest.message.units,taskId:window.__no376Resize.taskId,before:window.__no376Resize.before,after:window.__no376Resize.after,pending:window.__generalBattleTest.getGlobalMovePending()}));
  assert.equal(resizeAudit.oldTerminated,true,'resize terminates the worker calculated from old canvas dimensions');
  assert.ok(Math.abs(resizeAudit.after.x-resizeAudit.before.x*1.25)<1e-6,'route x coordinate is scaled with the canvas');
  assert.ok(Math.abs(resizeAudit.after.y-resizeAudit.before.y*1.2)<1e-6,`route y coordinate is scaled with the canvas: ${JSON.stringify({before:resizeAudit.before,after:resizeAudit.after,expectedY:resizeAudit.before.y*1.2,delta:resizeAudit.after.y-resizeAudit.before.y*1.2,pending:resizeAudit.pending})}`);
  assert.equal(resizeAudit.pending.taskId,resizeAudit.taskId,'the replacement reservation is the current pending task');
  record('canvas resize rescales route geometry and replans with a fresh worker',async()=>{});

  // No.376: movement/turn speed changes invalidate pending input and replan with latest values.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    const u=api.getState().units.find(v=>v.id==='A');
    api.setUnit('A',{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+140,y:u.y+30}],index:0,finalAngle:0,settling:false}});
    api.requestGlobalMoveSchedule(null,false);
    const first=workers.at(-1);
    const speed=document.querySelector('#moveSpeed');
    speed.value='100';speed.dispatchEvent(new Event('input',{bubbles:true}));speed.dispatchEvent(new Event('change',{bubbles:true}));
    const second=workers.at(-1);
    const turn=document.querySelector('#turnSpeed');
    turn.value='0.6';turn.dispatchEvent(new Event('input',{bubbles:true}));turn.dispatchEvent(new Event('change',{bubbles:true}));
    const latest=workers.at(-1);
    window.__no376Speed={first,second,latest,workerCount:workers.length};
  });
  const speedAudit=await page.evaluate(()=>({firstTerminated:window.__no376Speed.first.terminated,secondTerminated:window.__no376Speed.second.terminated,count:window.__no376Speed.workerCount,units:window.__no376Speed.latest.message.units,pending:window.__generalBattleTest.getGlobalMovePending()}));
  assert.equal(speedAudit.firstTerminated,true,'movement speed change invalidates the original worker');
  assert.equal(speedAudit.secondTerminated,true,'turn speed change invalidates the intermediate worker');
  assert.equal(speedAudit.count,3,'both committed speed changes create a fresh reservation');
  assert.ok(speedAudit.units.every(u=>u.moveSpeed===100&&u.turnSpeed===0.6),'latest worker input contains both latest speed values');
  assert.equal(speedAudit.pending.wasRunning,false,'a reservation that began while paused stays paused after replanning');
  speedAudit.latest = null;
  await page.evaluate(()=>{
    const w=window.__no376Speed.latest;
    w.reply({taskId:w.message.taskId,ok:true,order:[0],delays:[0,0,0],durations:[2,0,0],end:2,minGap:18});
  });
  const speedSettled=await state();
  assert.equal(speedSettled.movementPending,false,'latest speed reservation settles without stale pending state');
  assert.equal(speedSettled.running,false,'speed replan preserves the initially paused state');
  record('movement and turn speed changes replan using latest values',async()=>{});

  // No.376: pending reservation blocks manual resume; success restores the pre-reservation run state.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class {
      constructor(url){workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
    };
    api.reset();
    api.setRunning(true);
    const u=api.getState().units.find(v=>v.id==='A');
    api.setUnit('A',{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+110,y:u.y+15}],index:0,finalAngle:0,settling:false}});
    api.requestGlobalMoveSchedule(null,false);
    window.__no376Pause={worker:workers.at(-1),pending:api.getGlobalMovePending()};
  });
  assert.equal((await state()).running,false,'reservation pauses simulation while planning');
  await click('play');
  assert.equal((await state()).running,false,'manual resume is rejected while reservation is pending');
  await page.evaluate(()=>{
    const w=window.__no376Pause.worker;
    w.reply({taskId:w.message.taskId,ok:true,order:[0],delays:[0,0,0],durations:[2,0,0],end:2,minGap:18});
  });
  assert.equal((await state()).running,true,'successful reservation restores running state captured before planning');
  await click('play');
  assert.equal((await state()).running,false,'player can pause after reservation completes');
  await click('play');
  assert.equal((await state()).running,true,'player can resume after reservation completes');
  record('pause/resume remains locked during planning and restores the prior run state',async()=>{});


  // No.377: a draft owner that routs while pending must not be revived by resize.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){this.url=url;this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
      fail(){this.onerror?.()}
    };
    api.reset();
    const route=(x,y,ex,ey)=>({pivot:{x,y},anchor:{x:0,y:0},points:[{x:ex,y:ey}],index:0,finalAngle:Math.atan2(ey-y,ex-x),settling:false});
    const a=api.getState().units.find(u=>u.id==='A'),b=api.getState().units.find(u=>u.id==='B');
    api.setUnit('A',{route:null});
    api.setUnit('B',{route:route(b.x,b.y,b.x+90,b.y+70)});
    api.setRouteDraftForTest('A',route(a.x,a.y,a.x+130,a.y+35));
    api.commitRouteDraft();
    const old=workers.at(-1);
    api.setUnit('A',{routed:true});
    const canvas=document.querySelector('canvas'),rect=canvas.getBoundingClientRect();
    Object.defineProperty(canvas,'getBoundingClientRect',{configurable:true,value:()=>({...rect,width:rect.width*1.1,height:rect.height*1.1,right:rect.left+rect.width*1.1,bottom:rect.top+rect.height*1.1})});
    api.resize();
    window.__no377DraftResize={old,latest:workers.at(-1)};
  });
  const draftResize=await page.evaluate(()=>{
    const api=window.__generalBattleTest,latest=window.__no377DraftResize.latest;
    return {oldTerminated:window.__no377DraftResize.old.terminated,latestInput:latest.message.units.map(u=>({id:u.id,hasRoute:!!u.route})),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),routedA:api.getState().units.find(u=>u.id==='A').routed};
  });
  assert.equal(draftResize.oldTerminated,true,'resize must invalidate the Worker that included the now-routed draft owner');
  assert.deepEqual(draftResize.latestInput.filter(u=>u.hasRoute).map(u=>u.id),['B'],'replacement input must contain only the surviving B route');
  assert.equal(draftResize.pending.hasDraft,false,'routed owner draft must be discarded from pending reservation');
  assert.equal(draftResize.draft,null,'routed owner draft must not be restored by resize');
  assert.equal(draftResize.routedA,true);
  await page.evaluate(()=>{
    const w=window.__no377DraftResize.latest;
    w.reply({taskId:w.message.taskId,ok:true,order:[1,0,2],delays:[0,0,0],durations:[0,3,0],end:3,minGap:20});
  });
  const afterDraftRout=await page.evaluate(()=>({a:window.__generalBattleTest.getRoutes().find(u=>u.id==='A').route,b:window.__generalBattleTest.getRoutes().find(u=>u.id==='B').route,s:window.__generalBattleTest.getGlobalMoveSchedule()}));
  assert.equal(afterDraftRout.a,null,'successful replacement must never attach the discarded draft to a routed unit');
  assert.ok(afterDraftRout.b,'surviving B route should be scheduled');
  assert.deepEqual(afterDraftRout.s.routeIds,['B']);
  record('routed draft owner is discarded during resize and cannot be revived by Worker success',async()=>{});

  // No.377: route removal and a second rout while a replacement Worker is pending.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){this.url=url;this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
      fail(){this.onerror?.()}
    };
    api.reset();
    const route=(x,y,ex,ey)=>({pivot:{x,y},anchor:{x:0,y:0},points:[{x:ex,y:ey}],index:0,finalAngle:Math.atan2(ey-y,ex-x),settling:false});
    const a=api.getState().units.find(u=>u.id==='A'),b=api.getState().units.find(u=>u.id==='B');
    api.setUnit('A',{route:route(a.x,a.y,a.x+120,a.y+10)});
    api.setUnit('B',{route:route(b.x,b.y,b.x+30,b.y+120)});
    api.requestGlobalMoveSchedule(null,false);
    const first=workers.at(-1);
    first.reply({taskId:first.message.taskId,ok:true,order:[0,1,2],delays:[0,1,0],durations:[5,4,0],end:5,minGap:20});
    api.requestGlobalMoveSchedule(null,false);
    const pendingWorker=workers.at(-1);
    api.setUnit('A',{route:null});
    api.setUnit('B',{routed:true});
    pendingWorker.reply({taskId:pendingWorker.message.taskId,ok:true,order:[0,1,2],delays:[0,1,0],durations:[5,4,0],end:5,minGap:20});
    window.__no377Removal={pendingWorker,latest:workers.at(-1),count:workers.length,schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending()};
  });
  const removalAudit=await page.evaluate(()=>({pending:window.__no377Removal.pending,schedule:window.__no377Removal.schedule,count:window.__no377Removal.count,latestMessage:window.__no377Removal.latest?.message||null,workerTerminated:window.__no377Removal.pendingWorker.terminated}));
  assert.equal(removalAudit.pending,null,'when every remaining route is invalid, no empty Worker reservation should remain pending');
  assert.equal(removalAudit.schedule.status,'interrupted','invalidated prior schedule should be recorded as interrupted, not completed');
  assert.equal(removalAudit.schedule.reason,'route-removed','mixed manual route removal and rout should be classified as route removal');
  assert.equal(removalAudit.schedule.active,false);
  assert.equal(removalAudit.workerTerminated,true,'handled stale response must invalidate and terminate its Worker');
  record('route removal plus another unit rout rejects stale plan and records interruption',async()=>{});


  // No.378: a non-owner rout must preserve a still-valid draft when the old Worker errors.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){this.url=url;this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
      fail(){this.onerror?.()}
    };
    api.reset();
    const route=(x,y,ex,ey)=>({pivot:{x,y},anchor:{x:0,y:0},points:[{x:ex,y:ey}],index:0,finalAngle:Math.atan2(ey-y,ex-x),settling:false});
    const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    api.setUnit('B',{route:route(b.x,b.y,b.x+30,b.y+120)});
    api.setRouteDraftForTest('A',route(a.x,a.y,a.x+120,a.y+10));
    api.commitRouteDraft();
    const stale=workers.at(-1);
    api.setUnit('B',{routed:true});
    stale.fail();
    window.__no378Rout={stale,latest:workers.at(-1),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo()};
  });
  const routDraftAudit=await page.evaluate(()=>({terminated:window.__no378Rout.stale.terminated,pending:window.__no378Rout.pending,draft:window.__no378Rout.draft,latestMessage:window.__no378Rout.latest?.message||null}));
  assert.equal(routDraftAudit.terminated,true,'stale Worker with changed movement state must be invalidated');
  assert.equal(routDraftAudit.pending.hasDraft,true,'valid draft must be retained when a different unit routs');
  assert.equal(routDraftAudit.draft.unitId,'A','draft ownership must remain with surviving A');
  assert.ok(routDraftAudit.latestMessage.units.some(u=>u.id==='A'&&u.route),'replacement Worker must include A draft route');
  assert.ok(!routDraftAudit.latestMessage.units.some(u=>u.id==='B'&&u.route),'routed B route must not enter replacement Worker');
  await page.evaluate(()=>{
    const w=window.__no378Rout.latest;
    w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
  });
  const routDraftCommit=await page.evaluate(()=>({a:window.__generalBattleTest.getRoutes().find(u=>u.id==='A').route,s:window.__generalBattleTest.getGlobalMoveSchedule(),draft:window.__generalBattleTest.getRouteDraftInfo()}));
  assert.ok(routDraftCommit.a,'surviving draft owner A route should commit after replacement Worker succeeds');
  assert.deepEqual(routDraftCommit.s.routeIds,['A']);
  assert.equal(routDraftCommit.draft,null);
  record('non-owner rout preserves valid draft through stale Worker error and replanning',async()=>{});

  // No.378: a non-owner manual route removal must also preserve the draft on Worker error.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){this.url=url;this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
      fail(){this.onerror?.()}
    };
    api.reset();
    const route=(x,y,ex,ey)=>({pivot:{x,y},anchor:{x:0,y:0},points:[{x:ex,y:ey}],index:0,finalAngle:Math.atan2(ey-y,ex-x),settling:false});
    const a=api.getState().units.find(u=>u.id==='A'),b=api.getState().units.find(u=>u.id==='B');
    api.setUnit('B',{route:route(b.x,b.y,b.x+30,b.y+120)});
    api.setRouteDraftForTest('A',route(a.x,a.y,a.x+120,a.y+10));
    api.commitRouteDraft();
    const stale=workers.at(-1);
    api.setUnit('B',{route:null});
    stale.fail();
    window.__no378Removal={stale,latest:workers.at(-1),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo()};
  });
  const removalDraftAudit=await page.evaluate(()=>({terminated:window.__no378Removal.stale.terminated,pending:window.__no378Removal.pending,draft:window.__no378Removal.draft,latestMessage:window.__no378Removal.latest?.message||null}));
  assert.equal(removalDraftAudit.terminated,true);
  assert.equal(removalDraftAudit.pending.hasDraft,true,'valid draft must survive another unit route removal');
  assert.equal(removalDraftAudit.draft.unitId,'A');
  assert.ok(removalDraftAudit.latestMessage.units.some(u=>u.id==='A'&&u.route));
  assert.ok(!removalDraftAudit.latestMessage.units.some(u=>u.id==='B'&&u.route));
  await page.evaluate(()=>{
    const w=window.__no378Removal.latest;
    w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
  });
  const removalDraftCommit=await page.evaluate(()=>({a:window.__generalBattleTest.getRoutes().find(u=>u.id==='A').route,s:window.__generalBattleTest.getGlobalMoveSchedule()}));
  assert.ok(removalDraftCommit.a);
  assert.deepEqual(removalDraftCommit.s.routeIds,['A']);
  record('non-owner route removal preserves valid draft through stale Worker error and replanning',async()=>{});


  // No.379: scenario loading replaces unit objects; a pending draft must not attach to the new A.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__fakeMoveWorkers=workers;
    window.Worker=class {
      constructor(url){this.url=url;this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
      fail(){this.onerror?.()}
    };
    api.reset();
    const route=(x,y,ex,ey)=>({pivot:{x,y},anchor:{x:0,y:0},anchorSection:2,points:[{x:ex,y:ey}],index:0,finalAngle:Math.atan2(ey-y,ex-x),globalStartAt:0,settling:false});
    const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    api.setUnit('B',{route:route(b.x,b.y,b.x+30,b.y+120)});
    api.setRouteDraftForTest('A',route(a.x,a.y,a.x+120,a.y+10));
    api.commitRouteDraft();
    const oldWorker=workers.at(-1),oldA=api.getUnitRefForTest('A');
    api.saveScenario();
    api.loadScenario();
    const loadedA=api.getUnitRefForTest('A');
    window.__no379Load={oldWorker,oldA,loadedA,latest:workers.at(-1),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),routes:api.getRoutes()};
  });
  const loadDraftAudit=await page.evaluate(()=>({oldTerminated:window.__no379Load.oldWorker.terminated,oldRefReplaced:window.__no379Load.oldA!==window.__no379Load.loadedA,pending:window.__no379Load.pending,draft:window.__no379Load.draft,latestMessage:window.__no379Load.latest?.message||null,routes:window.__no379Load.routes.map(u=>({id:u.id,route:!!u.route}))}));
  assert.equal(loadDraftAudit.oldTerminated,true,'scenario load must terminate pending Worker');
  assert.equal(loadDraftAudit.oldRefReplaced,true,'scenario load must replace unit object references');
  assert.equal(loadDraftAudit.draft,null,'scenario load must discard old route draft');
  assert.equal(loadDraftAudit.pending.hasDraft,false);
  assert.ok(!loadDraftAudit.latestMessage.units.some(u=>u.id==='A'&&u.route),'old A draft must not attach to newly loaded A');
  assert.ok(loadDraftAudit.latestMessage.units.some(u=>u.id==='B'&&u.route),'saved committed B route must be restored');
  await page.evaluate(()=>{
    const old=window.__no379Load.oldWorker,latest=window.__no379Load.latest,api=window.__generalBattleTest;
    old.reply({taskId:old.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    old.fail();
    window.__no379Load.afterStale={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),routes:api.getRoutes().map(u=>({id:u.id,route:!!u.route}))};
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
  });
  const loadAfterStale=await page.evaluate(()=>({pending:window.__no379Load.afterStale.pending,draft:window.__no379Load.afterStale.draft,routes:window.__no379Load.afterStale.routes,schedule:window.__generalBattleTest.getGlobalMoveSchedule()}));
  assert.equal(loadAfterStale.pending.hasDraft,false,'stale success/error must not recreate old draft');
  assert.equal(loadAfterStale.draft,null);
  assert.ok(!loadAfterStale.routes.find(u=>u.id==='A').route,'old draft route must remain absent after stale responses');
  assert.deepEqual(loadAfterStale.schedule.routeIds,['B'],'only saved committed B route should be scheduled');
  record('scenario load replaces unit objects and stale Worker responses cannot restore old draft',async()=>{});

  // No.379: reset regenerates units and clears any pending draft ownership.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class {
      constructor(url){this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
      fail(){this.onerror?.()}
    };
    api.reset();
    const a=api.getUnitRefForTest('A');
    const route={pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+80,y:a.y}],index:0,finalAngle:0,settling:false};
    api.setRouteDraftForTest('A',route);
    api.commitRouteDraft();
    const oldWorker=workers.at(-1),oldA=api.getUnitRefForTest('A');
    api.reset();
    const newA=api.getUnitRefForTest('A');
    oldWorker.reply({taskId:oldWorker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    oldWorker.fail();
    window.__no379Reset={oldWorker,oldA,newA,pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),routes:api.getRoutes(),schedule:api.getGlobalMoveSchedule()};
  });
  const resetDraftAudit=await page.evaluate(()=>({terminated:window.__no379Reset.oldWorker.terminated,oldRefReplaced:window.__no379Reset.oldA!==window.__no379Reset.newA,pending:window.__no379Reset.pending,draft:window.__no379Reset.draft,routes:window.__no379Reset.routes.map(u=>({id:u.id,route:!!u.route})),schedule:window.__no379Reset.schedule}));
  assert.equal(resetDraftAudit.terminated,true);
  assert.equal(resetDraftAudit.oldRefReplaced,true);
  assert.equal(resetDraftAudit.pending,null);
  assert.equal(resetDraftAudit.draft,null);
  assert.ok(resetDraftAudit.routes.every(u=>!u.route),'reset units must not inherit old draft or routes');
  assert.equal(resetDraftAudit.schedule,null);
  record('reset regenerates units and stale Worker success/error cannot restore prior draft or schedule',async()=>{});


  // No.380: Worker construction exceptions must unwind pending state and restore playback.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest;
    api.reset();api.saveScenario();
    const a=api.getUnitRefForTest('A');
    const route={pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+90,y:a.y+20}],index:0,finalAngle:0,settling:false};
    api.setRouteDraftForTest('A',route);api.setRunning(true);
    window.Worker=class {constructor(){throw new Error('constructor failed')}};
    api.commitRouteDraft();
    window.__no380Constructor={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),commitDisabled:document.querySelector('#commitRoute').disabled,cancelDisabled:document.querySelector('#cancelRouteDraft').disabled};
    api.loadScenario();
    window.__no380AfterLoad={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),routes:api.getRoutes()};
  });
  const constructorFailure=await page.evaluate(()=>({pending:window.__no380Constructor.pending,draft:window.__no380Constructor.draft,running:window.__no380Constructor.state.running,commitDisabled:window.__no380Constructor.commitDisabled,cancelDisabled:window.__no380Constructor.cancelDisabled,afterLoad:window.__no380AfterLoad}));
  assert.equal(constructorFailure.pending,null);
  assert.equal(constructorFailure.draft.unitId,'A');
  assert.equal(constructorFailure.running,true);
  assert.equal(constructorFailure.commitDisabled,false);
  assert.equal(constructorFailure.cancelDisabled,false);
  assert.equal(constructorFailure.afterLoad.pending,null);
  assert.equal(constructorFailure.afterLoad.draft,null);
  assert.equal(constructorFailure.afterLoad.state.running,false);
  assert.ok(constructorFailure.afterLoad.routes.every(u=>!u.route));
  record('Worker constructor exception unwinds pending, preserves editable draft and restores playback; scenario load clears failed state',async()=>{});

  // No.380: postMessage exceptions must also terminate the newly-created Worker.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    api.reset();
    const a=api.getUnitRefForTest('A');
    const route={pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+80,y:a.y+10}],index:0,finalAngle:0,settling:false};
    api.setRouteDraftForTest('A',route);api.setRunning(true);
    window.Worker=class {
      constructor(){this.terminated=false;workers.push(this)}
      postMessage(){throw new Error('postMessage failed')}
      terminate(){this.terminated=true}
    };
    api.commitRouteDraft();
    window.__no380PostMessage={worker:workers[0],pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),commitDisabled:document.querySelector('#commitRoute').disabled,cancelDisabled:document.querySelector('#cancelRouteDraft').disabled};
    api.reset();
    window.__no380AfterReset={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),routes:api.getRoutes()};
  });
  const postMessageFailure=await page.evaluate(()=>({terminated:window.__no380PostMessage.worker.terminated,pending:window.__no380PostMessage.pending,draft:window.__no380PostMessage.draft,running:window.__no380PostMessage.state.running,commitDisabled:window.__no380PostMessage.commitDisabled,cancelDisabled:window.__no380PostMessage.cancelDisabled,afterReset:window.__no380AfterReset}));
  assert.equal(postMessageFailure.terminated,true);
  assert.equal(postMessageFailure.pending,null);
  assert.equal(postMessageFailure.draft.unitId,'A');
  assert.equal(postMessageFailure.running,true);
  assert.equal(postMessageFailure.commitDisabled,false);
  assert.equal(postMessageFailure.cancelDisabled,false);
  assert.equal(postMessageFailure.afterReset.pending,null);
  assert.equal(postMessageFailure.afterReset.draft,null);
  assert.equal(postMessageFailure.afterReset.state.running,false);
  assert.ok(postMessageFailure.afterReset.routes.every(u=>!u.route));
  record('postMessage exception terminates Worker, restores playback and leaves no state after reset',async()=>{});


  // No.381: candidate conflict must not replace an already active schedule.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no381Workers=workers;
    window.Worker=class {
      constructor(){this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
      fail(){this.onerror?.()}
    };
    api.reset();
    const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),globalStartAt:0,settling:false});
    api.setUnit('A',{route:route(a,120,0)});
    api.requestGlobalMoveSchedule();
    const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,0,0],end:8,minGap:20});
    api.setRouteDraftForTest('B',route(b,0,130));
    api.setRunning(true);
    api.commitRouteDraft();
    const candidate=workers.at(-1);
    const before=api.getGlobalMoveSchedule();
    const aStart=api.getRoutes().find(u=>u.id==='A').route.globalStartAt;
    candidate.reply({taskId:candidate.message.taskId,ok:false,reason:'no-safe-order',conflict:{unitA:'A',unitB:'B',distance:12,time:2}});
    window.__no381Conflict={candidate,before,after:api.getGlobalMoveSchedule(),aStart,aAfter:api.getRoutes().find(u=>u.id==='A').route.globalStartAt,draft:api.getRouteDraftInfo(),pending:api.getGlobalMovePending(),state:api.getState(),buttons:{commit:document.querySelector('#commitRoute').disabled,cancel:document.querySelector('#cancelRouteDraft').disabled}};
    api.cancelRouteDraft();
    window.__no381Cancel={worker:workers.at(-1),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),aRoute:api.getRoutes().find(u=>u.id==='A').route};
  });
  const conflictAudit=await page.evaluate(()=>({terminated:window.__no381Conflict.candidate.terminated,before:window.__no381Conflict.before,after:window.__no381Conflict.after,aStart:window.__no381Conflict.aStart,aAfter:window.__no381Conflict.aAfter,draft:window.__no381Conflict.draft,pending:window.__no381Conflict.pending,running:window.__no381Conflict.state.running,buttons:window.__no381Conflict.buttons,cancel:window.__no381Cancel}));
  assert.equal(conflictAudit.terminated,true);
  assert.equal(conflictAudit.after.status,'candidate-blocked');
  assert.deepEqual(conflictAudit.after.routeIds,conflictAudit.before.routeIds);
  assert.equal(conflictAudit.aAfter,conflictAudit.aStart,'existing route start must not be changed by candidate conflict');
  assert.equal(conflictAudit.draft.unitId,'B');
  assert.equal(conflictAudit.pending,null);
  assert.equal(conflictAudit.running,true);
  assert.equal(conflictAudit.buttons.commit,false);
  assert.equal(conflictAudit.buttons.cancel,false);
  assert.equal(conflictAudit.cancel.draft,null);
  assert.equal(conflictAudit.cancel.pending?.hasDraft??false,false);
  assert.deepEqual(conflictAudit.cancel.worker.message.units.filter(u=>u.route).map(u=>u.id),['A']);
  assert.equal(conflictAudit.cancel.schedule.status,'candidate-blocked','old schedule remains until replacement reservation resolves');
  await page.evaluate(()=>{const w=window.__no381Cancel.worker;w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,0,0],end:8,minGap:20});});
  assert.deepEqual((await page.evaluate(()=>window.__generalBattleTest.getGlobalMoveSchedule())).routeIds,['A']);
  record('candidate conflict preserves active schedule; draft cancel re-reserves only existing route',async()=>{});

  // No.381: candidate Worker error preserves the active schedule and is cancellable.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no381ErrorWorkers=workers;
    window.Worker=class {
      constructor(){this.terminated=false;workers.push(this)}
      postMessage(message){this.message=message}
      terminate(){this.terminated=true}
      reply(data){this.onmessage?.({data})}
      fail(){this.onerror?.()}
    };
    api.reset();
    const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),globalStartAt:0,settling:false});
    api.setUnit('A',{route:route(a,115,0)});
    api.requestGlobalMoveSchedule();
    const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[7,0,0],end:7,minGap:20});
    api.setRouteDraftForTest('B',route(b,0,125));
    api.setRunning(true);
    api.commitRouteDraft();
    const candidate=workers.at(-1);
    const before=api.getGlobalMoveSchedule();
    const aStart=api.getRoutes().find(u=>u.id==='A').route.globalStartAt;
    candidate.fail();
    window.__no381Error={candidate,before,after:api.getGlobalMoveSchedule(),aStart,aAfter:api.getRoutes().find(u=>u.id==='A').route.globalStartAt,draft:api.getRouteDraftInfo(),pending:api.getGlobalMovePending(),state:api.getState(),buttons:{commit:document.querySelector('#commitRoute').disabled,cancel:document.querySelector('#cancelRouteDraft').disabled}};
    api.cancelRouteDraft();
    window.__no381ErrorCancel={worker:workers.at(-1),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule()};
  });
  const errorAudit=await page.evaluate(()=>({terminated:window.__no381Error.candidate.terminated,before:window.__no381Error.before,after:window.__no381Error.after,aStart:window.__no381Error.aStart,aAfter:window.__no381Error.aAfter,draft:window.__no381Error.draft,pending:window.__no381Error.pending,running:window.__no381Error.state.running,buttons:window.__no381Error.buttons,cancel:window.__no381ErrorCancel}));
  assert.equal(errorAudit.terminated,true);
  assert.deepEqual(errorAudit.after.routeIds,errorAudit.before.routeIds);
  assert.equal(errorAudit.after.status,'candidate-blocked','candidate Worker error preserves the prior schedule until retry resolves');
  assert.equal(errorAudit.after.lastError,'worker-error');
  assert.equal(errorAudit.aAfter,errorAudit.aStart);
  assert.equal(errorAudit.draft.unitId,'B');
  assert.equal(errorAudit.pending,null);
  assert.equal(errorAudit.running,true);
  assert.equal(errorAudit.buttons.commit,false);
  assert.equal(errorAudit.buttons.cancel,false);
  assert.equal(errorAudit.cancel.draft,null);
  assert.equal(errorAudit.cancel.pending.hasDraft,false);
  assert.deepEqual(errorAudit.cancel.worker.message.units.filter(u=>u.route).map(u=>u.id),['A']);
  assert.equal(errorAudit.cancel.schedule.status,'candidate-blocked','the previous schedule remains visible while its replacement Worker is pending');
  await page.evaluate(()=>{const w=window.__no381ErrorCancel.worker;w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[7,0,0],end:7,minGap:20});});
  const errorRetrySchedule=await page.evaluate(()=>window.__generalBattleTest.getGlobalMoveSchedule());
  assert.deepEqual(errorRetrySchedule.routeIds,['A']);
  assert.equal(errorRetrySchedule.status,'scheduled');
  assert.equal(errorRetrySchedule.lastError,undefined);
  record('candidate Worker error preserves active schedule; draft cancel re-reserves only existing route',async()=>{});


  // No.382: while candidate B is pending, removal of existing A must replan B only.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no382RemoveWorkers=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.()}};
    api.reset();
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),globalStartAt:0,settling:false});
    const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    api.setUnit('A',{route:route(a,115,0)});api.requestGlobalMoveSchedule();
    const initial=workers.at(-1);initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[7,0,0],end:7,minGap:20});
    api.setRouteDraftForTest('B',route(b,0,125));api.commitRouteDraft();
    const candidate=workers.at(-1),before=api.getGlobalMoveSchedule();
    api.setUnit('A',{route:null});candidate.reply({taskId:candidate.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no382Remove={candidate,latest:workers.at(-1),before,pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),routes:api.getRoutes()};
  });
  const remove382=await page.evaluate(()=>({terminated:window.__no382Remove.candidate.terminated,latest:window.__no382Remove.latest?.message,pending:window.__no382Remove.pending,draft:window.__no382Remove.draft,before:window.__no382Remove.before,schedule:window.__no382Remove.schedule,routes:window.__no382Remove.routes}));
  assert.equal(remove382.terminated,true,'stale candidate Worker must be terminated after A route removal');
  assert.equal(remove382.pending.hasDraft,true);assert.equal(remove382.draft.unitId,'B');
  assert.deepEqual(remove382.latest.units.filter(u=>u.route).map(u=>u.id),['B'],'replacement plan must contain B draft only');
  assert.equal(remove382.schedule.status,'scheduled');assert.deepEqual(remove382.schedule.routeIds,['A'],'old A schedule is retained only while replacement is pending');
  await page.evaluate(()=>{const w=window.__no382Remove.latest;w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});});
  const removeCommit=await page.evaluate(()=>({schedule:window.__generalBattleTest.getGlobalMoveSchedule(),routes:window.__generalBattleTest.getRoutes(),draft:window.__generalBattleTest.getRouteDraftInfo()}));
  assert.deepEqual(removeCommit.schedule.routeIds,['B']);assert.equal(removeCommit.routes.find(u=>u.id==='A').route,null);assert.ok(removeCommit.routes.find(u=>u.id==='B').route);assert.equal(removeCommit.draft,null);
  record('existing A route removal during B candidate pending replans and commits B only',async()=>{});

  // No.382: A rout during B candidate pending must not be confused with B draft ownership.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no382RoutWorkers=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.()}};
    api.reset();
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),globalStartAt:0,settling:false});
    const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    api.setUnit('A',{route:route(a,115,0)});api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[7,0,0],end:7,minGap:20});
    api.setRouteDraftForTest('B',route(b,0,125));api.commitRouteDraft();
    const candidate=workers.at(-1);api.setUnit('A',{routed:true,route:null});candidate.fail();
    window.__no382Rout={candidate,latest:workers.at(-1),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),routes:api.getRoutes()};
  });
  const rout382=await page.evaluate(()=>({terminated:window.__no382Rout.candidate.terminated,latest:window.__no382Rout.latest?.message,pending:window.__no382Rout.pending,draft:window.__no382Rout.draft,schedule:window.__no382Rout.schedule,routes:window.__no382Rout.routes}));
  assert.equal(rout382.terminated,true);assert.equal(rout382.pending.hasDraft,true);assert.equal(rout382.draft.unitId,'B');
  assert.deepEqual(rout382.latest.units.filter(u=>u.route).map(u=>u.id),['B'],'routed A must be excluded while B draft survives');
  assert.deepEqual(rout382.schedule.routeIds,['A'],'old schedule is not marked complete while B replacement is pending');
  await page.evaluate(()=>{const w=window.__no382Rout.latest;w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});});
  const routCommit=await page.evaluate(()=>({schedule:window.__generalBattleTest.getGlobalMoveSchedule(),routes:window.__generalBattleTest.getRoutes(),draft:window.__generalBattleTest.getRouteDraftInfo(),units:window.__generalBattleTest.getState().units}));
  assert.deepEqual(routCommit.schedule.routeIds,['B']);assert.equal(routCommit.schedule.status,'scheduled');assert.equal(routCommit.routes.find(u=>u.id==='A').route,null);assert.equal(routCommit.draft,null);assert.equal(routCommit.units.find(u=>u.id==='A').routed,true);
  record('existing A rout during B candidate Worker error preserves and replans B draft',async()=>{});

  // No.382: natural A arrival while candidate B is pending must not complete the old A-only schedule.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no382ArrivalWorkers=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.()}};
    api.reset();
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),globalStartAt:0,settling:false});
    const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    api.setUnit('A',{route:route(a,115,0)});api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[7,0,0],end:7,minGap:20});
    api.setRouteDraftForTest('B',route(b,0,125));api.commitRouteDraft();
    const candidate=workers.at(-1),arrivalTime=api.getState().elapsed;
    api.setUnit('A',{route:null,routeCompletedAt:arrivalTime});api.updateGlobalMovementSchedule();
    window.__no382Arrival={candidate,latest:workers.at(-1),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),arrivalTime,units:api.getState().units};
  });
  const arrival382=await page.evaluate(()=>({terminated:window.__no382Arrival.candidate.terminated,latest:window.__no382Arrival.latest?.message,pending:window.__no382Arrival.pending,draft:window.__no382Arrival.draft,schedule:window.__no382Arrival.schedule,arrivalTime:window.__no382Arrival.arrivalTime,units:window.__no382Arrival.units}));
  assert.equal(arrival382.terminated,true,'arrival state change must invalidate the old candidate Worker');
  assert.equal(arrival382.pending.hasDraft,true);assert.equal(arrival382.draft.unitId,'B');
  assert.deepEqual(arrival382.latest.units.filter(u=>u.route).map(u=>u.id),['B']);
  assert.equal(arrival382.schedule.status,'scheduled');assert.deepEqual(arrival382.schedule.routeIds,['A']);
  assert.equal(arrival382.schedule.completedAt,undefined,'old A-only schedule must not be marked complete while B draft is pending');
  assert.equal(arrival382.units.find(u=>u.id==='A').routeCompletedAt,arrival382.arrivalTime);
  await page.evaluate(()=>{const w=window.__no382Arrival.latest;w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});});
  const arrivalCommit=await page.evaluate(()=>({schedule:window.__generalBattleTest.getGlobalMoveSchedule(),routes:window.__generalBattleTest.getRoutes(),draft:window.__generalBattleTest.getRouteDraftInfo(),units:window.__generalBattleTest.getState().units}));
  assert.deepEqual(arrivalCommit.schedule.routeIds,['B']);assert.equal(arrivalCommit.schedule.status,'scheduled');assert.equal(arrivalCommit.schedule.completedAt,undefined);assert.equal(arrivalCommit.routes.find(u=>u.id==='A').route,null);assert.ok(arrivalCommit.routes.find(u=>u.id==='B').route);assert.equal(arrivalCommit.draft,null);
  record('natural A arrival during B candidate pending never completes old schedule and B is independently scheduled',async()=>{});


  // No.383: sequential A/C state changes, B draft edit, then cancellation; only latest intent survives.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no383Workers=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.()}};
    api.reset();
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),globalStartAt:0,settling:false});
    const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B'),c=api.getUnitRefForTest('C');
    api.setUnit('A',{route:route(a,110,0)});api.setUnit('C',{route:route(c,-110,0)});
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,0,8],end:8,minGap:20});
    api.setRouteDraftForTest('B',route(b,0,120));api.commitRouteDraft();
    const candidate0=workers.at(-1);
    api.setUnit('A',{route:null});
    candidate0.reply({taskId:candidate0.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[6,0,6],end:6,minGap:20});
    const afterA=workers.at(-1);
    api.setUnit('C',{route:null,routed:true});
    afterA.fail();
    const afterC=workers.at(-1);
    const editedRoute=route(b,35,145),editedExpectedX=editedRoute.points[0].x;
    api.setRouteDraftForTest('B',editedRoute);api.commitRouteDraft();
    const afterEdit=workers.at(-1);
    window.__no383Stage={initial,candidate0,afterA,afterC,afterEdit,editedExpectedX,afterAInput:afterA.message,afterCInput:afterC.message,afterEditInput:afterEdit.message};
  });
  const stage383=await page.evaluate(()=>({workers:window.__no383Stage,pending:window.__generalBattleTest.getGlobalMovePending(),draft:window.__generalBattleTest.getRouteDraftInfo()}));
  assert.equal(stage383.workers.candidate0.terminated,true,'A state change invalidates original candidate Worker');
  assert.equal(stage383.workers.afterA.terminated,true,'C state change invalidates first replacement Worker');
  assert.equal(stage383.workers.afterC.terminated,true,'B edit invalidates second replacement Worker');
  assert.deepEqual(stage383.workers.afterAInput.units.filter(u=>u.route).map(u=>u.id),['B','C']);
  assert.deepEqual(stage383.workers.afterCInput.units.filter(u=>u.route).map(u=>u.id),['B']);
  assert.deepEqual(stage383.workers.afterEditInput.units.filter(u=>u.route).map(u=>u.id),['B']);
  assert.equal(stage383.workers.afterEditInput.units.find(u=>u.id==='B').route.points[0].x,stage383.workers.editedExpectedX,'latest edited route geometry must reach Worker');
  assert.equal(stage383.pending.hasDraft,true);assert.equal(stage383.draft.unitId,'B');

  // Old successes/errors must not replace the newest edited-draft Worker.
  await page.evaluate(()=>{
    const {candidate0,afterA,afterC}=window.__no383Stage;
    candidate0.reply({taskId:candidate0.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,0,1],end:1,minGap:20});
    afterA.fail();afterC.reply({taskId:afterC.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,0,1],end:1,minGap:20});
    window.__no383AfterStale={pending:window.__generalBattleTest.getGlobalMovePending(),draft:window.__generalBattleTest.getRouteDraftInfo(),latest:window.__no383Stage.afterEdit};
  });
  const stale383=await page.evaluate(()=>window.__no383AfterStale);
  assert.equal(stale383.pending.taskId,stage383.pending.taskId,'late prior Worker responses must not replace current task');
  assert.equal(stale383.draft.unitId,'B');assert.equal(stale383.latest.terminated,false);

  // Cancel the edited draft while its Worker is pending; no stale response may resurrect it.
  await page.evaluate(()=>{window.__generalBattleTest.cancelRouteDraft();window.__no383AfterCancel={pending:window.__generalBattleTest.getGlobalMovePending(),draft:window.__generalBattleTest.getRouteDraftInfo(),schedule:window.__generalBattleTest.getGlobalMoveSchedule(),latest:window.__no383Stage.afterEdit};});
  const cancel383=await page.evaluate(()=>window.__no383AfterCancel);
  assert.equal(cancel383.pending,null);assert.equal(cancel383.draft,null);assert.equal(cancel383.schedule.status,'interrupted');assert.equal(cancel383.schedule.reason,'route-removed');
  assert.equal(cancel383.latest.terminated,true,'cancel terminates latest pending Worker');
  await page.evaluate(()=>{const w=window.__no383Stage.afterEdit;w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[4,0,0],end:4,minGap:20});w.fail();});
  const afterCancel383=await page.evaluate(()=>({pending:window.__generalBattleTest.getGlobalMovePending(),draft:window.__generalBattleTest.getRouteDraftInfo(),schedule:window.__generalBattleTest.getGlobalMoveSchedule(),routes:window.__generalBattleTest.getRoutes(),units:window.__generalBattleTest.getState().units}));
  assert.equal(afterCancel383.pending,null);assert.equal(afterCancel383.draft,null);assert.equal(afterCancel383.schedule.status,'interrupted');assert.equal(afterCancel383.schedule.reason,'route-removed');
  assert.equal(afterCancel383.routes.find(u=>u.id==='B').route,null);
  assert.equal(afterCancel383.units.find(u=>u.id==='C').routed,true);
  record('sequential A/C changes, B draft edit, stale Worker ordering, and final cancellation preserve latest intent',async()=>{});


  // No.384: playback state survives replan generations.
  const no384Setup=async(initiallyRunning,changeKind)=>{
    await page.evaluate(({initiallyRunning,changeKind})=>{
      const api=window.__generalBattleTest,workers=[];window.__no384Workers=workers;
      window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.()}};
      api.reset();const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
      const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
      api.setUnit('A',{route:route(a,110,0)});api.setRouteDraftForTest('B',route(b,0,120));api.setRunning(initiallyRunning);api.commitRouteDraft();
      const first=workers.at(-1);api.setUnit('A',{route:null});if(changeKind==='error')first.fail();else first.reply({taskId:first.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[4,0,0],end:4,minGap:20});
      const latest=workers.at(-1);window.__no384Before={first,latest,pending:api.getGlobalMovePending(),running:api.getState().running,draft:api.getRouteDraftInfo()};
      latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
      window.__no384After={running:api.getState().running,pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule()};
    },{initiallyRunning,changeKind});
    return page.evaluate(()=>({firstTerminated:window.__no384Before.first.terminated,pending:window.__no384Before.pending,runningBefore:window.__no384Before.running,draftBefore:window.__no384Before.draft,after:window.__no384After}));
  };
  const running384=await no384Setup(true,'success');
  assert.equal(running384.firstTerminated,true);assert.equal(running384.pending.wasRunning,true);assert.equal(running384.runningBefore,false);
  assert.equal(running384.after.running,true);assert.equal(running384.after.pending,null);assert.equal(running384.after.draft,null);assert.deepEqual(running384.after.schedule.routeIds,['B']);
  record('initial running is restored after successive reservation generations',async()=>{});
  const paused384=await no384Setup(false,'error');
  assert.equal(paused384.firstTerminated,true);assert.equal(paused384.pending.wasRunning,false);assert.equal(paused384.runningBefore,false);
  assert.equal(paused384.after.running,false);assert.equal(paused384.after.pending,null);assert.deepEqual(paused384.after.schedule.routeIds,['B']);
  record('initial paused state survives stale Worker error and latest success',async()=>{});

  // Latest Worker failure restores the original running state and preserves editable draft.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no384ErrorWorkers=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.()}};
    api.reset();const b=api.getUnitRefForTest('B'),route={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+30,y:b.y+125}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setRouteDraftForTest('B',route);api.setRunning(true);api.commitRouteDraft();const latest=workers.at(-1);latest.fail();
    window.__no384Error={latest,pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,buttons:{commit:document.querySelector('#commitRoute').disabled,cancel:document.querySelector('#cancelRouteDraft').disabled}};
  });
  const error384=await page.evaluate(()=>({terminated:window.__no384Error.latest.terminated,pending:window.__no384Error.pending,draft:window.__no384Error.draft,running:window.__no384Error.running,buttons:window.__no384Error.buttons}));
  assert.equal(error384.terminated,true);assert.equal(error384.pending,null);assert.equal(error384.draft.unitId,'B');assert.equal(error384.running,true);assert.deepEqual(error384.buttons,{commit:false,cancel:false});
  record('latest Worker error restores running and keeps candidate draft editable',async()=>{});

  // Cancelling an initially-paused draft must not resume or allow stale responses to resurrect it.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no384CancelWorkers=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.()}};
    api.reset();const b=api.getUnitRefForTest('B'),route={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+20,y:b.y+120}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setRouteDraftForTest('B',route);api.setRunning(false);api.commitRouteDraft();const latest=workers.at(-1);api.cancelRouteDraft();
    const before={latest,pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,schedule:api.getGlobalMoveSchedule()};
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});latest.fail();
    window.__no384Cancel={before,after:{pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,schedule:api.getGlobalMoveSchedule(),routes:api.getRoutes()}};
  });
  const cancel384=await page.evaluate(()=>({terminated:window.__no384Cancel.before.latest.terminated,pending:window.__no384Cancel.before.pending,draft:window.__no384Cancel.before.draft,runningBefore:window.__no384Cancel.before.running,scheduleBefore:window.__no384Cancel.before.schedule,after:window.__no384Cancel.after}));
  assert.equal(cancel384.terminated,true);assert.equal(cancel384.pending,null);assert.equal(cancel384.draft,null);assert.equal(cancel384.runningBefore,false);assert.equal(cancel384.scheduleBefore,null);
  assert.equal(cancel384.after.pending,null);assert.equal(cancel384.after.draft,null);assert.equal(cancel384.after.running,false);assert.equal(cancel384.after.schedule,null);assert.equal(cancel384.after.routes.find(u=>u.id==='B').route,null);
  record('paused draft cancellation remains paused and stale Worker responses remain inert',async()=>{});


  // No.385: replacing a candidate draft keeps the original playback state.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no385ReplaceWorkers=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.()}};
    api.reset();const b=api.getUnitRefForTest('B'),c=api.getUnitRefForTest('C');
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    api.setRouteDraftForTest('B',route(b,0,100));api.setRunning(true);api.commitRouteDraft();const first=workers.at(-1);
    api.setRouteDraftForTest('C',route(c,0,130));api.commitRouteDraft();const latest=workers.at(-1);
    window.__no385ReplaceBefore={first,latest,pending:api.getGlobalMovePending(),running:api.getState().running,draft:api.getRouteDraftInfo()};
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no385ReplaceAfter={running:api.getState().running,pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule()};
  });
  const replace385=await page.evaluate(()=>({firstTerminated:window.__no385ReplaceBefore.first.terminated,pending:window.__no385ReplaceBefore.pending,runningBefore:window.__no385ReplaceBefore.running,draftBefore:window.__no385ReplaceBefore.draft,after:window.__no385ReplaceAfter}));
  assert.equal(replace385.firstTerminated,true);assert.equal(replace385.pending.wasRunning,true);assert.equal(replace385.runningBefore,false);assert.equal(replace385.draftBefore.unitId,'C');
  assert.equal(replace385.after.running,true);assert.equal(replace385.after.pending,null);assert.equal(replace385.after.draft,null);assert.deepEqual(replace385.after.schedule.routeIds,['C']);
  record('candidate draft replacement retains original running state',async()=>{});

  // No.385: conflict failure restores playback and leaves the candidate editable.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.Worker=class{constructor(){workers.push(this)}postMessage(m){this.message=m}terminate(){}reply(d){this.onmessage?.({data:d})}};
    api.reset();const b=api.getUnitRefForTest('B'),route={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+15,y:b.y+130}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setRouteDraftForTest('B',route);api.setRunning(true);api.commitRouteDraft();const latest=workers.at(-1);
    latest.reply({taskId:latest.message.taskId,ok:false,reason:'no-safe-order',conflict:{unitA:'A',unitB:'B',distance:3,time:2}});
    window.__no385Conflict={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,buttons:{commit:document.querySelector('#commitRoute').disabled,cancel:document.querySelector('#cancelRouteDraft').disabled}};
  });
  const conflict385=await page.evaluate(()=>window.__no385Conflict);
  assert.equal(conflict385.pending,null);assert.equal(conflict385.draft.unitId,'B');assert.equal(conflict385.running,true);assert.deepEqual(conflict385.buttons,{commit:false,cancel:false});
  record('candidate conflict restores initially-running playback and preserves editable draft',async()=>{});

  // No.385: Worker startup exception restores running and keeps the draft.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest;api.reset();const b=api.getUnitRefForTest('B'),route={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+20,y:b.y+125}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setRouteDraftForTest('B',route);api.setRunning(true);window.Worker=class{constructor(){throw new Error('simulated Worker constructor failure')}};
    api.commitRouteDraft();window.__no385Startup={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,buttons:{commit:document.querySelector('#commitRoute').disabled,cancel:document.querySelector('#cancelRouteDraft').disabled}};
  });
  const startup385=await page.evaluate(()=>window.__no385Startup);
  assert.equal(startup385.pending,null);assert.equal(startup385.draft.unitId,'B');assert.equal(startup385.running,true);assert.deepEqual(startup385.buttons,{commit:false,cancel:false});
  record('Worker constructor exception restores initial running state and keeps draft editable',async()=>{});

  // No.385: resize during a pending reservation carries wasRunning into the replacement Worker.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no385ResizeWorkers=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();const b=api.getUnitRefForTest('B'),route={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+10,y:b.y+120}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setRouteDraftForTest('B',route);api.setRunning(true);api.commitRouteDraft();const first=workers.at(-1);
    window.__forceCanvasResize();const latest=workers.at(-1);
    window.__no385ResizeBefore={first,latest,pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,route:api.getRoutes().find(u=>u.id==='B').route};
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no385ResizeAfter={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,schedule:api.getGlobalMoveSchedule()};
  });
  const resize385=await page.evaluate(()=>({firstTerminated:window.__no385ResizeBefore.first.terminated,pending:window.__no385ResizeBefore.pending,draft:window.__no385ResizeBefore.draft,runningBefore:window.__no385ResizeBefore.running,route:window.__no385ResizeBefore.route,after:window.__no385ResizeAfter}));
  assert.equal(resize385.firstTerminated,true);assert.equal(resize385.pending.wasRunning,true);assert.equal(resize385.runningBefore,false);assert.equal(resize385.draft.unitId,'B');assert.ok(resize385.draft.points.length>0);
  assert.equal(resize385.after.running,true);assert.equal(resize385.after.pending,null);assert.equal(resize385.after.draft,null);assert.deepEqual(resize385.after.schedule.routeIds,['B']);
  record('resize replacement Worker preserves initial running state and transformed draft',async()=>{});


  // No.386: repeated resize generations preserve the initial running state.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no386Repeated=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();const b=api.getUnitRefForTest('B'),route={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+15,y:b.y+125}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setRouteDraftForTest('B',route);api.setRunning(true);api.commitRouteDraft();const first=workers.at(-1);
    window.__forceCanvasResize();const second=workers.at(-1);window.__forceCanvasResize();const third=workers.at(-1);
    window.__no386RepeatedBefore={firstTerminated:first.terminated,secondTerminated:second.terminated,thirdTerminated:third.terminated,pending:api.getGlobalMovePending(),running:api.getState().running,draft:api.getRouteDraftInfo()};
    third.reply({taskId:third.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no386RepeatedAfter={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,schedule:api.getGlobalMoveSchedule()};
  });
  const repeated386=await page.evaluate(()=>({first:window.__no386RepeatedBefore.firstTerminated,second:window.__no386RepeatedBefore.secondTerminated,third:window.__no386RepeatedBefore.thirdTerminated,pending:window.__no386RepeatedBefore.pending,runningBefore:window.__no386RepeatedBefore.running,draft:window.__no386RepeatedBefore.draft,after:window.__no386RepeatedAfter}));
  assert.equal(repeated386.first,true);assert.equal(repeated386.second,true);assert.equal(repeated386.third,false);assert.equal(repeated386.pending.wasRunning,true);assert.equal(repeated386.runningBefore,false);assert.equal(repeated386.draft.unitId,'B');
  assert.equal(repeated386.after.running,true);assert.equal(repeated386.after.pending,null);assert.equal(repeated386.after.draft,null);assert.deepEqual(repeated386.after.schedule.routeIds,['B']);
  record('two consecutive resize generations preserve initial running state and latest draft',async()=>{});

  // No.386: resizing an ordinary, uncommitted route draft must not promote it to a Worker candidate.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    api.reset();
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}};
    const b=api.getUnitRefForTest('B'),route={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+30,y:b.y+125}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setRouteDraftForTest('B',route);
    const before=api.getRouteDraftInfo();
    window.__forceCanvasResize();
    window.__no386Uncommitted={workers:workers.length,before,after:api.getRouteDraftInfo(),pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),routes:api.getRoutes()};
  });
  const uncommitted386=await page.evaluate(()=>window.__no386Uncommitted);
  assert.equal(uncommitted386.workers,0,'resize must not create a Worker for an uncommitted route draft');
  assert.equal(uncommitted386.before.unitId,'B');assert.equal(uncommitted386.after.unitId,'B');
  assert.equal(uncommitted386.pending,null);assert.equal(uncommitted386.schedule,null);
  assert.equal(uncommitted386.routes.find(u=>u.id==='B').route,null,'unconfirmed draft must not become a committed route');
  record('resize preserves ordinary uncommitted route draft without reserving or committing it',async()=>{});

  // No.386: committed routes without a candidate draft retain initially-paused state through resize.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no386Committed=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();const a=api.getUnitRefForTest('A'),route={pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+140,y:a.y+5}],index:0,finalAngle:0,settling:false};
    api.setUnit('A',{route});api.setRunning(false);api.requestGlobalMoveSchedule();const first=workers.at(-1);window.__forceCanvasResize();const latest=workers.at(-1);
    window.__no386CommittedBefore={first,latest,pending:api.getGlobalMovePending(),running:api.getState().running,draft:api.getRouteDraftInfo()};
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no386CommittedAfter={pending:api.getGlobalMovePending(),running:api.getState().running,schedule:api.getGlobalMoveSchedule()};
  });
  const committed386=await page.evaluate(()=>({first:window.__no386CommittedBefore.first.terminated,pending:window.__no386CommittedBefore.pending,runningBefore:window.__no386CommittedBefore.running,draft:window.__no386CommittedBefore.draft,after:window.__no386CommittedAfter}));
  assert.equal(committed386.first,true);assert.equal(committed386.pending.wasRunning,false);assert.equal(committed386.runningBefore,false);assert.equal(committed386.draft,null);
  assert.equal(committed386.after.running,false);assert.equal(committed386.after.pending,null);assert.deepEqual(committed386.after.schedule.routeIds,['A']);
  record('draftless committed route resize preserves initially-paused state',async()=>{});

  // No.386: constructor failure followed by retry preserves the initial running state.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest;api.reset();const b=api.getUnitRefForTest('B'),route={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+25,y:b.y+120}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setRouteDraftForTest('B',route);api.setRunning(true);window.Worker=class{constructor(){throw new Error('first startup fails')}};
    api.commitRouteDraft();const failed={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running};
    const workers=[];window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.commitRouteDraft();const latest=workers.at(-1);const pending=api.getGlobalMovePending();
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no386Retry={failed,pending,runningAfter:api.getState().running,after:{pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule()}};
  });
  const retry386=await page.evaluate(()=>window.__no386Retry);
  assert.equal(retry386.failed.pending,null);assert.equal(retry386.failed.draft.unitId,'B');assert.equal(retry386.failed.running,true);
  assert.equal(retry386.pending.wasRunning,true);assert.equal(retry386.runningAfter,true);assert.equal(retry386.after.pending,null);assert.equal(retry386.after.draft,null);assert.deepEqual(retry386.after.schedule.routeIds,['B']);
  record('Worker startup retry preserves original running state and commits retained draft',async()=>{});


  // No.387: stale success/error from both pre-resize Worker generations cannot replace the newest plan.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no387Stale=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.()}};
    api.reset();const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    const routeA={pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+125,y:a.y}],index:0,finalAngle:0,settling:false};
    const routeB={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+10,y:b.y+130}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setUnit('A',{route:routeA});api.setRouteDraftForTest('B',routeB);api.setRunning(true);api.commitRouteDraft();const first=workers.at(-1);
    window.__forceCanvasResize();const second=workers.at(-1);window.__forceCanvasResize();const latest=workers.at(-1);
    first.reply({taskId:first.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    second.fail();
    const mid={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,routes:api.getRoutes()};
    const latestTerminatedBeforeReply=latest.terminated;
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no387StaleResult={firstTerminated:first.terminated,secondTerminated:second.terminated,latestTerminatedBeforeReply,latestTerminated:latest.terminated,latestTaskId:latest.message.taskId,mid,after:{pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,schedule:api.getGlobalMoveSchedule(),routes:api.getRoutes()}};
  });
  const stale387=await page.evaluate(()=>window.__no387StaleResult);
  assert.equal(stale387.firstTerminated,true);assert.equal(stale387.secondTerminated,true);assert.equal(stale387.latestTerminatedBeforeReply,false);assert.equal(stale387.latestTerminated,true);
  assert.equal(stale387.mid.pending.taskId,stale387.latestTaskId);assert.equal(stale387.mid.draft.unitId,'B');assert.equal(stale387.mid.running,false);
  assert.equal(stale387.after.pending,null);assert.equal(stale387.after.draft,null);assert.equal(stale387.after.running,true);assert.deepEqual(stale387.after.schedule.routeIds,['A','B']);
  record('stale success and error from consecutive pre-resize Workers cannot supersede latest reservation',async()=>{});

  // No.387: cancelling a resized candidate keeps committed routes and rejects late candidate responses.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no387Cancel=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.()}};
    api.reset();const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    const routeA={pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+135,y:a.y+8}],index:0,finalAngle:0,settling:false};
    const routeB={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+20,y:b.y+135}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setUnit('A',{route:routeA});api.setRouteDraftForTest('B',routeB);api.setRunning(true);api.commitRouteDraft();const first=workers.at(-1);
    window.__forceCanvasResize();const second=workers.at(-1);api.cancelRouteDraft();const latest=workers.at(-1);
    first.fail();second.reply({taskId:second.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    const mid={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running};
    const latestTerminatedBeforeReply=latest.terminated;
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no387CancelResult={firstTerminated:first.terminated,secondTerminated:second.terminated,latestTerminatedBeforeReply,latestTerminated:latest.terminated,mid,after:{pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,schedule:api.getGlobalMoveSchedule(),routes:api.getRoutes()}};
  });
  const cancel387=await page.evaluate(()=>window.__no387CancelResult);
  assert.equal(cancel387.firstTerminated,true);assert.equal(cancel387.secondTerminated,true);assert.equal(cancel387.latestTerminatedBeforeReply,false);assert.equal(cancel387.latestTerminated,true);
  assert.equal(cancel387.mid.draft,null);assert.equal(cancel387.mid.pending.wasRunning,true);assert.equal(cancel387.mid.running,false);
  assert.equal(cancel387.after.pending,null);assert.equal(cancel387.after.draft,null);assert.equal(cancel387.after.running,true);assert.deepEqual(cancel387.after.schedule.routeIds,['A']);
  record('cancel after resize replans committed route only and ignores late candidate success/error',async()=>{});


  // No.388: a natural completion during candidate-draft reservation replans the candidate only.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no388NaturalPending=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    const routeA={pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+130,y:a.y}],index:0,finalAngle:0,settling:false};
    const routeB={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+10,y:b.y+130}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setUnit('A',{route:routeA});api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    api.setRouteDraftForTest('B',routeB);api.setRunning(true);api.commitRouteDraft();const candidate=workers.at(-1);
    const completedAt=api.getState().elapsed+1;api.setUnit('A',{route:null,routeCompletedAt:completedAt});api.updateGlobalMovementSchedule();const latest=workers.at(-1);
    const mid={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running};
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no388NaturalPendingResult={candidateTerminated:candidate.terminated,mid,after:{pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,schedule:api.getGlobalMoveSchedule()}};
  });
  const naturalPending388=await page.evaluate(()=>window.__no388NaturalPendingResult);
  assert.equal(naturalPending388.candidateTerminated,true);assert.equal(naturalPending388.mid.pending.hasDraft,true);assert.equal(naturalPending388.mid.pending.wasRunning,true);
  assert.equal(naturalPending388.after.pending,null);assert.equal(naturalPending388.after.draft,null);assert.equal(naturalPending388.after.running,true);assert.deepEqual(naturalPending388.after.schedule.routeIds,['B']);
  record('natural completion during candidate reservation replans and commits only remaining draft route',async()=>{});

  // No.388: cancellation after a natural completion closes the old schedule as complete.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no388NaturalCancel=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    const routeA={pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+130,y:a.y}],index:0,finalAngle:0,settling:false};
    const routeB={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+10,y:b.y+130}],index:0,finalAngle:Math.PI/2,settling:false};
    api.setUnit('A',{route:routeA});api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    api.setRouteDraftForTest('B',routeB);api.setRunning(true);api.commitRouteDraft();const candidate=workers.at(-1);
    api.setUnit('A',{route:null,routeCompletedAt:api.getState().elapsed+1});api.cancelRouteDraft();
    const after={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),running:api.getState().running,schedule:api.getGlobalMoveSchedule()};
    candidate.reply({taskId:candidate.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no388NaturalCancelResult={candidateTerminated:candidate.terminated,after,late:{pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule()}};
  });
  const naturalCancel388=await page.evaluate(()=>window.__no388NaturalCancelResult);
  assert.equal(naturalCancel388.candidateTerminated,true);assert.equal(naturalCancel388.after.pending,null);assert.equal(naturalCancel388.after.draft,null);assert.equal(naturalCancel388.after.running,true);
  assert.equal(naturalCancel388.after.schedule.active,false);assert.equal(naturalCancel388.after.schedule.status,'complete');assert.ok(Number.isFinite(naturalCancel388.after.schedule.completedAt));
  assert.equal(naturalCancel388.late.pending,null);assert.equal(naturalCancel388.late.draft,null);assert.equal(naturalCancel388.late.schedule.status,'complete');
  record('cancel after natural completion records complete and ignores candidate late success',async()=>{});

  // No.388: manual route removal and rout after cancellation become explicit interruptions.
  await page.evaluate(()=>{
    const run=(kind)=>{
      const api=window.__generalBattleTest,workers=[];window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
      api.reset();const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
      const routeA={pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+130,y:a.y}],index:0,finalAngle:0,settling:false};
      const routeB={pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+10,y:b.y+130}],index:0,finalAngle:Math.PI/2,settling:false};
      api.setUnit('A',{route:routeA});api.requestGlobalMoveSchedule();const initial=workers.at(-1);
      initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
      api.setRouteDraftForTest('B',routeB);api.setRunning(true);api.commitRouteDraft();const candidate=workers.at(-1);
      if(kind==='rout')api.setUnit('A',{routed:true});else api.setUnit('A',{route:null,routeCompletedAt:null});
      api.cancelRouteDraft();return{candidateTerminated:candidate.terminated,running:api.getState().running,pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule()};
    };
    window.__no388Interruptions={removed:run('removed'),routed:run('rout')};
  });
  const interruptions388=await page.evaluate(()=>window.__no388Interruptions);
  for(const item of Object.values(interruptions388)){assert.equal(item.candidateTerminated,true);assert.equal(item.running,true);assert.equal(item.pending,null);assert.equal(item.draft,null);assert.equal(item.schedule.active,false);assert.equal(item.schedule.status,'interrupted')}
  assert.equal(interruptions388.removed.schedule.reason,'route-removed');assert.equal(interruptions388.routed.schedule.reason,'rout-no-valid-routes');
  record('manual removal and rout after candidate cancellation are recorded as interruptions',async()=>{});


  // No.389: natural completion + manual removal must leave only the live survivor.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no389MixedRemoval=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();for(const id of ['A','B','C']){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+100,y:u.y+25}],index:0,finalAngle:0,settling:false}})}
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    const completedAt=api.getState().elapsed+1;api.setUnit('A',{route:null,routeCompletedAt:completedAt});api.setUnit('B',{route:null,routeCompletedAt:null});
    api.updateGlobalMovementSchedule();const latest=workers.at(-1),input=latest.message.units.filter(u=>u.route).map(u=>u.id);
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no389MixedRemovalResult={initialTerminated:initial.terminated,input,after:{schedule:api.getGlobalMoveSchedule(),routes:api.getRoutes(),state:api.getState()}};
  });
  const mixedRemoval389=await page.evaluate(()=>window.__no389MixedRemovalResult);
  assert.equal(mixedRemoval389.initialTerminated,true);assert.deepEqual(mixedRemoval389.input,['C']);
  assert.deepEqual(mixedRemoval389.after.schedule.routeIds,['C']);
  assert.equal(mixedRemoval389.after.routes.find(x=>x.id==='A').route,null);assert.equal(mixedRemoval389.after.routes.find(x=>x.id==='B').route,null);
  assert.ok(mixedRemoval389.after.routes.find(x=>x.id==='C').route);
  assert.ok(Number.isFinite(mixedRemoval389.after.state.units.find(x=>x.id==='A').routeCompletedAt));
  record('natural completion plus manual removal replans only the remaining C route',async()=>{});

  // No.389: natural completion + rout must likewise exclude both terminal units.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no389MixedRout=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();for(const id of ['A','B','C']){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+90,y:u.y+30}],index:0,finalAngle:0,settling:false}})}
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    const completedAt=api.getState().elapsed+1;api.setUnit('A',{route:null,routeCompletedAt:completedAt});api.setUnit('B',{routed:true});
    api.updateGlobalMovementSchedule();const latest=workers.at(-1),input=latest.message.units.filter(u=>u.route).map(u=>u.id);
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    window.__no389MixedRoutResult={initialTerminated:initial.terminated,input,after:{schedule:api.getGlobalMoveSchedule(),routes:api.getRoutes(),state:api.getState()}};
  });
  const mixedRout389=await page.evaluate(()=>window.__no389MixedRoutResult);
  assert.equal(mixedRout389.initialTerminated,true);assert.deepEqual(mixedRout389.input,['C']);
  assert.deepEqual(mixedRout389.after.schedule.routeIds,['C']);
  assert.equal(mixedRout389.after.routes.find(x=>x.id==='A').route,null);
  assert.equal(mixedRout389.after.state.units.find(x=>x.id==='B').routed,true);
  assert.ok(mixedRout389.after.routes.find(x=>x.id==='C').route);
  assert.ok(Number.isFinite(mixedRout389.after.state.units.find(x=>x.id==='A').routeCompletedAt));
  record('natural completion plus rout replans only the remaining C route',async()=>{});

  // No.389: when all scheduled routes are terminal, no completed or routed unit is reintroduced.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];window.__no389AllTerminal=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();for(const id of ['A','B','C']){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+90,y:u.y+30}],index:0,finalAngle:0,settling:false}})}
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    api.setUnit('A',{route:null,routeCompletedAt:api.getState().elapsed+1});api.setUnit('B',{route:null,routeCompletedAt:null});api.setUnit('C',{routed:true});
    api.updateGlobalMovementSchedule();
    window.__no389AllTerminalResult={workers:workers.length,pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),routes:api.getRoutes(),state:api.getState()};
  });
  const allTerminal389=await page.evaluate(()=>window.__no389AllTerminalResult);
  assert.equal(allTerminal389.workers,1,'no empty replacement Worker should be started');
  assert.equal(allTerminal389.pending,null);assert.equal(allTerminal389.schedule.active,false);assert.equal(allTerminal389.schedule.status,'interrupted');
  assert.equal(allTerminal389.routes.find(x=>x.id==='A').route,null);assert.equal(allTerminal389.routes.find(x=>x.id==='B').route,null);
  assert.equal(allTerminal389.state.units.find(x=>x.id==='C').routed,true);
  record('mixed terminal outcomes close the schedule without reintroducing any terminal route',async()=>{});


  // No.390: after a partial replan, the final survivor's natural completion
  // must close the new schedule with a fresh, stable completion timestamp.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no390Natural=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    for(const id of ['A','B','C']){
      const u=api.getUnitRefForTest(id);
      api.setUnit(id,{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+95,y:u.y+25}],index:0,finalAngle:0,settling:false}});
    }
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    api.setUnit('A',{route:null,routeCompletedAt:api.getState().elapsed+1});
    api.setUnit('B',{route:null,routeCompletedAt:null});
    api.updateGlobalMovementSchedule();const partial=workers.at(-1);
    partial.reply({taskId:partial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    const afterPartial=api.getGlobalMoveSchedule();
    const completionElapsed=api.getState().elapsed;
    api.setUnit('C',{route:null,routeCompletedAt:completionElapsed+1});
    api.updateGlobalMovementSchedule();
    const completed=api.getGlobalMoveSchedule();
    api.updateGlobalMovementSchedule();
    window.__no390NaturalResult={initialTerminated:initial.terminated,afterPartial,completed,afterRepeat:api.getGlobalMoveSchedule(),elapsed:completionElapsed,pending:api.getGlobalMovePending()};
  });
  const natural390=await page.evaluate(()=>window.__no390NaturalResult);
  assert.equal(natural390.initialTerminated,true);
  assert.deepEqual(natural390.afterPartial.routeIds,['C']);
  assert.equal(natural390.afterPartial.active,true);
  assert.equal(natural390.afterPartial.status,'scheduled');
  assert.equal(natural390.afterPartial.completedAt,undefined);
  assert.equal(natural390.afterPartial.interruptedAt,undefined);
  assert.equal(natural390.completed.active,false);
  assert.equal(natural390.completed.status,'complete');
  assert.equal(natural390.completed.completedAt,natural390.elapsed);
  assert.equal(natural390.completed.interruptedAt,undefined);
  assert.equal(natural390.completed.reason,undefined);
  assert.deepEqual(natural390.completed.routeIds,['C']);
  assert.equal(natural390.afterRepeat.completedAt,natural390.completed.completedAt,'repeated update must not rewrite completion time');
  assert.equal(natural390.pending,null);
  record('partial replan survivor natural completion closes fresh schedule with stable completedAt',async()=>{});

  // No.390: manual removal after a partial replan records a fresh interruption
  // reason/time, and repeated updates must leave that terminal record untouched.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no390Removed=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    for(const id of ['A','B','C']){
      const u=api.getUnitRefForTest(id);
      api.setUnit(id,{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+90,y:u.y+30}],index:0,finalAngle:0,settling:false}});
    }
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    api.setUnit('A',{route:null,routeCompletedAt:api.getState().elapsed+1});
    api.setUnit('B',{route:null,routeCompletedAt:null});
    api.updateGlobalMovementSchedule();const partial=workers.at(-1);
    partial.reply({taskId:partial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    const afterPartial=api.getGlobalMoveSchedule();
    const interruptedElapsed=api.getState().elapsed;
    api.setUnit('C',{route:null,routeCompletedAt:null});
    api.updateGlobalMovementSchedule();
    const interrupted=api.getGlobalMoveSchedule();
    api.updateGlobalMovementSchedule();
    window.__no390RemovedResult={initialTerminated:initial.terminated,afterPartial,interrupted,afterRepeat:api.getGlobalMoveSchedule(),elapsed:interruptedElapsed,pending:api.getGlobalMovePending()};
  });
  const removed390=await page.evaluate(()=>window.__no390RemovedResult);
  assert.equal(removed390.initialTerminated,true);
  assert.deepEqual(removed390.afterPartial.routeIds,['C']);
  assert.equal(removed390.interrupted.active,false);
  assert.equal(removed390.interrupted.status,'interrupted');
  assert.equal(removed390.interrupted.reason,'route-removed');
  assert.equal(removed390.interrupted.interruptedAt,removed390.elapsed);
  assert.equal(removed390.interrupted.completedAt,undefined);
  assert.equal(removed390.afterRepeat.interruptedAt,removed390.interrupted.interruptedAt);
  assert.equal(removed390.afterRepeat.reason,'route-removed');
  assert.equal(removed390.pending,null);
  record('partial replan survivor manual removal records stable route-removed interruption',async()=>{});

  // No.390: rout of the final survivor uses the rout-specific terminal reason,
  // not route-removed, and does not create an empty replacement Worker.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no390Routed=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    for(const id of ['A','B','C']){
      const u=api.getUnitRefForTest(id);
      api.setUnit(id,{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+85,y:u.y+30},],index:0,finalAngle:0,settling:false}});
    }
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    api.setUnit('A',{route:null,routeCompletedAt:api.getState().elapsed+1});
    api.setUnit('B',{route:null,routeCompletedAt:null});
    api.updateGlobalMovementSchedule();const partial=workers.at(-1);
    partial.reply({taskId:partial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    const afterPartial=api.getGlobalMoveSchedule();
    const workerCount=workers.length,interruptedElapsed=api.getState().elapsed;
    api.setUnit('C',{routed:true});
    api.updateGlobalMovementSchedule();
    const interrupted=api.getGlobalMoveSchedule();
    api.updateGlobalMovementSchedule();
    window.__no390RoutedResult={workerCount,afterPartial,interrupted,afterRepeat:api.getGlobalMoveSchedule(),elapsed:interruptedElapsed,pending:api.getGlobalMovePending()};
  });
  const routed390=await page.evaluate(()=>window.__no390RoutedResult);
  assert.equal(routed390.workerCount,2,'rout must not start an empty replacement Worker');
  assert.deepEqual(routed390.afterPartial.routeIds,['C']);
  assert.equal(routed390.interrupted.active,false);
  assert.equal(routed390.interrupted.status,'interrupted');
  assert.equal(routed390.interrupted.reason,'rout-no-valid-routes');
  assert.equal(routed390.interrupted.interruptedAt,routed390.elapsed);
  assert.equal(routed390.interrupted.completedAt,undefined);
  assert.equal(routed390.afterRepeat.interruptedAt,routed390.interrupted.interruptedAt);
  assert.equal(routed390.afterRepeat.reason,'rout-no-valid-routes');
  assert.equal(routed390.pending,null);
  record('partial replan survivor rout records stable rout-specific interruption without empty Worker',async()=>{});


  // No.391: a fresh reservation after a completed schedule must not inherit
  // completion/interruption metadata from the previous terminal schedule.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no391AfterComplete=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const a=api.getUnitRefForTest('A');
    api.setUnit('A',{route:{pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+110,y:a.y+20}],index:0,finalAngle:0,settling:false}});
    api.requestGlobalMoveSchedule();const first=workers.at(-1);
    first.reply({taskId:first.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    const firstStart=api.getGlobalMoveSchedule().startElapsed;
    const completedAt=api.getState().elapsed;
    api.setUnit('A',{route:null,routeCompletedAt:completedAt+1});
    api.updateGlobalMovementSchedule();
    const terminal=api.getGlobalMoveSchedule();
    const b=api.getUnitRefForTest('B');
    api.setUnit('B',{route:{pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+15,y:b.y+120}],index:0,finalAngle:Math.PI/2,settling:false},routeCompletedAt:999});
    api.requestGlobalMoveSchedule();const second=workers.at(-1);
    const pending=api.getGlobalMovePending();
    second.reply({taskId:second.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,6,0],end:6,minGap:20});
    window.__no391AfterCompleteResult={firstStart,terminal,pending,secondTerminated:second.terminated,fresh:api.getGlobalMoveSchedule(),b:api.getState().units.find(u=>u.id==='B')};
  });
  const afterComplete391=await page.evaluate(()=>window.__no391AfterCompleteResult);
  assert.equal(afterComplete391.terminal.status,'complete');
  assert.ok(Number.isFinite(afterComplete391.terminal.completedAt));
  assert.equal(afterComplete391.pending.wasRunning,false);
  assert.deepEqual(afterComplete391.fresh.routeIds,['B']);
  assert.equal(afterComplete391.fresh.active,true);
  assert.equal(afterComplete391.fresh.status,'scheduled');
  assert.ok(afterComplete391.fresh.startElapsed>=afterComplete391.terminal.completedAt-1);
  assert.equal(afterComplete391.fresh.completedAt,undefined);
  assert.equal(afterComplete391.fresh.interruptedAt,undefined);
  assert.equal(afterComplete391.fresh.reason,undefined);
  assert.equal(afterComplete391.fresh.lastError,undefined);
  assert.equal(afterComplete391.b.routeCompletedAt,null);
  assert.equal(afterComplete391.secondTerminated,true,'completed Worker must be terminated after its response');
  record('fresh reservation after complete starts independent schedule without old terminal metadata',async()=>{});

  // No.391: a fresh reservation after interruption must clear prior reason/time
  // and must contain only the newly routed unit.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no391AfterInterrupt=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const a=api.getUnitRefForTest('A');
    api.setUnit('A',{route:{pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+105,y:a.y+25}],index:0,finalAngle:0,settling:false}});
    api.requestGlobalMoveSchedule();const first=workers.at(-1);
    first.reply({taskId:first.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
    api.setUnit('A',{route:null,routeCompletedAt:null});
    api.updateGlobalMovementSchedule();
    const terminal=api.getGlobalMoveSchedule();
    const c=api.getUnitRefForTest('C');
    api.setUnit('C',{route:{pivot:{x:c.x,y:c.y},anchor:{x:0,y:0},points:[{x:c.x+10,y:c.y+125}],index:0,finalAngle:Math.PI/2,settling:false},routeCompletedAt:777});
    api.requestGlobalMoveSchedule();const second=workers.at(-1);
    second.reply({taskId:second.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,7],end:7,minGap:20});
    window.__no391AfterInterruptResult={terminal,fresh:api.getGlobalMoveSchedule(),c:api.getState().units.find(u=>u.id==='C'),workerCount:workers.length};
  });
  const afterInterrupt391=await page.evaluate(()=>window.__no391AfterInterruptResult);
  assert.equal(afterInterrupt391.terminal.status,'interrupted');
  assert.equal(afterInterrupt391.terminal.reason,'route-removed');
  assert.ok(Number.isFinite(afterInterrupt391.terminal.interruptedAt));
  assert.deepEqual(afterInterrupt391.fresh.routeIds,['C']);
  assert.equal(afterInterrupt391.fresh.active,true);
  assert.equal(afterInterrupt391.fresh.status,'scheduled');
  assert.ok(afterInterrupt391.fresh.startElapsed>=afterInterrupt391.terminal.interruptedAt);
  assert.equal(afterInterrupt391.fresh.completedAt,undefined);
  assert.equal(afterInterrupt391.fresh.interruptedAt,undefined);
  assert.equal(afterInterrupt391.fresh.reason,undefined);
  assert.equal(afterInterrupt391.fresh.lastError,undefined);
  assert.equal(afterInterrupt391.c.routeCompletedAt,null);
  assert.equal(afterInterrupt391.workerCount,2);
  record('fresh reservation after interruption clears old reason/time and schedules only new route',async()=>{});


  // No.392: stale Worker generations must not overwrite a fresh reservation
  // started after a terminal schedule. The latest generation alone may set
  // the new start time or terminal metadata.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no392FreshSuccess=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    api.reset();
    const a=api.getUnitRefForTest('A');
    api.setUnit('A',{route:{pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+100,y:a.y+20}],index:0,finalAngle:0,settling:false}});
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[4,0,0],end:4,minGap:20});
    const terminalElapsed=api.getState().elapsed;
    api.setUnit('A',{route:null,routeCompletedAt:terminalElapsed+1});
    api.updateGlobalMovementSchedule();
    const terminal=api.getGlobalMoveSchedule();
    api.setRunning(true);
    const nextA=api.getUnitRefForTest('A');
    api.setUnit('A',{route:{pivot:{x:nextA.x,y:nextA.y},anchor:{x:0,y:0},points:[{x:nextA.x+120,y:nextA.y+35}],index:0,finalAngle:0,settling:false}});
    api.requestGlobalMoveSchedule();const stale=workers.at(-1);
    const b=api.getUnitRefForTest('B');
    api.setUnit('B',{route:{pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+20,y:b.y+115}],index:0,finalAngle:Math.PI/2,settling:false}});
    api.requestGlobalMoveSchedule();const latest=workers.at(-1);
    const pending=api.getGlobalMovePending();
    stale.reply({taskId:stale.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[99,0,0],end:99,minGap:20});
    stale.fail();
    const afterStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),running:api.getState().running};
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[7,8,0],end:8,minGap:20});
    window.__no392FreshSuccessResult={terminal,pending,staleTerminated:stale.terminated,latestTask:latest.message.taskId,afterStale,latest:api.getGlobalMoveSchedule(),running:api.getState().running,routeA:api.getState().units.find(u=>u.id==='A'),routeB:api.getState().units.find(u=>u.id==='B')};
  });
  const freshSuccess392=await page.evaluate(()=>window.__no392FreshSuccessResult);
  assert.equal(freshSuccess392.terminal.status,'complete');
  assert.equal(freshSuccess392.pending.wasRunning,true);
  assert.equal(freshSuccess392.staleTerminated,true);
  assert.equal(freshSuccess392.afterStale.pending.taskId,freshSuccess392.latestTask);
  assert.deepEqual(freshSuccess392.afterStale.schedule,freshSuccess392.terminal,'stale success/error must not mutate prior terminal record');
  assert.equal(freshSuccess392.afterStale.running,false);
  assert.deepEqual(freshSuccess392.latest.routeIds,['A','B']);
  assert.equal(freshSuccess392.latest.status,'scheduled');
  assert.equal(freshSuccess392.latest.active,true);
  assert.ok(freshSuccess392.latest.startElapsed>=freshSuccess392.terminal.completedAt);
  assert.equal(freshSuccess392.latest.completedAt,undefined);
  assert.equal(freshSuccess392.latest.interruptedAt,undefined);
  assert.equal(freshSuccess392.latest.reason,undefined);
  assert.equal(freshSuccess392.latest.lastError,undefined);
  assert.equal(freshSuccess392.running,true,'latest success restores the original running state');
  assert.equal(freshSuccess392.routeA.routeCompletedAt,null);
  assert.equal(freshSuccess392.routeB.routeCompletedAt,null);
  record('stale success and error cannot overwrite a fresh post-completion reservation; latest generation alone commits and restores playback',async()=>{});

  // No.392: after an interrupted schedule, a later generation's Worker error
  // must produce a clean blocked record, never inherit old interruption data.
  await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no392FreshFailure=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    api.reset();
    const a=api.getUnitRefForTest('A');
    api.setUnit('A',{route:{pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+90,y:a.y+25}],index:0,finalAngle:0,settling:false}});
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[4,0,0],end:4,minGap:20});
    const interruptedElapsed=api.getState().elapsed;
    api.setUnit('A',{route:null,routeCompletedAt:null});
    api.updateGlobalMovementSchedule();
    const terminal=api.getGlobalMoveSchedule();
    const b=api.getUnitRefForTest('B');
    api.setUnit('B',{route:{pivot:{x:b.x,y:b.y},anchor:{x:0,y:0},points:[{x:b.x+20,y:b.y+105}],index:0,finalAngle:Math.PI/2,settling:false}});
    api.requestGlobalMoveSchedule();const stale=workers.at(-1);
    const c=api.getUnitRefForTest('C');
    api.setUnit('C',{route:{pivot:{x:c.x,y:c.y},anchor:{x:0,y:0},points:[{x:c.x+105,y:c.y+20}],index:0,finalAngle:0,settling:false}});
    api.requestGlobalMoveSchedule();const latest=workers.at(-1);
    const pending=api.getGlobalMovePending();
    stale.reply({taskId:stale.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[70,70,0],end:70,minGap:20});
    stale.fail();
    const afterStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule()};
    latest.fail();
    window.__no392FreshFailureResult={terminal,interruptedElapsed,pending,staleTerminated:stale.terminated,latestTask:latest.message.taskId,afterStale,failed:api.getGlobalMoveSchedule(),pendingAfter:api.getGlobalMovePending(),routes:api.getRoutes()};
  });
  const freshFailure392=await page.evaluate(()=>window.__no392FreshFailureResult);
  assert.equal(freshFailure392.terminal.status,'interrupted');
  assert.equal(freshFailure392.terminal.reason,'route-removed');
  assert.equal(freshFailure392.terminal.interruptedAt,freshFailure392.interruptedElapsed);
  assert.equal(freshFailure392.pending.wasRunning,false);
  assert.equal(freshFailure392.staleTerminated,true);
  assert.equal(freshFailure392.afterStale.pending.taskId,freshFailure392.latestTask);
  assert.deepEqual(freshFailure392.afterStale.schedule,freshFailure392.terminal);
  assert.equal(freshFailure392.failed.active,false);
  assert.equal(freshFailure392.failed.status,'blocked');
  assert.equal(freshFailure392.failed.reason,'worker-error');
  assert.deepEqual(freshFailure392.failed.routeIds,[]);
  assert.equal(freshFailure392.failed.completedAt,undefined);
  assert.equal(freshFailure392.failed.interruptedAt,undefined);
  assert.equal(freshFailure392.failed.lastError,undefined);
  assert.equal(freshFailure392.pendingAfter,null);
  assert.ok(freshFailure392.routes.every(x=>x.route===null || x.id==='B' || x.id==='C'));
  record('latest Worker error after stale generations creates clean blocked state without inheriting old interruption metadata',async()=>{});


  // No.393: the first schedule update immediately after latest Worker success
  // must classify natural completion, manual removal, and rout independently.
  const terminal393 = await page.evaluate(()=>{
    const api=window.__generalBattleTest;
    function run(kind){
      const workers=[];
      window.Worker=class{constructor(){workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
      api.reset();
      const a=api.getUnitRefForTest('A');
      api.setUnit('A',{route:{pivot:{x:a.x,y:a.y},anchor:{x:0,y:0},points:[{x:a.x+100,y:a.y+20}],index:0,finalAngle:0,settling:false}});
      api.requestGlobalMoveSchedule();
      const worker=workers[0];
      worker.reply({taskId:worker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,0,0],end:5,minGap:20});
      const committed=api.getGlobalMoveSchedule();
      const at=api.getState().elapsed;
      if(kind==='natural')api.setUnit('A',{route:null,routeCompletedAt:at});
      if(kind==='manual')api.setUnit('A',{route:null,routeCompletedAt:null});
      if(kind==='rout')api.setUnit('A',{route:null,routeCompletedAt:null,routed:true});
      const updateResult=api.updateGlobalMovementSchedule();
      return {kind,committed,after:api.getGlobalMoveSchedule(),updateResult,pending:api.getGlobalMovePending(),elapsed:api.getState().elapsed,unit:api.getState().units.find(u=>u.id==='A'),workerCount:workers.length};
    }
    return {natural:run('natural'),manual:run('manual'),rout:run('rout')};
  });
  assert.equal(terminal393.natural.committed.status,'scheduled');
  assert.equal(terminal393.natural.committed.active,true);
  assert.equal(terminal393.natural.after.status,'complete');
  assert.equal(terminal393.natural.after.active,false);
  assert.equal(terminal393.natural.after.completedAt,terminal393.natural.elapsed);
  assert.equal(terminal393.natural.after.interruptedAt,undefined);
  assert.equal(terminal393.natural.after.reason,undefined);
  assert.equal(terminal393.natural.pending,null);
  assert.equal(terminal393.natural.unit.routeCompletedAt,terminal393.natural.elapsed);
  assert.equal(terminal393.manual.committed.status,'scheduled');
  assert.equal(terminal393.manual.after.status,'interrupted');
  assert.equal(terminal393.manual.after.active,false);
  assert.equal(terminal393.manual.after.reason,'route-removed');
  assert.equal(terminal393.manual.after.interruptedAt,terminal393.manual.elapsed);
  assert.equal(terminal393.manual.after.completedAt,undefined);
  assert.equal(terminal393.manual.pending,null);
  assert.equal(terminal393.rout.committed.status,'scheduled');
  assert.equal(terminal393.rout.after.status,'interrupted');
  assert.equal(terminal393.rout.after.active,false);
  assert.equal(terminal393.rout.after.reason,'rout-no-valid-routes');
  assert.equal(terminal393.rout.after.interruptedAt,terminal393.rout.elapsed);
  assert.equal(terminal393.rout.after.completedAt,undefined);
  assert.equal(terminal393.rout.pending,null);
  assert.equal(terminal393.rout.unit.routed,true);
  assert.equal(terminal393.rout.workerCount,1,'rout after success must not start an empty Worker');
  record('first update after latest Worker success classifies natural completion, manual removal, and rout correctly',async()=>{});


  // No.394: mixed terminal states in one update. A naturally completed route,
  // B manually removed, and C routed must not resurrect A or start an empty
  // Worker; the mixed terminal record remains stable on repeated updates.
  const mixedTerminal394 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no394MixedTerminal=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    for(const id of ['A','B','C']){
      const u=api.getUnitRefForTest(id);
      api.setUnit(id,{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+90,y:u.y+25}],index:0,finalAngle:0,settling:false}});
    }
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    const at=api.getState().elapsed;
    api.setUnit('A',{route:null,routeCompletedAt:at});
    api.setUnit('B',{route:null,routeCompletedAt:null});
    api.setUnit('C',{route:null,routeCompletedAt:null,routed:true});
    api.updateGlobalMovementSchedule();
    const first=api.getGlobalMoveSchedule(),workerCount=workers.length;
    api.updateGlobalMovementSchedule();
    return {first,repeat:api.getGlobalMoveSchedule(),workerCount,pending:api.getGlobalMovePending(),units:api.getState().units.filter(u=>['A','B','C'].includes(u.id))};
  });
  assert.equal(mixedTerminal394.workerCount,1,'mixed terminal states must not launch an empty Worker');
  assert.equal(mixedTerminal394.first.active,false);
  assert.equal(mixedTerminal394.first.status,'interrupted');
  assert.equal(mixedTerminal394.first.reason,'route-removed','mixed rout plus manual removal follows the non-all-routed terminal classification');
  assert.equal(mixedTerminal394.first.completedAt,undefined);
  assert.ok(Number.isFinite(mixedTerminal394.first.interruptedAt));
  assert.deepEqual(mixedTerminal394.repeat,mixedTerminal394.first,'terminal state must remain stable on repeated update');
  assert.equal(mixedTerminal394.pending,null);
  assert.ok(mixedTerminal394.units.find(u=>u.id==='A').routeCompletedAt!==null,'natural completion marker must remain on A');
  assert.equal(mixedTerminal394.units.find(u=>u.id==='B').routeCompletedAt,null);
  assert.equal(mixedTerminal394.units.find(u=>u.id==='C').routed,true);
  record('mixed natural completion, manual removal, and rout terminate once without empty replan',async()=>{});

  // No.394: if a surviving C route remains, only C is re-reserved; A's
  // completion marker and B's manual removal must not be reintroduced.
  const mixedSurvivor394 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no394MixedSurvivor=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    for(const id of ['A','B','C']){
      const u=api.getUnitRefForTest(id);
      api.setUnit(id,{route:{pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+85,y:u.y+30}],index:0,finalAngle:0,settling:false}});
    }
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    const at=api.getState().elapsed;
    api.setUnit('A',{route:null,routeCompletedAt:at});
    api.setUnit('B',{route:null,routeCompletedAt:null});
    api.updateGlobalMovementSchedule();
    const replanner=workers.at(-1),beforeReply=api.getGlobalMovePending();
    const plannedRouteIds=replanner.message.units.filter(u=>u.route).map(u=>u.id);
    replanner.reply({taskId:replanner.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,6],end:6,minGap:20});
    return {workerCount:workers.length,initialTerminated:initial.terminated,beforeReply,plannedRouteIds,at,schedule:api.getGlobalMoveSchedule(),units:api.getState().units.filter(u=>['A','B','C'].includes(u.id))};
  });
  assert.equal(mixedSurvivor394.workerCount,2,'only one survivor replan should be created');
  assert.equal(mixedSurvivor394.initialTerminated,true);
  assert.deepEqual(mixedSurvivor394.plannedRouteIds,['C'],'only C should be sent to the Worker');
  assert.deepEqual(mixedSurvivor394.schedule.routeIds,['C'],'completed A and removed B must not re-enter the schedule');
  assert.equal(mixedSurvivor394.schedule.status,'scheduled');
  assert.equal(mixedSurvivor394.schedule.active,true);
  assert.equal(mixedSurvivor394.schedule.completedAt,undefined);
  assert.equal(mixedSurvivor394.schedule.interruptedAt,undefined);
  assert.equal(mixedSurvivor394.units.find(u=>u.id==='A').route??null,null,'naturally completed A must have no committed route');
  assert.equal(mixedSurvivor394.units.find(u=>u.id==='A').routeCompletedAt,mixedSurvivor394.at,'natural completion marker must survive survivor replan');
  assert.equal(mixedSurvivor394.units.find(u=>u.id==='B').route??null,null,'manually removed B must have no committed route');
  record('mixed terminal units are excluded while the sole surviving route is re-reserved',async()=>{});


  // No.395: while a mixed-terminal survivor replan for C is pending, remove C
  // and add a fresh B route. The stale C-only Worker response must trigger a
  // fresh plan for B, and its later error callback must be ignored.
  const mixedReplanRace395 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no395MixedReplanRace=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    api.reset();
    for(const id of ['A','B','C']){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:route(u,90,25)});}
    api.requestGlobalMoveSchedule();const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    const at=api.getState().elapsed;
    api.setUnit('A',{route:null,routeCompletedAt:at});
    api.setUnit('B',{route:null,routeCompletedAt:null});
    api.updateGlobalMovementSchedule();
    const stale=workers.at(-1),pendingBefore=api.getGlobalMovePending();
    const b=api.getUnitRefForTest('B'),c=api.getUnitRefForTest('C');
    api.setUnit('B',{route:route(b,20,105),routeCompletedAt:null});
    api.setUnit('C',{route:null,routeCompletedAt:null});
    stale.reply({taskId:stale.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,80],end:80,minGap:20});
    const latest=workers.at(-1),afterStale=api.getGlobalMovePending();
    const scheduleBeforeStaleError=api.getGlobalMoveSchedule();
    stale.fail();
    const afterStaleError={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),scheduleBefore:scheduleBeforeStaleError};
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,6,0],end:6,minGap:20});
    return {workerCount:workers.length,initialTerminated:initial.terminated,staleTerminated:stale.terminated,pendingBefore,latestTask:latest.message.taskId,latestRouteIds:latest.message.units.filter(u=>u.route).map(u=>u.id),afterStale,afterStaleError,schedule:api.getGlobalMoveSchedule(),pendingAfter:api.getGlobalMovePending(),at,units:api.getState().units.filter(u=>['A','B','C'].includes(u.id))};
  });
  assert.equal(mixedReplanRace395.workerCount,3,'a state change during C-only replan must create one latest B-only Worker');
  assert.equal(mixedReplanRace395.initialTerminated,true);
  assert.equal(mixedReplanRace395.staleTerminated,true);
  assert.deepEqual(mixedReplanRace395.pendingBefore.movementSnapshot,{A:{routed:false,hasRoute:false},B:{routed:false,hasRoute:false},C:{routed:false,hasRoute:true}});
  assert.deepEqual(mixedReplanRace395.latestRouteIds,['B'],'latest Worker must receive only the newly added B route');
  assert.equal(mixedReplanRace395.afterStale.taskId,mixedReplanRace395.latestTask);
  const {ageMs:staleErrorPendingAgeMs,...staleErrorPendingState}=mixedReplanRace395.afterStaleError.pending;
  const {ageMs:latestPendingAgeMs,...latestPendingState}=mixedReplanRace395.afterStale;
  assert.deepEqual(staleErrorPendingState,latestPendingState,'stale Worker error must not replace latest pending state');
  assert.ok(Number.isFinite(staleErrorPendingAgeMs)&&staleErrorPendingAgeMs>=0,'latest pending age remains a finite non-negative duration');
  assert.ok(Number.isFinite(latestPendingAgeMs)&&latestPendingAgeMs>=0,'latest pending snapshot age remains a finite non-negative duration');
  assert.deepEqual(mixedReplanRace395.afterStaleError.schedule,mixedReplanRace395.afterStaleError.scheduleBefore,'stale Worker error must not alter schedule');
  assert.deepEqual(mixedReplanRace395.schedule.routeIds,['B']);
  assert.equal(mixedReplanRace395.schedule.status,'scheduled');
  assert.equal(mixedReplanRace395.schedule.active,true);
  assert.equal(mixedReplanRace395.schedule.completedAt,undefined);
  assert.equal(mixedReplanRace395.schedule.interruptedAt,undefined);
  assert.equal(mixedReplanRace395.pendingAfter,null);
  assert.equal(mixedReplanRace395.units.find(u=>u.id==='A').route??null,null,'naturally completed A must have no committed route');
  assert.equal(mixedReplanRace395.units.find(u=>u.id==='A').routeCompletedAt,mixedReplanRace395.at);
  assert.notEqual(mixedReplanRace395.units.find(u=>u.id==='B').route,null);
  assert.equal(mixedReplanRace395.units.find(u=>u.id==='C').route??null,null,'routed C must have no committed route');
  record('mixed-terminal survivor replan invalidates stale Worker and commits only latest B route',async()=>{});


  // No.396: a latest Worker failure after a mixed-terminal survivor replan
  // must close the schedule as a clean blocked state without reviving terminal routes.
  const mixedReplanFailure396 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no396MixedReplanFailure=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    api.reset();
    for(const id of ['A','B','C']){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:route(u,90,25)});}
    api.requestGlobalMoveSchedule();
    const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    const at=api.getState().elapsed;
    api.setUnit('A',{route:null,routeCompletedAt:at});
    api.setUnit('B',{route:null,routeCompletedAt:null});
    api.updateGlobalMovementSchedule();
    const latest=workers.at(-1),pendingBefore=api.getGlobalMovePending();
    const plannedIds=latest.message.units.filter(u=>u.route).map(u=>u.id);
    latest.fail();
    const schedule=api.getGlobalMoveSchedule(),state=api.getState();
    return {workerCount:workers.length,initialTerminated:initial.terminated,pendingBefore,plannedIds,pendingAfter:api.getGlobalMovePending(),schedule,units:state.units.filter(u=>['A','B','C'].includes(u.id)),routes:api.getRoutes(),at};
  });
  assert.equal(mixedReplanFailure396.workerCount,2,'mixed terminal state should create exactly one survivor replan');
  assert.equal(mixedReplanFailure396.initialTerminated,true);
  assert.deepEqual(mixedReplanFailure396.plannedIds,['C'],'only surviving C should be planned');
  assert.ok(mixedReplanFailure396.pendingBefore.taskId);
  assert.equal(mixedReplanFailure396.pendingAfter,null,'latest Worker error must clear pending');
  assert.equal(mixedReplanFailure396.schedule.active,false);
  assert.equal(mixedReplanFailure396.schedule.status,'blocked');
  assert.equal(mixedReplanFailure396.schedule.reason,'worker-error');
  assert.deepEqual(mixedReplanFailure396.schedule.routeIds,[]);
  assert.equal(mixedReplanFailure396.schedule.completedAt,undefined,'blocked state must not inherit completion time');
  assert.equal(mixedReplanFailure396.schedule.interruptedAt,undefined,'blocked state must not inherit interruption time');
  assert.equal(mixedReplanFailure396.schedule.lastError,undefined,'blocked state must not inherit old error metadata');
  assert.equal(mixedReplanFailure396.routes.find(u=>u.id==='A').route,null);
  assert.equal(mixedReplanFailure396.units.find(u=>u.id==='A').routeCompletedAt,mixedReplanFailure396.at,'natural completion marker must remain intact');
  assert.equal(mixedReplanFailure396.routes.find(u=>u.id==='B').route,null,'manually removed route must remain absent');
  assert.notEqual(mixedReplanFailure396.routes.find(u=>u.id==='C').route,null,'failed plan must not recreate or delete the surviving route');
  record('latest survivor Worker error converges to clean blocked state after mixed terminal routes',async()=>{});

  // No.396 follow-up: stale C-only success notices a newer B-only route set;
  // failure of that latest Worker must not revive A/C or inherit old schedule metadata.
  const changedRouteSetFailure396 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no396ChangedRouteSetFailure=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    api.reset();
    for(const id of ['A','B','C']){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:route(u,90,25)});}
    api.requestGlobalMoveSchedule();
    const initial=workers.at(-1);
    initial.reply({taskId:initial.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    const at=api.getState().elapsed;
    api.setUnit('A',{route:null,routeCompletedAt:at});
    api.setUnit('B',{route:null,routeCompletedAt:null});
    api.updateGlobalMovementSchedule();
    const stale=workers.at(-1);
    const b=api.getUnitRefForTest('B'),c=api.getUnitRefForTest('C');
    api.setUnit('B',{route:route(b,20,105),routeCompletedAt:null});
    api.setUnit('C',{route:null,routeCompletedAt:null});
    stale.reply({taskId:stale.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,80],end:80,minGap:20});
    const latest=workers.at(-1),latestIds=latest.message.units.filter(u=>u.route).map(u=>u.id);
    latest.fail();
    return {workerCount:workers.length,initialTerminated:initial.terminated,staleTerminated:stale.terminated,latestIds,pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),units:api.getState().units.filter(u=>['A','B','C'].includes(u.id)),routes:api.getRoutes(),bBlocked:api.getUnitRefForTest('B').route?.globalStartAt===Infinity,at};
  });
  assert.equal(changedRouteSetFailure396.workerCount,3,'stale success must spawn one latest B-only Worker before its failure');
  assert.equal(changedRouteSetFailure396.initialTerminated,true);
  assert.equal(changedRouteSetFailure396.staleTerminated,true);
  assert.deepEqual(changedRouteSetFailure396.latestIds,['B']);
  assert.equal(changedRouteSetFailure396.pending,null);
  assert.equal(changedRouteSetFailure396.schedule.status,'blocked');
  assert.equal(changedRouteSetFailure396.schedule.reason,'worker-error');
  assert.equal(changedRouteSetFailure396.schedule.active,false);
  assert.deepEqual(changedRouteSetFailure396.schedule.routeIds,[]);
  assert.equal(changedRouteSetFailure396.schedule.completedAt,undefined);
  assert.equal(changedRouteSetFailure396.schedule.interruptedAt,undefined);
  assert.equal(changedRouteSetFailure396.routes.find(u=>u.id==='A').route,null);
  assert.equal(changedRouteSetFailure396.units.find(u=>u.id==='A').routeCompletedAt,changedRouteSetFailure396.at);
  assert.equal(changedRouteSetFailure396.bBlocked,true,'failed latest plan must leave B route unscheduled, not resurrect a prior start');
  assert.equal(changedRouteSetFailure396.routes.find(u=>u.id==='C').route,null);
  record('latest B-only Worker error after stale C-only response preserves terminal A/C and blocks B',async()=>{});


  // No.397: a new editable route must recover cleanly from a blocked Worker schedule.
  const blockedRecovery397 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no397Workers=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    api.reset();
    const b=api.getUnitRefForTest('B');
    api.setUnit('A',{route:null});api.setUnit('C',{route:null});
    api.setUnit('B',{route:route(b,90,25)});
    api.requestGlobalMoveSchedule();
    const failed=workers.at(-1);
    failed.fail();
    const blocked={schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending(),start:api.getUnitRefForTest('B').route.globalStartAt};
    const oldTask=failed.message.taskId;
    const currentB=api.getUnitRefForTest('B');
    api.setRouteDraftForTest('B',route(currentB,35,115));
    api.commitRouteDraft();
    const latest=workers.at(-1),pending=api.getGlobalMovePending(),inputRoutes=latest.message.units.filter(u=>u.route).map(u=>u.id);
    failed.reply({taskId:oldTask,ok:true,order:[0,1,2],delays:[0,0,0],durations:[5,5,5],end:5,minGap:20});
    const afterStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),latestTerminated:latest.terminated};
    latest.reply({taskId:latest.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[7,7,7],end:7,minGap:24});
    return {blocked,pending,inputRoutes,afterStale,latestTerminated:latest.terminated,finalPending:api.getGlobalMovePending(),finalSchedule:api.getGlobalMoveSchedule(),finalRoute:api.getUnitRefForTest('B').route,routeDraft:api.getRouteDraftInfo(),workerCount:workers.length,oldTerminated:failed.terminated};
  });
  assert.equal(blockedRecovery397.blocked.schedule.status,'blocked');
  assert.equal(blockedRecovery397.blocked.schedule.reason,'worker-error');
  assert.equal(blockedRecovery397.blocked.pending,null);
  assert.equal(blockedRecovery397.blocked.start,Infinity,'blocked route must be marked unscheduled');
  assert.deepEqual(blockedRecovery397.inputRoutes,['B'],'new draft must submit only the selected B route');
  assert.ok(blockedRecovery397.pending.taskId);
  assert.equal(blockedRecovery397.pending.hasDraft,true);
  assert.equal(blockedRecovery397.oldTerminated,true,'new reservation must invalidate prior failed Worker generation');
  assert.ok(blockedRecovery397.afterStale.pending,'stale success must not clear the latest pending draft');
  assert.equal(blockedRecovery397.afterStale.pending.taskId,blockedRecovery397.pending.taskId);
  assert.equal(blockedRecovery397.afterStale.schedule.status,'blocked','stale success must not revive blocked schedule');
  assert.equal(blockedRecovery397.finalPending,null);
  assert.equal(blockedRecovery397.finalSchedule.active,true);
  assert.equal(blockedRecovery397.finalSchedule.status,'scheduled');
  assert.deepEqual(blockedRecovery397.finalSchedule.routeIds,['B']);
  assert.equal(blockedRecovery397.finalSchedule.reason,undefined);
  assert.equal(blockedRecovery397.finalSchedule.completedAt,undefined);
  assert.equal(blockedRecovery397.finalSchedule.interruptedAt,undefined);
  assert.ok(Number.isFinite(blockedRecovery397.finalSchedule.startElapsed),'fresh schedule must establish a new startElapsed');
  assert.ok(blockedRecovery397.finalRoute.globalStartAt>=blockedRecovery397.finalSchedule.startElapsed,'fresh route start must be based on the new schedule');
  assert.ok(Number.isFinite(blockedRecovery397.finalRoute.globalStartAt),'successful fresh reservation must replace Infinity with finite start');
  assert.equal(blockedRecovery397.routeDraft,null,'successful commit must consume the draft');
  assert.equal(blockedRecovery397.workerCount,2);
  record('blocked Worker schedule recovers through a fresh B-only route draft; stale generation ignored',async()=>{});


  // No.398: a candidate route rejected by the Worker must remain editable and retryable.
  const noSafeRetry398 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no398Workers=workers;
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const b=api.getUnitRefForTest('B');
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    api.setUnit('A',{route:null});api.setUnit('B',{route:null});api.setUnit('C',{route:null});
    api.setRouteDraftForTest('B',route(b,30,105));
    api.commitRouteDraft();
    const rejected=workers.at(-1);
    rejected.reply({taskId:rejected.message.taskId,ok:false,reason:'no-safe-order',conflict:{unitA:'A',unitB:'B',distance:3,time:1}});
    const afterReject={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),draft:api.getRouteDraftInfo(),route:api.getUnitRefForTest('B').route};
    const edited=api.getUnitRefForTest('B');
    api.setRouteDraftForTest('B',route(edited,125,20));
    api.commitRouteDraft();
    const retry=workers.at(-1),retryPending=api.getGlobalMovePending();
    retry.reply({taskId:retry.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,8,8],end:8,minGap:25});
    return {afterReject,retryPending,finalPending:api.getGlobalMovePending(),finalSchedule:api.getGlobalMoveSchedule(),finalRoute:api.getUnitRefForTest('B').route,draft:api.getRouteDraftInfo(),count:workers.length};
  });
  assert.equal(noSafeRetry398.afterReject.pending,null);
  assert.equal(noSafeRetry398.afterReject.schedule.status,'blocked');
  assert.equal(noSafeRetry398.afterReject.schedule.reason,'no-safe-order');
  assert.equal(noSafeRetry398.afterReject.schedule.active,false);
  assert.deepEqual(noSafeRetry398.afterReject.schedule.routeIds,[]);
  assert.equal(noSafeRetry398.afterReject.route,null,'rejected candidate must not be installed as a live route');
  assert.equal(noSafeRetry398.afterReject.draft.unitId,'B','rejected draft must remain available for editing');
  assert.equal(noSafeRetry398.afterReject.draft.points.length,1);
  assert.ok(noSafeRetry398.retryPending.taskId,'edited draft must be retryable');
  assert.equal(noSafeRetry398.retryPending.hasDraft,true);
  assert.equal(noSafeRetry398.finalPending,null);
  assert.equal(noSafeRetry398.finalSchedule.status,'scheduled');
  assert.deepEqual(noSafeRetry398.finalSchedule.routeIds,['B']);
  assert.ok(Number.isFinite(noSafeRetry398.finalRoute.globalStartAt));
  assert.equal(noSafeRetry398.draft,null);
  assert.equal(noSafeRetry398.count,2);
  record('no-safe-order rejection preserves editable draft; edited route retries successfully',async()=>{});

  // A Worker constructor exception follows the same recoverable draft contract.
  const startupRetry398 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.__no398StartupWorkers=workers;
    api.reset();
    const b=api.getUnitRefForTest('B');
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}fail(){this.onerror?.({message:'synthetic failure'})}reply(d){this.onmessage?.({data:d})}};
    api.setUnit('A',{route:null});api.setUnit('B',{route:route(b,45,95)});api.setUnit('C',{route:null});
    api.requestGlobalMoveSchedule();
    workers.at(-1).fail();
    const priorBlocked=api.getGlobalMoveSchedule();
    const currentB=api.getUnitRefForTest('B');
    api.setRouteDraftForTest('B',route(currentB,40,100));
    window.Worker=class{constructor(){throw new Error('synthetic worker startup failure')}};
    api.commitRouteDraft();
    const failed={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),draft:api.getRouteDraftInfo(),route:api.getUnitRefForTest('B').route,priorRoute:currentB.route,priorBlocked};
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    const edited=api.getUnitRefForTest('B');
    api.setRouteDraftForTest('B',route(edited,140,35));
    api.commitRouteDraft();
    const retry=workers.at(-1),pending=api.getGlobalMovePending();
    retry.reply({taskId:retry.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[9,9,9],end:9,minGap:26});
    return {failed,pending,finalPending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),route:api.getUnitRefForTest('B').route,draft:api.getRouteDraftInfo(),count:workers.length};
  });
  assert.equal(startupRetry398.failed.pending,null);
  assert.equal(startupRetry398.failed.schedule.status,'blocked');
  assert.equal(startupRetry398.failed.schedule.reason,'worker-error','startup failure must not corrupt the existing blocked schedule');
  assert.equal(startupRetry398.failed.schedule.status,startupRetry398.failed.priorBlocked.status);
  assert.equal(startupRetry398.failed.schedule.active,false);
  assert.deepEqual(startupRetry398.failed.route,startupRetry398.failed.priorRoute,'Worker startup failure must preserve the previously committed route');
  assert.equal(startupRetry398.failed.draft.unitId,'B','startup failure must preserve the uncommitted draft');
  assert.ok(startupRetry398.pending.taskId);
  assert.equal(startupRetry398.pending.hasDraft,true);
  assert.equal(startupRetry398.finalPending,null);
  assert.equal(startupRetry398.schedule.status,'scheduled');
  assert.deepEqual(startupRetry398.schedule.routeIds,['B']);
  assert.ok(Number.isFinite(startupRetry398.route.globalStartAt));
  assert.equal(startupRetry398.draft,null);
  assert.equal(startupRetry398.count,2,'the initial failed Worker and the successful retry are both constructed');
  record('Worker startup exception preserves editable draft; retry commits a fresh schedule',async()=>{});

  // No.399A: cancelling a retry draft invalidates its Worker and re-reserves the original live route.
  const cancelBlockedRetry399 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic failure'})}};
    api.reset();const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    let b=api.getUnitRefForTest('B');api.setUnit('B',{route:route(b,75,30)});api.requestGlobalMoveSchedule();workers.at(-1).fail();
    const blocked=api.getGlobalMoveSchedule();b=api.getUnitRefForTest('B');api.setRouteDraftForTest('B',route(b,30,115));api.commitRouteDraft();
    const candidate=workers.at(-1),task=candidate.message.taskId;api.cancelRouteDraft();
    const replacement=workers.at(-1),pending=api.getGlobalMovePending(),draft=api.getRouteDraftInfo(),schedule=api.getGlobalMoveSchedule();
    candidate.reply({taskId:task,ok:true,order:[0,1,2],delays:[0,0,0],durations:[4,4,4],end:4,minGap:20});
    const afterStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule()};
    replacement.reply({taskId:replacement.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[6,6,6],end:6,minGap:21});
    return {blocked,candidateTerminated:candidate.terminated,ids:replacement.message.units.filter(u=>u.route).map(u=>u.id),pending,draft,schedule,afterStale,finalPending:api.getGlobalMovePending(),finalSchedule:api.getGlobalMoveSchedule(),route:api.getUnitRefForTest('B').route,count:workers.length};
  });
  assert.equal(cancelBlockedRetry399.blocked.status,'blocked');
  assert.equal(cancelBlockedRetry399.candidateTerminated,true);
  assert.deepEqual(cancelBlockedRetry399.ids,['B']);
  assert.ok(cancelBlockedRetry399.pending.taskId);
  assert.equal(cancelBlockedRetry399.pending.hasDraft,false);
  assert.equal(cancelBlockedRetry399.draft,null);
  assert.equal(cancelBlockedRetry399.schedule.status,'blocked');
  assert.equal(cancelBlockedRetry399.afterStale.pending.taskId,cancelBlockedRetry399.pending.taskId);
  assert.equal(cancelBlockedRetry399.afterStale.schedule.status,'blocked');
  assert.equal(cancelBlockedRetry399.finalPending,null);
  assert.equal(cancelBlockedRetry399.finalSchedule.status,'scheduled');
  assert.deepEqual(cancelBlockedRetry399.finalSchedule.routeIds,['B']);
  assert.ok(Number.isFinite(cancelBlockedRetry399.route.globalStartAt));
  assert.equal(cancelBlockedRetry399.count,3);
  record('cancel retry invalidates candidate and re-reserves original B route',async()=>{});

  // No.399B: changing selected unit cancels the owner-bound draft and ignores its stale response.
  const switchBlockedRetry399 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic failure'})}};
    api.reset();const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    let b=api.getUnitRefForTest('B');api.setUnit('B',{route:route(b,80,25)});api.requestGlobalMoveSchedule();workers.at(-1).fail();
    b=api.getUnitRefForTest('B');api.setRouteDraftForTest('B',route(b,35,120));api.commitRouteDraft();
    const candidate=workers.at(-1),task=candidate.message.taskId;document.querySelector('[data-unit="C"]').click();
    const replacement=workers.at(-1),pending=api.getGlobalMovePending(),draft=api.getRouteDraftInfo(),selected=api.getSelected();
    candidate.reply({taskId:task,ok:true,order:[0,1,2],delays:[0,0,0],durations:[4,4,4],end:4,minGap:20});
    const afterStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule()};
    replacement.reply({taskId:replacement.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[6,6,6],end:6,minGap:21});
    return {terminated:candidate.terminated,ids:replacement.message.units.filter(u=>u.route).map(u=>u.id),pending,draft,selected,afterStale,finalPending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),route:api.getUnitRefForTest('B').route,count:workers.length};
  });
  assert.equal(switchBlockedRetry399.terminated,true);
  assert.deepEqual(switchBlockedRetry399.ids,['B']);
  assert.equal(switchBlockedRetry399.selected,'C');
  assert.equal(switchBlockedRetry399.draft,null);
  assert.ok(switchBlockedRetry399.pending.taskId);
  assert.equal(switchBlockedRetry399.pending.hasDraft,false);
  assert.equal(switchBlockedRetry399.afterStale.pending.taskId,switchBlockedRetry399.pending.taskId);
  assert.equal(switchBlockedRetry399.afterStale.schedule.status,'blocked');
  assert.equal(switchBlockedRetry399.finalPending,null);
  assert.equal(switchBlockedRetry399.schedule.status,'scheduled');
  assert.deepEqual(switchBlockedRetry399.schedule.routeIds,['B']);
  assert.ok(Number.isFinite(switchBlockedRetry399.route.globalStartAt));
  assert.equal(switchBlockedRetry399.count,3);
  record('unit switch cancels retry draft and preserves original B route reservation',async()=>{});

  // No.399C: reset invalidates the pending retry and clears every movement artifact.
  const resetBlockedRetry399 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic failure'})}};
    api.reset();const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    let b=api.getUnitRefForTest('B');api.setUnit('B',{route:route(b,85,20)});api.requestGlobalMoveSchedule();workers.at(-1).fail();
    b=api.getUnitRefForTest('B');api.setRouteDraftForTest('B',route(b,30,125));api.commitRouteDraft();
    const candidate=workers.at(-1),task=candidate.message.taskId,oldB=b;api.reset();
    const state={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),selected:api.getSelected()};
    candidate.reply({taskId:task,ok:true,order:[0,1,2],delays:[0,0,0],durations:[4,4,4],end:4,minGap:20});
    return {terminated:candidate.terminated,state,pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),selected:api.getSelected(),newB:api.getUnitRefForTest('B'),sameB:api.getUnitRefForTest('B')===oldB,count:workers.length};
  });
  assert.equal(resetBlockedRetry399.terminated,true);
  assert.equal(resetBlockedRetry399.state.pending,null);
  assert.equal(resetBlockedRetry399.state.draft,null);
  assert.equal(resetBlockedRetry399.state.schedule,null);
  assert.equal(resetBlockedRetry399.state.selected,'A');
  assert.equal(resetBlockedRetry399.pending,null);
  assert.equal(resetBlockedRetry399.draft,null);
  assert.equal(resetBlockedRetry399.schedule,null);
  assert.equal(resetBlockedRetry399.selected,'A');
  assert.equal(resetBlockedRetry399.sameB,false);
  assert.equal(resetBlockedRetry399.newB.route,null);
  assert.equal(resetBlockedRetry399.count,2);
  record('reset invalidates retry Worker and clears draft, pending and schedule',async()=>{});


  // No.400A: after cancelling a blocked retry, failure of the replacement reservation must converge cleanly.
  const cancelThenFail400 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    let b=api.getUnitRefForTest('B');api.setUnit('B',{route:route(b,75,30)});api.requestGlobalMoveSchedule();
    const initial=workers.at(-1);initial.fail();
    const blockedBefore=api.getGlobalMoveSchedule();
    b=api.getUnitRefForTest('B');const originalRoute=b.route;
    api.setRouteDraftForTest('B',route(b,35,120));api.commitRouteDraft();
    const candidate=workers.at(-1),candidateTask=candidate.message.taskId;
    api.cancelRouteDraft();
    const replacement=workers.at(-1),pending=api.getGlobalMovePending();
    replacement.fail();
    const failed={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),route:api.getUnitRefForTest('B').route,draft:api.getRouteDraftInfo()};
    candidate.reply({taskId:candidateTask,ok:true,order:[0,1,2],delays:[0,0,0],durations:[4,4,4],end:4,minGap:20});
    return {count:workers.length,initialTerminated:initial.terminated,candidateTerminated:candidate.terminated,pendingBefore:pending,blockedBefore,failed,afterStale:{pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),route:api.getUnitRefForTest('B').route},sameRoute:api.getUnitRefForTest('B').route===originalRoute};
  });
  assert.equal(cancelThenFail400.count,3);
  assert.equal(cancelThenFail400.initialTerminated,true);
  assert.equal(cancelThenFail400.candidateTerminated,true);
  assert.ok(cancelThenFail400.pendingBefore.taskId);
  assert.equal(cancelThenFail400.pendingBefore.hasDraft,false);
  assert.equal(cancelThenFail400.blockedBefore.status,'blocked');
  assert.equal(cancelThenFail400.failed.pending,null);
  assert.equal(cancelThenFail400.failed.schedule.active,false);
  assert.equal(cancelThenFail400.failed.schedule.status,'blocked');
  assert.equal(cancelThenFail400.failed.schedule.reason,'worker-error');
  assert.deepEqual(cancelThenFail400.failed.schedule.routeIds,[]);
  assert.equal(cancelThenFail400.failed.schedule.completedAt,undefined);
  assert.equal(cancelThenFail400.failed.schedule.interruptedAt,undefined);
  assert.equal(cancelThenFail400.failed.route, cancelThenFail400.afterStale.route);
  assert.equal(cancelThenFail400.sameRoute,true,'failed replacement must preserve the original live route object');
  assert.equal(cancelThenFail400.failed.route.globalStartAt,Infinity);
  assert.equal(cancelThenFail400.failed.draft,null);
  assert.equal(cancelThenFail400.afterStale.pending,null);
  assert.equal(cancelThenFail400.afterStale.schedule.reason,'worker-error');
  record('cancelled blocked retry followed by replacement Worker failure converges cleanly; stale candidate ignored',async()=>{});

  // No.400B: switching units during a blocked retry has the same failure contract.
  const switchThenFail400 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){this.terminated=false;workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    let b=api.getUnitRefForTest('B');api.setUnit('B',{route:route(b,80,25)});api.requestGlobalMoveSchedule();
    const initial=workers.at(-1);initial.fail();
    b=api.getUnitRefForTest('B');const originalRoute=b.route;
    api.setRouteDraftForTest('B',route(b,30,125));api.commitRouteDraft();
    const candidate=workers.at(-1),candidateTask=candidate.message.taskId;
    document.querySelector('[data-unit="C"]').click();
    const replacement=workers.at(-1),pending=api.getGlobalMovePending(),selected=api.getSelected();
    replacement.fail();
    const failed={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),route:api.getUnitRefForTest('B').route,draft:api.getRouteDraftInfo()};
    candidate.reply({taskId:candidateTask,ok:true,order:[0,1,2],delays:[0,0,0],durations:[4,4,4],end:4,minGap:20});
    return {count:workers.length,initialTerminated:initial.terminated,candidateTerminated:candidate.terminated,pendingBefore:pending,selected,failed,afterStale:{pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule()},sameRoute:api.getUnitRefForTest('B').route===originalRoute};
  });
  assert.equal(switchThenFail400.count,3);
  assert.equal(switchThenFail400.initialTerminated,true);
  assert.equal(switchThenFail400.candidateTerminated,true);
  assert.equal(switchThenFail400.selected,'C');
  assert.ok(switchThenFail400.pendingBefore.taskId);
  assert.equal(switchThenFail400.pendingBefore.hasDraft,false);
  assert.equal(switchThenFail400.failed.pending,null);
  assert.equal(switchThenFail400.failed.schedule.active,false);
  assert.equal(switchThenFail400.failed.schedule.status,'blocked');
  assert.equal(switchThenFail400.failed.schedule.reason,'worker-error');
  assert.deepEqual(switchThenFail400.failed.schedule.routeIds,[]);
  assert.equal(switchThenFail400.failed.schedule.completedAt,undefined);
  assert.equal(switchThenFail400.failed.schedule.interruptedAt,undefined);
  assert.equal(switchThenFail400.failed.route.globalStartAt,Infinity);
  assert.equal(switchThenFail400.failed.draft,null);
  assert.equal(switchThenFail400.sameRoute,true,'unit switch must not replace the original B route');
  assert.equal(switchThenFail400.afterStale.pending,null);
  assert.equal(switchThenFail400.afterStale.schedule.reason,'worker-error');
  record('unit switch followed by replacement Worker failure preserves B route and clean blocked state',async()=>{});


  // No.401A: a blocked schedule can be retried from existing routes without a draft.
  const existingRouteRetry401 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    let b=api.getUnitRefForTest('B');api.setUnit('B',{route:route(b,90,20)});const original=api.getUnitRefForTest('B').route;
    api.requestGlobalMoveSchedule();const first=workers.at(-1);first.fail();
    const blocked=api.getGlobalMoveSchedule(),blockedStart=original.globalStartAt;
    api.requestGlobalMoveSchedule();
    const retry=workers.at(-1),pending=api.getGlobalMovePending(),draft=api.getRouteDraftInfo();
    retry.reply({taskId:retry.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[6,6,6],end:6,minGap:24});
    return {count:workers.length,firstTerminated:first.terminated,blocked,blockedStart,pending,draft,retrySchedule:api.getGlobalMoveSchedule(),route:api.getUnitRefForTest('B').route};
  });
  assert.equal(existingRouteRetry401.count,2);
  assert.equal(existingRouteRetry401.firstTerminated,true);
  assert.equal(existingRouteRetry401.blocked.status,'blocked');
  assert.equal(existingRouteRetry401.blocked.reason,'worker-error');
  assert.equal(existingRouteRetry401.blockedStart,Infinity);
  assert.ok(existingRouteRetry401.pending.taskId);
  assert.equal(existingRouteRetry401.pending.hasDraft,false);
  assert.equal(existingRouteRetry401.draft,null);
  assert.equal(existingRouteRetry401.retrySchedule.active,true);
  assert.equal(existingRouteRetry401.retrySchedule.status,'scheduled');
  assert.deepEqual(existingRouteRetry401.retrySchedule.routeIds,['B']);
  assert.equal(existingRouteRetry401.retrySchedule.reason,undefined);
  assert.equal(existingRouteRetry401.retrySchedule.completedAt,undefined);
  assert.equal(existingRouteRetry401.retrySchedule.interruptedAt,undefined);
  assert.ok(Number.isFinite(existingRouteRetry401.route.globalStartAt));
  assert.ok(existingRouteRetry401.route.globalStartAt>=existingRouteRetry401.retrySchedule.startElapsed);
  record('blocked schedule retries existing routes without a draft and commits a fresh B-only schedule',async()=>{});

  // No.401B: when every route has been removed, clear the obsolete blocked schedule without spawning an empty Worker.
  const noRoutesAfterBlocked401 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}fail(){this.onerror?.({message:'synthetic failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    const b=api.getUnitRefForTest('B');api.setUnit('B',{route:route(b,85,35)});api.requestGlobalMoveSchedule();workers.at(-1).fail();
    const before=api.getGlobalMoveSchedule();
    api.setUnit('B',{route:null});
    const accepted=api.requestGlobalMoveSchedule();
    return {workerCount:workers.length,before,accepted,pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),route:api.getUnitRefForTest('B').route,draft:api.getRouteDraftInfo()};
  });
  assert.equal(noRoutesAfterBlocked401.workerCount,1,'no empty Worker should be created');
  assert.equal(noRoutesAfterBlocked401.before.status,'blocked');
  assert.equal(noRoutesAfterBlocked401.before.reason,'worker-error');
  assert.equal(noRoutesAfterBlocked401.accepted,false);
  assert.equal(noRoutesAfterBlocked401.pending,null);
  assert.equal(noRoutesAfterBlocked401.schedule,null,'obsolete blocked schedule should be cleared');
  assert.equal(noRoutesAfterBlocked401.route,null);
  assert.equal(noRoutesAfterBlocked401.draft,null);
  record('all routes removed after blocked failure clears schedule without an empty Worker reservation',async()=>{});


  // No.402A: a routed unit must interrupt, never naturally complete, its active schedule.
  const routedInvalidation402 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    const b=api.getUnitRefForTest('B');api.setUnit('B',{route:route(b,90,25)});api.requestGlobalMoveSchedule();
    const w=workers.at(-1);w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,8,8],end:8,minGap:22});
    const before=api.getGlobalMoveSchedule();
    api.setUnit('B',{routed:true,routReason:'test-rout'});
    const changed=api.updateGlobalMovementSchedule();
    return {changed,workers:workers.length,before,after:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending(),unit:{routed:api.getUnitRefForTest('B').routed,route:api.getUnitRefForTest('B').route,routeCompletedAt:api.getUnitRefForTest('B').routeCompletedAt}};
  });
  assert.equal(routedInvalidation402.changed,true);
  assert.equal(routedInvalidation402.workers,1,'routed-only invalidation must not create an empty Worker');
  assert.equal(routedInvalidation402.before.active,true);
  assert.deepEqual(routedInvalidation402.before.routeIds,['B']);
  assert.equal(routedInvalidation402.after.active,false);
  assert.equal(routedInvalidation402.after.status,'interrupted');
  assert.equal(routedInvalidation402.after.reason,'rout-no-valid-routes');
  assert.equal(routedInvalidation402.after.completedAt,undefined);
  assert.ok(Number.isFinite(routedInvalidation402.after.interruptedAt));
  assert.equal(routedInvalidation402.pending,null);
  assert.equal(routedInvalidation402.unit.routed,true);
  assert.equal(routedInvalidation402.unit.routeCompletedAt,null);
  record('routed unit invalidates final route as interrupted/rout-no-valid-routes, never complete',async()=>{});

  // No.402B: manual route removal with no completion marker must be classified as route-removed.
  const manualRemoval402 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    const b=api.getUnitRefForTest('B');api.setUnit('B',{route:route(b,90,25)});api.requestGlobalMoveSchedule();
    const w=workers.at(-1);w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,8,8],end:8,minGap:22});
    api.setUnit('B',{route:null});
    const changed=api.updateGlobalMovementSchedule();
    return {changed,workers:workers.length,schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending(),unit:{routed:api.getUnitRefForTest('B').routed,routeCompletedAt:api.getUnitRefForTest('B').routeCompletedAt}};
  });
  assert.equal(manualRemoval402.changed,true);
  assert.equal(manualRemoval402.workers,1,'manual route removal must not create an empty Worker');
  assert.equal(manualRemoval402.schedule.active,false);
  assert.equal(manualRemoval402.schedule.status,'interrupted');
  assert.equal(manualRemoval402.schedule.reason,'route-removed');
  assert.equal(manualRemoval402.schedule.completedAt,undefined);
  assert.ok(Number.isFinite(manualRemoval402.schedule.interruptedAt));
  assert.equal(manualRemoval402.pending,null);
  assert.equal(manualRemoval402.unit.routed,false);
  assert.equal(manualRemoval402.unit.routeCompletedAt,null);
  record('manual route removal without completion marker is interrupted/route-removed, never complete',async()=>{});


  // No.403A: one unit routs while another route survives; only the survivor is re-reserved.
  const survivorAfterRout403 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    api.setUnit('A',{route:route(a,85,20)});api.setUnit('B',{route:route(b,80,55)});
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,8,8],end:8,minGap:20});
    const initial=api.getGlobalMoveSchedule();
    api.setUnit('A',{routed:true,routReason:'test-rout'});
    const triggered=api.updateGlobalMovementSchedule(),pending=api.getGlobalMovePending();
    const replacement=workers.at(-1);
    replacement.reply({taskId:replacement.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,7,0],end:7,minGap:23});
    return {initial,triggered,workerCount:workers.length,oldTerminated:workers[0].terminated,pending,schedule:api.getGlobalMoveSchedule(),a:{routed:api.getUnitRefForTest('A').routed,route:api.getUnitRefForTest('A').route,routeCompletedAt:api.getUnitRefForTest('A').routeCompletedAt},b:{routed:api.getUnitRefForTest('B').routed,route:api.getUnitRefForTest('B').route,routeCompletedAt:api.getUnitRefForTest('B').routeCompletedAt}};
  });
  assert.deepEqual(survivorAfterRout403.initial.routeIds,['A','B']);
  assert.equal(survivorAfterRout403.triggered,true);
  assert.equal(survivorAfterRout403.workerCount,2);
  assert.equal(survivorAfterRout403.oldTerminated,true);
  assert.ok(survivorAfterRout403.pending.taskId);
  assert.deepEqual(survivorAfterRout403.schedule.routeIds,['B']);
  assert.equal(survivorAfterRout403.schedule.active,true);
  assert.equal(survivorAfterRout403.schedule.status,'scheduled');
  assert.equal(survivorAfterRout403.schedule.reason,undefined);
  assert.equal(survivorAfterRout403.schedule.completedAt,undefined);
  assert.equal(survivorAfterRout403.a.routed,true);
  assert.ok(survivorAfterRout403.a.route,'routed unit route may remain on the unit but must not enter schedule');
  assert.equal(survivorAfterRout403.a.routeCompletedAt,null);
  assert.equal(survivorAfterRout403.b.routed,false);
  assert.ok(survivorAfterRout403.b.route);
  assert.equal(survivorAfterRout403.b.route.globalStartAt,survivorAfterRout403.schedule.startElapsed);
  record('partial rout removes only the routed unit from schedule and re-reserves surviving B route',async()=>{});

  // No.403B: manual removal of A route leaves B scheduled; the removed route must not return.
  const survivorAfterRemoval403 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    const a=api.getUnitRefForTest('A'),b=api.getUnitRefForTest('B');
    api.setUnit('A',{route:route(a,85,20)});api.setUnit('B',{route:route(b,80,55)});
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,8,8],end:8,minGap:20});
    api.setUnit('A',{route:null});
    const triggered=api.updateGlobalMovementSchedule(),pending=api.getGlobalMovePending(),replacement=workers.at(-1);
    replacement.reply({taskId:replacement.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,7,0],end:7,minGap:23});
    return {triggered,workerCount:workers.length,pending,schedule:api.getGlobalMoveSchedule(),a:{route:api.getUnitRefForTest('A').route,routed:api.getUnitRefForTest('A').routed,routeCompletedAt:api.getUnitRefForTest('A').routeCompletedAt},b:{route:api.getUnitRefForTest('B').route,routed:api.getUnitRefForTest('B').routed}};
  });
  assert.equal(survivorAfterRemoval403.triggered,true);
  assert.equal(survivorAfterRemoval403.workerCount,2);
  assert.ok(survivorAfterRemoval403.pending.taskId);
  assert.deepEqual(survivorAfterRemoval403.schedule.routeIds,['B']);
  assert.equal(survivorAfterRemoval403.schedule.active,true);
  assert.equal(survivorAfterRemoval403.schedule.status,'scheduled');
  assert.equal(survivorAfterRemoval403.schedule.reason,undefined);
  assert.equal(survivorAfterRemoval403.schedule.completedAt,undefined);
  assert.equal(survivorAfterRemoval403.a.route,null);
  assert.equal(survivorAfterRemoval403.a.routed,false);
  assert.equal(survivorAfterRemoval403.a.routeCompletedAt,null);
  assert.ok(survivorAfterRemoval403.b.route);
  assert.equal(survivorAfterRemoval403.b.routed,false);
  assert.equal(survivorAfterRemoval403.b.route.globalStartAt,survivorAfterRemoval403.schedule.startElapsed);
  record('manual removal excludes A permanently while surviving B receives a fresh schedule',async()=>{});


  // No.404A: a second route is manually removed while the first survivor replan is pending.
  const multiGenerationRemoval404 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic stale worker failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    for(const [id,x,y] of [['A',85,20],['B',80,55],['C',75,90]]){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:route(u,x,y)})}
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,8,8],end:8,minGap:20});
    api.setUnit('A',{routed:true,routReason:'test-rout',route:null});api.updateGlobalMovementSchedule();
    const generation2=api.getGlobalMovePending(),worker2=workers[1];
    api.setUnit('B',{route:null});api.updateGlobalMovementSchedule();
    const generation3=api.getGlobalMovePending(),worker3=workers[2];
    const beforeStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule()};
    worker2.reply({taskId:worker2.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,7,7],end:7,minGap:23});
    const afterStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule()};
    worker3.reply({taskId:worker3.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,6],end:6,minGap:24});
    return {workerCount:workers.length,generation2,generation3,beforeStale,afterStale,worker2Terminated:worker2.terminated,schedule:api.getGlobalMoveSchedule(),a:{routed:api.getUnitRefForTest('A').routed,route:api.getUnitRefForTest('A').route},b:{routed:api.getUnitRefForTest('B').routed,route:api.getUnitRefForTest('B').route},c:{routed:api.getUnitRefForTest('C').routed,route:api.getUnitRefForTest('C').route}};
  });
  assert.equal(multiGenerationRemoval404.workerCount,3);
  assert.ok(multiGenerationRemoval404.generation2.taskId);
  assert.ok(multiGenerationRemoval404.generation3.taskId);
  assert.notEqual(multiGenerationRemoval404.generation2.taskId,multiGenerationRemoval404.generation3.taskId);
  assert.equal(multiGenerationRemoval404.worker2Terminated,true);
  assert.ok(multiGenerationRemoval404.beforeStale.pending.taskId);
  assert.equal(multiGenerationRemoval404.beforeStale.pending.taskId,multiGenerationRemoval404.generation3.taskId);
  assert.equal(multiGenerationRemoval404.afterStale.pending.taskId,multiGenerationRemoval404.generation3.taskId);
  assert.deepEqual(multiGenerationRemoval404.afterStale.schedule.routeIds,['A','B','C']);
  assert.deepEqual(multiGenerationRemoval404.schedule.routeIds,['C']);
  assert.equal(multiGenerationRemoval404.schedule.active,true);
  assert.equal(multiGenerationRemoval404.schedule.status,'scheduled');
  assert.equal(multiGenerationRemoval404.schedule.reason,undefined);
  assert.equal(multiGenerationRemoval404.schedule.completedAt,undefined);
  assert.equal(multiGenerationRemoval404.a.routed,true);
  assert.equal(multiGenerationRemoval404.b.route,null);
  assert.equal(multiGenerationRemoval404.b.routed,false);
  assert.equal(multiGenerationRemoval404.c.routed,false);
  assert.ok(multiGenerationRemoval404.c.route);
  assert.equal(multiGenerationRemoval404.c.route.globalStartAt,multiGenerationRemoval404.schedule.startElapsed);
  record('second manual removal during survivor replan advances generation; stale success cannot overwrite latest C-only plan',async()=>{});

  // No.404B: a second survivor routs while the prior replan is pending; stale error cannot block final survivor.
  const multiGenerationRout404 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic stale worker failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    for(const [id,x,y] of [['A',85,20],['B',80,55],['C',75,90]]){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:route(u,x,y)})}
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,8,8],end:8,minGap:20});
    api.setUnit('A',{routed:true,routReason:'test-rout',route:null});api.updateGlobalMovementSchedule();
    const generation2=api.getGlobalMovePending(),worker2=workers[1];
    api.setUnit('B',{routed:true,routReason:'test-rout',route:null});api.updateGlobalMovementSchedule();
    const generation3=api.getGlobalMovePending(),worker3=workers[2];
    worker2.fail();
    const afterStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule()};
    worker3.reply({taskId:worker3.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,6],end:6,minGap:24});
    return {workerCount:workers.length,generation2,generation3,worker2Terminated:worker2.terminated,afterStale,schedule:api.getGlobalMoveSchedule(),a:{routed:api.getUnitRefForTest('A').routed,route:api.getUnitRefForTest('A').route},b:{routed:api.getUnitRefForTest('B').routed,route:api.getUnitRefForTest('B').route},c:{routed:api.getUnitRefForTest('C').routed,route:api.getUnitRefForTest('C').route}};
  });
  assert.equal(multiGenerationRout404.workerCount,3);
  assert.ok(multiGenerationRout404.generation2.taskId);
  assert.ok(multiGenerationRout404.generation3.taskId);
  assert.notEqual(multiGenerationRout404.generation2.taskId,multiGenerationRout404.generation3.taskId);
  assert.equal(multiGenerationRout404.worker2Terminated,true);
  assert.equal(multiGenerationRout404.afterStale.pending.taskId,multiGenerationRout404.generation3.taskId);
  assert.deepEqual(multiGenerationRout404.afterStale.schedule.routeIds,['A','B','C']);
  assert.deepEqual(multiGenerationRout404.schedule.routeIds,['C']);
  assert.equal(multiGenerationRout404.schedule.active,true);
  assert.equal(multiGenerationRout404.schedule.status,'scheduled');
  assert.equal(multiGenerationRout404.schedule.reason,undefined);
  assert.equal(multiGenerationRout404.schedule.completedAt,undefined);
  assert.equal(multiGenerationRout404.a.routed,true);
  assert.equal(multiGenerationRout404.b.routed,true);
  assert.equal(multiGenerationRout404.c.routed,false);
  assert.ok(multiGenerationRout404.c.route);
  assert.equal(multiGenerationRout404.c.route.globalStartAt,multiGenerationRout404.schedule.startElapsed);
  record('second rout during survivor replan advances generation; stale error cannot block latest C-only plan',async()=>{});


  // No.405A: latest C-only Worker fails after A and B rout; stale generation-2 success must not recover it.
  const latestWorkerFailure405 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic latest worker failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    for(const [id,x,y] of [['A',85,20],['B',80,55],['C',75,90]]){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:route(u,x,y)})}
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,8,8],end:8,minGap:20});
    api.setUnit('A',{routed:true,routReason:'test-rout',route:null});api.updateGlobalMovementSchedule();
    const worker2=workers[1],generation2=api.getGlobalMovePending();
    api.setUnit('B',{routed:true,routReason:'test-rout',route:null});api.updateGlobalMovementSchedule();
    const worker3=workers[2],generation3=api.getGlobalMovePending();
    worker3.fail();
    const failed={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),c:{route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    worker2.reply({taskId:worker2.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,7,7],end:7,minGap:23});
    const afterStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),c:api.getUnitRefForTest('C').route};
    return {workerCount:workers.length,generation2,generation3,worker2Terminated:worker2.terminated,worker3Terminated:worker3.terminated,failed,afterStale,a:{routed:api.getUnitRefForTest('A').routed,routeCompletedAt:api.getUnitRefForTest('A').routeCompletedAt},b:{routed:api.getUnitRefForTest('B').routed,routeCompletedAt:api.getUnitRefForTest('B').routeCompletedAt}};
  });
  assert.equal(latestWorkerFailure405.workerCount,3);
  assert.equal(latestWorkerFailure405.worker2Terminated,true);
  assert.ok(latestWorkerFailure405.generation2.taskId);
  assert.ok(latestWorkerFailure405.generation3.taskId);
  assert.equal(latestWorkerFailure405.failed.pending,null);
  assert.equal(latestWorkerFailure405.failed.schedule.active,false);
  assert.equal(latestWorkerFailure405.failed.schedule.status,'blocked');
  assert.equal(latestWorkerFailure405.failed.schedule.reason,'worker-error');
  assert.deepEqual(latestWorkerFailure405.failed.schedule.routeIds,[]);
  assert.equal(latestWorkerFailure405.failed.schedule.completedAt,undefined);
  assert.equal(latestWorkerFailure405.failed.schedule.interruptedAt,undefined);
  assert.equal(latestWorkerFailure405.failed.c.route.globalStartAt,Infinity);
  assert.equal(latestWorkerFailure405.failed.c.routeCompletedAt,null);
  assert.equal(latestWorkerFailure405.failed.c.routed,false);
  assert.equal(latestWorkerFailure405.afterStale.pending,null);
  assert.equal(latestWorkerFailure405.afterStale.schedule.status,'blocked');
  assert.equal(latestWorkerFailure405.afterStale.schedule.reason,'worker-error');
  assert.deepEqual(latestWorkerFailure405.afterStale.schedule.routeIds,[]);
  assert.equal(latestWorkerFailure405.afterStale.c.globalStartAt,Infinity);
  assert.equal(latestWorkerFailure405.a.routed,true);
  assert.equal(latestWorkerFailure405.a.routeCompletedAt,null);
  assert.equal(latestWorkerFailure405.b.routed,true);
  assert.equal(latestWorkerFailure405.b.routeCompletedAt,null);
  record('latest C-only Worker error leaves clean blocked state; stale generation-2 success cannot resurrect routes',async()=>{});

  // No.405B: latest C-only Worker returns no-safe-order; stale generation-2 error must not alter blocked reason.
  const latestNoSafeOrder405 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic stale worker failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    for(const [id,x,y] of [['A',85,20],['B',80,55],['C',75,90]]){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:route(u,x,y)})}
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,8,8],end:8,minGap:20});
    api.setUnit('A',{routed:true,routReason:'test-rout',route:null});api.updateGlobalMovementSchedule();
    const worker2=workers[1];
    api.setUnit('B',{route:null});api.updateGlobalMovementSchedule();
    const worker3=workers[2];
    worker3.reply({taskId:worker3.message.taskId,ok:false,reason:'no-safe-order'});
    const failed={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),c:{route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    worker2.fail();
    const afterStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),c:api.getUnitRefForTest('C').route};
    return {workerCount:workers.length,worker2Terminated:worker2.terminated,failed,afterStale,a:{routed:api.getUnitRefForTest('A').routed,routeCompletedAt:api.getUnitRefForTest('A').routeCompletedAt},b:{route:api.getUnitRefForTest('B').route,routed:api.getUnitRefForTest('B').routed,routeCompletedAt:api.getUnitRefForTest('B').routeCompletedAt}};
  });
  assert.equal(latestNoSafeOrder405.workerCount,3);
  assert.equal(latestNoSafeOrder405.worker2Terminated,true);
  assert.equal(latestNoSafeOrder405.failed.pending,null);
  assert.equal(latestNoSafeOrder405.failed.schedule.active,false);
  assert.equal(latestNoSafeOrder405.failed.schedule.status,'blocked');
  assert.equal(latestNoSafeOrder405.failed.schedule.reason,'no-safe-order');
  assert.deepEqual(latestNoSafeOrder405.failed.schedule.routeIds,[]);
  assert.equal(latestNoSafeOrder405.failed.schedule.completedAt,undefined);
  assert.equal(latestNoSafeOrder405.failed.schedule.interruptedAt,undefined);
  assert.equal(latestNoSafeOrder405.failed.c.route.globalStartAt,Infinity);
  assert.equal(latestNoSafeOrder405.failed.c.routeCompletedAt,null);
  assert.equal(latestNoSafeOrder405.failed.c.routed,false);
  assert.equal(latestNoSafeOrder405.afterStale.pending,null);
  assert.equal(latestNoSafeOrder405.afterStale.schedule.status,'blocked');
  assert.equal(latestNoSafeOrder405.afterStale.schedule.reason,'no-safe-order');
  assert.deepEqual(latestNoSafeOrder405.afterStale.schedule.routeIds,[]);
  assert.equal(latestNoSafeOrder405.afterStale.c.globalStartAt,Infinity);
  assert.equal(latestNoSafeOrder405.a.routed,true);
  assert.equal(latestNoSafeOrder405.a.routeCompletedAt,null);
  assert.equal(latestNoSafeOrder405.b.route,null);
  assert.equal(latestNoSafeOrder405.b.routed,false);
  assert.equal(latestNoSafeOrder405.b.routeCompletedAt,null);
  record('latest C-only no-safe-order stays blocked with its own reason; stale generation-2 error cannot overwrite it',async()=>{});


  // No.406A: recover the final C route from No.405 worker-error blocked state.
  const recoverAfterWorkerError406 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    for(const [id,x,y] of [['A',85,20],['B',80,55],['C',75,90]]){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:route(u,x,y)})}
    api.requestGlobalMoveSchedule();workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,8,8],end:8,minGap:20});
    api.setUnit('A',{routed:true,routReason:'test-rout',route:null});api.updateGlobalMovementSchedule();const old=workers[1];
    api.setUnit('B',{routed:true,routReason:'test-rout',route:null});api.updateGlobalMovementSchedule();const latest=workers[2];latest.fail();
    const blocked=api.getGlobalMoveSchedule();
    const accepted=api.requestGlobalMoveSchedule(),pending=api.getGlobalMovePending(),retry=workers[3];
    const retryMessage=retry.message;
    retry.reply({taskId:retry.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,6],end:6,minGap:24});
    const recovered={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),c:{route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    old.reply({taskId:old.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,7,7],end:7,minGap:23});
    const afterStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),c:api.getUnitRefForTest('C').route};
    return {workerCount:workers.length,blocked,accepted,pending,retryMessage,recovered,afterStale,a:{routed:api.getUnitRefForTest('A').routed,route:api.getUnitRefForTest('A').route},b:{routed:api.getUnitRefForTest('B').routed,route:api.getUnitRefForTest('B').route}};
  });
  assert.equal(recoverAfterWorkerError406.workerCount,4);
  assert.equal(recoverAfterWorkerError406.blocked.status,'blocked');
  assert.equal(recoverAfterWorkerError406.blocked.reason,'worker-error');
  assert.equal(recoverAfterWorkerError406.accepted,true);
  assert.ok(recoverAfterWorkerError406.pending.taskId);
  assert.equal(recoverAfterWorkerError406.pending.hasDraft,false);
  assert.deepEqual(recoverAfterWorkerError406.retryMessage.units.filter(u=>u.route).map(u=>u.id),['C']);
  assert.equal(recoverAfterWorkerError406.recovered.pending,null);
  assert.equal(recoverAfterWorkerError406.recovered.schedule.active,true);
  assert.equal(recoverAfterWorkerError406.recovered.schedule.status,'scheduled');
  assert.deepEqual(recoverAfterWorkerError406.recovered.schedule.routeIds,['C']);
  assert.equal(recoverAfterWorkerError406.recovered.schedule.reason,undefined);
  assert.equal(recoverAfterWorkerError406.recovered.schedule.completedAt,undefined);
  assert.equal(recoverAfterWorkerError406.recovered.schedule.interruptedAt,undefined);
  assert.ok(Number.isFinite(recoverAfterWorkerError406.recovered.c.route.globalStartAt));
  assert.ok(recoverAfterWorkerError406.recovered.c.route.globalStartAt>=recoverAfterWorkerError406.recovered.schedule.startElapsed);
  assert.equal(recoverAfterWorkerError406.recovered.c.routeCompletedAt,null);
  assert.equal(recoverAfterWorkerError406.recovered.c.routed,false);
  assert.equal(recoverAfterWorkerError406.afterStale.schedule.status,'scheduled');
  assert.deepEqual(recoverAfterWorkerError406.afterStale.schedule.routeIds,['C']);
  assert.equal(recoverAfterWorkerError406.afterStale.c.globalStartAt,recoverAfterWorkerError406.recovered.c.route.globalStartAt);
  assert.equal(recoverAfterWorkerError406.a.routed,true);
  assert.equal(recoverAfterWorkerError406.a.route,null);
  assert.equal(recoverAfterWorkerError406.b.routed,true);
  assert.equal(recoverAfterWorkerError406.b.route,null);
  record('worker-error blocked state recovers to fresh C-only schedule; stale generation-2 success is ignored',async()=>{});

  // No.406B: recover after no-safe-order while B was manually removed; stale generation-2 error cannot disturb it.
  const recoverAfterNoSafeOrder406 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic stale failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    for(const [id,x,y] of [['A',85,20],['B',80,55],['C',75,90]]){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:route(u,x,y)})}
    api.requestGlobalMoveSchedule();workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[8,8,8],end:8,minGap:20});
    api.setUnit('A',{routed:true,routReason:'test-rout',route:null});api.updateGlobalMovementSchedule();const old=workers[1];
    api.setUnit('B',{route:null});api.updateGlobalMovementSchedule();const latest=workers[2];
    latest.reply({taskId:latest.message.taskId,ok:false,reason:'no-safe-order'});
    const blocked=api.getGlobalMoveSchedule();
    const accepted=api.requestGlobalMoveSchedule(),pending=api.getGlobalMovePending(),retry=workers[3],retryMessage=retry.message;
    retry.reply({taskId:retry.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,5],end:5,minGap:26});
    const recovered={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),c:{route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    old.fail();
    const afterStale={pending:api.getGlobalMovePending(),schedule:api.getGlobalMoveSchedule(),c:api.getUnitRefForTest('C').route};
    return {workerCount:workers.length,blocked,accepted,pending,retryMessage,recovered,afterStale,a:{routed:api.getUnitRefForTest('A').routed,route:api.getUnitRefForTest('A').route},b:{routed:api.getUnitRefForTest('B').routed,route:api.getUnitRefForTest('B').route}};
  });
  assert.equal(recoverAfterNoSafeOrder406.workerCount,4);
  assert.equal(recoverAfterNoSafeOrder406.blocked.status,'blocked');
  assert.equal(recoverAfterNoSafeOrder406.blocked.reason,'no-safe-order');
  assert.equal(recoverAfterNoSafeOrder406.accepted,true);
  assert.ok(recoverAfterNoSafeOrder406.pending.taskId);
  assert.equal(recoverAfterNoSafeOrder406.pending.hasDraft,false);
  assert.deepEqual(recoverAfterNoSafeOrder406.retryMessage.units.filter(u=>u.route).map(u=>u.id),['C']);
  assert.equal(recoverAfterNoSafeOrder406.recovered.pending,null);
  assert.equal(recoverAfterNoSafeOrder406.recovered.schedule.active,true);
  assert.equal(recoverAfterNoSafeOrder406.recovered.schedule.status,'scheduled');
  assert.deepEqual(recoverAfterNoSafeOrder406.recovered.schedule.routeIds,['C']);
  assert.equal(recoverAfterNoSafeOrder406.recovered.schedule.reason,undefined);
  assert.equal(recoverAfterNoSafeOrder406.recovered.schedule.completedAt,undefined);
  assert.equal(recoverAfterNoSafeOrder406.recovered.schedule.interruptedAt,undefined);
  assert.ok(Number.isFinite(recoverAfterNoSafeOrder406.recovered.c.route.globalStartAt));
  assert.ok(recoverAfterNoSafeOrder406.recovered.c.route.globalStartAt>=recoverAfterNoSafeOrder406.recovered.schedule.startElapsed);
  assert.equal(recoverAfterNoSafeOrder406.recovered.c.routeCompletedAt,null);
  assert.equal(recoverAfterNoSafeOrder406.recovered.c.routed,false);
  assert.equal(recoverAfterNoSafeOrder406.afterStale.schedule.status,'scheduled');
  assert.deepEqual(recoverAfterNoSafeOrder406.afterStale.schedule.routeIds,['C']);
  assert.equal(recoverAfterNoSafeOrder406.afterStale.c.globalStartAt,recoverAfterNoSafeOrder406.recovered.c.route.globalStartAt);
  assert.equal(recoverAfterNoSafeOrder406.a.routed,true);
  assert.equal(recoverAfterNoSafeOrder406.a.route,null);
  assert.equal(recoverAfterNoSafeOrder406.b.routed,false);
  assert.equal(recoverAfterNoSafeOrder406.b.route,null);
  record('no-safe-order blocked state recovers to fresh C-only schedule; stale generation-2 error is ignored',async()=>{});


  // No.407A: recovered C-only route advances only after resume, then completes naturally.
  const recoveredPaused407 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    api.reset();
    // This regression validates route lifecycle only; keep combatants out of contact range.
    for(const id of ['X','Y','Z']){
      const enemy=api.getUnitRefForTest(id),dx=5000,dy=5000;
      api.setUnit(id,{
        x:enemy.x+dx,y:enemy.y+dy,
        formationSlots:enemy.formationSlots?.map(slot=>({...slot,x:slot.x+dx,y:slot.y+dy})),
        formationLines:enemy.formationLines?.map(line=>({...line,pts:line.pts.map(p=>({...p,x:p.x+dx,y:p.y+dy}))})),
        sections:enemy.sections?.map(section=>({...section,center:{x:section.center.x+dx,y:section.center.y+dy}})),
        target:null,targetId:null,baseTargetId:null,strategicTargetId:null,interceptTargetId:null,
      });
    }
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    for(const [id,x,y] of [['A',12,0],['B',18,0],['C',30,0]]){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:route(u,x,y)})}
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
    api.setUnit('A',{routed:true,routReason:'test-rout',route:null});api.updateGlobalMovementSchedule();
    api.setUnit('B',{route:null});api.updateGlobalMovementSchedule();
    workers[2].fail();
    const blocked=api.getGlobalMoveSchedule();
    const accepted=api.requestGlobalMoveSchedule(),retry=workers[3];
    retry.reply({taskId:retry.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    const recovered={schedule:api.getGlobalMoveSchedule(),state:api.getState(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt,routReason:api.getUnitRefForTest('C').routReason,breakthroughRisk:api.getUnitRefForTest('C').breakthroughRisk,breakthroughSource:api.getUnitRefForTest('C').breakthroughSource,hp:[...api.getUnitRefForTest('C').hp]}};
    for(let i=0;i<10;i++)api.step(1/60);
    const pausedStep={elapsed:api.getState().elapsed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt,active:api.getGlobalMoveSchedule().active};
    api.setRunning(true);
    for(let i=0;i<120;i++)api.step(1/60);
    const completed={schedule:api.getGlobalMoveSchedule(),state:api.getState(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt,routReason:api.getUnitRefForTest('C').routReason,breakthroughRisk:api.getUnitRefForTest('C').breakthroughRisk,breakthroughSource:api.getUnitRefForTest('C').breakthroughSource,hp:[...api.getUnitRefForTest('C').hp],sectionPressure:[...(api.getUnitRefForTest('C').sectionPressure||[])],sectionDisorder:[...(api.getUnitRefForTest('C').sectionDisorder||[])]}};
    return {workerCount:workers.length,accepted,blocked,recovered,pausedStep,completed};
  });
  assert.equal(recoveredPaused407.workerCount,4);
  assert.equal(recoveredPaused407.blocked.status,'blocked');
  assert.equal(recoveredPaused407.accepted,true);
  assert.equal(recoveredPaused407.recovered.schedule.status,'scheduled');
  assert.deepEqual(recoveredPaused407.recovered.schedule.routeIds,['C']);
  assert.equal(recoveredPaused407.recovered.state.running,false,'paused state is preserved after recovery');
  assert.equal(recoveredPaused407.recovered.c.routeCompletedAt,null);
  assert.ok(recoveredPaused407.recovered.c.route);
  assert.equal(recoveredPaused407.pausedStep.elapsed,recoveredPaused407.recovered.state.elapsed,'paused simulation time does not advance');
  assert.equal(recoveredPaused407.pausedStep.routeCompletedAt,null);
  assert.equal(recoveredPaused407.pausedStep.active,true);
  console.log('NO407A_COMPLETION_AUDIT',JSON.stringify({schedule:recoveredPaused407.completed.schedule,state:recoveredPaused407.completed.state,c:recoveredPaused407.completed.c}));
  assert.equal(recoveredPaused407.completed.schedule.active,false);
  assert.equal(recoveredPaused407.completed.schedule.status,'complete');
  assert.ok(Number.isFinite(recoveredPaused407.completed.schedule.completedAt));
  assert.equal(recoveredPaused407.completed.c.route,null);
  assert.equal(recoveredPaused407.completed.c.routed,false,'C was marked routed despite natural route completion: '+JSON.stringify(recoveredPaused407.completed.c));
  assert.ok(Number.isFinite(recoveredPaused407.completed.c.routeCompletedAt));
  assert.ok(recoveredPaused407.completed.c.routeCompletedAt>=recoveredPaused407.completed.schedule.startElapsed);
  assert.ok(recoveredPaused407.completed.c.x>recoveredPaused407.recovered.c.x,'C physically advances along the committed route');
  record('paused C-only recovery waits, then physically moves and completes naturally with consistent arrival markers',async()=>{});

  // No.407B: retry from no-safe-order while running restores playback and reaches natural completion.
  const recoveredRunning407 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    api.reset();
    // This regression validates route lifecycle only; keep combatants out of contact range.
    for(const id of ['X','Y','Z']){
      const enemy=api.getUnitRefForTest(id),dx=5000,dy=5000;
      api.setUnit(id,{
        x:enemy.x+dx,y:enemy.y+dy,
        formationSlots:enemy.formationSlots?.map(slot=>({...slot,x:slot.x+dx,y:slot.y+dy})),
        formationLines:enemy.formationLines?.map(line=>({...line,pts:line.pts.map(p=>({...p,x:p.x+dx,y:p.y+dy}))})),
        sections:enemy.sections?.map(section=>({...section,center:{x:section.center.x+dx,y:section.center.y+dy}})),
        target:null,targetId:null,baseTargetId:null,strategicTargetId:null,interceptTargetId:null,
      });
    }
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    for(const [id,x,y] of [['A',12,0],['B',18,0],['C',30,0]]){const u=api.getUnitRefForTest(id);api.setUnit(id,{route:route(u,x,y)})}
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[1,1,1],end:1,minGap:20});
    api.setUnit('A',{routed:true,routReason:'test-rout',route:null});api.updateGlobalMovementSchedule();
    api.setUnit('B',{route:null});api.updateGlobalMovementSchedule();
    workers[2].reply({taskId:workers[2].message.taskId,ok:false,reason:'no-safe-order'});
    const blocked=api.getGlobalMoveSchedule();
    api.setRunning(true);
    const accepted=api.requestGlobalMoveSchedule(),retry=workers[3];
    retry.reply({taskId:retry.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    const recovered={schedule:api.getGlobalMoveSchedule(),state:api.getState(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    for(let i=0;i<120;i++)api.step(1/60);
    const completed={schedule:api.getGlobalMoveSchedule(),state:api.getState(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    return {workerCount:workers.length,accepted,blocked,recovered,completed};
  });
  assert.equal(recoveredRunning407.workerCount,4);
  assert.equal(recoveredRunning407.blocked.status,'blocked');
  assert.equal(recoveredRunning407.blocked.reason,'no-safe-order');
  assert.equal(recoveredRunning407.accepted,true);
  assert.equal(recoveredRunning407.recovered.schedule.status,'scheduled');
  assert.deepEqual(recoveredRunning407.recovered.schedule.routeIds,['C']);
  assert.equal(recoveredRunning407.recovered.state.running,true,'running state is restored after retry success');
  assert.equal(recoveredRunning407.recovered.c.routeCompletedAt,null);
  assert.ok(recoveredRunning407.recovered.c.route);
  assert.ok(recoveredRunning407.completed.state.elapsed>recoveredRunning407.recovered.state.elapsed);
  assert.equal(recoveredRunning407.completed.schedule.active,false);
  assert.equal(recoveredRunning407.completed.schedule.status,'complete');
  assert.ok(Number.isFinite(recoveredRunning407.completed.schedule.completedAt));
  assert.equal(recoveredRunning407.completed.c.route,null);
  assert.equal(recoveredRunning407.completed.c.routed,false);
  assert.ok(Number.isFinite(recoveredRunning407.completed.c.routeCompletedAt));
  assert.ok(recoveredRunning407.completed.c.routeCompletedAt>=recoveredRunning407.completed.schedule.startElapsed);
  assert.ok(recoveredRunning407.completed.c.x>recoveredRunning407.recovered.c.x,'C physically advances along the committed route');
  record('running C-only recovery resumes immediately and naturally completes with consistent arrival markers',async()=>{});


  // No.408A: a fresh route committed after natural completion must not inherit prior terminal metadata.
  const freshAfterComplete408 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    const c=api.getUnitRefForTest('C');
    api.setUnit('C',{route:route(c,28,0)});
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    api.setRunning(true);
    for(let i=0;i<180;i++)api.step(1/60);
    const first={schedule:api.getGlobalMoveSchedule(),elapsed:api.getState().elapsed,c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    const oldWorker=workers[0];
    const newC=api.getUnitRefForTest('C');
    const draftRoute=route(newC,36,0);
    const draftAccepted=api.setRouteDraftForTest('C',draftRoute);
    api.commitRouteDraft();
    const pending=api.getGlobalMovePending();
    const afterCommit={schedule:api.getGlobalMoveSchedule(),state:api.getState(),routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt,route:api.getUnitRefForTest('C').route};
    const retry=workers[1];
    retry.reply({taskId:retry.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    const second={schedule:api.getGlobalMoveSchedule(),state:api.getState(),routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt,route:api.getUnitRefForTest('C').route,x:api.getUnitRefForTest('C').x};
    oldWorker.reply({taskId:oldWorker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,99],end:99,minGap:24});
    const afterStale={schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending()};
    for(let i=0;i<180;i++)api.step(1/60);
    const completed={schedule:api.getGlobalMoveSchedule(),state:api.getState(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    return {workerCount:workers.length,draftAccepted,pending,first,afterCommit,second,afterStale,completed};
  });
  assert.equal(freshAfterComplete408.workerCount,2);
  assert.equal(freshAfterComplete408.first.schedule.status,'complete');
  assert.equal(freshAfterComplete408.first.schedule.active,false);
  assert.ok(Number.isFinite(freshAfterComplete408.first.schedule.completedAt));
  assert.equal(freshAfterComplete408.first.schedule.routeIds.join(','),'C');
  assert.equal(freshAfterComplete408.first.c.route,null);
  assert.ok(Number.isFinite(freshAfterComplete408.first.c.routeCompletedAt));
  assert.equal(freshAfterComplete408.draftAccepted,true);
  assert.equal(freshAfterComplete408.pending.hasDraft,true);
  assert.equal(freshAfterComplete408.afterCommit.routeCompletedAt,null,'new route commit clears previous arrival marker');
  assert.equal(freshAfterComplete408.afterCommit.route,null,'candidate route is not committed before Worker reservation succeeds');
  assert.equal(freshAfterComplete408.afterCommit.state.movementPending,true);
  assert.equal(freshAfterComplete408.second.schedule.status,'scheduled');
  assert.equal(freshAfterComplete408.second.schedule.active,true);
  assert.deepEqual(freshAfterComplete408.second.schedule.routeIds,['C']);
  assert.ok(Number.isFinite(freshAfterComplete408.second.schedule.startElapsed));
  assert.equal(freshAfterComplete408.second.schedule.startElapsed,freshAfterComplete408.first.elapsed,'new schedule uses current elapsed as its fresh time origin');
  assert.equal(freshAfterComplete408.second.schedule.completedAt,undefined);
  assert.equal(freshAfterComplete408.second.schedule.interruptedAt,undefined);
  assert.equal(freshAfterComplete408.second.schedule.reason,undefined);
  assert.equal(freshAfterComplete408.second.routeCompletedAt,null);
  assert.ok(freshAfterComplete408.second.route);
  assert.equal(freshAfterComplete408.afterStale.schedule.status,'scheduled','old Worker response cannot overwrite the new schedule');
  assert.deepEqual(freshAfterComplete408.afterStale.schedule.routeIds,['C']);
  assert.equal(freshAfterComplete408.afterStale.pending,null);
  assert.equal(freshAfterComplete408.completed.schedule.status,'complete');
  assert.equal(freshAfterComplete408.completed.schedule.active,false);
  assert.ok(Number.isFinite(freshAfterComplete408.completed.schedule.completedAt));
  assert.ok(freshAfterComplete408.completed.schedule.completedAt>freshAfterComplete408.first.schedule.completedAt);
  assert.equal(freshAfterComplete408.completed.c.route,null);
  assert.equal(freshAfterComplete408.completed.c.routed,false);
  assert.ok(Number.isFinite(freshAfterComplete408.completed.c.routeCompletedAt));
  assert.ok(freshAfterComplete408.completed.c.routeCompletedAt>freshAfterComplete408.first.c.routeCompletedAt);
  assert.ok(freshAfterComplete408.completed.c.x>freshAfterComplete408.second.x,'second route physically moves C again');
  record('new C route after natural completion starts a clean schedule and completes without stale metadata',async()=>{});


  // No.409A: Worker onerror after a fresh route is committed following natural completion.
  const freshAfterCompleteWorkerError409 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    let c=api.getUnitRefForTest('C');
    api.setUnit('C',{route:route(c,28,0)});
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    api.setRunning(true);
    for(let i=0;i<180;i++)api.step(1/60);
    const first={schedule:api.getGlobalMoveSchedule(),elapsed:api.getState().elapsed};
    c=api.getUnitRefForTest('C');
    const draftAccepted=api.setRouteDraftForTest('C',route(c,36,0));
    api.commitRouteDraft();
    const failedWorker=workers[1];
    failedWorker.fail();
    const failed={schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending(),state:api.getState(),draft:api.getRouteDraftInfo(),c:{route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt},elapsed:api.getState().elapsed};
    api.commitRouteDraft();
    const retryPending=api.getGlobalMovePending();
    const retryWorker=workers[2];
    retryWorker.reply({taskId:retryWorker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    const recovered={schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending(),state:api.getState(),draft:api.getRouteDraftInfo(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    failedWorker.reply({taskId:failedWorker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,99],end:99,minGap:24});
    const afterStale=api.getGlobalMoveSchedule();
    for(let i=0;i<180;i++)api.step(1/60);
    const completed={schedule:api.getGlobalMoveSchedule(),state:api.getState(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    return{workerCount:workers.length,first,draftAccepted,failed,retryPending,recovered,afterStale,completed};
  });
  assert.equal(freshAfterCompleteWorkerError409.workerCount,3);
  assert.equal(freshAfterCompleteWorkerError409.first.schedule.status,'complete');
  assert.ok(Number.isFinite(freshAfterCompleteWorkerError409.first.schedule.completedAt));
  assert.equal(freshAfterCompleteWorkerError409.draftAccepted,true);
  assert.equal(freshAfterCompleteWorkerError409.failed.pending,null);
  assert.equal(freshAfterCompleteWorkerError409.failed.schedule.status,'blocked');
  assert.equal(freshAfterCompleteWorkerError409.failed.schedule.active,false);
  assert.equal(freshAfterCompleteWorkerError409.failed.schedule.reason,'worker-error');
  assert.deepEqual(freshAfterCompleteWorkerError409.failed.schedule.routeIds,[]);
  assert.equal(freshAfterCompleteWorkerError409.failed.schedule.completedAt,undefined);
  assert.equal(freshAfterCompleteWorkerError409.failed.schedule.interruptedAt,undefined);
  assert.equal(freshAfterCompleteWorkerError409.failed.draft.unitId,'C');
  assert.equal(freshAfterCompleteWorkerError409.failed.state.hasRouteDraft,true);
  assert.equal(freshAfterCompleteWorkerError409.failed.c.route,null);
  assert.equal(freshAfterCompleteWorkerError409.failed.c.routeCompletedAt,null);
  assert.equal(freshAfterCompleteWorkerError409.failed.state.running,true);
  assert.equal(freshAfterCompleteWorkerError409.retryPending.hasDraft,true);
  assert.equal(freshAfterCompleteWorkerError409.recovered.schedule.status,'scheduled');
  assert.equal(freshAfterCompleteWorkerError409.recovered.schedule.active,true);
  assert.deepEqual(freshAfterCompleteWorkerError409.recovered.schedule.routeIds,['C']);
  assert.equal(freshAfterCompleteWorkerError409.recovered.schedule.startElapsed,freshAfterCompleteWorkerError409.failed.elapsed);
  assert.equal(freshAfterCompleteWorkerError409.recovered.schedule.reason,undefined);
  assert.equal(freshAfterCompleteWorkerError409.recovered.schedule.completedAt,undefined);
  assert.equal(freshAfterCompleteWorkerError409.recovered.schedule.interruptedAt,undefined);
  assert.equal(freshAfterCompleteWorkerError409.recovered.pending,null);
  assert.equal(freshAfterCompleteWorkerError409.recovered.draft,null);
  assert.ok(freshAfterCompleteWorkerError409.recovered.c.route);
  assert.equal(freshAfterCompleteWorkerError409.recovered.c.routeCompletedAt,null);
  assert.equal(freshAfterCompleteWorkerError409.recovered.state.running,true);
  assert.equal(freshAfterCompleteWorkerError409.afterStale.status,'scheduled');
  assert.deepEqual(freshAfterCompleteWorkerError409.afterStale.routeIds,['C']);
  assert.equal(freshAfterCompleteWorkerError409.completed.schedule.status,'complete');
  assert.equal(freshAfterCompleteWorkerError409.completed.schedule.active,false);
  assert.ok(Number.isFinite(freshAfterCompleteWorkerError409.completed.schedule.completedAt));
  assert.equal(freshAfterCompleteWorkerError409.completed.c.route,null);
  assert.equal(freshAfterCompleteWorkerError409.completed.c.routed,false);
  assert.ok(Number.isFinite(freshAfterCompleteWorkerError409.completed.c.routeCompletedAt));
  assert.ok(freshAfterCompleteWorkerError409.completed.c.x>freshAfterCompleteWorkerError409.recovered.c.x);
  record('fresh route Worker onerror becomes clean blocked state, preserves draft for retry, and naturally completes after recovery',async()=>{});


  // No.409B: no-safe-order after natural completion preserves the new draft and supports a clean retry.
  const freshAfterCompleteNoSafeOrder409 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    let c=api.getUnitRefForTest('C');
    api.setUnit('C',{route:route(c,28,0)});
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    api.setRunning(true);
    for(let i=0;i<180;i++)api.step(1/60);
    const first={schedule:api.getGlobalMoveSchedule(),elapsed:api.getState().elapsed};
    c=api.getUnitRefForTest('C');
    const draftAccepted=api.setRouteDraftForTest('C',route(c,36,0));
    api.commitRouteDraft();
    const failedWorker=workers[1];
    failedWorker.reply({taskId:failedWorker.message.taskId,ok:false,reason:'no-safe-order',conflict:{unitA:'C',unitB:'A',distance:1,time:1}});
    const failed={schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending(),state:api.getState(),draft:api.getRouteDraftInfo(),c:{route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt},elapsed:api.getState().elapsed};
    api.commitRouteDraft();
    const retryPending=api.getGlobalMovePending();
    const retryWorker=workers[2];
    retryWorker.reply({taskId:retryWorker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    const recovered={schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending(),state:api.getState(),draft:api.getRouteDraftInfo(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    failedWorker.reply({taskId:failedWorker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,99],end:99,minGap:24});
    const afterStale=api.getGlobalMoveSchedule();
    for(let i=0;i<180;i++)api.step(1/60);
    const completed={schedule:api.getGlobalMoveSchedule(),state:api.getState(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    return{workerCount:workers.length,first,draftAccepted,failed,retryPending,recovered,afterStale,completed};
  });
  assert.equal(freshAfterCompleteNoSafeOrder409.workerCount,3);
  assert.equal(freshAfterCompleteNoSafeOrder409.first.schedule.status,'complete');
  assert.ok(Number.isFinite(freshAfterCompleteNoSafeOrder409.first.schedule.completedAt));
  assert.equal(freshAfterCompleteNoSafeOrder409.draftAccepted,true);
  assert.equal(freshAfterCompleteNoSafeOrder409.failed.pending,null);
  assert.equal(freshAfterCompleteNoSafeOrder409.failed.schedule.status,'blocked');
  assert.equal(freshAfterCompleteNoSafeOrder409.failed.schedule.active,false);
  assert.equal(freshAfterCompleteNoSafeOrder409.failed.schedule.reason,'no-safe-order');
  assert.deepEqual(freshAfterCompleteNoSafeOrder409.failed.schedule.routeIds,[]);
  assert.equal(freshAfterCompleteNoSafeOrder409.failed.schedule.completedAt,undefined);
  assert.equal(freshAfterCompleteNoSafeOrder409.failed.schedule.interruptedAt,undefined);
  assert.equal(freshAfterCompleteNoSafeOrder409.failed.draft.unitId,'C');
  assert.equal(freshAfterCompleteNoSafeOrder409.failed.state.hasRouteDraft,true);
  assert.equal(freshAfterCompleteNoSafeOrder409.failed.c.route,null);
  assert.equal(freshAfterCompleteNoSafeOrder409.failed.c.routeCompletedAt,null);
  assert.equal(freshAfterCompleteNoSafeOrder409.failed.state.running,true);
  assert.equal(freshAfterCompleteNoSafeOrder409.retryPending.hasDraft,true);
  assert.equal(freshAfterCompleteNoSafeOrder409.recovered.schedule.status,'scheduled');
  assert.equal(freshAfterCompleteNoSafeOrder409.recovered.schedule.active,true);
  assert.deepEqual(freshAfterCompleteNoSafeOrder409.recovered.schedule.routeIds,['C']);
  assert.equal(freshAfterCompleteNoSafeOrder409.recovered.schedule.startElapsed,freshAfterCompleteNoSafeOrder409.failed.elapsed);
  assert.equal(freshAfterCompleteNoSafeOrder409.recovered.schedule.reason,undefined);
  assert.equal(freshAfterCompleteNoSafeOrder409.recovered.schedule.completedAt,undefined);
  assert.equal(freshAfterCompleteNoSafeOrder409.recovered.schedule.interruptedAt,undefined);
  assert.equal(freshAfterCompleteNoSafeOrder409.recovered.pending,null);
  assert.equal(freshAfterCompleteNoSafeOrder409.recovered.draft,null);
  assert.ok(freshAfterCompleteNoSafeOrder409.recovered.c.route);
  assert.equal(freshAfterCompleteNoSafeOrder409.recovered.c.routeCompletedAt,null);
  assert.equal(freshAfterCompleteNoSafeOrder409.recovered.state.running,true);
  assert.equal(freshAfterCompleteNoSafeOrder409.afterStale.status,'scheduled');
  assert.deepEqual(freshAfterCompleteNoSafeOrder409.afterStale.routeIds,['C']);
  assert.equal(freshAfterCompleteNoSafeOrder409.completed.schedule.status,'complete');
  assert.equal(freshAfterCompleteNoSafeOrder409.completed.schedule.active,false);
  assert.ok(Number.isFinite(freshAfterCompleteNoSafeOrder409.completed.schedule.completedAt));
  assert.equal(freshAfterCompleteNoSafeOrder409.completed.c.route,null);
  assert.equal(freshAfterCompleteNoSafeOrder409.completed.c.routed,false);
  assert.ok(Number.isFinite(freshAfterCompleteNoSafeOrder409.completed.c.routeCompletedAt));
  assert.ok(freshAfterCompleteNoSafeOrder409.completed.c.x>freshAfterCompleteNoSafeOrder409.recovered.c.x);
  record('fresh route no-safe-order preserves draft for retry and naturally completes with a clean schedule',async()=>{});


  // No.410A: cancelling a preserved draft after a fresh-route failure keeps the blocked state clean.
  const cancelFailedDraft410 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    let c=api.getUnitRefForTest('C');
    api.setUnit('C',{route:route(c,28,0)});
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    api.setRunning(true);
    for(let i=0;i<180;i++)api.step(1/60);
    c=api.getUnitRefForTest('C');
    api.setRouteDraftForTest('C',route(c,36,0));
    api.commitRouteDraft();
    const failedWorker=workers[1];
    failedWorker.fail();
    const beforeCancel={schedule:api.getGlobalMoveSchedule(),draft:api.getRouteDraftInfo(),state:api.getState(),c:{route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    api.cancelRouteDraft();
    const cancelled={schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),c:{route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    failedWorker.reply({taskId:failedWorker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,99],end:99,minGap:24});
    const afterStale={schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),c:{route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    return{workerCount:workers.length,beforeCancel,cancelled,afterStale,failedWorkerTerminated:failedWorker.terminated};
  });
  assert.equal(cancelFailedDraft410.workerCount,2);
  assert.equal(cancelFailedDraft410.beforeCancel.schedule.status,'blocked');
  assert.equal(cancelFailedDraft410.beforeCancel.schedule.reason,'worker-error');
  assert.deepEqual(cancelFailedDraft410.beforeCancel.schedule.routeIds,[]);
  assert.equal(cancelFailedDraft410.beforeCancel.draft.unitId,'C');
  assert.equal(cancelFailedDraft410.beforeCancel.state.hasRouteDraft,true);
  assert.equal(cancelFailedDraft410.beforeCancel.c.route,null);
  assert.equal(cancelFailedDraft410.beforeCancel.c.routeCompletedAt,null);
  assert.equal(cancelFailedDraft410.cancelled.pending,null);
  assert.equal(cancelFailedDraft410.cancelled.draft,null);
  assert.equal(cancelFailedDraft410.cancelled.state.hasRouteDraft,false);
  assert.equal(cancelFailedDraft410.cancelled.state.movementPending,false);
  assert.equal(cancelFailedDraft410.cancelled.schedule.status,'blocked');
  assert.equal(cancelFailedDraft410.cancelled.schedule.reason,'worker-error');
  assert.deepEqual(cancelFailedDraft410.cancelled.schedule.routeIds,[]);
  assert.equal(cancelFailedDraft410.cancelled.schedule.completedAt,undefined);
  assert.equal(cancelFailedDraft410.cancelled.schedule.interruptedAt,undefined);
  assert.equal(cancelFailedDraft410.cancelled.c.route,null);
  assert.equal(cancelFailedDraft410.cancelled.c.routeCompletedAt,null);
  assert.equal(cancelFailedDraft410.failedWorkerTerminated,true);
  assert.equal(cancelFailedDraft410.afterStale.schedule.status,'blocked');
  assert.equal(cancelFailedDraft410.afterStale.schedule.reason,'worker-error');
  assert.deepEqual(cancelFailedDraft410.afterStale.schedule.routeIds,[]);
  assert.equal(cancelFailedDraft410.afterStale.pending,null);
  assert.equal(cancelFailedDraft410.afterStale.draft,null);
  assert.equal(cancelFailedDraft410.afterStale.c.route,null);
  assert.equal(cancelFailedDraft410.afterStale.c.routeCompletedAt,null);
  record('cancel after blocked fresh-route failure clears only the draft and ignores stale Worker success',async()=>{});


  // No.410B: reset during a retry reservation discards pending Worker, draft, and all prior completion markers.
  const resetDuringRetry410 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    let c=api.getUnitRefForTest('C');
    api.setUnit('C',{route:route(c,28,0)});
    api.requestGlobalMoveSchedule();
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    api.setRunning(true);
    for(let i=0;i<180;i++)api.step(1/60);
    const first={schedule:api.getGlobalMoveSchedule(),marker:api.getUnitRefForTest('C').routeCompletedAt};
    c=api.getUnitRefForTest('C');
    api.setRouteDraftForTest('C',route(c,36,0));
    api.commitRouteDraft();
    const retryWorker=workers[1];
    const pendingBeforeReset={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),schedule:api.getGlobalMoveSchedule()};
    api.reset();
    const afterReset={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),schedule:api.getGlobalMoveSchedule(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    retryWorker.reply({taskId:retryWorker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,99],end:99,minGap:24});
    const afterStale={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),schedule:api.getGlobalMoveSchedule(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    return{workerCount:workers.length,first,pendingBeforeReset,afterReset,afterStale,retryWorkerTerminated:retryWorker.terminated};
  });
  assert.equal(resetDuringRetry410.workerCount,2);
  assert.equal(resetDuringRetry410.first.schedule.status,'complete');
  assert.ok(Number.isFinite(resetDuringRetry410.first.schedule.completedAt));
  assert.ok(Number.isFinite(resetDuringRetry410.first.marker));
  assert.equal(resetDuringRetry410.pendingBeforeReset.pending.hasDraft,true);
  assert.equal(resetDuringRetry410.pendingBeforeReset.draft.unitId,'C');
  assert.equal(resetDuringRetry410.pendingBeforeReset.state.movementPending,true);
  assert.equal(resetDuringRetry410.afterReset.pending,null);
  assert.equal(resetDuringRetry410.afterReset.draft,null);
  assert.equal(resetDuringRetry410.afterReset.state.movementPending,false);
  assert.equal(resetDuringRetry410.afterReset.state.hasRouteDraft,false);
  assert.equal(resetDuringRetry410.afterReset.state.running,false);
  assert.equal(resetDuringRetry410.afterReset.state.elapsed,0);
  assert.equal(resetDuringRetry410.afterReset.schedule,null);
  assert.equal(resetDuringRetry410.afterReset.c.route,null);
  assert.equal(resetDuringRetry410.afterReset.c.routeCompletedAt,null);
  assert.equal(resetDuringRetry410.retryWorkerTerminated,true);
  assert.equal(resetDuringRetry410.afterStale.pending,null);
  assert.equal(resetDuringRetry410.afterStale.draft,null);
  assert.equal(resetDuringRetry410.afterStale.state.movementPending,false);
  assert.equal(resetDuringRetry410.afterStale.state.hasRouteDraft,false);
  assert.equal(resetDuringRetry410.afterStale.state.running,false);
  assert.equal(resetDuringRetry410.afterStale.state.elapsed,0);
  assert.equal(resetDuringRetry410.afterStale.schedule,null);
  assert.equal(resetDuringRetry410.afterStale.c.route,null);
  assert.equal(resetDuringRetry410.afterStale.c.routeCompletedAt,null);
  assert.equal(resetDuringRetry410.afterStale.c.x,resetDuringRetry410.afterReset.c.x);
  record('reset during retry clears all movement state and stale Worker success cannot resurrect it',async()=>{});


  // No.411: drawing a replacement route after cancelling a failed draft starts a clean generation.
  const redrawAfterCancel411 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    api.reset();
    const route=(u,x,y)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+x,y:u.y+y}],index:0,finalAngle:Math.atan2(y,x),settling:false});
    const success=(w,duration=1)=>w.reply({taskId:w.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,duration],end:duration,minGap:24});
    let c=api.getUnitRefForTest('C');
    api.setUnit('C',{route:route(c,28,0)});
    api.requestGlobalMoveSchedule();
    success(workers[0]);
    api.setRunning(true);
    for(let i=0;i<180;i++)api.step(1/60);
    const first={schedule:api.getGlobalMoveSchedule(),c:{x:api.getUnitRefForTest('C').x,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    c=api.getUnitRefForTest('C');
    api.setRouteDraftForTest('C',route(c,36,0));
    api.commitRouteDraft();
    const failedWorker=workers[1];
    failedWorker.fail();
    const failed={schedule:api.getGlobalMoveSchedule(),draft:api.getRouteDraftInfo(),state:api.getState(),c:{route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    api.cancelRouteDraft();
    const cancelled={schedule:api.getGlobalMoveSchedule(),draft:api.getRouteDraftInfo(),pending:api.getGlobalMovePending(),c:{route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    c=api.getUnitRefForTest('C');
    const newDraftAccepted=api.setRouteDraftForTest('C',route(c,48,0));
    const newDraft=api.getRouteDraftInfo();
    api.commitRouteDraft();
    const newWorker=workers[2];
    const newPending={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),schedule:api.getGlobalMoveSchedule()};
    failedWorker.reply({taskId:failedWorker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,90],end:90,minGap:24});
    const afterOldReply={schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState()};
    success(newWorker,1);
    const recovered={schedule:api.getGlobalMoveSchedule(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    api.setRunning(true);
    for(let i=0;i<180;i++)api.step(1/60);
    const completed={schedule:api.getGlobalMoveSchedule(),state:api.getState(),c:{x:api.getUnitRefForTest('C').x,route:api.getUnitRefForTest('C').route,routed:api.getUnitRefForTest('C').routed,routeCompletedAt:api.getUnitRefForTest('C').routeCompletedAt}};
    return{workerCount:workers.length,first,failed,cancelled,newDraftAccepted,newDraft,newPending,afterOldReply,recovered,completed,failedWorkerTerminated:failedWorker.terminated};
  });
  assert.equal(redrawAfterCancel411.workerCount,3);
  assert.equal(redrawAfterCancel411.first.schedule.status,'complete');
  assert.ok(Number.isFinite(redrawAfterCancel411.first.schedule.completedAt));
  assert.ok(Number.isFinite(redrawAfterCancel411.first.c.routeCompletedAt));
  assert.equal(redrawAfterCancel411.failed.schedule.status,'blocked');
  assert.equal(redrawAfterCancel411.failed.schedule.reason,'worker-error');
  assert.deepEqual(redrawAfterCancel411.failed.schedule.routeIds,[]);
  assert.equal(redrawAfterCancel411.failed.schedule.completedAt,undefined);
  assert.equal(redrawAfterCancel411.failed.schedule.interruptedAt,undefined);
  assert.equal(redrawAfterCancel411.failed.draft.unitId,'C');
  assert.equal(redrawAfterCancel411.failed.c.route,null);
  assert.equal(redrawAfterCancel411.failed.c.routeCompletedAt,null);
  assert.equal(redrawAfterCancel411.cancelled.schedule.status,'blocked');
  assert.equal(redrawAfterCancel411.cancelled.schedule.reason,'worker-error');
  assert.deepEqual(redrawAfterCancel411.cancelled.schedule.routeIds,[]);
  assert.equal(redrawAfterCancel411.cancelled.schedule.completedAt,undefined);
  assert.equal(redrawAfterCancel411.cancelled.draft,null);
  assert.equal(redrawAfterCancel411.cancelled.pending,null);
  assert.equal(redrawAfterCancel411.cancelled.c.route,null);
  assert.equal(redrawAfterCancel411.cancelled.c.routeCompletedAt,null);
  assert.equal(redrawAfterCancel411.newDraftAccepted,true);
  assert.equal(redrawAfterCancel411.newDraft.unitId,'C');
  assert.equal(redrawAfterCancel411.newDraft.points.length,1);
  assert.equal(redrawAfterCancel411.newPending.pending.hasDraft,true);
  assert.equal(redrawAfterCancel411.newPending.draft.unitId,'C');
  assert.equal(redrawAfterCancel411.newPending.state.movementPending,true);
  assert.equal(redrawAfterCancel411.newPending.schedule.status,'blocked');
  assert.equal(redrawAfterCancel411.afterOldReply.pending.hasDraft,true);
  assert.equal(redrawAfterCancel411.afterOldReply.draft.unitId,'C');
  assert.equal(redrawAfterCancel411.afterOldReply.schedule.status,'blocked');
  assert.equal(redrawAfterCancel411.afterOldReply.schedule.reason,'worker-error');
  assert.equal(redrawAfterCancel411.afterOldReply.state.movementPending,true);
  assert.equal(redrawAfterCancel411.recovered.schedule.status,'scheduled');
  assert.equal(redrawAfterCancel411.recovered.schedule.active,true);
  assert.deepEqual(redrawAfterCancel411.recovered.schedule.routeIds,['C']);
  assert.equal(redrawAfterCancel411.recovered.schedule.reason,undefined);
  assert.equal(redrawAfterCancel411.recovered.schedule.completedAt,undefined);
  assert.equal(redrawAfterCancel411.recovered.schedule.interruptedAt,undefined);
  assert.equal(redrawAfterCancel411.recovered.pending,null);
  assert.equal(redrawAfterCancel411.recovered.draft,null);
  assert.ok(redrawAfterCancel411.recovered.c.route);
  assert.equal(redrawAfterCancel411.recovered.c.routeCompletedAt,null);
  assert.equal(redrawAfterCancel411.recovered.state.running,true);
  assert.equal(redrawAfterCancel411.completed.schedule.status,'complete');
  assert.equal(redrawAfterCancel411.completed.schedule.active,false);
  assert.ok(Number.isFinite(redrawAfterCancel411.completed.schedule.completedAt));
  assert.equal(redrawAfterCancel411.completed.c.route,null);
  assert.equal(redrawAfterCancel411.completed.c.routed,false);
  assert.ok(Number.isFinite(redrawAfterCancel411.completed.c.routeCompletedAt));
  assert.ok(redrawAfterCancel411.completed.c.x>redrawAfterCancel411.recovered.c.x);
  assert.equal(redrawAfterCancel411.failedWorkerTerminated,true);
  record('redraw after failed-draft cancellation creates a clean C-only route and completes naturally',async()=>{});


  // No.412: edit an already committed, moving route before its natural completion.
  const editMovingRoute412 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    const success=(worker,duration=1)=>worker.reply({taskId:worker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,duration],end:duration,minGap:24});
    let c=api.getUnitRefForTest('C');
    const initialPosition={x:c.x,y:c.y};
    const firstRoute=route(c,90,0),firstTarget={...firstRoute.points[0]};
    api.setUnit('C',{route:firstRoute});
    api.requestGlobalMoveSchedule();
    success(workers[0]);
    api.setRunning(true);
    for(let i=0;i<20;i++)api.step(1/60);
    c=api.getUnitRefForTest('C');
    const afterFirstMovement={x:c.x,y:c.y,elapsed:api.getState().elapsed,route:c.route?{pivot:{...c.route.pivot},points:c.route.points.map(p=>({...p})),globalStartAt:c.route.globalStartAt}:null,schedule:api.getGlobalMoveSchedule()};
    const latestRoute=route(c,48,24),latestTarget={...latestRoute.points[0]};
    const accepted=api.setRouteDraftForTest('C',latestRoute);
    api.commitRouteDraft();
    const replacementWorker=workers[1];
    const pending={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),route:api.getUnitRefForTest('C').route?{...api.getUnitRefForTest('C').route}:null,schedule:api.getGlobalMoveSchedule()};
    workers[0].reply({taskId:workers[0].message.taskId,ok:true,order:[2,1,0],delays:[0,0,0],durations:[0,0,99],end:99,minGap:1});
    const afterStale={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),schedule:api.getGlobalMoveSchedule()};
    success(replacementWorker,1);
    c=api.getUnitRefForTest('C');
    const scheduled={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),state:api.getState(),schedule:api.getGlobalMoveSchedule(),route:c.route?{pivot:{...c.route.pivot},points:c.route.points.map(p=>({...p})),globalStartAt:c.route.globalStartAt}:null,routeCompletedAt:c.routeCompletedAt,x:c.x,y:c.y};
    api.setRunning(true);
    for(let i=0;i<240;i++)api.step(1/60);
    c=api.getUnitRefForTest('C');
    const completed={schedule:api.getGlobalMoveSchedule(),state:api.getState(),x:c.x,y:c.y,route:c.route,routeCompletedAt:c.routeCompletedAt,routed:c.routed};
    return{workerCount:workers.length,initialPosition,firstTarget,latestTarget,accepted,afterFirstMovement,pending,afterStale,scheduled,completed,oldWorkerTerminated:workers[0].terminated,replacementWorkerTerminated:replacementWorker.terminated};
  });
  assert.equal(editMovingRoute412.workerCount,2);
  assert.ok(editMovingRoute412.afterFirstMovement.x>editMovingRoute412.initialPosition.x+5);
  assert.ok(editMovingRoute412.afterFirstMovement.elapsed>0);
  assert.equal(editMovingRoute412.afterFirstMovement.schedule.status,'scheduled');
  assert.deepEqual(editMovingRoute412.afterFirstMovement.schedule.routeIds,['C']);
  assert.ok(editMovingRoute412.afterFirstMovement.route);
  assert.equal(editMovingRoute412.accepted,true);
  assert.equal(editMovingRoute412.pending.pending.hasDraft,true);
  assert.equal(editMovingRoute412.pending.draft.unitId,'C');
  assert.equal(editMovingRoute412.pending.state.movementPending,true);
  assert.equal(editMovingRoute412.pending.state.running,false);
  assert.ok(editMovingRoute412.pending.route);
  assert.deepEqual(editMovingRoute412.pending.schedule.routeIds,['C']);
  assert.equal(editMovingRoute412.afterStale.pending.taskId,editMovingRoute412.pending.pending.taskId);
  assert.equal(editMovingRoute412.afterStale.draft.unitId,'C');
  assert.equal(editMovingRoute412.afterStale.schedule.status,'scheduled');
  assert.deepEqual(editMovingRoute412.afterStale.schedule.routeIds,['C']);
  assert.equal(editMovingRoute412.afterStale.state.movementPending,true);
  assert.equal(editMovingRoute412.scheduled.pending,null);
  assert.equal(editMovingRoute412.scheduled.draft,null);
  assert.equal(editMovingRoute412.scheduled.state.running,true);
  assert.equal(editMovingRoute412.scheduled.schedule.status,'scheduled');
  assert.equal(editMovingRoute412.scheduled.schedule.active,true);
  assert.deepEqual(editMovingRoute412.scheduled.schedule.routeIds,['C']);
  assert.ok(editMovingRoute412.scheduled.route);
  assert.deepEqual(editMovingRoute412.scheduled.route.points,[editMovingRoute412.latestTarget]);
  assert.equal(editMovingRoute412.scheduled.route.pivot.x,editMovingRoute412.afterFirstMovement.x);
  assert.equal(editMovingRoute412.scheduled.route.pivot.y,editMovingRoute412.afterFirstMovement.y);
  assert.equal(editMovingRoute412.scheduled.route.globalStartAt,editMovingRoute412.scheduled.schedule.startElapsed);
  assert.equal(editMovingRoute412.scheduled.routeCompletedAt,null);
  assert.equal(editMovingRoute412.completed.schedule.status,'complete');
  assert.equal(editMovingRoute412.completed.schedule.active,false);
  assert.ok(Number.isFinite(editMovingRoute412.completed.schedule.completedAt));
  assert.equal(editMovingRoute412.completed.route,null);
  assert.equal(editMovingRoute412.completed.routed,false);
  assert.ok(Number.isFinite(editMovingRoute412.completed.routeCompletedAt));
  assert.ok(Math.abs(editMovingRoute412.completed.x-editMovingRoute412.latestTarget.x)<5);
  assert.ok(Math.abs(editMovingRoute412.completed.y-editMovingRoute412.latestTarget.y)<5);
  assert.ok(editMovingRoute412.completed.routeCompletedAt>editMovingRoute412.scheduled.schedule.startElapsed);
  assert.equal(editMovingRoute412.oldWorkerTerminated,true);
  assert.equal(editMovingRoute412.replacementWorkerTerminated,true);
  record('editing a moving committed route invalidates the old generation and naturally completes only the latest route',async()=>{});


  // No.413A: Worker error while editing a moving route blocks the old route, preserves the draft, and allows cancel/retry.
  const movingEditWorkerError413 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}fail(){this.onerror?.({message:'synthetic worker failure'})}};
    api.reset();
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    const success=(worker,duration=1)=>worker.reply({taskId:worker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,duration],end:duration,minGap:24});
    let c=api.getUnitRefForTest('C');
    const original=route(c,90,0),originalTarget={...original.points[0]};
    api.setUnit('C',{route:original});
    api.requestGlobalMoveSchedule();success(workers[0]);
    api.setRunning(true);for(let i=0;i<20;i++)api.step(1/60);
    c=api.getUnitRefForTest('C');
    const moved={x:c.x,y:c.y,elapsed:api.getState().elapsed};
    const accepted=api.setRouteDraftForTest('C',route(c,48,24));
    const latestTarget={...api.getRouteDraftInfo().points[0]};
    api.commitRouteDraft();const failedWorker=workers[1];
    const pending={state:api.getState(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),route:{...api.getUnitRefForTest('C').route}};
    failedWorker.fail();
    const failed={state:api.getState(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),route:{...api.getUnitRefForTest('C').route}};
    api.cancelRouteDraft();
    const cancelled={state:api.getState(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),route:{...api.getUnitRefForTest('C').route}};
    const cancelRetry=workers[2];success(cancelRetry);
    const restored={state:api.getState(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),route:{...api.getUnitRefForTest('C').route}};
    c=api.getUnitRefForTest('C');
    const retryAccepted=api.setRouteDraftForTest('C',route(c,36,18));
    const retryTarget={...api.getRouteDraftInfo().points[0]};
    api.commitRouteDraft();const latestWorker=workers[3];
    success(latestWorker);
    const recovered={state:api.getState(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),route:{pivot:{...api.getUnitRefForTest('C').route.pivot},points:api.getUnitRefForTest('C').route.points.map(p=>({...p})),globalStartAt:api.getUnitRefForTest('C').route.globalStartAt}};
    api.setRunning(true);for(let i=0;i<240;i++)api.step(1/60);
    c=api.getUnitRefForTest('C');
    const completed={schedule:api.getGlobalMoveSchedule(),x:c.x,y:c.y,route:c.route,routeCompletedAt:c.routeCompletedAt,routed:c.routed};
    return{workerCount:workers.length,originalTarget,moved,accepted,latestTarget,pending,failed,cancelled,restored,retryAccepted,retryTarget,recovered,completed,failedWorkerTerminated:failedWorker.terminated,cancelRetryTerminated:cancelRetry.terminated,latestWorkerTerminated:latestWorker.terminated};
  });
  assert.equal(movingEditWorkerError413.workerCount,4);
  assert.ok(movingEditWorkerError413.moved.x>0);
  assert.ok(movingEditWorkerError413.moved.elapsed>0);
  assert.equal(movingEditWorkerError413.accepted,true);
  assert.equal(movingEditWorkerError413.pending.state.running,false);
  assert.equal(movingEditWorkerError413.pending.state.movementPending,true);
  assert.equal(movingEditWorkerError413.pending.draft.unitId,'C');
  assert.equal(movingEditWorkerError413.failed.schedule.status,'candidate-blocked');
  assert.equal(movingEditWorkerError413.failed.schedule.active,true);
  assert.equal(movingEditWorkerError413.failed.schedule.lastError,'worker-error');
  assert.deepEqual(movingEditWorkerError413.failed.schedule.routeIds,['C']);
  assert.equal(movingEditWorkerError413.failed.route.globalStartAt,movingEditWorkerError413.failed.schedule.startElapsed);
  assert.deepEqual(movingEditWorkerError413.failed.route.points,[movingEditWorkerError413.originalTarget]);
  assert.equal(movingEditWorkerError413.failed.pending,null);
  assert.equal(movingEditWorkerError413.failed.draft.unitId,'C');
  assert.equal(movingEditWorkerError413.failed.state.hasRouteDraft,true);
  assert.equal(movingEditWorkerError413.failed.state.running,true);
  assert.equal(movingEditWorkerError413.failed.route.globalStartAt,Infinity);
  assert.equal(movingEditWorkerError413.failed.schedule.completedAt,undefined);
  assert.equal(movingEditWorkerError413.failed.schedule.interruptedAt,undefined);
  assert.ok(movingEditWorkerError413.cancelled.pending.taskId);
  assert.equal(movingEditWorkerError413.cancelled.draft,null);
  assert.equal(movingEditWorkerError413.cancelled.schedule.status,'candidate-blocked');
  assert.equal(movingEditWorkerError413.cancelled.schedule.active,true);
  assert.equal(movingEditWorkerError413.cancelled.schedule.lastError,'worker-error');
  assert.deepEqual(movingEditWorkerError413.cancelled.schedule.routeIds,['C']);
  assert.equal(movingEditWorkerError413.cancelled.route.globalStartAt,movingEditWorkerError413.cancelled.schedule.startElapsed);
  assert.equal(movingEditWorkerError413.cancelled.state.movementPending,true);
  assert.equal(movingEditWorkerError413.cancelled.route.globalStartAt,Infinity);
  assert.equal(movingEditWorkerError413.restored.pending,null);
  assert.equal(movingEditWorkerError413.restored.draft,null);
  assert.equal(movingEditWorkerError413.restored.schedule.status,'scheduled');
  assert.deepEqual(movingEditWorkerError413.restored.schedule.routeIds,['C']);
  assert.ok(Number.isFinite(movingEditWorkerError413.restored.route.globalStartAt));
  assert.equal(movingEditWorkerError413.retryAccepted,true);
  assert.equal(movingEditWorkerError413.recovered.pending,null);
  assert.equal(movingEditWorkerError413.recovered.draft,null);
  assert.equal(movingEditWorkerError413.recovered.schedule.status,'scheduled');
  assert.deepEqual(movingEditWorkerError413.recovered.schedule.routeIds,['C']);
  assert.deepEqual(movingEditWorkerError413.recovered.route.points,[movingEditWorkerError413.retryTarget]);
  assert.equal(movingEditWorkerError413.recovered.route.globalStartAt,movingEditWorkerError413.recovered.schedule.startElapsed);
  assert.equal(movingEditWorkerError413.recovered.state.running,true);
  assert.equal(movingEditWorkerError413.completed.schedule.status,'complete');
  assert.equal(movingEditWorkerError413.completed.schedule.active,false);
  assert.equal(movingEditWorkerError413.completed.route,null);
  assert.equal(movingEditWorkerError413.completed.routed,false);
  assert.ok(Number.isFinite(movingEditWorkerError413.completed.routeCompletedAt));
  assert.ok(Math.abs(movingEditWorkerError413.completed.x-movingEditWorkerError413.retryTarget.x)<5);
  assert.ok(Math.abs(movingEditWorkerError413.completed.y-movingEditWorkerError413.retryTarget.y)<5);
  assert.equal(movingEditWorkerError413.failedWorkerTerminated,true);
  assert.equal(movingEditWorkerError413.cancelRetryTerminated,true);
  assert.equal(movingEditWorkerError413.latestWorkerTerminated,true);
  record('moving route Worker error preserves the active old route as candidate-blocked, then supports cancellation and retry',async()=>{});

  // No.413B: no-safe-order keeps the prior active route intact while the edited draft remains retryable.
  const movingEditNoSafeOrder413 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    const success=(worker,duration=1)=>worker.reply({taskId:worker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,duration],end:duration,minGap:24});
    let c=api.getUnitRefForTest('C');
    const original=route(c,90,0),originalTarget={...original.points[0]};
    api.setUnit('C',{route:original});api.requestGlobalMoveSchedule();success(workers[0]);
    api.setRunning(true);for(let i=0;i<20;i++)api.step(1/60);
    c=api.getUnitRefForTest('C');
    const moved={x:c.x,y:c.y,elapsed:api.getState().elapsed};
    api.setRouteDraftForTest('C',route(c,48,24));
    const draftTarget={...api.getRouteDraftInfo().points[0]};
    api.commitRouteDraft();
    const failedWorker=workers[1];
    failedWorker.reply({taskId:failedWorker.message.taskId,ok:false,reason:'no-safe-order',conflict:{unitA:'C',unitB:'A',distance:1,time:1}});
    const failed={state:api.getState(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),route:{pivot:{...api.getUnitRefForTest('C').route.pivot},points:api.getUnitRefForTest('C').route.points.map(p=>({...p})),globalStartAt:api.getUnitRefForTest('C').route.globalStartAt}};
    for(let i=0;i<5;i++)api.step(1/60);
    c=api.getUnitRefForTest('C');
    const continued={x:c.x,y:c.y,elapsed:api.getState().elapsed,schedule:api.getGlobalMoveSchedule()};
    const revisedAccepted=api.setRouteDraftForTest('C',route(c,36,18));
    const revisedTarget={...api.getRouteDraftInfo().points[0]};
    api.commitRouteDraft();const retryWorker=workers[2];
    success(retryWorker);
    const recovered={state:api.getState(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),route:{pivot:{...api.getUnitRefForTest('C').route.pivot},points:api.getUnitRefForTest('C').route.points.map(p=>({...p})),globalStartAt:api.getUnitRefForTest('C').route.globalStartAt}};
    api.setRunning(true);for(let i=0;i<240;i++)api.step(1/60);
    c=api.getUnitRefForTest('C');
    const completed={schedule:api.getGlobalMoveSchedule(),x:c.x,y:c.y,route:c.route,routeCompletedAt:c.routeCompletedAt,routed:c.routed};
    return{workerCount:workers.length,originalTarget,moved,draftTarget,failed,continued,revisedAccepted,revisedTarget,recovered,completed,failedWorkerTerminated:failedWorker.terminated,retryWorkerTerminated:retryWorker.terminated};
  });
  assert.equal(movingEditNoSafeOrder413.workerCount,3);
  assert.ok(movingEditNoSafeOrder413.moved.x>0);
  assert.equal(movingEditNoSafeOrder413.failed.schedule.status,'candidate-blocked');
  assert.equal(movingEditNoSafeOrder413.failed.schedule.active,true);
  assert.equal(movingEditNoSafeOrder413.failed.schedule.lastError,'no-safe-order');
  assert.deepEqual(movingEditNoSafeOrder413.failed.schedule.routeIds,['C']);
  assert.equal(movingEditNoSafeOrder413.failed.pending,null);
  assert.equal(movingEditNoSafeOrder413.failed.draft.unitId,'C');
  assert.equal(movingEditNoSafeOrder413.failed.state.running,true);
  assert.equal(movingEditNoSafeOrder413.failed.route.globalStartAt,movingEditNoSafeOrder413.failed.schedule.startElapsed);
  assert.deepEqual(movingEditNoSafeOrder413.failed.route.points,[movingEditNoSafeOrder413.originalTarget]);
  assert.ok(movingEditNoSafeOrder413.continued.x>movingEditNoSafeOrder413.moved.x);
  assert.ok(movingEditNoSafeOrder413.continued.elapsed>movingEditNoSafeOrder413.moved.elapsed);
  assert.equal(movingEditNoSafeOrder413.continued.schedule.status,'candidate-blocked');
  assert.equal(movingEditNoSafeOrder413.revisedAccepted,true);
  assert.equal(movingEditNoSafeOrder413.recovered.pending,null);
  assert.equal(movingEditNoSafeOrder413.recovered.draft,null);
  assert.equal(movingEditNoSafeOrder413.recovered.schedule.status,'scheduled');
  assert.equal(movingEditNoSafeOrder413.recovered.schedule.active,true);
  assert.deepEqual(movingEditNoSafeOrder413.recovered.schedule.routeIds,['C']);
  assert.deepEqual(movingEditNoSafeOrder413.recovered.route.points,[movingEditNoSafeOrder413.revisedTarget]);
  assert.equal(movingEditNoSafeOrder413.recovered.route.globalStartAt,movingEditNoSafeOrder413.recovered.schedule.startElapsed);
  assert.equal(movingEditNoSafeOrder413.recovered.state.running,true);
  assert.equal(movingEditNoSafeOrder413.completed.schedule.status,'complete');
  assert.equal(movingEditNoSafeOrder413.completed.schedule.active,false);
  assert.equal(movingEditNoSafeOrder413.completed.route,null);
  assert.equal(movingEditNoSafeOrder413.completed.routed,false);
  assert.ok(Number.isFinite(movingEditNoSafeOrder413.completed.routeCompletedAt));
  assert.ok(Math.abs(movingEditNoSafeOrder413.completed.x-movingEditNoSafeOrder413.revisedTarget.x)<5);
  assert.ok(Math.abs(movingEditNoSafeOrder413.completed.y-movingEditNoSafeOrder413.revisedTarget.y)<5);
  assert.equal(movingEditNoSafeOrder413.failedWorkerTerminated,true);
  assert.equal(movingEditNoSafeOrder413.retryWorkerTerminated,true);
  record('moving route no-safe-order preserves active old route as candidate-blocked, then revised draft replaces it and completes',async()=>{});


  // No.414A: removing a different live route while an edited route is pending must replan only the surviving draft route.
  const pendingRouteRemoval414 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    const success=worker=>worker.reply({taskId:worker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    const b=api.getUnitRefForTest('B');let c=api.getUnitRefForTest('C');
    const bRoute=route(b,70,12),cRoute=route(c,90,0);
    api.setUnit('B',{route:bRoute});api.setUnit('C',{route:cRoute});
    api.requestGlobalMoveSchedule();success(workers[0]);
    api.setRunning(true);
    c=api.getUnitRefForTest('C');
    const draftRoute=route(c,44,28),draftTarget={...draftRoute.points[0]};
    const accepted=api.setRouteDraftForTest('C',draftRoute);
    api.commitRouteDraft();
    const firstPending=api.getGlobalMovePending(),editedWorker=workers[1];
    api.setUnit('B',{route:null});
    api.updateGlobalMovementSchedule();
    const replannedPending=api.getGlobalMovePending(),replacementWorker=workers[2];
    const afterReplan={state:api.getState(),pending:replannedPending,draft:api.getRouteDraftInfo(),bRoute:api.getUnitRefForTest('B').route,cRoute:api.getUnitRefForTest('C').route,schedule:api.getGlobalMoveSchedule()};
    success(editedWorker);
    const afterStale={pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),bRoute:api.getUnitRefForTest('B').route};
    success(replacementWorker);
    const recovered={state:api.getState(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),schedule:api.getGlobalMoveSchedule(),bRoute:api.getUnitRefForTest('B').route,cRoute:api.getUnitRefForTest('C').route};
    return{workerCount:workers.length,accepted,firstPending,replannedPending,afterReplan,afterStale,recovered,draftTarget,editedWorkerTerminated:editedWorker.terminated,replacementWorkerTerminated:replacementWorker.terminated};
  });
  assert.equal(pendingRouteRemoval414.workerCount,3);
  assert.equal(pendingRouteRemoval414.accepted,true);
  assert.equal(pendingRouteRemoval414.firstPending.hasDraft,true);
  assert.deepEqual(pendingRouteRemoval414.firstPending.movementSnapshot,{A:{routed:false,hasRoute:false},B:{routed:false,hasRoute:true},C:{routed:false,hasRoute:true}});
  assert.equal(pendingRouteRemoval414.editedWorkerTerminated,true);
  assert.ok(pendingRouteRemoval414.replannedPending.taskId>pendingRouteRemoval414.firstPending.taskId);
  assert.equal(pendingRouteRemoval414.replannedPending.hasDraft,true);
  assert.deepEqual(pendingRouteRemoval414.replannedPending.movementSnapshot,{A:{routed:false,hasRoute:false},B:{routed:false,hasRoute:false},C:{routed:false,hasRoute:true}});
  assert.equal(pendingRouteRemoval414.afterReplan.bRoute,null);
  assert.equal(pendingRouteRemoval414.afterReplan.state.running,false);
  assert.equal(pendingRouteRemoval414.afterReplan.draft.unitId,'C');
  assert.equal(pendingRouteRemoval414.afterReplan.schedule.status,'scheduled');
  assert.deepEqual(pendingRouteRemoval414.afterReplan.schedule.routeIds,['B','C']);
  assert.equal(pendingRouteRemoval414.afterStale.pending.taskId,pendingRouteRemoval414.replannedPending.taskId);
  assert.equal(pendingRouteRemoval414.afterStale.draft.unitId,'C');
  assert.deepEqual(pendingRouteRemoval414.afterStale.schedule.routeIds,['B','C']);
  assert.equal(pendingRouteRemoval414.afterStale.bRoute,null);
  assert.equal(pendingRouteRemoval414.recovered.pending,null);
  assert.equal(pendingRouteRemoval414.recovered.draft,null);
  assert.equal(pendingRouteRemoval414.recovered.schedule.status,'scheduled');
  assert.deepEqual(pendingRouteRemoval414.recovered.schedule.routeIds,['C']);
  assert.deepEqual(pendingRouteRemoval414.recovered.cRoute.points,[pendingRouteRemoval414.draftTarget]);
  assert.equal(pendingRouteRemoval414.recovered.bRoute,null);
  assert.equal(pendingRouteRemoval414.recovered.state.running,true);
  assert.equal(pendingRouteRemoval414.replacementWorkerTerminated,true);
  record('route removal during edited-route pending replans without restoring removed B route or accepting stale Worker success',async()=>{});

  // No.414B: routing the edited unit during pending invalidates its draft and interrupts the now-empty schedule.
  const pendingEditedUnitRout414 = await page.evaluate(()=>{
    const api=window.__generalBattleTest,workers=[];
    window.Worker=class{constructor(){workers.push(this);this.terminated=false}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(d){this.onmessage?.({data:d})}};
    api.reset();
    const route=(u,dx,dy)=>({pivot:{x:u.x,y:u.y},anchor:{x:0,y:0},points:[{x:u.x+dx,y:u.y+dy}],index:0,finalAngle:Math.atan2(dy,dx),settling:false});
    const success=worker=>worker.reply({taskId:worker.message.taskId,ok:true,order:[0,1,2],delays:[0,0,0],durations:[0,0,1],end:1,minGap:24});
    const c=api.getUnitRefForTest('C'),original=route(c,90,0);
    api.setUnit('C',{route:original});
    api.requestGlobalMoveSchedule();success(workers[0]);
    api.setRunning(true);
    const current=api.getUnitRefForTest('C'),draftRoute=route(current,42,26);
    const accepted=api.setRouteDraftForTest('C',draftRoute);
    api.commitRouteDraft();
    const firstPending=api.getGlobalMovePending(),editedWorker=workers[1];
    api.setUnit('C',{routed:true,route:null});
    api.updateGlobalMovementSchedule();
    const invalidated={state:api.getState(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),unit:{routed:api.getUnitRefForTest('C').routed,route:api.getUnitRefForTest('C').route},schedule:api.getGlobalMoveSchedule()};
    success(editedWorker);
    const afterStale={state:api.getState(),pending:api.getGlobalMovePending(),draft:api.getRouteDraftInfo(),unit:{routed:api.getUnitRefForTest('C').routed,route:api.getUnitRefForTest('C').route},schedule:api.getGlobalMoveSchedule()};
    return{workerCount:workers.length,accepted,firstPending,invalidated,afterStale,editedWorkerTerminated:editedWorker.terminated};
  });
  assert.equal(pendingEditedUnitRout414.workerCount,2);
  assert.equal(pendingEditedUnitRout414.accepted,true);
  assert.equal(pendingEditedUnitRout414.firstPending.hasDraft,true);
  assert.equal(pendingEditedUnitRout414.editedWorkerTerminated,true);
  assert.equal(pendingEditedUnitRout414.invalidated.pending,null);
  assert.equal(pendingEditedUnitRout414.invalidated.draft,null);
  assert.equal(pendingEditedUnitRout414.invalidated.state.hasRouteDraft,false);
  assert.equal(pendingEditedUnitRout414.invalidated.unit.routed,true);
  assert.equal(pendingEditedUnitRout414.invalidated.unit.route,null);
  assert.equal(pendingEditedUnitRout414.invalidated.schedule.status,'interrupted');
  assert.equal(pendingEditedUnitRout414.invalidated.schedule.reason,'rout-no-valid-routes');
  assert.deepEqual(pendingEditedUnitRout414.invalidated.schedule.routeIds,['C']);
  assert.equal(pendingEditedUnitRout414.invalidated.schedule.active,false);
  assert.ok(Number.isFinite(pendingEditedUnitRout414.invalidated.schedule.interruptedAt));
  assert.equal(pendingEditedUnitRout414.invalidated.schedule.completedAt,undefined);
  assert.equal(pendingEditedUnitRout414.invalidated.state.running,true);
  assert.equal(pendingEditedUnitRout414.afterStale.pending,null);
  assert.equal(pendingEditedUnitRout414.afterStale.draft,null);
  assert.equal(pendingEditedUnitRout414.afterStale.unit.route,null);
  assert.equal(pendingEditedUnitRout414.afterStale.unit.routed,true);
  assert.equal(pendingEditedUnitRout414.afterStale.schedule.status,'interrupted');
  assert.equal(pendingEditedUnitRout414.afterStale.schedule.reason,'rout-no-valid-routes');
  assert.deepEqual(pendingEditedUnitRout414.afterStale.schedule.routeIds,['C']);
  assert.equal(pendingEditedUnitRout414.afterStale.state.running,true);
  record('edited unit rout during pending invalidates the draft, clears its route, and ignores stale Worker success',async()=>{});

  assert.deepEqual(pageErrors, [], 'browser page errors');
  assert.deepEqual(consoleErrors, [], 'browser console errors');
  assert.deepEqual(failedRequests, [], 'failed browser/Worker requests');
  await context.tracing.stop();
  console.log(JSON.stringify({
    status:'PASS',
    node:process.versions.node,
    browser:browser.version(),
    checks:results.map(x=>x.name),
    pageErrors,
    consoleErrors,
    failedRequests
  },null,2));
} catch (error) {
  if(page) await page.screenshot({path:path.join(artifactsDir,'no355-failure.png'),fullPage:true}).catch(()=>{});
  if(context) await context.tracing.stop({path:path.join(artifactsDir,'no355-failure-trace.zip')}).catch(()=>{});
  console.error(JSON.stringify({
    status:'FAIL',
    node:process.versions.node,
    browser:browser?.version?.() || null,
    message:String(error),
    stack:error?.stack||null,
    completed:results.map(x=>x.name),
    pageErrors,
    consoleErrors,
    failedRequests
  },null,2));
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
