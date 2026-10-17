"""The project wall's printed design → studio/static/studio/img/wall-art.webp.

    .venv/Scripts/python tools/studio-model/wall_art.py

The design is Downloads/wall/4.png fitted to this wall (15 × 4.2 m): dark steel
panels with joints, a warm cove glow along the top, bottom and right edge, the
blue halo behind the logo (the site's wordmark, which Blender builds in 3D),
six service plaques (icon + two lines), and
circuit runs — one converging on the logo from the left, one fanning from the
logo into each monitor row. Positions come from wall_layout.json, which the
model (studioModel.js: monitor grid) and Blender (studio.py: logo letters) read
too. Drawn as SVG in centimetres (x from the wall's left edge, y down from the
ceiling), rendered by Chromium (fonts, glows, noise) and saved as WebP by
sharp. The site shows it unlit, so its colours are final.
"""
import base64
import json
import re
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / "studio/static/studio/img/wall-art.webp"
L = json.loads((HERE / "wall_layout.json").read_text())
W, H = 1500, 420          # wall, cm
PX = 6144                 # texture width; height follows
HPX = round(PX * H / W)

X = lambda m: (m + 7.5) * 100     # wall metres → SVG cm
Y = lambda m: (4.2 - m) * 100
BLUE, GOLD, CREAM = "#3aa6ff", "#e8a24a", "#f2e3c6"


def font(name):
    return base64.b64encode((HERE / "fonts" / f"Montserrat-{name}.ttf").read_bytes()).decode()


# --------------------------------------------------------------------- icons
# Original line icons in a 100 × 100 box, stroked in the plaques' cream.
ICONS = {
    "fullstack": '<rect x="8" y="14" width="84" height="56" rx="4"/><path d="M50 70V82M34 84H66"/>'
                 '<path d="M36 30 26 42 36 54M64 30 74 42 64 54M55 28 45 56"/>',
    "cloud": '<path d="M28 50C14 50 12 31 26 29 28 15 48 11 56 23 64 15 80 21 78 35 90 37 90 50 78 50Z"/>'
             '<path d="M38 50V62H28M50 50V72M62 50V62H72"/><circle cx="24" cy="62" r="4"/><circle cx="50" cy="77" r="4"/><circle cx="76" cy="62" r="4"/>',
    "cube": '<path d="M50 8 88 28V72L50 92 12 72V28Z"/><path d="M12 28 50 48 88 28M50 48V92"/>'
            '<path d="M50 30 66 39V57L50 66 34 57V39Z" stroke-width="2.5"/><path d="M34 39 50 48 66 39M50 48V66" stroke-width="2.5"/>',
    "iot": '<path d="M40 30C33 30 32 20 39 19 41 12 51 10 55 17 60 13 68 18 66 25 72 26 71 30 66 30Z"/>'
           '<path d="M50 30V48M20 60V48H80V60M50 48V70"/><rect x="10" y="60" width="20" height="18" rx="2"/>'
           '<rect x="70" y="60" width="20" height="18" rx="2"/><rect x="41" y="70" width="18" height="18" rx="2"/>',
    "neural": "".join(f'<path d="M{a[0]} {a[1]}L{b[0]} {b[1]}" stroke-width="2"/>'
                      for la, lb in (([(16, 25), (16, 50), (16, 75)], [(50, 16), (50, 39), (50, 61), (50, 84)]),
                                     ([(50, 16), (50, 39), (50, 61), (50, 84)], [(84, 35), (84, 65)]))
                      for a in la for b in lb)
              + "".join(f'<circle cx="{x}" cy="{y}" r="6" fill="#1c2128"/>' for x, y in
                        [(16, 25), (16, 50), (16, 75), (50, 16), (50, 39), (50, 61), (50, 84), (84, 35), (84, 65)]),
    "robot": '<rect x="24" y="28" width="52" height="40" rx="10"/><circle cx="40" cy="46" r="6"/><circle cx="60" cy="46" r="6"/>'
             '<path d="M42 58H58M50 28V18"/><circle cx="50" cy="13" r="4"/><path d="M24 40H16V56H24M76 40H84V56H76"/>'
             '<path d="M40 68V76H60V68M30 84H70"/>',
}


# ------------------------------------------------------------------ circuits
def polyline(points):
    return "M" + " L".join(f"{X(x):.1f} {Y(y):.1f}" for x, y in points)


