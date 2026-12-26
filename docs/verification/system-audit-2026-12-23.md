# System-level E2E and movement lifecycle audit (2026-12-23)

## Scope and baseline

- Repository: `es-ueshima/formation-tactics-prototype`
- Branch: `ci/circleci-e2e-runner`
- Audited source revision: `fcbacc0adba6de0a148afe880a97b19fd91dfd7d`
- PR: #2, Draft / Open / not merged; base `main`.
- No product-code changes are made by this audit.
- GitHub Actions remain out of scope; CircleCI is the intended browser-E2E runner.

### Revision metadata discrepancy

The PR body says the latest commit is `ba9fb3446f71c9afc1d2e1e2a16802612262900f`, while the actual branch head and PR head returned by GitHub are both `fcbacc0adba6de0a148afe880a97b19fd91dfd7d`. The PR body therefore needs refreshing after the audit/fix series, not during this investigation.

## System map

The relevant lifecycle is concentrated in `integrated-simulator.html`:

1. Canvas dimensions are read by `resize()`; `w`/`h` are the logical coordinate dimensions.
2. Pointer coordinates are converted by `point(e)` using the current Canvas bounding rectangle and logical `w`/`h`.
3. Pointer handlers keep transient interaction state in `drag`, `routePolylineDraft`, `routeEdit`, `formationDrag`, and `formationPolylineDraft`.
4. Committed and candidate movement routes live in `units[].route` and `routeDraft`.
5. Global scheduling state is `globalMoveWorker`, `globalMoveTaskId`, `globalMovePending`, and `globalMoveSchedule`.
6. `requestGlobalMoveSchedule()` starts a Worker, snapshots movement state, and accepts a response only when task/generation IDs still match and the snapshot is unchanged.
7. `ResizeObserver` watches `canvas.parentElement`; window resize and UI-mode changes also call `resize()`.

This means layout, coordinate transforms, transient pointer state, route state, and asynchronous reservation state are coupled.

## Confirmed source findings

### A. Resize transforms only a subset of coordinate-bearing state

At revision `fcbacc0`, `resize()` scales:

- Unit positions and formation slots/lines.
- Committed route pivots and route points.
- Unit targets.
- `routeDraft.route.pivot` and its route points.
- `routeEdit.draftPoints`.

It does not scale these coordinate-bearing transient fields:

- `drag.pivot`, `drag.points`, and `drag.anchor`.
- `routePolylineDraft.pivot`, `routePolylineDraft.points`, and its local anchor.
- `formationDrag` geometry (including saved line sets, original lines, and resize box).
- `formationPolylineDraft.points`.
- `routeEdit.originalPoint`.
- The `anchor` vector on committed routes and route drafts.

The exact semantic treatment of anchor vectors must be verified before changing them: they are local offsets used in angle calculation, not screen-space points in every operation. Do not blindly multiply every property named anchor by the same scale.

**Impact:** if a real Canvas size change occurs during an active pointer gesture, the next pointer event is mapped in the new logical coordinate system while the saved gesture state may remain in the old system. This can bend, jump, or mis-anchor a route/formation edit. This is a source-level correctness gap; a browser regression reproducing the user-visible corruption is still required before declaring its exact manifestation confirmed.

### B. Resize can invalidate and re-create a movement reservation

When dimensions or DPR change, `resize()`:

- Captures `globalMovePending.wasRunning` and its draft.
- Terminates the active movement Worker, increments `globalMoveTaskId`, and clears pending state.
- Scales persistent route/unit geometry.
- Starts a new reservation for the pending draft or committed routes.

The no-op guard prevents cancellation when dimensions and DPR are unchanged. It does not prevent repeated genuine layout changes from repeatedly invalidating reservations.

The Canvas parent is observed with `ResizeObserver`. The page uses a flex-column body, a flexible `main` with a minimum height, and wrapping header/footer controls. UI-mode changes also schedule `resize()`. This makes layout-driven dimension changes a plausible source of reservation churn.

**Not yet established:** the 145 movement Worker URL entries in the latest supplied browser report are not attributed to resize events. They may include initial reservation, automatic re-planning, retries, or test setup. A Worker lifecycle trace correlated with ResizeObserver dimensions is required.

### C. Movement Worker lifecycle has generation guards, but instrumentation is insufficient

`requestGlobalMoveSchedule()` cancels any existing pending Worker, increments `globalMoveTaskId`, builds a new input snapshot, and starts a new Worker. Message/error callbacks reject stale task IDs and compare the movement snapshot before accepting results.

