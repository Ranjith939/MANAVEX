"""Capture the cropdesk.in story for monitor 01's in-screen tour.

    python tools/capture_cropdesk.py [out_dir] [--every N]

cropdesk.in's story is a pinned WebGL scene driven by scroll, so it is captured
as viewport frames at fixed scroll positions (BEATS), with the site's own
headlines, paragraphs and navigation hidden. Bubbles, chips and the scene stay.
MANAVEX's short Why / How / What changed copy replaces the hidden text.

Writes story-NN.jpg (the tour strip) and screen.jpg (the monitor's texture: a
copy of the first beat, as the hero's scrolling headline band is always clipped). Re-run whenever cropdesk.in changes.
--every N captures every N px instead of BEATS, for choosing new beats.
"""
import shutil
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

SITE = "https://cropdesk.in"
args = [a for a in sys.argv[1:] if not a.startswith("--")]
OUT = Path(args[0] if args else "studio/static/studio/img/cropdesk")
EVERY = int(sys.argv[sys.argv.index("--every") + 1]) if "--every" in sys.argv else 0

# Scroll positions (px) of the story beats worth showing.
BEATS = [600, 3600, 4800, 7200, 9000, 9600]

HIDE = """
header, .s-skip, .s-cue, .s-hero__band, .s-hero__base, .s-chapter__inner
{ visibility: hidden !important; }
"""

OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    # The story is WebGL; without a real GPU it falls back to a flat page.
    browser = pw.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.goto(SITE, wait_until="networkidle", timeout=90000)
    page.wait_for_timeout(6000)
    page.add_style_tag(content=HIDE)

    story_end = page.evaluate("(() => { const r = document.querySelector('.s-story').getBoundingClientRect(); return r.bottom + scrollY - innerHeight; })()")
    print("story ends at", int(story_end))
    stops = list(range(0, int(story_end), EVERY)) if EVERY else BEATS
    y = 0
    for i, target in enumerate(stops):
        # Wheel, not scrollTo: the story animates from wheel-driven scroll.
        while y < target:
            step = min(120, target - y)
            page.mouse.wheel(0, step)
            y += step
            page.wait_for_timeout(30)
        page.wait_for_timeout(1500)
        page.screenshot(path=str(OUT / f"story-{i:02d}.jpg"), type="jpeg", quality=72)
        print(f"story-{i:02d}.jpg  @ {target}px")
    browser.close()
shutil.copy(OUT / "story-00.jpg", OUT / "screen.jpg")