def right_fan():
    """Logo → monitor rows: a 12-line bundle runs right past the third label
    column, then fans with 45° bends, four lines into each row's frame. Within a
    group the outermost line bends first, so no two lines ever cross."""
    rows = [y for _, y in L["monitors"][::2]]  # row centres, top → bottom
    fx0 = min(x for x, _ in L["monitors"]) - L["monitor"]["frame"][0] / 2
    bundle = [2.38 - i * 0.042 for i in range(12)]
    targets = [r + d for r in rows for d in (0.27, 0.09, -0.09, -0.27)]
    lines = []
    for i, (yb, yt) in enumerate(zip(bundle, targets)):
        group, k = divmod(i, 4)
        order = k if group == 0 else 3 - k if group == 2 else (0 if k in (0, 3) else 1)
        xb = (2.45 if group != 1 else 3.0) + order * 0.06
        dy = yt - yb
        pts = [(0.55, yb), (xb, yb), (xb + abs(dy), yt), (fx0 - 0.06, yt)]
        lines.append((pts, GOLD if i in (2, 6, 9) else BLUE))
    return lines


def left_fan():
    """Wall edge → the logo's left end: eleven lines converge with 45° bends
    into a bundle (outermost bends first) and stop short of the letters."""
    starts = [2.92 - i * 0.12 for i in range(11)]
    bundle = [2.32 - i * 0.034 for i in range(11)]
    end = L["logo"]["center"][0] - L["logo"]["width"] / 2 - 0.27
    lines = []
    for i, (ys, yb) in enumerate(zip(starts, bundle)):
        k = min(i, 10 - i)
        xa = -7.0 + k * 0.05
        lines.append(([(-7.38, ys), (xa, ys), (xa + abs(ys - yb), yb), (end, yb)], GOLD if i == 7 else BLUE))
    return lines


def grid_links():
    """Short links across the gap between the two monitor columns, and stubs
    out to the right of the right column, ending in nodes."""
    (fw, fh) = L["monitor"]["frame"]
    cols = sorted({x for x, _ in L["monitors"]})
    rows = sorted({y for _, y in L["monitors"]}, reverse=True)
    gap0, gap1 = cols[0] + fw / 2, cols[1] - fw / 2
    right = cols[1] + fw / 2
    out = []
    for r in rows:
        out += [([(gap0, r + d), (gap1, r + d)], BLUE) for d in (0.18, 0, -0.18)]
        out += [([(right, r + d), (right + 0.2, r + d)], BLUE) for d in (0.12, -0.12)]
    return out, [(right + 0.22, r + d) for r in rows for d in (0.12, -0.12)]