The source does not currently provide a durable per-Worker trace containing creation reason, taskId, snapshot/revision, dimensions, postMessage, response/error, termination reason, and elapsed time. Aggregate Worker URL counts cannot identify why a Worker was created or cancelled.

### D. Automatic re-planning paths require explicit lifecycle tests

`updateGlobalMovementSchedule()` can request a new schedule when:
- a scheduled unit's routed state changes,
- a scheduled route unexpectedly disappears,
- at least one scheduled unit completes while other scheduled routes remain active.

These branches may be valid state transitions, but they need tests proving that each transition happens once and does not create repeated reservations. In particular, test a three-route schedule where one unit completes before the others and record the resulting route IDs and Worker count.

### E. No.387 test assertion is inconsistent with current Worker cleanup semantics

In the No.387 stale-response test, the latest Worker is sent a successful response before `latestTerminated` is captured. The production `onmessage` success path calls `cancelGlobalMoveWorker()` before applying the schedule result. Therefore, the latest Worker is expected to be terminated after its successful response has been handled.

The assertion `latestTerminated === false` is checking the wrong lifecycle moment. Preserve the strict product behavior; change the test to capture the latest Worker state before replying (not terminated), then after replying (terminated), while separately asserting that the result was accepted. The two stale Workers should remain terminated and their late responses must not replace the latest plan.

### F. Existing-route edit E2E does not prove that an existing route was grabbed

The integrated E2E checks the resulting draft/reservation state, but the evidence inspected does not establish that pointerdown entered `routeEdit` on the existing route. A nearby soldier drag could potentially create a new route draft and satisfy a weaker postcondition.

The browser test should assert:
- `routeEdit` becomes active immediately after pointerdown on the existing route.
- The selected unit and grabbed segment/point are the expected ones.
- Pointerup changes the intended route geometry.
- No new route origin/anchor is created.
- The original committed route remains unchanged until candidate confirmation succeeds.

### G. Resize regression currently needs a real layout-change fixture

The inspected No.387 fixture invokes a test hook that forces the Canvas bounding rectangle and calls `resize()`. This tests the resize code path, but it is not equivalent to a real browser layout change caused by viewport size, wrapping controls, or UI-mode changes.

Add a real-browser test that changes viewport/layout dimensions while a pointer is held and checks both the Canvas logical size and the in-progress gesture. Keep a separate deterministic unit-level transform test for each transient state.

## Evidence and confidence

| Finding | Status | Evidence / next proof |
|---|---|---|
| Resize omits transient gesture state | Source-confirmed gap | Add pointer-held real-layout browser reproduction |
| Resize cancels and re-plans pending Worker | Source-confirmed behavior | Correlate with Worker event trace |
| 145 Worker URL entries caused by resize | Unproven hypothesis | Per-Worker reason/timestamp + ResizeObserver trace |
| No.387 latest Worker termination expectation | Test assertion mismatch | Capture state before and after successful reply |
| Existing-route edit actually enters routeEdit | Not proven by current postcondition | Assert routeEdit at pointerdown |
| Automatic re-plan repeats unexpectedly | Not proven | Three-route completion transition test |
| PR body commit SHA is stale | Confirmed metadata mismatch | Refresh PR body after fix series |

## Investigation plan before product fixes

1. Add test-only/diagnostic Worker lifecycle events with a reason and taskId; do not change scheduling behavior.
2. Record ResizeObserver callbacks with old/new Canvas dimensions, DPR, active gesture type, and pending Worker taskId.
3. Reproduce real layout resizing during each pointer interaction state.
4. Add transition tests for route completion/rout changes and verify no repeated re-plan.
5. Correct No.387's lifecycle observation point and strengthen existing-route edit assertions.
6. Compare three design options:
   - defer Canvas resize until pointer gestures finish;
   - transform every active gesture state consistently;
   - decouple logical world coordinates from Canvas pixel dimensions.
7. Select the smallest coherent architecture fix based on the reproduction results; patch related product/test changes together.
8. Run the complete formation-layout, route-polyline, No.355, and integrated Chromium suites on one consolidated commit.

## Guardrails

- Do not weaken product assertions or increase timeouts to hide unstable behavior.
- Do not treat Worker URL count as a root cause by itself.
- Do not patch individual failing assertions until the lifecycle contract is understood.
- Keep PR #2 Draft/Open/unmerged until the agreed completion gate is met.
