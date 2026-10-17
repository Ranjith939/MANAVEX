"""Sumant's hoodie print → build/print.png (the texture hoodie.py maps on).

    .venv/Scripts/python tools/hoodie-model/print.py

One 1024² atlas, drawn as SVG on a 2048 grid and rendered by Chromium:
  x 0–1755     the front panel (0.54 × 0.63 m): charcoal fabric, the chest print
               (a green line-art hooded figure at a glowing laptop, framed by faint
               code), the neck opening, the kangaroo-pocket seams and the ribbed hem
  x 1792–2048  a strip of fabric with "ROOT PRIVILEGES" running down it (sleeve decal)
Image top = the panel's top (hoodie.py maps V = 1 there).
"""
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent / "build" / "print.png"
G = "#4dff88"
FAB = "#2c2e31"

# Faint code columns either side of the figure (decorative, generic).
CODE = ["def check(host):", "  status = probe(host)", "  if status.ok:", "    log('online')", "for node in cluster:",
        "  verify(node.cert)", "0x4f 0x2a 0x91 0x0c", "session.open(port=443)", "keys = vault.read()", "ok: 200 / 200",
        "sync --all --dry-run", "fw.rules.apply()", "0x7e 0x13 0xa4 0x5b", "uptime 42d 06:13", "backup: complete",
        "access: granted", "> whoami", "while True:", "  watch(logs)", "ping -c 1 gateway", "integrity ✓", "tls 1.3 ✓"]


def svg():
    p = [f'<rect width="2048" height="2048" fill="{FAB}"/>',
         '<rect width="2048" height="2048" filter="url(#weave)" opacity="0.35" style="mix-blend-mode:overlay"/>']
    # Neck opening and shoulder seams.
    p.append('<ellipse cx="877" cy="-30" rx="280" ry="150" fill="#141517"/>')
    p.append('<path d="M600 40 Q300 110 60 150 M1154 40 Q1455 110 1695 150" stroke="#232528" stroke-width="7" fill="none"/>')
    # The chest print sits high, just under the neckline (seen from above at the desk).
    p.append('<g transform="translate(0 -150)">')
    # Code columns (masked behind the figure by its fill below).
    rows = []
    for i in range(24):
        y = 400 + i * 34
        for x, k in ((300, i), (1175, i + 7)):
            rows.append(f'<text x="{x}" y="{y}">{CODE[k % len(CODE)].replace("<", "&lt;").replace(">", "&gt;")}</text>')
    p.append(f'<g font-family="Consolas, monospace" font-size="21" fill="{G}" opacity="0.5">{"".join(rows)}</g>')
    # The figure: shoulders, hood with a dark face, then the laptop in front.
    fig = []
    fig.append('<path d="M430 1240 C470 1090 560 1000 650 960 L1104 960 C1194 1000 1284 1090 1324 1240 Z" fill="#26282b"/>')
    fig.append('<path d="M640 1080 C630 720 700 470 877 450 C1054 470 1124 720 1114 1080 Z" fill="#26282b"/>')
    fig.append('<path d="M725 1010 C722 770 785 610 877 600 C969 610 1032 770 1029 1010 Z" fill="#0b0c0d"/>')
    lines = ['<path d="M640 1080 C630 720 700 470 877 450 C1054 470 1124 720 1114 1080"/>',
             '<path d="M725 1010 C722 770 785 610 877 600 C969 610 1032 770 1029 1010"/>',
             '<path d="M640 960 C560 1000 470 1090 430 1240 M1114 960 C1194 1000 1284 1090 1324 1240"/>']
    for k in range(9):  # hatching on the hood and shoulders
        lines.append(f'<path d="M{690 + k * 8} {700 + k * 40} l{-30 - k * 4} {60}" opacity="0.55"/>')
        lines.append(f'<path d="M{1064 - k * 8} {700 + k * 40} l{30 + k * 4} {60}" opacity="0.55"/>')
    for k in range(7):
        lines.append(f'<path d="M{540 - k * 12} {1080 + k * 22} l70 -30 M{1214 + k * 12} {1080 + k * 22} l-70 -30" opacity="0.5"/>')
    fig.append(f'<g fill="none" stroke="{G}" stroke-width="5" stroke-linecap="round">{"".join(lines)}</g>')
    # Laptop: lid with code, base.
    lap = ['<rect x="650" y="940" width="454" height="280" rx="10" fill="#0a1a0f"/>',
           f'<rect x="650" y="940" width="454" height="280" rx="10" fill="none" stroke="{G}" stroke-width="7"/>',
           f'<path d="M610 1250 L1144 1250 L1104 1222 L650 1222 Z" fill="#0a1a0f" stroke="{G}" stroke-width="5"/>']
    for i, w in enumerate((260, 320, 200, 360, 240, 300, 180)):
        lap.append(f'<rect x="{690 + (i % 2) * 24}" y="{975 + i * 32}" width="{w}" height="9" rx="4" fill="{G}" opacity="0.75"/>')
    p.append('<g filter="url(#glow)">' + "".join(fig + lap) + "</g>")
    p.append("".join(fig + lap))
    p.append(f'<text x="877" y="1310" text-anchor="middle" font-family="Consolas, monospace" font-size="24" fill="{G}" opacity="0.6">$ uptime --secure</text>')
    p.append("</g>")
    # Kangaroo pocket seams with stitching, and the ribbed hem.
    p.append('<path d="M430 1830 L540 1470 L1214 1470 L1324 1830" stroke="#1f2124" stroke-width="9" fill="none"/>')
    p.append('<path d="M448 1830 L556 1488 L1198 1488 L1306 1830" stroke="#3a3d41" stroke-width="3" stroke-dasharray="10 9" fill="none"/>')
    p.append('<rect y="1860" width="1755" height="188" fill="#262729"/>')
    p.append('<g stroke="#1d1e20" stroke-width="5">' + "".join(f'<path d="M{x} 1866V2048"/>' for x in range(8, 1755, 16)) + "</g>")
    # Sleeve strip: the text runs top to bottom.
    p.append(f'<g transform="translate(1920 120) rotate(90)"><text x="0" y="0" dominant-baseline="central" font-family="Consolas, monospace" font-weight="700" '
             f'font-size="128" fill="{G}" textLength="1800" lengthAdjust="spacingAndGlyphs">ROOT PRIVILEGES</text></g>')
    return "\n".join(p)


DEFS = """<filter id="weave" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5"/><feColorMatrix type="saturate" values="0"/></filter>
<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>"""


def main():
    html = (f'<!doctype html><html><body style="margin:0;background:#000">'
            f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 2048 2048"><defs>{DEFS}</defs>{svg()}</svg></body></html>')
    OUT.parent.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        page = b.new_page(viewport={"width": 1024, "height": 1024})
        page.set_content(html)
        page.locator("body > svg").screenshot(path=str(OUT))
        b.close()
    print("wrote", OUT)


if __name__ == "__main__":
    main()
