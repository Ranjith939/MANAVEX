"""Save what the site draws on every screen, for the Blender stills.

    python tools/studio-model/capture_screens.py [site_url]

Opens the running site (default http://127.0.0.1:8000/) with ?debug, and
writes each screen's and photo frame's texture to
tools/studio-model/build/screens/<mesh name>.png. blender/studio.py --stills
puts them on the screens; without them the screens render as plain glow.
"""
import base64
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

SITE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000/"
OUT = Path(__file__).parent / "build" / "screens"
OUT.mkdir(parents=True, exist_ok=True)

GRAB = """() => {
  const out = {};
  window.__studio.scene.traverse((o) => {
    const img = o.isMesh && o.material.map?.image;
    if (!img || !/screen|frame/.test(o.name)) return;
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    out[o.name] = c.toDataURL('image/png').split(',')[1];
  });
  return out;
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.goto(SITE.rstrip("/") + "/?debug")
    page.wait_for_selector("html.ready", timeout=90000)
    page.wait_for_timeout(3000)  # photos load, screens draw a few frames
    shots = page.evaluate(GRAB)
    browser.close()

for name, data in shots.items():
    (OUT / f"{name}.png").write_bytes(base64.b64decode(data))
print(f"{len(shots)} screens -> {OUT}")
