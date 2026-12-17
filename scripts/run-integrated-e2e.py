#!/usr/bin/env python3
"""LEGACY Python runner. Superseded by scripts/run-integrated-e2e.mjs.

Kept temporarily for historical comparison; do not use for the current workflow.

Requirements:
  python -m pip install playwright
  playwright install chromium

Run from the repository root:
  python scripts/run-integrated-e2e.py
  CHROMIUM_PATH=/usr/bin/chromium python scripts/run-integrated-e2e.py

The script serves the checked-out working tree over localhost so Worker URLs are
same-origin. It never modifies the game state on disk.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from functools import partial

try:
    from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeoutError
except ImportError:
    print("ERROR: Playwright is missing. Install with: python -m pip install playwright")
    raise SystemExit(2)

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "artifacts" / "browser-e2e"
ARTIFACTS.mkdir(parents=True, exist_ok=True)

def git_sha() -> str:
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "HEAD"], cwd=ROOT, text=True,
            stderr=subprocess.DEVNULL
        ).strip()
    except Exception:
        return "unknown-working-tree"

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

def check(condition: bool, name: str, detail: str = "") -> dict:
    return {"name": name, "status": "PASS" if condition else "FAIL", "detail": detail}

def main() -> int:
    results: list[dict] = []
    errors: list[str] = []
    worker_urls: list[str] = []
    requests_failed: list[str] = []
    sha = git_sha()

    handler = partial(QuietHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"

    try:
        with sync_playwright() as pw:
            executable = os.environ.get("CHROMIUM_PATH")
            if not executable:
                executable = shutil.which("chromium") or shutil.which("chromium-browser")
            launch_args = {"headless": True, "args": ["--no-sandbox"]}
            if executable:
                launch_args["executable_path"] = executable
            browser = pw.chromium.launch(**launch_args)
            try:
                page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
                page.on("pageerror", lambda exc: errors.append(f"pageerror: {exc}"))
                page.on("console", lambda msg: errors.append(f"console.error: {msg.text}") if msg.type == "error" else None)
                page.on("requestfailed", lambda req: requests_failed.append(f"{req.url}: {req.failure}"))
                page.on("worker", lambda worker: worker_urls.append(worker.url))

                response = page.goto(base + "/integrated-simulator.html", wait_until="load", timeout=30000)
                results.append(check(response is not None and response.status == 200,
                                     "integrated simulator HTTP load",
                                     f"status={response.status if response else 'no response'}"))
                results.append(check(page.title() != "" and page.locator("#field").count() == 1,
                                     "integrated HTML and Canvas are present",
                                     f"title={page.title()}"))
                canvas = page.locator("#field")
                box = canvas.bounding_box()
                results.append(check(bool(box) and box["width"] > 300 and box["height"] > 200,
                                     "Canvas has a usable rendered size",
                                     json.dumps(box, ensure_ascii=False)))

                # UI mode changes must not throw or detach the Canvas.
                initial_play_mode = page.locator("body").evaluate("(el) => el.classList.contains('play-mode')")
                page.locator("#uiModeToggle").click()
                dev_mode = page.locator("body").evaluate("(el) => el.classList.contains('dev-mode')")
                page.locator("#uiModeToggle").click()
                restored_play_mode = page.locator("body").evaluate("(el) => el.classList.contains('play-mode')")
                results.append(check(initial_play_mode and dev_mode and restored_play_mode and canvas.count() == 1,
                                     "play/developer UI mode round trip"))

                # Run the production HTML's embedded slot-targeted friendly-fire
                # regression. This exercises the real blocker and damage helpers.
                friendly_fire_slot_result = page.evaluate(
                    "() => window.__generalBattleTest.runFriendlyFireSlotTests()"
                )
                results.append(check(
                    friendly_fire_slot_result["passed"] == friendly_fire_slot_result["total"] == 12,
                    "Integrated friendly-fire slot regression",
                    json.dumps(friendly_fire_slot_result, ensure_ascii=False)
                ))
                breakthrough_corridor_result = page.evaluate(
                    "() => window.__generalBattleTest.runBreakthroughCorridorTests()"
                )
                results.append(check(
                    breakthrough_corridor_result["passed"] == breakthrough_corridor_result["total"] == 10,
                    "Integrated breakthrough corridor regression",
                    json.dumps(breakthrough_corridor_result, ensure_ascii=False)
                ))
                enemy_breach_result = page.evaluate(
                    "() => window.__generalBattleTest.runEnemyBreachTraversalTests()"
                )
                results.append(check(
                    enemy_breach_result["passed"] == enemy_breach_result["total"] == 5,
                    "Integrated enemy breach traversal regression",
                    json.dumps(enemy_breach_result, ensure_ascii=False)
                ))
                breach_update_loop_result = page.evaluate(
                    "() => window.__generalBattleTest.runEnemyBreachUpdateLoopTests()"
                )
                results.append(check(
                    breach_update_loop_result["passed"] == breach_update_loop_result["total"] == 4,
                    "Actual update(dt) enemy breach movement regression",
                    json.dumps(breach_update_loop_result, ensure_ascii=False)
                ))
                enemy_breach_ai_result = page.evaluate(
                    "() => window.__generalBattleTest.runEnemyBreachTests()"
                )
                results.append(check(
                    enemy_breach_ai_result["passed"] == enemy_breach_ai_result["total"] == 9,
                    "Integrated enemy breach AI regression",
                    json.dumps(enemy_breach_ai_result, ensure_ascii=False)
                ))
                battle_flow_result = page.evaluate(
                    "() => window.__generalBattleTest.runIntegratedBattleFlowTests()"
                )
                results.append(check(
                    battle_flow_result["passed"] == battle_flow_result["total"] == 6,
                    "Integrated contact-to-rout battle flow regression",
                    json.dumps(battle_flow_result, ensure_ascii=False)
                ))

                # Drag from A's section-0 front slot. Derive the point from
                # the current CSS Canvas dimensions because resize() maps units
                # to the rendered Canvas size.
                box = canvas.bounding_box()
                start = (box["x"] + 0.22 * box["width"] + 6, box["y"] + 0.34 * box["height"] - 32)
                end = (start[0] + 76, start[1] + 58)
                page.mouse.move(*start)
                page.mouse.down()
                page.mouse.move(*end, steps=10)
                page.mouse.up()
                try:
                    page.wait_for_function(
                        "() => !document.querySelector('#commitRoute').disabled",
                        timeout=5000
                    )
                    draft_ok = True
                except PlaywrightTimeoutError:
                    draft_ok = False
                results.append(check(draft_ok, "Canvas Pointer drag creates a confirmable route draft",
                                     page.locator("#status").inner_text()))

                movement_worker_seen = False
                if draft_ok:
                    page.locator("#commitRoute").click()
                    try:
                        page.wait_for_function(
                            "() => document.querySelector('#status').textContent.startsWith('移動予約：') || "
                            "document.querySelector('#status').textContent.includes('Workerエラー') || "
                            "document.querySelector('#status').textContent.includes('衝突あり')",
                            timeout=15000
                        )
                    except PlaywrightTimeoutError:
                        pass
                    movement_worker_seen = any("integrated-global-movement-worker.js" in u for u in worker_urls)
                    results.append(check(movement_worker_seen, "Global movement Worker was created",
                                         "; ".join(worker_urls)))
                    results.append(check(page.locator("#status").inner_text().startswith("移動予約："),
                                         "Global movement Worker returns a usable route reservation",
                                         page.locator("#status").inner_text()))

                    # Edit the middle of the accepted route, then commit the replacement.
                    before_route = page.evaluate(
                        "() => window.__generalBattleTest.getRoutes().find(r => r.id === 'A').route"
                    )
                    if before_route and before_route["points"]:
                        pivot = before_route["pivot"]
                        first_point = before_route["points"][0]
                        edit_x = box["x"] + pivot["x"] + (first_point["x"] - pivot["x"]) * 0.75
                        edit_y = box["y"] + pivot["y"] + (first_point["y"] - pivot["y"]) * 0.75
                        page.mouse.move(edit_x, edit_y)
                        page.mouse.down()
                        page.mouse.move(edit_x + 8, edit_y + 35, steps=6)
                        page.mouse.up()
                        try:
                            page.wait_for_function(
                                "() => !document.querySelector('#commitRoute').disabled",
                                timeout=5000
                            )
                            edit_draft = True
                        except PlaywrightTimeoutError:
                            edit_draft = False
                        results.append(check(edit_draft, "Existing route can be grabbed and edited",
                                             page.locator("#status").inner_text()))
                        if edit_draft:
                            page.locator("#commitRoute").click()
                            try:
                                page.wait_for_function(
                                    "() => document.querySelector('#status').textContent.startsWith('移動予約：')",
                                    timeout=15000
                                )
                                edit_committed = True
                            except PlaywrightTimeoutError:
                                edit_committed = False
                            after_route = page.evaluate(
                                "() => window.__generalBattleTest.getRoutes().find(r => r.id === 'A').route"
                            )
                            changed = bool(after_route and after_route["points"] != before_route["points"])
                            results.append(check(edit_committed and changed,
                                                 "Edited route is replaced after Worker reservation",
                                                 page.locator("#status").inner_text()))

                # Run a short live clock interval, then pause and reset.
                before = page.locator("#matchClock").inner_text()
                page.locator("#play").click()
                page.wait_for_timeout(1200)
                after = page.locator("#matchClock").inner_text()
                page.locator("#play").click()
                advanced = before != after
                results.append(check(advanced, "Fixed-tick match clock advances and can be paused",
                                     f"{before} -> {after}"))
                page.locator("#reset").click()

                # The state-contract Worker is exposed in developer mode.
                page.locator("#uiModeToggle").click()
                page.locator("#auditWorker").click()
                try:
                    page.wait_for_function(
                        "() => document.querySelector('#status').textContent.includes('状態契約チェックPASS') || "
                        "document.querySelector('#status').textContent.includes('状態契約チェックFAIL') || "
                        "document.querySelector('#status').textContent.includes('Workerエラー')",
                        timeout=15000
                    )
                except PlaywrightTimeoutError:
                    pass
                contract_worker_seen = any("integrated-simulator-worker.js" in u for u in worker_urls)
                results.append(check(contract_worker_seen, "State-contract Worker was created",
                                     "; ".join(worker_urls)))
                results.append(check(page.locator("#status").inner_text().startswith("状態契約チェックPASS"),
                                     "State-contract Worker validates the six-unit snapshot",
                                     page.locator("#status").inner_text()))
                page.locator("#uiModeToggle").click()

                # Ask the app to start its global reformation worker. A blocked
                # plan is still a valid worker lifecycle result; an uncaught error is not.
                page.locator("#reformPanelWrap").evaluate("(el) => el.open = true")
                page.locator("#reformStart").click()
                try:
                    page.wait_for_function(
                        "() => !document.querySelector('#reformStatus').textContent.includes('計画中')",
                        timeout=20000
                    )
                except PlaywrightTimeoutError:
                    pass
                reform_seen = any("integrated-global-reform-worker.js" in u for u in worker_urls)
                results.append(check(reform_seen, "Global reformation Worker was created",
                                     "; ".join(worker_urls)))
                results.append(check(not page.locator("#reformStatus").inner_text().endswith("計画中…"),
                                     "Global reformation Worker resolves or reports a terminal state",
                                     page.locator("#reformStatus").inner_text()))

                # Exercise the exact slot-HP harness pages on the same local origin.
                for path, expected, label in [
                    ("/no281-integrated-slot-hp-tests.html", "17/17 PASS", "No.281 slot HP browser harness"),
                    ("/no282-slot-hp-stress-tests.html", "4/4 PASS", "No.282 slot HP stress browser harness"),
                ]:
                    test_page = browser.new_page(viewport={"width": 1100, "height": 800})
                    test_page.on("pageerror", lambda exc: errors.append(f"{label}: {exc}"))
                    test_response = test_page.goto(base + path, wait_until="load", timeout=30000)
                    try:
                        test_page.wait_for_function(
                            "(expected) => document.querySelector('#summary').textContent.includes(expected)",
                            arg=expected, timeout=30000
                        )
                        summary = test_page.locator("#summary").inner_text()
                        ok = expected in summary
                    except PlaywrightTimeoutError:
                        summary = test_page.locator("#summary").inner_text()
                        ok = False
                    results.append(check(test_response is not None and test_response.status == 200 and ok,
                                         label, summary))
                    test_page.close()

                # Narrow viewport smoke check.
                page.set_viewport_size({"width": 800, "height": 600})
                page.wait_for_timeout(150)
                narrow = canvas.bounding_box()
                results.append(check(bool(narrow) and narrow["width"] > 200 and narrow["height"] > 150,
                                     "Narrow viewport Canvas resize", json.dumps(narrow)))

                results.append(check(not errors, "No uncaught browser or console errors",
                                     " | ".join(errors[:20])))
                results.append(check(not requests_failed, "No failed network/Worker requests",
                                     " | ".join(requests_failed[:20])))

                page.screenshot(path=str(ARTIFACTS / "integrated-simulator-final.png"), full_page=True)
            finally:
                browser.close()
    except Exception as exc:
        results.append(check(False, "Chromium E2E environment started", f"{type(exc).__name__}: {exc}"))

    server.shutdown()
    report = {
        "commit": sha,
        "base_url": base,
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "browser": "Chromium via Playwright",
        "passed": sum(r["status"] == "PASS" for r in results),
        "failed": sum(r["status"] == "FAIL" for r in results),
        "results": results,
        "page_errors": errors,
        "failed_requests": requests_failed,
        "worker_urls": worker_urls,
    }
    report_path = ARTIFACTS / "latest-report.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["failed"] == 0 else 1

if __name__ == "__main__":
    raise SystemExit(main())
