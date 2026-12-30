#!/usr/bin/env node
/**
 * Integrated Chromium E2E runner (Node.js only).
 * Requirements: Node.js 22+, npm, Playwright 1.66.0.
 * Run: node scripts/run-integrated-e2e.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARTIFACTS = path.join(ROOT, 'artifacts', 'browser-e2e');
fs.mkdirSync(ARTIFACTS, { recursive: true });

function gitSha() {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return 'unknown-working-tree'; }
}
function check(condition, name, detail = '') {
  return { name, status: condition ? 'PASS' : 'FAIL', detail };
}
function makeServer() {
  const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8' };
  return http.createServer((req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname); }
    catch { res.writeHead(400).end('Bad URL'); return; }
    const target = path.resolve(ROOT, '.' + pathname);
    if (target !== ROOT && !target.startsWith(ROOT + path.sep)) { res.writeHead(403).end('Forbidden'); return; }
    fs.readFile(target, (err, data) => {
      if (err) { res.writeHead(404).end(String(err)); return; }
      res.writeHead(200, { 'content-type': mime[path.extname(target)] || 'application/octet-stream' });
      res.end(data);
    });
  });
}
const results = [];
const errors = [];
const workerUrls = [];
const failedRequests = [];
const sha = gitSha();
const server = makeServer();

function addCheck(condition, name, detail = '') {
  results.push(check(condition, name, detail));
}

async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser;
  let browserVersion = null;
  let context;
  let page;
  try {
    const executable = process.env.CHROMIUM_PATH || undefined;
    browser = await chromium.launch({ headless: true, ...(executable ? { executablePath: executable } : {}), args: ['--no-sandbox'] });
    browserVersion = browser.version();
    context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
    page = await context.newPage();
    page.on('pageerror', error => errors.push(`pageerror: ${error}`));
    page.on('console', message => { if (message.type() === 'error') errors.push(`console.error: ${message.text()}`); });
    page.on('requestfailed', request => failedRequests.push(`${request.url()}: ${request.failure()?.errorText || 'unknown'}`));
    page.on('worker', worker => workerUrls.push(worker.url()));

    const response = await page.goto(base + '/integrated-simulator.html', { waitUntil: 'load', timeout: 30000 });
    addCheck(!!response && response.status() === 200, 'integrated simulator HTTP load', `status=${response?.status() ?? 'no response'}`);
    const title = await page.title();
    const canvas = page.locator('#field');
    addCheck(title !== '' && await canvas.count() === 1, 'integrated HTML and Canvas are present', `title=${title}`);
    let box = await canvas.boundingBox();
    addCheck(!!box && box.width > 300 && box.height > 200, 'Canvas has a usable rendered size', JSON.stringify(box));

    const initialPlayMode = await page.locator('body').evaluate(el => el.classList.contains('play-mode'));
    await page.locator('#uiModeToggle').click();
    const devMode = await page.locator('body').evaluate(el => el.classList.contains('dev-mode'));
    await page.locator('#uiModeToggle').click();
    const restoredPlayMode = await page.locator('body').evaluate(el => el.classList.contains('play-mode'));
    addCheck(initialPlayMode && devMode && restoredPlayMode && await canvas.count() === 1, 'play/developer UI mode round trip');

    await page.locator('#tutorialToggle').click();
    const tutorialPanelOpened = await page.locator('#sergeantTutorial').isVisible();
    await page.screenshot({ path: path.join(ARTIFACTS, 'tutorial-visual-01-desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(ARTIFACTS, 'tutorial-visual-02-mobile.png'), fullPage: true });
    const mobileTutorialLayout = await page.evaluate(() => {
      const panel = document.querySelector('#sergeantTutorial');
      const start = document.querySelector('#tutorialStart');
      const close = document.querySelector('#tutorialClose');
      const rects = [panel, start, close].map(el => {
        const r = el.getBoundingClientRect();
        return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height };
      });
      return {
        viewport: { width:innerWidth, height:innerHeight },
        document: { width:document.documentElement.scrollWidth, height:document.documentElement.scrollHeight },
        panel: rects[0], start: rects[1], close: rects[2],
        panelVisible: getComputedStyle(panel).display !== 'none' && panel.getBoundingClientRect().height > 0,
        messageVisible: document.querySelector('#tutorialMessage').getBoundingClientRect().height > 0,
      };
    });
    const mobileTutorialFits = mobileTutorialLayout.panelVisible && mobileTutorialLayout.messageVisible &&
      mobileTutorialLayout.document.width <= mobileTutorialLayout.viewport.width &&
      mobileTutorialLayout.panel.left >= -1 && mobileTutorialLayout.panel.right <= mobileTutorialLayout.viewport.width + 1 &&
      mobileTutorialLayout.start.left >= -1 && mobileTutorialLayout.start.right <= mobileTutorialLayout.viewport.width + 1 &&
      mobileTutorialLayout.close.left >= -1 && mobileTutorialLayout.close.right <= mobileTutorialLayout.viewport.width + 1;
    addCheck(mobileTutorialFits, 'Sergeant tutorial panel and controls fit a narrow mobile viewport without horizontal overflow', JSON.stringify(mobileTutorialLayout));
    const mobileTutorialTouchTargets = await page.evaluate(() => ['#tutorialStart','#tutorialClose'].every(selector => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return r.height >= 44 && r.width >= 44;
    }));
    addCheck(mobileTutorialTouchTargets, 'Sergeant tutorial mobile buttons meet 44px minimum touch-target dimensions');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(250);
    await page.locator('#tutorialStart').click();
    const tutorialStarted = await page.evaluate(() => window.__generalBattleTest.getSergeantTutorialState().active && window.__generalBattleTest.getSergeantTutorialState().step === 0);
    await page.locator('#tutorialClose').click();
    await page.locator('#tutorialToggle').click();
    const tutorialCanRestart = await page.locator('#tutorialStart').isVisible();
    await page.locator('#tutorialClose').click();
    addCheck(tutorialPanelOpened && tutorialStarted && tutorialCanRestart, 'Sergeant tutorial panel opens, starts, and can be restarted after closing');

    const embeddedTests = [
      ['runSergeantTutorialTests', 7, 'Sergeant tutorial foundation step state-transition regression'],
      ['runSupportTests', 13, 'Integrated positional support and player-facing status regression'],
      ['runFriendlyFireSlotTests', 21, 'Integrated friendly-fire slot regression'],
      ['runBreakthroughCorridorTests', 10, 'Integrated breakthrough corridor regression'],
      ['runEnemyBreachTraversalTests', 5, 'Integrated enemy breach traversal regression'],
      ['runEnemyBreachUpdateLoopTests', 4, 'Actual update(dt) enemy breach movement regression'],
      ['runEnemyBreachTests', 9, 'Integrated enemy breach AI regression'],
      ['runIntegratedBattleFlowTests', 6, 'Integrated contact-to-rout battle flow regression'],
      ['runGapExpandSafetyTests', 11, 'B gap expansion bounds and legacy scenario migration regression'],
      ['runTacticalOutcomeComparisonTests', 16, 'Full-match formation tactics outcome comparison regression'],
    ];
    for (const [method, expected, label] of embeddedTests) {
      const result = await page.evaluate(method => window.__generalBattleTest[method](), method);
      addCheck(result?.passed === expected && result?.total === expected, label, JSON.stringify(result));
    }

    const waitForStableCanvas = async (stableMs = 700) => page.waitForFunction(stableMs => {
      const canvas = document.querySelector('#field');
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const logical = window.__generalBattleTest.getPointerHitForTest({clientX:rect.x,clientY:rect.y}).logicalSize;
      const signature = [rect.x, rect.y, rect.width, rect.height, canvas.width / dpr, canvas.height / dpr, logical.w, logical.h]
        .map(value => Math.round(value * 100) / 100).join(':');
      const previous = window.__e2eCanvasStable;
      const since = previous?.signature === signature ? previous.since : performance.now();
      window.__e2eCanvasStable = { signature, since };
      return performance.now() - since >= stableMs &&
        Math.abs(rect.width - canvas.width / dpr) < 1 &&
        Math.abs(rect.height - canvas.height / dpr) < 1 &&
        Math.abs(rect.width - logical.w) < 1 &&
        Math.abs(rect.height - logical.h) < 1;
    }, stableMs, { timeout: 20000 });

    const waitForRouteCommitReady = async () => {
      await waitForStableCanvas(1000);
      await page.waitForFunction(() => {
        const api = window.__generalBattleTest;
        const state = api.getState();
        return !!api.getRouteDraftInfo() && !state.movementPending &&
          !document.querySelector('#commitRoute').disabled;
      }, null, { timeout: 20000 });
    };

    const waitForScheduledReservation = async routeId => page.waitForFunction(routeId => {
      const canvas=document.querySelector('#field'),rect=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
      const logical=window.__generalBattleTest.getPointerHitForTest({clientX:rect.x,clientY:rect.y}).logicalSize;
      const signature=[rect.x,rect.y,rect.width,rect.height,canvas.width/dpr,canvas.height/dpr,logical.w,logical.h].map(v=>Math.round(v*100)/100).join(':');
      const previous=window.__e2eReservationStable;
      const since=previous?.signature===signature?previous.since:performance.now();
      window.__e2eReservationStable={signature,since};
      const state=window.__generalBattleTest.getState(),schedule=state.globalMovement;
      return performance.now()-since>=700&&Math.abs(rect.width-canvas.width/dpr)<1&&Math.abs(rect.height-canvas.height/dpr)<1&&
        Math.abs(rect.width-logical.w)<1&&Math.abs(rect.height-logical.h)<1&&
        !state.movementPending&&!!schedule?.active&&schedule.status==='scheduled'&&schedule.routeIds.includes(routeId);
    },routeId,{timeout:15000});

    // Draw and commit a route through the production Canvas pointer handlers.
    // Resolve web fonts and settle the final desktop layout before capturing pointer coordinates.
    await page.evaluate(() => document.fonts?.ready || Promise.resolve());
    await page.setViewportSize({ width: 1280, height: 900 });
    await waitForStableCanvas(1800);

    // Capture normal-scale support-link states as reviewable CircleCI artifacts.
    // The default formation intentionally has no support link; these are explicit inspection setups.
    const moveUnit = async (id, x, y) => page.evaluate(({id,x,y}) => {
      const api = window.__generalBattleTest, unit = api.getUnitRefForTest(id);
      const dx=x-unit.x, dy=y-unit.y;
      unit.x=x; unit.y=y;
      for (const slot of unit.formationSlots || []) { slot.x+=dx; slot.y+=dy; }
      for (const line of unit.formationLines || []) for (const point of line.pts || []) { point.x+=dx; point.y+=dy; }
      api.step(0);
    }, {id,x,y});
    const unitCenter = async id => page.evaluate(id => {
      const u=window.__generalBattleTest.getUnitRefForTest(id); return {x:u.x,y:u.y};
    }, id);
    await page.evaluate(() => window.__generalBattleTest.reset());
    const a0 = await unitCenter('A'), b0 = await unitCenter('B');
    await moveUnit('C', a0.x-50, a0.y);
    await page.locator('[data-unit="A"]').click();
    await page.waitForFunction(() => document.querySelector('#selectedSupportStatus')?.textContent === '味方A：Cから支援あり', null, { timeout: 5000 });
    await page.screenshot({ path: path.join(ARTIFACTS, 'support-visual-01-c-to-a.png'), fullPage: true });
    await moveUnit('C', a0.x+160, a0.y+20);
    await page.waitForFunction(() => document.querySelector('#selectedSupportStatus')?.textContent === '味方A：支援なし', null, { timeout: 5000 });
    await page.screenshot({ path: path.join(ARTIFACTS, 'support-visual-02-support-disconnected.png'), fullPage: true });

    // Move B away from A, then place C behind B to show a clean reassignment.
    await moveUnit('B', b0.x, b0.y+90);
    const b1 = await unitCenter('B');
    await moveUnit('C', b1.x-50, b1.y);
    await page.locator('[data-unit="B"]').click();
    await page.waitForFunction(() => document.querySelector('#selectedSupportStatus')?.textContent === '味方B：Cから支援あり', null, { timeout: 5000 });
    await page.screenshot({ path: path.join(ARTIFACTS, 'support-visual-03-c-to-b.png'), fullPage: true });
    const supportBeforeReset = await page.evaluate(() => ({
      selected: window.__generalBattleTest.getSelected(),
      status: document.querySelector('#selectedSupportStatus').textContent,
      links: window.__generalBattleTest.getSupportLinksForTest(),
      canvasHeight: document.querySelector('#field').getBoundingClientRect().height,
    }));

    // Deliberately form a two-link support chain to inspect label/line overlap at normal zoom.
    const a1 = await unitCenter('A');
    await moveUnit('B', a1.x-50, a1.y);
    await moveUnit('C', a1.x-100, a1.y);
    await page.locator('[data-unit="A"]').click();
    await page.screenshot({ path: path.join(ARTIFACTS, 'support-visual-04-two-link-chain.png'), fullPage: true });
    const supportVisualAudit = await page.evaluate(() => ({
      status: document.querySelector('#selectedSupportStatus').textContent,
      links: window.__generalBattleTest.getSupportLinksForTest(),
      canvasHeight: document.querySelector('#field').getBoundingClientRect().height,
    }));
    addCheck(
      supportVisualAudit.links.some(link=>link.targetId==='A'&&link.supporterId==='B') &&
      supportVisualAudit.links.some(link=>link.targetId==='B'&&link.supporterId==='C') &&
      supportVisualAudit.canvasHeight>460,
      'Support visual audit captures a two-link chain at normal desktop scale',
      JSON.stringify(supportVisualAudit)
    );

    // Reset should discard temporary support links and restore the actual default no-support layout.
    await page.locator('#reset').click();
    const supportAfterReset = await page.evaluate(() => ({
      selected: window.__generalBattleTest.getSelected(),
      status: document.querySelector('#selectedSupportStatus').textContent,
      links: window.__generalBattleTest.getSupportLinksForTest(),
    }));
    const has = (links, targetId, supporterId) => links.some(link => link.targetId === targetId && link.supporterId === supporterId);
    addCheck(
      supportBeforeReset.selected === 'B' &&
      supportBeforeReset.status === '味方B：Cから支援あり' &&
      has(supportBeforeReset.links, 'B', 'C') &&
      !has(supportBeforeReset.links, 'A', 'C') &&
      supportBeforeReset.canvasHeight > 460 &&
      supportAfterReset.selected === 'A' &&
      supportAfterReset.status === '味方A：支援なし' &&
      supportAfterReset.links.length === 0,
      'Browser reset clears reassigned B support and restores the default no-support layout',
      JSON.stringify({ before: supportBeforeReset, after: supportAfterReset })
    );

    await page.locator('#tutorialToggle').click();
    await page.locator('#tutorialStart').click();
    const tutorialUiMatches = async (step, progress, messagePrefix) => page.evaluate(({step,progress,messagePrefix}) => {
      const state=window.__generalBattleTest.getSergeantTutorialState();
      return state.active && state.step===step &&
        document.querySelector('#tutorialProgress').textContent===progress &&
        document.querySelector('#tutorialMessage').textContent.startsWith(messagePrefix);
    }, {step,progress,messagePrefix});
    addCheck(await tutorialUiMatches(0,'課題 1/6','まず一部隊を動かせ。'),
      'Sergeant lesson displays the first task and instruction when started');

    const pointerStart = await page.evaluate(() => {
      const canvas = document.querySelector('#field');
      const rect = canvas.getBoundingClientRect();
      const api = window.__generalBattleTest;
      const unit = api.getUnitRefForTest('A');
      const startSlot = api.getSoldierSlotsByUnitId('A')
        .sort((a, b) => Math.hypot(a.x - unit.x, a.y - unit.y) - Math.hypot(b.x - unit.x, b.y - unit.y))[0];
      return {
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        startSlot,
        start: { x: rect.x + startSlot.x, y: rect.y + startSlot.y },
      };
    });
    box = { x: pointerStart.rect.x, y: pointerStart.rect.y, width: pointerStart.rect.width, height: pointerStart.rect.height };
    const startSlot = pointerStart.startSlot;
    const start = pointerStart.start;
    const startHit = await page.evaluate(({x,y}) => window.__generalBattleTest.getPointerHitForTest({clientX:x,clientY:y}), start);
    const end = { x: start.x + 92, y: start.y - 82 };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 10 });
    await page.mouse.up();
    let draftOk = false;
    try {
      await waitForRouteCommitReady();
      draftOk = true;
    } catch {}
    const pointerAudit = await page.evaluate(({x,y}) => ({ draft: window.__generalBattleTest.getRouteDraftInfo(), hit: window.__generalBattleTest.getPointerHitForTest({clientX:x,clientY:y}) }), start);
    addCheck(draftOk, 'Canvas Pointer drag creates a confirmable route draft', JSON.stringify({status: await page.locator('#status').innerText(), startSlot, startHit, pointerAudit}));
    const tutorialAfterDraft = await page.evaluate(() => window.__generalBattleTest.getSergeantTutorialState());
    addCheck(tutorialAfterDraft.step === 1 && tutorialAfterDraft.unitId === 'A' &&
      await tutorialUiMatches(1,'課題 2/6','よし、経路ができた。'),
      'Sergeant lesson displays the route-confirmation task after the real route draft');

    if (draftOk) {
      await page.locator('#commitRoute').click();
      try { await waitForScheduledReservation('A'); } catch {}
      const movementWorkerSeen = workerUrls.some(url => url.includes('integrated-global-movement-worker.js'));
      addCheck(movementWorkerSeen, 'Global movement Worker was created', workerUrls.join('; '));
      const routeStatus = await page.locator('#status').innerText();
      addCheck(routeStatus.includes('移動予約完了') || routeStatus.startsWith('移動予約：'), 'Global movement Worker returns a usable route reservation', routeStatus);
      const tutorialAfterReservation = await page.evaluate(() => window.__generalBattleTest.getSergeantTutorialState());
      addCheck(tutorialAfterReservation.step === 2 &&
        await tutorialUiMatches(2,'課題 3/6','命令は登録された。'),
        'Sergeant lesson displays the start-and-observe task after Worker reservation', JSON.stringify({tutorial:tutorialAfterReservation,status:routeStatus}));

      const movementOrigin = await page.evaluate(() => {
        const u=window.__generalBattleTest.getUnitRefForTest('A');
        return {x:u.x,y:u.y};
      });
      await page.locator('#play').click();
      let actualMovementSeen = false;
      try {
        // The lesson requires both elapsed movement time (>0.2s) and displacement
        // before pausing. Waiting only for a 12px displacement can race that timer:
        // at the default speed the distance threshold may be crossed first.
        await page.waitForFunction(({x,y}) => {
          const api=window.__generalBattleTest, state=api.getState(), tutorial=api.getSergeantTutorialState();
          const u=api.getUnitRefForTest('A');
          return state.running && tutorial.step===3 && tutorial.startPose &&
            state.elapsed>tutorial.startElapsed+.25 &&
            Math.hypot(u.x-x,u.y-y)>12;
        }, movementOrigin, {timeout:15000});
        actualMovementSeen = true;
      } catch {}
      if (actualMovementSeen) {
        addCheck(await tutorialUiMatches(3,'課題 4/6','少し動いたな。'),
          'Sergeant lesson displays the observe-and-pause task while the unit is actually moving');
        await page.locator('#play').click();
        try {
          await page.waitForFunction(() => !window.__generalBattleTest.getState().running &&
            window.__generalBattleTest.getSergeantTutorialState().step===4, null, {timeout:8000});
        } catch {}
      }
      const tutorialAfterPause = await page.evaluate(() => ({tutorial:window.__generalBattleTest.getSergeantTutorialState(),running:window.__generalBattleTest.getState().running}));
      addCheck(actualMovementSeen && !tutorialAfterPause.running && tutorialAfterPause.tutorial.step===4 &&
        await tutorialUiMatches(4,'課題 5/6','止めたら経路をつかみ直せ。'),
        'Sergeant lesson displays the route-edit task after actual movement and pause', JSON.stringify({movementOrigin,tutorialAfterPause}));

      try { await waitForScheduledReservation('A'); } catch {}
      // The reservation/status transition can trigger a final responsive Canvas resize.
      // Capture the route baseline only after CSS and backing dimensions have settled,
      // so later pointer edits are compared in the same logical coordinate space.
      await waitForStableCanvas(1800);
      try { await waitForScheduledReservation('A'); } catch {}
      // Freeze the live battle before checking that route editing changes only a candidate.
      // Otherwise a moving unit can legitimately translate its route pivot while the
      // pointer gesture is in progress, which is unrelated to candidate isolation.
      const battleWasRunning = await page.evaluate(() => window.__generalBattleTest.getState().running);
      if (battleWasRunning) {
        await page.locator('#play').click();
        await page.waitForFunction(() => !window.__generalBattleTest.getState().running, null, { timeout: 5000 });
      }
      await waitForStableCanvas(700);
      // Capture the committed route and the coordinate transform atomically.
      // A responsive layout update between separate reads can otherwise make the
      // pointer target and comparison baseline refer to different Canvas spaces.
      const routeBaseline = await page.evaluate(() => {
        const canvas=document.querySelector('#field'),rect=canvas.getBoundingClientRect();
        const route=window.__generalBattleTest.getRoutes().find(item=>item.id==='A')?.route;
        const api=window.__generalBattleTest;
        const metrics=api.getPointerHitForTest({clientX:rect.x,clientY:rect.y}).logicalSize;
        let target=null;
        if(route?.points?.length){
          let best=null;
          // Route editing intentionally yields to soldier selection inside the 25px hit radius.
          // Search every remaining segment, not only the first short segment near the formation.
          const points=[route.pivot,...route.points];
          for(let segment=1;segment<points.length;segment++)for(let i=1;i<20;i++){
            const a=points[segment-1],b=points[segment],t=i/20,logical={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
            const client={x:rect.x+logical.x*rect.width/metrics.w,y:rect.y+logical.y*rect.height/metrics.h};
            const hit=api.getPointerHitForTest({clientX:client.x,clientY:client.y}),nearestDistance=hit.nearest[0]?.d??Infinity;
            if(!best||nearestDistance>best.nearestDistance)best={x:client.x,y:client.y,logical,nearestDistance,rect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},logicalSize:metrics,segment};
          }
          target=best;
        }
        return {route,rect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},logicalSize:metrics,backingSize:{width:canvas.width,height:canvas.height},target};
      });
      const beforeRoute=routeBaseline.route,beforeRect=routeBaseline.rect;
      if (beforeRoute?.points?.length) {
        const editTarget = routeBaseline.target;
        const editX = editTarget.x;
        const editY = editTarget.y;
        await page.mouse.move(editX, editY);
        await page.mouse.down();
        const routeEditEntered = await page.evaluate(() => window.__generalBattleTest.getState().hasRouteEdit);
        await page.mouse.move(editX + 8, editY - 28, { steps: 6 });
        await page.mouse.up();
        let editDraft = false;
        try {
          // The Canvas was already held stable before pointerdown and the committed
          // route baseline was captured in that coordinate space. After pointerup,
          // wait for the actual candidate-commit contract only; requiring another
          // full layout-stability window here can time out despite a valid draft.
          await page.waitForFunction(() => {
            const api = window.__generalBattleTest;
            const state = api.getState();
            return !!api.getRouteDraftInfo() && !state.movementPending &&
              !document.querySelector('#commitRoute').disabled;
          }, null, { timeout: 20000 });
          editDraft = true;
        } catch {}
        const editAudit = await page.evaluate(() => {
          const rect=document.querySelector('#field').getBoundingClientRect();
          return {
            draft: window.__generalBattleTest.getRouteDraftInfo(),
            committed: window.__generalBattleTest.getRoutes().find(route => route.id === 'A')?.route,
            rect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},
            logicalSize:window.__generalBattleTest.getPointerHitForTest({clientX:rect.x,clientY:rect.y}).logicalSize,
            backingSize:{width:document.querySelector('#field').width,height:document.querySelector('#field').height},
          };
        });
        // resize() intentionally scales committed route geometry when the responsive
        // Canvas changes size. Compare against the same route transformed into the
        // post-edit logical coordinate space; anchor is a local vector and is not scaled.
        const sx=editAudit.logicalSize.w/Math.max(1,routeBaseline.logicalSize.w);
        const sy=editAudit.logicalSize.h/Math.max(1,routeBaseline.logicalSize.h);
        const expectedRoute={
          ...beforeRoute,
          pivot:{x:beforeRoute.pivot.x*sx,y:beforeRoute.pivot.y*sy},
          points:beforeRoute.points.map(p=>({x:p.x*sx,y:p.y*sy})),
        };
        const draftBelongsToA = editAudit.draft?.unitId === 'A';
        const draftKeepsOrigin = !!editAudit.draft &&
          JSON.stringify(editAudit.draft.pivot) === JSON.stringify(expectedRoute.pivot) &&
          JSON.stringify(editAudit.draft.anchor) === JSON.stringify(expectedRoute.anchor);
        const committedUnchanged = JSON.stringify(editAudit.committed) === JSON.stringify(expectedRoute);
        const draftGeometryChanged = !!editAudit.draft?.points?.length &&
          JSON.stringify(editAudit.draft.points) !== JSON.stringify(expectedRoute.points);
        addCheck(routeEditEntered, 'Existing-route pointerdown enters routeEdit before movement', JSON.stringify({ editX, editY, editTarget, editAudit }));
        const tutorialAfterEdit = await page.evaluate(() => window.__generalBattleTest.getSergeantTutorialState());
        addCheck(editDraft && tutorialAfterEdit.step===5 &&
          await tutorialUiMatches(5,'課題 6/6','経路の修正案ができた。'),
          'Sergeant lesson displays the final confirmation task after the real route edit', JSON.stringify({editDraft,tutorial:tutorialAfterEdit}));
        addCheck(editDraft && draftBelongsToA && draftKeepsOrigin && committedUnchanged && draftGeometryChanged,
          'Existing route edit changes only its candidate geometry before confirmation',
          JSON.stringify({ editDraft, status: await page.locator('#status').innerText(), beforeRoute, beforeRect, beforeLogicalSize:routeBaseline.logicalSize, beforeBackingSize:routeBaseline.backingSize, expectedRoute, editAudit, draftBelongsToA, draftKeepsOrigin, committedUnchanged, draftGeometryChanged }));
        if (editDraft) {
          await page.locator('#commitRoute').click();
          let editCommitted = false;
          try {
            await page.waitForFunction(() => { const s=document.querySelector('#status').textContent; return s.includes('移動予約完了') || s.startsWith('移動予約：'); }, null, { timeout: 15000 });
            editCommitted = true;
          } catch {}
          const afterRoute = await page.evaluate(() => window.__generalBattleTest.getRoutes().find(route => route.id === 'A')?.route);
          const changed = !!afterRoute && JSON.stringify(afterRoute.points) !== JSON.stringify(beforeRoute.points);
          addCheck(editCommitted && changed, 'Edited route is replaced after Worker reservation', JSON.stringify(await page.evaluate(() => ({status:document.querySelector('#status').innerText,state:window.__generalBattleTest.getState(),pending:window.__generalBattleTest.getGlobalMovePending(),draft:window.__generalBattleTest.getRouteDraftInfo(),schedule:window.__generalBattleTest.getGlobalMoveSchedule()}))));
          const tutorialAfterEditCommit = await page.evaluate(() => window.__generalBattleTest.getSergeantTutorialState());
          addCheck(editCommitted && tutorialAfterEditCommit.step===6 &&
            await tutorialUiMatches(6,'修了','よし。命令を出し、動きを見て、必要なら経路を直せた。'),
            'Sergeant lesson displays its completion message only after edited route reservation', JSON.stringify(tutorialAfterEditCommit));
        }
      }
    }

    // Isolate clock verification from any route reservation, pending Worker, or edit state.
    await page.locator('#reset').click();
    await page.waitForTimeout(100);
    const beforeClock = await page.locator('#matchClock').innerText();
    await page.locator('#play').click();
    await page.waitForTimeout(1200);
    const afterClock = await page.locator('#matchClock').innerText();
    await page.locator('#play').click();
    addCheck(beforeClock !== afterClock, 'Fixed-tick match clock advances and can be paused', `${beforeClock} -> ${afterClock}`);
    await page.locator('#reset').click();

    // Compare a no-order baseline with a player-issued B flank order.
    // Both matches start from reset() with identical setup; only the second receives
    // a route drawn through the production Canvas Pointer handlers.
    await page.locator('#reset').click();
    await waitForStableCanvas(1000);
    const baselineSetup=await page.evaluate(()=>{
      const api=window.__generalBattleTest,state=api.getState();
      return {playerGeneral:state.playerGeneral,enemyGeneral:state.enemyGeneral,supportCutAI:state.supportCutAI,
        enemyDifficulty:document.querySelector('#enemyDifficulty').value,
        units:state.units.map(u=>({id:u.id,side:u.side,targetId:u.targetId,x:u.x,y:u.y}))};
    });
    await page.locator('#play').click();
    try { await page.waitForFunction(()=>window.__generalBattleTest.getState().running,null,{timeout:5000}); } catch {}
    const baselineMatch=await page.evaluate(()=>{
      const api=window.__generalBattleTest;
      return api.getState().running?api.advanceMatchForTest(36000):{ticks:0,elapsed:0,running:false,status:'基準試合を開始できず',clock:document.querySelector('#matchClock').textContent};
    });
    const baselineTerminal=baselineMatch.ticks>0&&baselineMatch.elapsed>0&&!baselineMatch.running&&
      /味方の勝利|敵軍の勝利|引き分け|10分経過/.test(baselineMatch.status);
    addCheck(baselineTerminal,'No-order 3v3 baseline reaches a terminal result',JSON.stringify({setup:baselineSetup,result:baselineMatch}));

    await page.locator('#reset').click();
    await waitForStableCanvas(1200);
    const flankStart=await page.evaluate(()=>{
      const canvas=document.querySelector('#field'),rect=canvas.getBoundingClientRect(),api=window.__generalBattleTest;
      const unit=api.getUnitRefForTest('B'),slots=api.getSoldierSlotsByUnitId('B');
      const slot=slots.sort((a,b)=>Math.hypot(a.x-unit.x,a.y-unit.y)-Math.hypot(b.x-unit.x,b.y-unit.y))[0];
      const logical=api.getPointerHitForTest({clientX:rect.x,clientY:rect.y}).logicalSize;
      const client=p=>({x:rect.x+p.x/logical.w*rect.width,y:rect.y+p.y/logical.h*rect.height});
      return {logical,rect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},start:client(slot),
        waypoints:[client({x:400*logical.w/900,y:430*logical.h/600}),client({x:500*logical.w/900,y:350*logical.h/600}),client({x:500*logical.w/900,y:250*logical.h/600})],
        slot:{x:slot.x,y:slot.y,section:slot.section,row:slot.row}};
    });
    await page.mouse.move(flankStart.start.x,flankStart.start.y);
    await page.mouse.down();
    for(const [index,point] of flankStart.waypoints.entries()) await page.mouse.move(point.x,point.y,{steps:index===0?18:12});
    await page.mouse.up();
    let flankDraftReady=false;
    try { await waitForRouteCommitReady(); flankDraftReady=true; } catch {}
    const flankDraftAudit=await page.evaluate(()=>({draft:window.__generalBattleTest.getRouteDraftInfo(),
      state:window.__generalBattleTest.getState(),status:document.querySelector('#status').textContent}));
    const actualBDrag=flankDraftReady&&flankDraftAudit.draft?.unitId==='B'&&(flankDraftAudit.draft?.points?.length||0)>=2;
    addCheck(actualBDrag,'Player Pointer drag creates a B flank route draft',JSON.stringify({input:flankStart,audit:flankDraftAudit}));
    if(actualBDrag) await page.locator('#commitRoute').click();
    let flankReservationReady=false;
    if(actualBDrag) { try { await waitForScheduledReservation('B'); flankReservationReady=true; } catch {} }
    const flankSetup=await page.evaluate(()=>{
      const api=window.__generalBattleTest,state=api.getState();
      return {movementPending:state.movementPending,schedule:api.getGlobalMoveSchedule(),
        routes:api.getRoutes().map(item=>({id:item.id,hasRoute:!!item.route&&item.route.points.length>=2,points:item.route?.points||[]})),
        supportCutAI:state.supportCutAI,playerGeneral:state.playerGeneral,enemyGeneral:state.enemyGeneral,
        enemyDifficulty:document.querySelector('#enemyDifficulty').value,
        units:state.units.map(u=>({id:u.id,side:u.side,targetId:u.targetId,x:u.x,y:u.y}))};
    });
    const bHasCommittedRoute=flankSetup.routes.some(item=>item.id==='B'&&item.hasRoute);
    const sameConditions=flankSetup.supportCutAI===baselineSetup.supportCutAI&&
      flankSetup.playerGeneral===baselineSetup.playerGeneral&&flankSetup.enemyGeneral===baselineSetup.enemyGeneral&&
      flankSetup.enemyDifficulty===baselineSetup.enemyDifficulty&&
      JSON.stringify(flankSetup.units.map(u=>[u.id,u.x,u.y]))===JSON.stringify(baselineSetup.units.map(u=>[u.id,u.x,u.y]))&&
      JSON.stringify(flankSetup.units.filter(u=>u.side==='red').map(u=>[u.id,u.targetId]))===
      JSON.stringify(baselineSetup.units.filter(u=>u.side==='red').map(u=>[u.id,u.targetId]));
    const flankReady=flankReservationReady&&!flankSetup.movementPending&&flankSetup.schedule?.active&&
      flankSetup.schedule.status==='scheduled'&&flankSetup.schedule.routeIds.includes('B')&&bHasCommittedRoute&&sameConditions;
    addCheck(flankReady,'B flank route is reserved with baseline conditions unchanged',JSON.stringify({baselineSetup,flankSetup,sameConditions}));

    await page.locator('#play').click();
    try { await page.waitForFunction(()=>window.__generalBattleTest.getState().running,null,{timeout:5000}); } catch {}
    const flankStartAudit=await page.evaluate(()=>{
      const api=window.__generalBattleTest,state=api.getState();
      return {running:state.running,movementPending:state.movementPending,schedule:api.getGlobalMoveSchedule(),bRoute:api.getRoutes().find(r=>r.id==='B')?.route??null};
    });
    const flankMatch=flankReady&&flankStartAudit.running?await page.evaluate(()=>{
      const api=window.__generalBattleTest,result=api.advanceMatchForTest(36000);
      return {...result,diagnostic:{state:api.getState(),schedule:api.getGlobalMoveSchedule(),routes:api.getRoutes()}};
    }):{ticks:0,elapsed:0,running:false,status:'Bの実操作またはWorker予約が未完了のため進行を中止',clock:await page.locator('#matchClock').innerText(),units:[]};
    const flankTerminal=flankMatch.ticks>0&&flankMatch.elapsed>0&&!flankMatch.running&&
      /味方の勝利|敵軍の勝利|引き分け|10分経過/.test(flankMatch.status);
    addCheck(flankTerminal,'Player-ordered B flank match reaches a terminal result',JSON.stringify(flankMatch));
    const finalB=flankMatch.units?.find(u=>u.id==='B'),startB=flankSetup.units?.find(u=>u.id==='B');
    const bDisplacement=finalB&&startB?Math.hypot(finalB.x-startB.x,finalB.y-startB.y):0;
    addCheck(bDisplacement>5,'B executes the player-drawn flank route during the match',JSON.stringify({start:startB,end:finalB,displacement:bDisplacement}));
    const compareSummary={baseline:{status:baselineMatch.status,elapsed:baselineMatch.elapsed,blue:baselineMatch.blue,red:baselineMatch.red},
      bFlank:{status:flankMatch.status,elapsed:flankMatch.elapsed,blue:flankMatch.blue,red:flankMatch.red},
      note:'Outcomes are observed, not constrained to a preferred winner; one run per condition is not a balance or fun verdict.'};
    addCheck(baselineTerminal&&flankTerminal,'No-order and player-issued flank outcomes are both captured for comparison',JSON.stringify(compareSummary));
    for(const [label,result] of [['baseline',baselineMatch],['B flank',flankMatch]]) {
      const seconds=Math.min(600,Math.max(0,Math.floor(result.elapsed||0)));
      const expected='試合時間 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' / 10:00';
      addCheck(result.elapsed<=600.000001&&result.clock===expected,label+' fixed-tick clock agrees with terminal simulation time',
        result.clock+' / expected '+expected+' / '+result.status);
    }
    await page.locator('#reset').click();

    await page.locator('#uiModeToggle').click();
    await page.locator('#auditWorker').click();
    try {
      await page.waitForFunction(() => {
        const text = document.querySelector('#status').textContent;
        return text.includes('状態契約チェックPASS') || text.includes('状態契約チェックFAIL') || text.includes('Workerエラー');
      }, null, { timeout: 15000 });
    } catch {}
    const contractWorkerSeen = workerUrls.some(url => url.includes('integrated-simulator-worker.js'));
    addCheck(contractWorkerSeen, 'State-contract Worker was created', workerUrls.join('; '));
    const contractStatus = await page.locator('#status').innerText();
    addCheck(contractStatus.startsWith('状態契約チェックPASS'), 'State-contract Worker validates the six-unit snapshot', contractStatus);
    await page.locator('#uiModeToggle').click();

    await page.locator('#reformPanelWrap').evaluate(el => { el.open = true; });
    await page.locator('#reformStart').click();
    try {
      await page.waitForFunction(() => !document.querySelector('#reformStatus').textContent.includes('計画中'), null, { timeout: 20000 });
    } catch {}
    const reformSeen = workerUrls.some(url => url.includes('integrated-global-reform-worker.js'));
    addCheck(reformSeen, 'Global reformation Worker was created', workerUrls.join('; '));
    const reformStatus = await page.locator('#reformStatus').innerText();
    addCheck(!reformStatus.endsWith('計画中…'), 'Global reformation Worker resolves or reports a terminal state', reformStatus);

    for (const [route, expected, label] of [
      ['/no281-integrated-slot-hp-tests.html', '17/17 PASS', 'No.281 slot HP browser harness'],
      ['/no282-slot-hp-stress-tests.html', '4/4 PASS', 'No.282 slot HP stress browser harness'],
    ]) {
      const testPage = await browser.newPage({ viewport: { width: 1100, height: 800 } });
      testPage.on('pageerror', error => errors.push(`${label}: ${error}`));
      const testResponse = await testPage.goto(base + route, { waitUntil: 'load', timeout: 30000 });
      let summary = '';
      let ok = false;
      try {
        await testPage.waitForFunction(expected => document.querySelector('#summary')?.textContent.includes(expected), expected, { timeout: 30000 });
        summary = await testPage.locator('#summary').innerText();
        ok = summary.includes(expected);
      } catch {
        summary = await testPage.locator('#summary').innerText().catch(() => '');
      }
      addCheck(!!testResponse && testResponse.status() === 200 && ok, label, summary);
      await testPage.close();
    }

    await page.setViewportSize({ width: 800, height: 600 });
    await page.waitForTimeout(150);
    const narrow = await canvas.boundingBox();
    addCheck(!!narrow && narrow.width > 200 && narrow.height > 150, 'Narrow viewport Canvas resize', JSON.stringify(narrow));
    addCheck(errors.length === 0, 'No uncaught browser or console errors', errors.slice(0, 20).join(' | '));
    addCheck(failedRequests.length === 0, 'No failed network/Worker requests', failedRequests.slice(0, 20).join(' | '));
    await page.screenshot({ path: path.join(ARTIFACTS, 'integrated-simulator-final.png'), fullPage: true });
    await context.tracing.stop();
  } catch (error) {
    addCheck(false, 'Chromium E2E environment started', `${error?.name || 'Error'}: ${error?.message || error}`);
    if (page) await page.screenshot({ path: path.join(ARTIFACTS, 'integrated-e2e-failure.png'), fullPage: true }).catch(() => {});
    if (context) await context.tracing.stop({ path: path.join(ARTIFACTS, 'integrated-e2e-failure-trace.zip') }).catch(() => {});
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }

  const report = {
    commit: sha,
    base_url: base,
    generated_at: new Date().toISOString(),
    browser: 'Chromium via Playwright (Node.js)',
    node_version: process.versions.node,
    browser_version: browserVersion,
    passed: results.filter(item => item.status === 'PASS').length,
    failed: results.filter(item => item.status === 'FAIL').length,
    results,
    page_errors: errors,
    failed_requests: failedRequests,
    worker_urls: workerUrls,
  };
  fs.writeFileSync(path.join(ARTIFACTS, 'latest-report.json'), JSON.stringify(report, null, 2) + os.EOL, 'utf8');
  process.stdout.write(JSON.stringify(report, null, 2) + os.EOL);
  return report.failed === 0 ? 0 : 1;
}

main().then(code => { process.exitCode = code; }).catch(error => {
  console.error(error);
  process.exitCode = 1;
  try { server.close(); } catch {}
});
