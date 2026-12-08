from pathlib import Path
import json
from playwright.sync_api import sync_playwright

HTML = Path(__file__).with_name("no299-pointer-chromium-harness.html").read_text(encoding="utf-8")

def fresh_page(browser):
    page = browser.new_page(viewport={"width": 1200, "height": 800})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_content(HTML)
    return page, errors

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=["--no-sandbox"])
    results, errors = [], []
    for distance in [0.5, 0.6, 6, 7, 7.1, 8, 15]:
        page, page_errors = fresh_page(browser)
        box = page.locator("#battle").bounding_box()
        x, y = box["x"] + 100, box["y"] + 100
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + distance, y, steps=1)
        page.mouse.up()
        state = page.evaluate("window.testState()")
        results.append({
            "distance": distance,
            "routeDraft": bool(state["routeDraft"]),
            "pointCount": len(state["routeDraft"]["route"]["points"]) if state["routeDraft"] else 0,
            "playInputActions": state["playInputActions"],
        })
        errors.extend(page_errors)
        page.close()

    for up_delta in [5, 8]:
        page, page_errors = fresh_page(browser)
        box = page.locator("#battle").bounding_box()
        x, y = box["x"] + 100, box["y"] + 100
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 8, y, steps=1)
        page.evaluate("""delta => {
            const canvas = document.querySelector('#battle');
            const rect = canvas.getBoundingClientRect();
            canvas.dispatchEvent(new PointerEvent('pointerup', {
                bubbles: true, pointerId: 1, pointerType: 'mouse',
                clientX: rect.left + 108 + delta, clientY: rect.top + 100,
                button: 0, buttons: 0
            }));
        }""", up_delta)
        state = page.evaluate("window.testState()")
        results.append({
            "pointermoveAt": 8, "pointerupDelta": up_delta,
            "routePointCount": len(state["routeDraft"]["route"]["points"]) if state["routeDraft"] else 0,
        })
        errors.extend(page_errors)
        page.close()

    page, page_errors = fresh_page(browser)
    box = page.locator("#battle").bounding_box()
    x, y = box["x"] + 100, box["y"] + 100
    page.mouse.move(x, y)
    page.mouse.down()
    page.evaluate("""() => {
        const canvas = document.querySelector('#battle');
        const rect = canvas.getBoundingClientRect();
        canvas.dispatchEvent(new PointerEvent('pointerup', {
            bubbles: true, pointerId: 1, pointerType: 'mouse',
            clientX: rect.left + 108, clientY: rect.top + 100,
            button: 0, buttons: 0
        }));
    }""")
    state = page.evaluate("window.testState()")
    results.append({"case": "pointerup-only 8px", "routeDraft": bool(state["routeDraft"])})
    errors.extend(page_errors)
    page.close()

    page, page_errors = fresh_page(browser)
    page.evaluate("window.setRouteEdit()")
    box = page.locator("#battle").bounding_box()
    page.evaluate("""() => {
        const canvas = document.querySelector('#battle');
        const rect = canvas.getBoundingClientRect();
        canvas.dispatchEvent(new PointerEvent('pointerup', {
            bubbles: true, pointerId: 1, pointerType: 'mouse',
            clientX: rect.left + 233, clientY: rect.top + 144,
            button: 0, buttons: 0
        }));
    }""")
    state = page.evaluate("window.testState()")
    results.append({
        "case": "route-edit pointerup-only",
        "routeDraft": bool(state["routeDraft"]),
        "point": state["routeDraft"]["route"]["points"][0] if state["routeDraft"] else None,
    })
    errors.extend(page_errors)
    page.close()

    page, page_errors = fresh_page(browser)
    box = page.locator("#battle").bounding_box()
    x, y = box["x"] + 100, box["y"] + 100
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 20, y, steps=1)
    page.dispatch_event("#battle", "pointercancel")
    state = page.evaluate("window.testState()")
    results.append({"case": "pointercancel", "dragCleared": state["drag"] is None, "routeDraft": state["routeDraft"]})
    errors.extend(page_errors)
    page.close()
    browser.close()

    print(json.dumps({"results": results, "pageErrors": errors}, ensure_ascii=False, indent=2))
    assert not errors, errors
    assert [x["routeDraft"] for x in results[:7]] == [False, False, False, False, True, True, True]
    assert results[-3]["routeDraft"] is True
    assert results[-2]["routeDraft"] is True
    assert results[-1]["dragCleared"] is True