def svg():
    logo = L["logo"]
    j = L["panelJoints"]
    (fw, fh) = L["monitor"]["frame"]
    parts = []
    # Steel: base, panel tones, mottling and brushing, joints.
    parts.append(f'<rect width="{W}" height="{H}" fill="#1e232a"/>')
    cols = [-7.5, *j["x"], 7.5]
    tones = [0.03, -0.02, 0.015, -0.01]
    for i in range(len(cols) - 1):
        x0, x1 = X(cols[i]), X(cols[i + 1])
        if i < len(cols) - 2:  # left part: two rows, split at the horizontal joint
            parts.append(f'<rect x="{x0}" y="0" width="{x1 - x0}" height="{Y(j["y"])}" fill="#fff" opacity="{max(tones[i], 0)}"/>')
            parts.append(f'<rect x="{x0}" y="{Y(j["y"])}" width="{x1 - x0}" height="{H - Y(j["y"])}" fill="#000" opacity="{max(-tones[i], 0) + 0.03}"/>')
        else:
            parts.append(f'<rect x="{x0}" y="0" width="{x1 - x0}" height="{H}" fill="#000" opacity="0.06"/>')
    parts.append(f'<rect width="{W}" height="{H}" filter="url(#mottle)" opacity="0.5" style="mix-blend-mode:overlay"/>')
    parts.append(f'<rect width="{W}" height="{H}" filter="url(#brush)" opacity="0.18" style="mix-blend-mode:overlay"/>')
    joint = lambda d: f'<path d="{d}" stroke="#0a0c0f" stroke-width="1"/><path d="{d}" stroke="#4a525d" stroke-width="0.35" transform="translate(0.7 0.7)" opacity="0.6"/>'
    for x in j["x"]:
        parts.append(joint(f"M{X(x)} 0V{H}"))
    parts.append(joint(f"M0 {Y(j['y'])}H{X(j['x'][-1])}"))

    # Recess shadows round the monitor frames (the frames themselves are geometry).
    for x, y in L["monitors"]:
        parts.append(f'<rect x="{X(x - fw / 2) - 2}" y="{Y(y + fh / 2) - 1}" width="{fw * 100 + 4}" height="{fh * 100 + 5}" fill="#000" opacity="0.55" filter="url(#soft)"/>')

    # Circuits: a blurred copy for the glow, then the line; nodes at the ends.
    lines = right_fan() + left_fan()
    links, link_nodes = grid_links()
    lines += links
    glow = "".join(f'<path d="{polyline(p)}" stroke="{c}"/>' for p, c in lines)
    parts.append(f'<g fill="none" stroke-width="2.6" stroke-linejoin="round" opacity="0.55" filter="url(#glow)">{glow}</g>')
    parts.append(f'<g fill="none" stroke-width="0.8" stroke-linejoin="round" stroke-linecap="round">{glow}</g>')
    nodes = [(p[-1], c) for p, c in right_fan()] + [(p[-1], c) for p, c in left_fan()] + [(n, BLUE) for n in link_nodes]
    parts.append("".join(f'<circle cx="{X(x):.1f}" cy="{Y(y):.1f}" r="2.1" fill="{c}" filter="url(#glow)" opacity="0.8"/>'
                         f'<circle cx="{X(x):.1f}" cy="{Y(y):.1f}" r="1.2" fill="#eaf6ff"/>' for (x, y), c in nodes))
    # Start pads on the left edge, two chips on the left run, a few branch stubs on the right one.
    parts.append("".join(f'<rect x="{X(-7.4)}" y="{Y(y) - 1.2}" width="2.4" height="2.4" fill="{BLUE}" opacity="0.85"/>' for (pts, _) in left_fan() for _, y in pts[:1]))
    for cy in (2.56, 1.96):
        parts.append(f'<g stroke="{BLUE}" fill="#141920" stroke-width="0.6"><rect x="{X(-7.12)}" y="{Y(cy) - 3}" width="14" height="6" rx="0.8"/>'
                     + "".join(f'<path d="M{X(-7.12) + 2 + i * 2.5} {Y(cy) - 3}v-1.6M{X(-7.12) + 2 + i * 2.5} {Y(cy) + 3}v1.6"/>' for i in range(5)) + "</g>")
    for bx, by, dy in ((1.15, 2.38, 0.18), (1.55, 1.92, -0.2), (1.9, 2.38, 0.12), (2.2, 1.92, -0.14)):
        parts.append(f'<path d="M{X(bx)} {Y(by)}V{Y(by + dy)}" stroke="{BLUE}" stroke-width="0.8"/><circle cx="{X(bx)}" cy="{Y(by + dy)}" r="1.3" fill="#eaf6ff"/>')
    # Binary glyphs beside the fan, as in the design.
    for gx, gy in ((3.0, 3.66), (3.0, 0.62)):
        rows = ("0110 1001 01", "1011 0010 11", "0100 1101 00")
        parts.append(f'<g font-family="Consolas, monospace" font-size="3.4" fill="{BLUE}" opacity="0.8">'
                     + "".join(f'<text x="{X(gx)}" y="{Y(gy) + i * 4.2}">{r}</text>' for i, r in enumerate(rows)) + "</g>")

    # Cove light: warm glow down from the top, up from the floor, in from the right edge.
    parts.append(f'<rect width="{W}" height="90" fill="url(#coveTop)"/>')
    parts.append(f'<rect y="{H - 60}" width="{W}" height="60" fill="url(#coveBottom)"/>')
    parts.append(f'<rect x="{W - 55}" width="55" height="{H}" fill="url(#coveRight)"/>')

    # Logo halo: the wordmark's own shapes (the site's logo), blurred blue behind
    # the dimensional letters Blender builds from the same file.
    wm = re.sub(r"\{#.*?#\}", "", (ROOT / logo["source"]).read_text(encoding="utf-8"), flags=re.S)
    vb = re.search(r'viewBox="([^"]+)"', wm).group(1)
    vw, vh = map(float, vb.split()[2:])
    shapes = "".join(body for _, body in re.findall(r'<g fill="([^"]+)">(.*?)</g>', wm, flags=re.S))
    w = logo["width"] * 100
    h = w * vh / vw
    x0, y0 = X(logo["center"][0]) - w / 2, Y(logo["center"][1]) - h / 2
    for flt, op in (("haloWide", 0.5), ("haloTight", 0.75)):
        parts.append(f'<g filter="url(#{flt})" opacity="{op}"><svg x="{x0:.1f}" y="{y0:.1f}" width="{w:.1f}" height="{h:.1f}" '
                     f'viewBox="{vb}"><g fill="#2f8fff">{shapes}</g></svg></g>')

    # Service plaques: icon (42 cm), then two lines; cream with a warm glow.
    for s in L["services"]:
        x, y = X(s["at"][0]), Y(s["at"][1])
        icon = f'<g transform="translate({x - 21} {y - 21}) scale(0.42)" fill="none" stroke="{CREAM}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">{ICONS[s["icon"]]}</g>'
        fs = 15 / 0.7
        text = "".join(f'<text x="{x + 36}" y="{y + (k - 0.5) * fs * 1.22}" dominant-baseline="central">{line.replace("&", "&amp;")}</text>'
                       for k, line in enumerate(s["lines"]))
        parts.append(f'<g filter="url(#warm)" opacity="0.7">{icon}</g>{icon}')
        parts.append(f'<g font-family="MXSemi" font-size="{fs:.2f}" fill="{CREAM}" letter-spacing="0.6">'
                     f'<g filter="url(#warm)" opacity="0.6">{text}</g>{text}</g>')
    return "\n".join(parts)


