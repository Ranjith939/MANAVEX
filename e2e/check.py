"""Browser check for the studio page: screenshots + console errors + key flows.

    python e2e/check.py [base_url] [out_dir]

Desktop (3D): scrolls to each camera marker and screenshots it; then Explore
(a monitor clicked in the room, desk, artefacts, identity wall) and back to
the page.
Phone (3D): the story, a few stops, and a tap on a desk tablet opening its card.
Mobile (?no3d): screenshots the plain page.
Flows: AI guide answers a suggested question; inquiry form round-trips.
Exits non-zero if the page logs errors or a flow fails.
"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else "e2e/shots")
OUT.mkdir(parents=True, exist_ok=True)

STOPS = [
    # The hero marker sits where the loader's story ends; +450 (half the 900px
    # viewport) lands on the page top after the story, as a visitor sees it.
    ("hero", 450), ("wall", 0), ("near:0", 0), ("screen:0", 0), ("screen:0", 900),
    ("back:0", 0), ("near:1", 0), ("screen:3", 300), ("teamIntro", 0),
    ("screen:4", 300), ("screen:5", 300),
    ("desk:0", 0), ("desk:1", 0), ("desk:2", 0), ("desk:3", 0), ("desk:4", 0), ("board", 0),
    ("teamAll", 0), ("ai", 0), ("exit", 0),
]

failures = []


def scroll_to_marker(page, pose, offset):
    page.evaluate(
        """([pose, offset]) => {
            const el = document.querySelector(`.cam[data-cam="${pose}"]`);
            const y = el.getBoundingClientRect().top + scrollY - innerHeight / 2 + offset;
            document.documentElement.style.scrollBehavior = 'auto';
            scrollTo(0, y);
        }""",
        [pose, offset],
    )


with sync_playwright() as pw:
    # Hardware WebGL where available; SwiftShader is too slow for this scene.
    browser = pw.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])

    # ---------------------------------------------------------- desktop, 3D
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    # X4122 is the D3D shader compiler noting float precision in three.js's own shaders.
    # The live embeds (ATEON Labs, The Dot Project) only allow framing by the production
    # origin, so on localhost they are refused (frame-ancestors) and postMessage to them fails.
    LOCAL_ONLY = ("X4122", "frame-ancestors", "does not match the recipient window's origin")
    page.on("console", lambda m: m.type in ("error", "warning") and not any(t in m.text for t in LOCAL_ONLY) and errors.append(f"{m.type}: {m.text}"))
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.goto(BASE + ("&" if "?" in BASE else "?") + "debug")  # ?debug exposes the scene for the overview check
    try:
        page.wait_for_selector("html.ready", timeout=60000)
    except Exception:
        failures.append("3D studio never became ready")
    page.wait_for_timeout(2500)  # first frames compile shaders
    page.screenshot(path=str(OUT / "d_loader_done.png"))  # loader holding "Scroll down"
    if page.locator(".loader").is_visible():
        # Scroll through the wordless story over the loader, then past it into the studio.
        track = page.evaluate("document.querySelector('.story').offsetHeight")
        for i, s in enumerate((0.03, 0.2, 0.45, 0.7, 0.82, 0.9)):
            page.evaluate(f"scrollTo(0, {int(track * s)})")
            page.wait_for_timeout(700)
            page.screenshot(path=str(OUT / f"d_story_{i}.png"))
        page.evaluate(f"scrollTo(0, {track})")
        page.wait_for_timeout(800)
        if page.locator(".loader").is_visible():
            failures.append("loader still showing after the story")
    print("mode:", page.evaluate("document.documentElement.className"))
    for i, (pose, offset) in enumerate(STOPS):
        scroll_to_marker(page, pose, offset)
        page.wait_for_timeout(1800)
        page.screenshot(path=str(OUT / f"d{i:02d}_{pose.replace(':', '-')}{'_' + str(offset) if offset else ''}.png"))

    # Studio: Explore (explore.js). The camera flies for up to ~2.4 s.
    def studio_fail(msg):
        failures.append(f"studio: {msg}")
    y_before = page.evaluate("scrollY")
    page.evaluate("document.querySelector('.nav [data-studio]').click()")
    page.wait_for_timeout(2500)
    if not page.evaluate("document.documentElement.classList.contains('in-studio')"):
        studio_fail("Explore did not start")
    page.screenshot(path=str(OUT / "s00_overview.png"))
    # The overview shows the whole studio: every desk and monitor lands on screen, left of the object list.
    hidden = page.evaluate("""() => {
        const { scene, camera } = window.__studio || {};
        if (!scene) return ['(run with ?debug to check)'];
        const list = document.querySelector('.hotspots').getBoundingClientRect();
        const names = [0, 1, 2, 3, 4].map(k => 'desk_' + k).concat([0, 1, 2, 3, 4, 5].map(k => 'proj_screen_' + k));
        return names.filter(n => {
            const v = scene.getObjectByName(n).getWorldPosition(camera.position.clone()).project(camera);
            const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
            return !(v.z < 1 && x > 0 && x < list.left && y > 0 && y < innerHeight);
        });
    }""")
    if hidden:
        studio_fail(f"overview leaves out {hidden}")
    # Click monitor 03 where it is drawn (its list button's reticle shows where): the room picks it.
    page.focus('.hotspots [data-target="screen:2"]')
    page.wait_for_timeout(300)
    xy = page.evaluate("(() => { const r = document.querySelector('.reticle').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
    name = page.evaluate("document.querySelector('[data-target=\"screen:2\"]').lastChild.textContent")
    page.evaluate("document.activeElement.blur()")
    page.mouse.click(*xy)
    page.wait_for_timeout(2600)
    if page.text_content(".focus__title") != name:
        studio_fail(f"clicking monitor 03 opened {page.text_content('.focus__title')!r}")
    page.screenshot(path=str(OUT / "s01_monitor.png"))
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)
    for target in ("desk:2", "art:2", "art:3", "art:4", "identity"):
        page.click(f'.hotspots [data-target="{target}"]')
        page.wait_for_timeout(2600)
        page.screenshot(path=str(OUT / f"s02_{target.replace(':', '-')}.png"))
        if page.locator(".focus").is_hidden():
            studio_fail(f"{target} opened no panel")
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
    # Back to the page where it was.
    page.click(".modebar [data-studio-exit]")
    page.wait_for_timeout(1500)
    if page.evaluate("document.documentElement.classList.contains('in-studio')") or page.evaluate("scrollY") != y_before:
        studio_fail("Back to the page did not restore the page")

    # AI guide flow
    page.click(".device")
    page.click(".chat__suggest button >> nth=0")
    page.wait_for_selector(".chat__log .msg--ai >> nth=1", timeout=60000)
    # The reply bubble shows "Thinking…" until the answer replaces it.
    page.wait_for_function("() => { const m = document.querySelectorAll('.chat__log .msg--ai')[1]; return m && !/^Thinking/.test(m.innerText); }", timeout=60000)
    answer = page.inner_text(".chat__log .msg--ai >> nth=1")
    print("AI answer:", answer[:160])
    if "MANAVEX" not in answer and "team" not in answer.lower():
        failures.append(f"AI answer looks wrong: {answer[:120]}")
    page.screenshot(path=str(OUT / "d90_chat.png"))
    page.keyboard.press("Escape")
    if errors:
        failures.extend(errors)
    page.close()

    # ------------------------------------------------------------- mobile, 3D
    # A phone gets the studio too ('low' tier): the story, then the desks, where
    # tapping the tablet in view opens that member's card.
    m = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True)
    m_errors = []
    m.on("pageerror", lambda e: m_errors.append(str(e)))
    m.on("console", lambda msg: msg.type == "error" and not any(t in msg.text for t in LOCAL_ONLY) and m_errors.append(f"error: {msg.text}"))
    m.goto(BASE + ("&" if "?" in BASE else "?") + "debug")
    try:
        m.wait_for_selector("html.ready", timeout=90000)
    except Exception:
        failures.append("phone: 3D studio never became ready")
    print("phone mode:", m.evaluate("document.documentElement.className"), m.evaluate("document.documentElement.dataset.tier"))
    m.evaluate("document.querySelector('[data-consent=essential]')?.click()")
    m.evaluate("scrollTo(0, document.querySelector('.story').offsetHeight * 0.45)")
    m.wait_for_timeout(700)
    m.screenshot(path=str(OUT / "p_story.png"))
    for i, (pose, offset) in enumerate([("hero", 422), ("near:0", 0), ("teamIntro", 0), ("desk:1", 0), ("desk:2", 0), ("board", 0), ("exit", 0)]):
        scroll_to_marker(m, pose, offset)
        m.wait_for_timeout(1800)
        m.screenshot(path=str(OUT / f"p{i:02d}_{pose.replace(':', '-')}.png"))
    scroll_to_marker(m, "desk:1", 0)
    m.wait_for_timeout(2000)
    tablet = m.evaluate("""() => {
        const { scene, camera } = window.__studio;
        let t;
        scene.traverse((o) => { if (o.userData.member === 1 && o.userData.halo) t = o; });
        const v = t.getWorldPosition(camera.position.clone()).project(camera);
        return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
    }""")
    if not (40 < tablet[0] < 350 and 80 < tablet[1] < 800):
        failures.append(f"phone: desk:1's tablet is off screen at {tablet}")
    m.touchscreen.tap(*tablet)
    m.wait_for_timeout(1200)
    m.screenshot(path=str(OUT / "p90_card.png"))
    if not m.locator(".member.is-open").count():
        failures.append("phone: tapping the tablet opened no card")
    width = m.evaluate("document.documentElement.scrollWidth")
    if width > 390:
        failures.append(f"phone page scrolls sideways ({width}px)")
    failures.extend(f"phone: {e}" for e in m_errors)
    m.close()

    # ---------------------------------------------------------- mobile, plain
    m = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True)
    m_errors = []
    m.on("pageerror", lambda e: m_errors.append(str(e)))
    m.goto(BASE + ("&" if "?" in BASE else "?") + "no3d")
    print("mobile mode:", m.evaluate("document.documentElement.className") or "(plain)")
    if m.locator(".modes").is_visible() or m.locator(".studio-ui").is_visible():
        failures.append("mobile shows the 3D studio's controls")
    for i, sel in enumerate(["#enter", "#project-cropdesk", "#project-cropdesk .tour", "#project-aqua-nest .tour", "#project-sanketa", "#team", "#team-ranjith", "#ai", "#inquiry"]):
        m.locator(sel).first.scroll_into_view_if_needed()
        m.wait_for_timeout(400)
        m.screenshot(path=str(OUT / f"m{i:02d}.png"))
    width = m.evaluate("document.documentElement.scrollWidth")
    if width > 390:
        failures.append(f"mobile page scrolls sideways ({width}px)")

    # Inquiry round-trip (no JS needed).
    m.fill("#id_name", "Test Visitor")
    m.fill("#id_email", "visitor@example.com")
    m.fill("#id_message", "We want a dashboard for our sensors.")
    m.click(".inquiry button[type=submit]")
    m.wait_for_load_state()
    if "sent=1" not in m.url or not m.locator(".notice").is_visible():
        failures.append("inquiry did not confirm")
    m.screenshot(path=str(OUT / "m90_sent.png"))
    failures.extend(m_errors)
    browser.close()

print("\n".join(failures) if failures else "OK — no failures")
sys.exit(1 if failures else 0)
