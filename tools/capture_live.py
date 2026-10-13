"""Grab the wall-monitor still for every live tour (PROJECTS[*]["tour"]["live"]).

    python tools/capture_live.py [--at 0.15]

A 3D monitor can't show an iframe, so the wall shows one still per live site:
its ?embed page (only its story, no text) scrolled --at of the way through,
saved to studio/static/<tour.screen>. Re-run whenever one of the sites changes.
"""
import os
import sys
from pathlib import Path

import django
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "manavex.settings")
django.setup()
from studio import content  # noqa: E402

AT = float(sys.argv[sys.argv.index("--at") + 1]) if "--at" in sys.argv else 0.15

with sync_playwright() as pw:
    # The stories are WebGL; without a real GPU they fall back to flat pages.
    browser = pw.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    for p in content.PROJECTS:
        tour = p.get("tour", {})
        if "live" not in tour:
            continue
        page.goto(tour["live"], wait_until="networkidle", timeout=120000)
        page.wait_for_timeout(4000)
        page.evaluate(f"postMessage({{manavex: {AT}}}, '*')")  # what MANAVEX sends while you scroll
        page.wait_for_timeout(4000)
        out = ROOT / "studio/static" / tour["screen"]
        out.parent.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(out), type="jpeg", quality=80)
        print(out.relative_to(ROOT))
    browser.close()