DEFS = """
<filter id="mottle" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.006 0.012" numOctaves="4" seed="11"/>
  <feColorMatrix type="saturate" values="0"/>
</filter>
<filter id="brush" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.0015 0.35" numOctaves="2" seed="3"/>
  <feColorMatrix type="saturate" values="0"/>
</filter>
<filter id="glow" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.4"/></filter>
<filter id="warm" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="1.6"/></filter>
<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="haloTight" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="haloWide" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="9"/></filter>
<linearGradient id="coveTop" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#ffb46a" stop-opacity="0.6"/><stop offset="0.06" stop-color="#ffa860" stop-opacity="0.22"/>
  <stop offset="0.5" stop-color="#ffa860" stop-opacity="0.05"/><stop offset="1" stop-color="#ffa860" stop-opacity="0"/></linearGradient>
<linearGradient id="coveBottom" x1="0" y1="1" x2="0" y2="0">
  <stop offset="0" stop-color="#ffb46a" stop-opacity="0.55"/><stop offset="0.15" stop-color="#ffa860" stop-opacity="0.14"/>
  <stop offset="1" stop-color="#ffa860" stop-opacity="0"/></linearGradient>
<linearGradient id="coveRight" x1="1" y1="0" x2="0" y2="0">
  <stop offset="0" stop-color="#ffb46a" stop-opacity="0.6"/><stop offset="0.12" stop-color="#ffa860" stop-opacity="0.16"/>
  <stop offset="1" stop-color="#ffa860" stop-opacity="0"/></linearGradient>
"""

PAGE = """<!doctype html><html><head><style>
@font-face {{ font-family: MXSemi; src: url(data:font/ttf;base64,{semi}); }}
html, body {{ margin: 0; background: #000; }}
svg {{ display: block; }}
</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="{px}" height="{hpx}" viewBox="0 0 {w} {h}" preserveAspectRatio="none">
<defs>{defs}</defs>{body}</svg>
<script>
  document.fonts.ready.then(() => {{ document.body.dataset.ready = '1'; }});
</script></body></html>"""


def main():
    html = PAGE.format(semi=font("SemiBold"), px=PX, hpx=HPX, w=W, h=H, defs=DEFS, body=svg())
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        png = Path(tmp) / "wall-art.png"
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": PX, "height": HPX})
        page.set_content(html)
        page.wait_for_selector("body[data-ready]")
        page.locator("body > svg").screenshot(path=str(png))
        browser.close()
        # WebP through sharp, from the three.js toolchain beside this script.
        subprocess.run(["node", "-e", f"require('sharp')(process.argv[1]).webp({{quality: 90}}).toFile(process.argv[2]).then(i => console.log('wrote wall-art.webp', i.width + 'x' + i.height, (i.size / 1024).toFixed(0) + ' KB'))",
                        str(png), str(OUT)], cwd=HERE, check=True)
        (HERE / "build").mkdir(exist_ok=True)
        (HERE / "build" / "wall-art.png").write_bytes(png.read_bytes())  # full-size preview, not shipped


if __name__ == "__main__":
    main()
