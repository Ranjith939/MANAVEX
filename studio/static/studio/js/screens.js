// Animated monitor content, drawn with Canvas 2D.
// Used twice: as textures on the studio's 3D monitors, and inline as <canvas>
// previews when the page runs without WebGL. Everything here is illustrative
// interface motion — no figure on a screen is a claim about a project.
//
// makeScreen(visual, accent, width, height) -> { canvas, draw(seconds) }

const FONT = 'Sora, ui-sans-serif, system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
const BG = '#06080b';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
const rand = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ------------------------------------------------------------ shared chrome
function backdrop(c, W, H, accent) {
  c.fillStyle = BG;
  c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W * 0.7, H * 0.3, 0, W * 0.7, H * 0.3, W * 0.8);
  g.addColorStop(0, rgba(accent, 0.14));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,255,255,0.035)';
  c.lineWidth = 1;
  const step = W / 24;
  c.beginPath();
  for (let x = step; x < W; x += step) { c.moveTo(x, 0); c.lineTo(x, H); }
  for (let y = step; y < H; y += step) { c.moveTo(0, y); c.lineTo(W, y); }
  c.stroke();
}

function topbar(c, W, H, accent, title, right = '') {
  const s = H / 576;
  c.fillStyle = 'rgba(255,255,255,0.04)';
  c.fillRect(0, 0, W, 44 * s);
  c.fillStyle = accent;
  c.beginPath(); c.arc(22 * s, 22 * s, 5 * s, 0, TAU); c.fill();
  c.font = `500 ${15 * s}px ${MONO}`;
  c.fillStyle = '#e9e5dc';
  c.textBaseline = 'middle';
  c.fillText(title.toUpperCase(), 38 * s, 23 * s);
  if (right) {
    c.textAlign = 'right';
    c.fillStyle = 'rgba(233,229,220,0.55)';
    c.fillText(right, W - 18 * s, 23 * s);
    c.textAlign = 'left';
  }
}

function label(c, text, x, y, size, color = 'rgba(233,229,220,0.6)', font = MONO, weight = 500) {
  c.font = `${weight} ${size}px ${font}`;
  c.fillStyle = color;
  c.textBaseline = 'alphabetic';
  c.fillText(text, x, y);
}

// The largest font size, from `size` down, at which `text` fits in `maxW`.
function fit(c, text, size, maxW, font, weight) {
  c.font = `${weight} ${size}px ${font}`;
  while (c.measureText(text).width > maxW && size > 8) c.font = `${weight} ${(size -= 1)}px ${font}`;
  return size;
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

// Steps of a pipeline lighting up in turn — used by several workstation screens.
function pipeline(c, steps, x, y, w, h, accent, t, speed = 0.8) {
  const n = steps.length;
  const gap = w * 0.012;
  const bw = (w - gap * (n - 1)) / n;
  const active = Math.floor(t * speed) % (n + 1);
  steps.forEach((s, i) => {
    const bx = x + i * (bw + gap);
    const on = i < active;
    roundRect(c, bx, y, bw, h, h * 0.18);
    c.fillStyle = on ? rgba(accent, 0.22) : 'rgba(255,255,255,0.04)';
    c.fill();
    c.strokeStyle = on ? accent : 'rgba(255,255,255,0.12)';
    c.lineWidth = Math.max(1, h * 0.03);
    c.stroke();
    const fs = Math.min(h * 0.3, (bw / Math.max(6, s.length)) * 1.5);
    c.font = `500 ${fs}px ${MONO}`;
    c.fillStyle = on ? '#f3efe6' : 'rgba(233,229,220,0.45)';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(s.toUpperCase(), bx + bw / 2, y + h / 2);
    c.textAlign = 'left';
  });
}

function sparkline(c, x, y, w, h, color, t, seed, amp = 0.35, width = 2) {
  c.beginPath();
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    const v = 0.5 + amp * (Math.sin(u * 7 + t * 0.9 + seed) * 0.6 + Math.sin(u * 17 + t * 1.7 + seed * 3) * 0.25);
    const px = x + u * w;
    const py = y + h - v * h;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

// ---------------------------------------------------------- project screens
const PROJECT = {
  cropdesk(c, W, H, t, a) {
    backdrop(c, W, H, a);
    topbar(c, W, H, a, 'CropDesk · overview', 'LIVE');
    const s = H / 576;
    // Sidebar
    c.fillStyle = 'rgba(255,255,255,0.03)';
    c.fillRect(0, 44 * s, 150 * s, H);
    ['Dashboard', 'Reports', 'Devices', 'Alerts', 'ML insights'].forEach((n, i) => {
      if (i === 0) { c.fillStyle = rgba(a, 0.2); c.fillRect(10 * s, (64 + i * 40) * s, 130 * s, 30 * s); }
      label(c, n, 22 * s, (85 + i * 40) * s, 14 * s, i === 0 ? '#f3efe6' : 'rgba(233,229,220,0.5)', FONT);
    });
    // Risk gauges
    ['Pest risk', 'Irrigation', 'Pollution'].forEach((n, i) => {
      const cx = (250 + i * 150) * s, cy = 150 * s, r = 52 * s;
      const v = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.6 + i * 2));
      c.lineWidth = 9 * s; c.lineCap = 'round';
      c.strokeStyle = 'rgba(255,255,255,0.08)';
      c.beginPath(); c.arc(cx, cy, r, Math.PI * 0.8, Math.PI * 2.2); c.stroke();
      c.strokeStyle = i === 0 ? '#f2994a' : i === 1 ? '#56ccf2' : a;
      c.beginPath(); c.arc(cx, cy, r, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * v)); c.stroke();
      c.lineCap = 'butt';
      label(c, n.toUpperCase(), cx - 40 * s, cy + 78 * s, 12 * s);
    });
    // Trend card
    roundRect(c, 180 * s, 260 * s, W - 210 * s, 280 * s, 12 * s);
    c.fillStyle = 'rgba(255,255,255,0.03)'; c.fill();
    label(c, '48-HOUR TRENDS', 200 * s, 292 * s, 13 * s);
    sparkline(c, 200 * s, 310 * s, W - 250 * s, 200 * s, a, t, 1, 0.3, 3 * s);
    sparkline(c, 200 * s, 310 * s, W - 250 * s, 200 * s, '#56ccf2', t * 0.8, 4, 0.22, 2 * s);
    // Alert ticker
    const k = Math.floor(t / 3) % 3;
    roundRect(c, W - 330 * s, 70 * s, 300 * s, 40 * s, 8 * s);
    c.fillStyle = rgba('#f2994a', 0.12); c.fill();
    label(c, ['Threshold alert raised', 'Report generated', 'Device synced'][k], W - 315 * s, 96 * s, 14 * s, '#f3efe6', FONT);
  },

  housemax(c, W, H, t, a) {
    backdrop(c, W, H, a);
    topbar(c, W, H, a, 'HOUSEMAX · layout', 'AI DESIGN');
    const s = H / 576;
    const prompt = '"calm, modern, room to read"';
    const cyc = 12, u = (t % cyc) / cyc;
    const typed = prompt.slice(0, Math.floor(clamp(u / 0.3) * prompt.length));
    roundRect(c, 40 * s, 70 * s, W - 80 * s, 50 * s, 10 * s);
    c.fillStyle = 'rgba(255,255,255,0.05)'; c.fill();
    label(c, typed + (u < 0.3 && Math.floor(t * 3) % 2 ? '|' : ''), 60 * s, 102 * s, 18 * s, '#f3efe6', FONT);
    // Floor plan
    const rx = W * 0.2, ry = 150 * s, rw = W * 0.6, rh = H - 190 * s;
    c.strokeStyle = 'rgba(233,229,220,0.7)'; c.lineWidth = 4 * s;
    c.strokeRect(rx, ry, rw, rh);
    const m = ease(clamp((u - 0.35) / 0.4));
    const items = [
      // [w, h, fromX, fromY, toX, toY, colour]  (fractions of the room)
      [0.36, 0.2, 0.05, 0.05, 0.08, 0.72, a],
      [0.16, 0.16, 0.7, 0.75, 0.5, 0.45, '#c9b79c'],
      [0.12, 0.3, 0.45, 0.4, 0.84, 0.08, '#8d7b68'],
      [0.18, 0.18, 0.1, 0.6, 0.12, 0.12, '#6f8f7a'],
      [0.1, 0.1, 0.85, 0.85, 0.32, 0.18, '#d9cbb3'],
    ];
    items.forEach(([w, h, fx, fy, tx, ty, col]) => {
      const x = fx + (tx - fx) * m, y = fy + (ty - fy) * m;
      roundRect(c, rx + x * rw, ry + y * rh, w * rw, h * rh, 6 * s);
      c.fillStyle = rgba(col, 0.25 + 0.6 * m); c.fill();
      c.strokeStyle = col; c.lineWidth = 2 * s; c.stroke();
    });
    label(c, m < 1 ? 'INTERPRETING…' : 'FINAL DESIGN', rx, ry + rh + 26 * s, 14 * s, m < 1 ? 'rgba(233,229,220,0.6)' : a);
  },

  dot(c, W, H, t, a) {
    backdrop(c, W, H, a);
    topbar(c, W, H, a, 'The Dot · sessions', 'LEARN');
    const s = H / 576, cx = W / 2, cy = H * 0.55;
    const n = 26;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU + t * 0.05;
      const r = (130 + 90 * rand(i)) * s;
      pts.push([cx + Math.cos(ang) * r * 1.5, cy + Math.sin(ang) * r * 0.9, i % 5 === 0]);
    }
    const links = Math.floor(t * 2) % (n * 2);
    for (let i = 0; i < Math.min(links, n); i++) {
      const p = pts[i], q = pts[(i * 7 + 3) % n];
      c.strokeStyle = 'rgba(233,229,220,0.18)'; c.lineWidth = 1.5 * s;
      c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke();
    }
    pts.forEach(([x, y, mentor], i) => {
      c.strokeStyle = 'rgba(233,229,220,0.1)';
      c.beginPath(); c.moveTo(x, y); c.lineTo(cx, cy); c.stroke();
      c.fillStyle = mentor ? a : '#e9e5dc';
      c.beginPath(); c.arc(x, y, (mentor ? 9 : 5) * s, 0, TAU); c.fill();
      // A pulse travels from a mentor to the centre.
      if (mentor) {
        const k = (t * 0.4 + i * 0.1) % 1;
        c.fillStyle = a;
        c.beginPath(); c.arc(x + (cx - x) * k, y + (cy - y) * k, 3 * s, 0, TAU); c.fill();
      }
    });
    c.fillStyle = a;
    c.beginPath(); c.arc(cx, cy, (22 + 3 * Math.sin(t * 2)) * s, 0, TAU); c.fill();
    label(c, 'EXPERIENCE → SESSION → CONNECTION → KNOWLEDGE', 40 * s, H - 26 * s, 14 * s);
  },

  aquanest(c, W, H, t, a) {
    backdrop(c, W, H, a);
    topbar(c, W, H, a, 'Aqua Nest OS', 'POND 01');
    const s = H / 576, surf = H * 0.42;
    // Water body
    const g = c.createLinearGradient(0, surf, 0, H);
    g.addColorStop(0, rgba(a, 0.35)); g.addColorStop(1, rgba(a, 0.05));
    c.fillStyle = g;
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, surf + Math.sin(x * 0.012 + t * 1.4) * 8 * s + Math.sin(x * 0.031 - t) * 4 * s);
    c.lineTo(W, H); c.fill();
    for (let i = 0; i < 24; i++) {
      const x = rand(i) * W, y = H - ((t * (20 + rand(i + 9) * 30) + rand(i + 3) * H) % (H - surf));
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.5 * s;
      c.beginPath(); c.arc(x, y, (2 + rand(i + 5) * 4) * s, 0, TAU); c.stroke();
    }
    ['pH', 'DISSOLVED O₂', 'WATER TEMP', 'TURBIDITY', 'TDS / EC', 'AIR T / RH'].forEach((n, i) => {
      const x = (30 + (i % 3) * 170) * s, y = (75 + Math.floor(i / 3) * 62) * s;
      roundRect(c, x, y, 155 * s, 50 * s, 8 * s);
      c.fillStyle = 'rgba(6,8,11,0.6)'; c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.1)'; c.stroke();
      label(c, n, x + 12 * s, y + 20 * s, 11 * s);
      c.fillStyle = a; c.fillRect(x + 12 * s, y + 32 * s, (60 + 70 * (0.5 + 0.5 * Math.sin(t + i))) * s, 6 * s);
    });
    // Dissolved-oxygen forecast
    label(c, 'DO FORECAST', W - 330 * s, 90 * s, 12 * s);
    sparkline(c, W - 330 * s, 100 * s, 300 * s, 90 * s, '#f3efe6', t * 0.5, 2, 0.3, 2 * s);
    c.setLineDash([6 * s, 6 * s]);
    sparkline(c, W - 180 * s, 100 * s, 150 * s, 90 * s, a, t * 0.5 + 1, 2, 0.3, 2 * s);
    c.setLineDash([]);
  },
};

// ------------------------------------------------------- workstation screens
const DESK = {
  jaswant(c, W, H, t, a) {
    backdrop(c, W, H, a);
    topbar(c, W, H, a, 'Product roadmap', 'JASWANT');
    const s = H / 576;
    const cols = ['Client need', 'Vision', 'Design', 'Build', 'Shipped'];
    const cw = (W - 60 * s) / cols.length;
    cols.forEach((name, i) => {
      const x = 20 * s + i * cw;
      label(c, name.toUpperCase(), x + 8 * s, 80 * s, 13 * s, i === 4 ? a : 'rgba(233,229,220,0.6)');
      c.fillStyle = 'rgba(255,255,255,0.03)';
      c.fillRect(x, 92 * s, cw - 12 * s, 330 * s);
    });
    // Cards move left to right through the columns.
    for (let k = 0; k < 7; k++) {
      const pos = ((t * 0.25 + k * 0.7) % cols.length);
      const col = Math.floor(pos), f = ease(clamp((pos - col) * 3 - 2));
      const x = 20 * s + (col + f) * cw + 6 * s;
      const y = (102 + (k % 4) * 78) * s;
      roundRect(c, x, y, cw - 24 * s, 64 * s, 8 * s);
      c.fillStyle = col === 4 ? rgba(a, 0.3) : 'rgba(255,255,255,0.08)'; c.fill();
      c.fillStyle = 'rgba(233,229,220,0.6)';
      c.fillRect(x + 10 * s, y + 18 * s, (cw - 70 * s) * (0.5 + rand(k) * 0.5), 6 * s);
      c.fillRect(x + 10 * s, y + 34 * s, (cw - 90 * s) * (0.4 + rand(k + 2) * 0.4), 5 * s);
    }
    pipeline(c, ['Client need', 'Product vision', 'System design', 'API / DB', 'Product'], 20 * s, 450 * s, W - 40 * s, 90 * s, a, t);
  },

  ranjith(c, W, H, t, a) {
    backdrop(c, W, H, a);
    const states = ['code', 'architecture', 'full-stack', '3d'];
    const k = Math.floor(t / 4.5) % states.length;
    topbar(c, W, H, a, `${states[k]} · ${k + 1}/4`, 'RANJITH · CTO');
    const s = H / 576;
    if (k === 0) {
      const lines = 16, shown = Math.floor(((t % 4.5) / 4.5) * lines * 1.4);
      for (let i = 0; i < Math.min(lines, shown); i++) {
        const indent = [0, 1, 2, 2, 1, 0, 0, 1, 2, 3, 2, 1, 1, 0, 1, 0][i];
        label(c, String(i + 1).padStart(2, ' '), 20 * s, (84 + i * 29) * s, 13 * s, 'rgba(233,229,220,0.25)');
        let x = (70 + indent * 30) * s;
        for (let w = 0; w < 1 + Math.floor(rand(i) * 4); w++) {
          const ww = (40 + rand(i * 9 + w) * 120) * s;
          c.fillStyle = [a, '#c792ea', '#f2c94c', 'rgba(233,229,220,0.7)'][(i + w) % 4];
          c.fillRect(x, (74 + i * 29) * s, ww, 10 * s);
          x += ww + 12 * s;
        }
      }
    } else if (k === 1) {
      const nodes = [['Client', 0.12, 0.5], ['API', 0.38, 0.3], ['Auth', 0.38, 0.72], ['Services', 0.62, 0.5], ['Database', 0.86, 0.32], ['3D assets', 0.86, 0.72]];
      const edges = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5]];
      edges.forEach(([i, j], e) => {
        const [, x1, y1] = nodes[i], [, x2, y2] = nodes[j];
        c.strokeStyle = 'rgba(233,229,220,0.25)'; c.lineWidth = 2 * s;
        c.beginPath(); c.moveTo(x1 * W, y1 * H); c.lineTo(x2 * W, y2 * H); c.stroke();
        const u = (t * 0.7 + e * 0.17) % 1;
        c.fillStyle = a;
        c.beginPath(); c.arc((x1 + (x2 - x1) * u) * W, (y1 + (y2 - y1) * u) * H, 4 * s, 0, TAU); c.fill();
      });
      nodes.forEach(([n, x, y]) => {
        roundRect(c, x * W - 70 * s, y * H - 24 * s, 140 * s, 48 * s, 10 * s);
        c.fillStyle = '#11151a'; c.fill(); c.strokeStyle = a; c.lineWidth = 2 * s; c.stroke();
        c.textAlign = 'center'; label(c, n.toUpperCase(), x * W, y * H + 5 * s, 14 * s, '#f3efe6'); c.textAlign = 'left';
      });
    } else if (k === 2) {
      ['Frontend', 'API', 'Backend', 'Database', 'Deploy'].forEach((n, i) => {
        const y = (80 + i * 92) * s, w = (W - 80 * s) * clamp(((t % 4.5) - i * 0.3) / 1.2);
        roundRect(c, 40 * s, y, W - 80 * s, 70 * s, 10 * s);
        c.fillStyle = 'rgba(255,255,255,0.04)'; c.fill();
        roundRect(c, 40 * s, y, Math.max(1, w), 70 * s, 10 * s);
        c.fillStyle = rgba(a, 0.2); c.fill();
        label(c, n.toUpperCase(), 60 * s, y + 42 * s, 16 * s, '#f3efe6');
      });
    } else {
      // A wireframe icosahedron, projected by hand.
      const p = (1 + Math.sqrt(5)) / 2;
      const v = [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]];
      const ry = t * 0.7, rx = 0.4;
      const pr = v.map(([x, y, z]) => {
        let X = x * Math.cos(ry) - z * Math.sin(ry), Z = x * Math.sin(ry) + z * Math.cos(ry);
        const Y = y * Math.cos(rx) - Z * Math.sin(rx); Z = y * Math.sin(rx) + Z * Math.cos(rx);
        const k2 = 150 * s / (4 + Z * 0.5);
        return [W / 2 + X * k2 * 1.6, H * 0.55 + Y * k2 * 1.6];
      });
      c.strokeStyle = a; c.lineWidth = 2 * s;
      for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) {
        const d = Math.hypot(v[i][0] - v[j][0], v[i][1] - v[j][1], v[i][2] - v[j][2]);
        if (Math.abs(d - 2) < 0.01) { c.beginPath(); c.moveTo(...pr[i]); c.lineTo(...pr[j]); c.stroke(); }
      }
      label(c, 'MODEL · RENDER · SHIP', 30 * s, H - 30 * s, 14 * s);
    }
  },

  sumant(c, W, H, t, a) {
    backdrop(c, W, H, a);
    topbar(c, W, H, a, 'Systems status', 'sumant');
    const s = H / 576;
    const rows = [['SYSTEM', 'ONLINE'], ['SECURITY', 'SECURE'], ['BACKUPS', 'READY'], ['ACCESS', 'CONTROLLED'], ['RELEASE', 'STABLE']];
    rows.forEach(([k, v], i) => {
      const y = (88 + i * 64) * s;
      roundRect(c, 30 * s, y, W * 0.46, 50 * s, 8 * s);
      c.fillStyle = 'rgba(255,255,255,0.04)'; c.fill();
      label(c, k, 50 * s, y + 32 * s, 16 * s, 'rgba(233,229,220,0.75)');
      c.fillStyle = a;
      c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 2 + i);
      c.beginPath(); c.arc(W * 0.46 - 10 * s, y + 25 * s, 7 * s, 0, TAU); c.fill();
      c.globalAlpha = 1;
      c.textAlign = 'right'; label(c, v, W * 0.46 - 28 * s, y + 32 * s, 16 * s, a); c.textAlign = 'left';
    });
    // Layered stack with a scan line checking each layer.
    const layers = ['Application', 'Security', 'Infrastructure', 'Deployment', 'Monitoring', 'Recovery'];
    const x = W * 0.56, w = W * 0.4, lh = 58 * s;
    const scan = (t * 0.6) % layers.length;
    layers.forEach((n, i) => {
      const y = (88 + i * (lh + 8 * s) / s) * s;
      roundRect(c, x, y, w, lh, 8 * s);
      const done = i < scan;
      c.fillStyle = done ? rgba(a, 0.14) : 'rgba(255,255,255,0.03)'; c.fill();
      c.strokeStyle = done ? rgba(a, 0.7) : 'rgba(255,255,255,0.12)'; c.lineWidth = 1.5 * s; c.stroke();
      label(c, n.toUpperCase(), x + 16 * s, y + 36 * s, 14 * s, '#f3efe6');
      if (done) label(c, '✓', x + w - 30 * s, y + 38 * s, 20 * s, a, FONT, 700);
    });
  },

  charith(c, W, H, t, a) {
    backdrop(c, W, H, a);
    topbar(c, W, H, a, 'Model training', 'CHARITH · AI/ML');
    const s = H / 576;
    const cyc = 14, u = (t % cyc) / cyc;
    // Loss curve
    const x0 = 40 * s, y0 = 80 * s, w = W * 0.52, h = 260 * s;
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.strokeRect(x0, y0, w, h);
    label(c, 'TRAINING LOSS', x0, y0 - 10 * s, 12 * s);
    c.beginPath();
    const n = Math.floor(u * 120);
    for (let i = 0; i <= n; i++) {
      const e = i / 120;
      const v = 0.9 * Math.exp(-e * 4) + 0.08 + 0.03 * Math.sin(i * 1.7) * (1 - e);
      const px = x0 + e * w, py = y0 + h - v * h;
      i ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.strokeStyle = a; c.lineWidth = 3 * s; c.stroke();
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const e = i / 120;
      const v = 0.9 * Math.exp(-e * 3.2) + 0.14 + 0.04 * Math.sin(i * 2.3) * (1 - e);
      const px = x0 + e * w, py = y0 + h - v * h;
      i ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.strokeStyle = '#f2c94c'; c.lineWidth = 2 * s; c.stroke();
    label(c, '— train   — validation', x0, y0 + h + 24 * s, 12 * s);
    // Neural net
    const layers = [4, 6, 6, 3], nx = W * 0.62, nw = W * 0.34;
    const pos = layers.map((cnt, li) => Array.from({ length: cnt }, (_, k) => [nx + (li / (layers.length - 1)) * nw, y0 + ((k + 0.5) / cnt) * h]));
    for (let li = 0; li < layers.length - 1; li++) pos[li].forEach((p) => pos[li + 1].forEach((q) => {
      c.strokeStyle = 'rgba(233,229,220,0.08)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke();
    }));
    const wave = (t * 1.5) % layers.length;
    pos.forEach((col, li) => col.forEach(([x, y]) => {
      const on = Math.abs(li - wave) < 0.6;
      c.fillStyle = on ? a : '#2a2f36';
      c.beginPath(); c.arc(x, y, 8 * s, 0, TAU); c.fill();
    }));
    pipeline(c, ['Problem', 'Data', 'Model', 'Train', 'Evaluate', 'Integrate'], 40 * s, 450 * s, W - 80 * s, 80 * s, a, t);
  },

  vignesh(c, W, H, t, a) {
    backdrop(c, W, H, a);
    topbar(c, W, H, a, 'Agent console', 'VIGNESH · AGENTIC AI');
    const s = H / 576;
    const script = [
      ['user', 'Book a site visit for next week'],
      ['tool', 'check_calendar()'],
      ['tool', 'find_slots(week=next)'],
      ['agent', 'Tuesday 10:00 or Thursday 15:00 work.'],
      ['user', 'Thursday, please'],
      ['tool', 'create_booking()'],
      ['agent', 'Booked for Thursday 15:00.'],
    ];
    const shown = Math.floor((t * 0.7) % (script.length + 2));
    let y = 70 * s;
    script.slice(0, shown).forEach(([who, text]) => {
      c.font = `${who === 'tool' ? 500 : 400} ${(who === 'tool' ? 14 : 17) * s}px ${who === 'tool' ? MONO : FONT}`;
      const tw = c.measureText(text).width + 32 * s;
      const x = who === 'user' ? W * 0.58 - tw + W * 0.36 : 30 * s;
      const bh = 40 * s;
      roundRect(c, x, y, tw, bh, who === 'tool' ? 6 * s : 16 * s);
      c.fillStyle = who === 'user' ? '#e9e5dc' : who === 'tool' ? rgba(a, 0.12) : '#161b21';
      c.fill();
      if (who === 'tool') { c.strokeStyle = rgba(a, 0.6); c.lineWidth = 1.5 * s; c.stroke(); }
      c.fillStyle = who === 'user' ? '#0b0c0e' : who === 'tool' ? a : '#f3efe6';
      c.textBaseline = 'middle';
      c.fillText((who === 'tool' ? '⚙ ' : '') + text, x + 16 * s, y + bh / 2 + 1);
      c.textBaseline = 'alphabetic';
      y += bh + 10 * s;
    });
    pipeline(c, ['User', 'Agent', 'Reason', 'Tools', 'Data', 'Action', 'Reply'], 30 * s, H - 90 * s, W - 60 * s, 64 * s, a, t, 1.1);
  },
};

// ---------------------------------------------------------- smaller screens
const OTHER = {
  // Charith's portrait screen: evaluation metrics.
  // Sumant's second curved monitor: a wireless scan (sweep over nearby access
  // points) beside a scrolling access log. Illustrative, not real data.
  sumant2(c, W, H, t, a) {
    backdrop(c, W, H, a);
    topbar(c, W, H, a, 'Wireless & access', 'audit');
    const s = H / 576;
    const cx = W * 0.27, cy = H * 0.58, R = H * 0.34;
    c.strokeStyle = rgba(a, 0.25); c.lineWidth = 1.5 * s;
    for (let k = 1; k <= 4; k++) { c.beginPath(); c.arc(cx, cy, (R * k) / 4, 0, TAU); c.stroke(); }
    c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
    const sweep = (t * 1.2) % TAU;
    const g = c.createConicGradient ? c.createConicGradient(sweep - 0.9, cx, cy) : null;
    if (g) {
      g.addColorStop(0, rgba(a, 0)); g.addColorStop(0.14, rgba(a, 0.35)); g.addColorStop(0.15, rgba(a, 0));
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
    }
    [[0.4, 0.5], [1.7, 0.8], [2.6, 0.35], [3.9, 0.65], [5.1, 0.9], [5.8, 0.55]].forEach(([ang, d], i) => {
      const lit = Math.max(0, 1 - (((sweep - ang) % TAU) + TAU) % TAU / 2.5);
      c.fillStyle = i === 3 ? '#ff8a7a' : a;
      c.globalAlpha = 0.35 + 0.65 * lit;
      c.beginPath(); c.arc(cx + Math.cos(ang) * R * d, cy + Math.sin(ang) * R * d, 6 * s, 0, TAU); c.fill();
      c.globalAlpha = 1;
    });
    const lines = [['22/tcp', 'ssh', 'ALLOW'], ['443/tcp', 'https', 'ALLOW'], ['23/tcp', 'telnet', 'BLOCK'], ['53/udp', 'dns', 'ALLOW'],
      ['3389/tcp', 'rdp', 'BLOCK'], ['8443/tcp', 'admin', 'ALLOW'], ['445/tcp', 'smb', 'BLOCK'], ['123/udp', 'ntp', 'ALLOW']];
    const x = W * 0.56, rowH = 46 * s, off = Math.floor(t * 1.5);
    for (let i = 0; i < 9; i++) {
      const [port, svc, verdict] = lines[(i + off) % lines.length];
      const y = (96 + i * 50) * s;
      roundRect(c, x, y, W * 0.4, rowH, 6 * s);
      c.fillStyle = 'rgba(255,255,255,0.035)'; c.fill();
      label(c, port, x + 14 * s, y + 29 * s, 14 * s, 'rgba(233,229,220,0.8)');
      label(c, svc.toUpperCase(), x + W * 0.13, y + 29 * s, 14 * s, 'rgba(233,229,220,0.55)');
      c.textAlign = 'right';
      label(c, verdict, x + W * 0.4 - 14 * s, y + 29 * s, 14 * s, verdict === 'BLOCK' ? '#ff8a7a' : a);
      c.textAlign = 'left';
    }
  },
  charith2(c, W, H, t, a) {
    c.fillStyle = BG; c.fillRect(0, 0, W, H);
    const s = W / 256;
    label(c, 'EVALUATION', 18 * s, 34 * s, 13 * s, a);
    ['Precision', 'Recall', 'F1', 'Latency'].forEach((n, i) => {
      const y = (70 + i * 92) * s;
      label(c, n.toUpperCase(), 18 * s, y, 11 * s);
      c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(18 * s, y + 14 * s, 220 * s, 10 * s);
      c.fillStyle = a; c.fillRect(18 * s, y + 14 * s, 220 * s * (0.55 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.5 + i))), 10 * s);
    });
  },
  // Vignesh's tablet: a typing indicator.
  ai(c, W, H, t, a) {
    c.fillStyle = BG; c.fillRect(0, 0, W, H);
    const s = W / 1024;
    c.strokeStyle = a; c.lineWidth = 4 * s;
    c.beginPath();
    for (let x = 0; x <= W; x += 6) {
      const u = x / W;
      const y = H * 0.48 + Math.sin(u * 22 + t * 4) * Math.sin(u * Math.PI) * H * 0.16 * (0.6 + 0.4 * Math.sin(t * 1.3));
      x ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.stroke();
    c.textAlign = 'center';
    label(c, 'ASK OUR AI', W / 2, H * 0.84, 54 * s, '#f3efe6', MONO, 500);
    label(c, 'MX-GUIDE · STUDIO TERMINAL', W / 2, H * 0.16, 28 * s, a);
    c.textAlign = 'left';
  },
  // Roadmap board beside the last desk: one sticky note per project (content.PROJECTS).
  board(c, W, H, t, a, data) {
    c.fillStyle = a; c.fillRect(0, 0, W, H);
    const s = W / 768;
    const ink = '#1d1f22';
    label(c, 'PROJECTS', 34 * s, 58 * s, 30 * s, ink, MONO, 600);
    c.fillStyle = ink; c.fillRect(34 * s, 72 * s, W - 68 * s, 2 * s);
    const list = data.projects || [];
    const cols = 3, rows = Math.max(1, Math.ceil(list.length / cols));
    const gap = 22 * s, x0 = 34 * s, y0 = 96 * s;
    const nw = (W - 2 * x0 - gap * (cols - 1)) / cols;
    const nh = (H - y0 - 30 * s - gap * (rows - 1)) / rows;
    const notes = ['#f2c94c', '#6fcf97', '#eb8a6b', '#7fb2f0'];
    list.forEach((p, i) => {
      const x = x0 + (i % cols) * (nw + gap), y = y0 + Math.floor(i / cols) * (nh + gap);
      c.save();
      c.translate(x + nw / 2, y + nh / 2);
      c.rotate((rand(i) - 0.5) * 0.06);
      c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(-nw / 2 + 4 * s, -nh / 2 + 6 * s, nw, nh);
      c.fillStyle = notes[i % notes.length]; c.fillRect(-nw / 2, -nh / 2, nw, nh);
      c.fillStyle = p.accent || ink; c.fillRect(-nw / 2, -nh / 2, nw, 8 * s);
      const cat = (p.category || '').toUpperCase();
      label(c, p.name, -nw / 2 + 14 * s, -4 * s, fit(c, p.name, 30 * s, nw - 28 * s, FONT, 700), ink, FONT, 700);
      label(c, cat, -nw / 2 + 14 * s, 30 * s, fit(c, cat, 12 * s, nw - 28 * s, MONO, 500), 'rgba(29,31,34,0.7)', MONO, 500);
      c.restore();
    });
  },
  // Ranjith's papers: pencil-and-ink 3D design sketches on squared paper. Variant 0
  // is an isometric drawing of a studio desk with dimensions; variant 1 a mesh
  // topology study (wireframe sphere, torus and an axis gizmo). Drawn once.
  sketch(c, W, H, t, a, data) {
    if (!data.still) {
      const s = (data.still = document.createElement('canvas'));
      s.width = W; s.height = H;
      const g = s.getContext('2d');
      const k = W / 700, ink = 'rgba(38,42,52,0.85)', blue = 'rgba(47,93,158,0.85)';
      g.fillStyle = '#efe9dc'; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(80,120,190,0.14)'; g.lineWidth = 1;
      g.beginPath();
      for (let x = 0; x < W; x += 20 * k) { g.moveTo(x, 0); g.lineTo(x, H); }
      for (let y = 0; y < H; y += 20 * k) { g.moveTo(0, y); g.lineTo(W, y); }
      g.stroke();
      g.lineCap = g.lineJoin = 'round';
      const line = (pts, color = ink, w = 1.6) => {
        g.strokeStyle = color; g.lineWidth = w * k;
        g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      };
      const text = (str, x, y, size, color = ink, italic = true) => {
        g.font = `${italic ? 'italic ' : ''}500 ${size * k}px ${FONT}`; g.fillStyle = color; g.fillText(str, x, y);
      };
      if (!data.variant) {
        // Isometric desk: top, legs, monitor; dimension line along the front.
        const cx = 330 * k, cy = 250 * k, u = 150 * k;
        const iso = (x, y, z) => [cx + (x - z) * 0.866 * u, cy - y * u + (x + z) * 0.5 * u];
        const boxEdges = (x0, y0, z0, x1, y1, z1, color, w) => {
          const v = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].map((p) => iso(...p));
          [[0, 1, 2, 3, 0], [4, 5, 6, 7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach((e) => line(e.map((i) => v[i]), color, w));
        };
        boxEdges(-0.8, 0.72, -0.4, 0.8, 0.76, 0.4, ink, 1.8);
        [[-0.72, -0.32], [0.72, -0.32], [-0.72, 0.32], [0.72, 0.32]].forEach(([x, z]) => boxEdges(x - 0.03, 0, z - 0.03, x + 0.03, 0.72, z + 0.03, ink, 1.2));
        boxEdges(-0.33, 0.95, -0.27, 0.33, 1.33, -0.24, ink, 1.6);
        boxEdges(-0.02, 0.76, -0.27, 0.02, 0.95, -0.24, ink, 1.1);
        const [ax, ay] = iso(-0.8, 0.76, 0.55), [bx, by] = iso(0.8, 0.76, 0.55);
        line([[ax, ay], [bx, by]], blue, 1.2);
        [[ax, ay], [bx, by]].forEach(([x, y]) => line([[x, y - 6 * k], [x, y + 6 * k]], blue, 1.2));
        text('1600', (ax + bx) / 2 - 10 * k, (ay + by) / 2 + 22 * k, 16, blue, false);
        text('STUDIO DESK — v3', 26 * k, 40 * k, 22);
        text('top: walnut 45 mm · monitor arm @ 260', 26 * k, 66 * k, 13, blue);
        text('REV B', W - 90 * k, H - 24 * k, 15);
      } else {
        // Topology study: wireframe sphere, a torus, axis gizmo, notes.
        const sx = 230 * k, sy = 215 * k, r = 120 * k;
        g.save(); g.translate(sx, sy);
        line(Array.from({ length: 65 }, (_, i) => [Math.cos(i / 64 * TAU) * r, Math.sin(i / 64 * TAU) * r]), ink, 1.8);
        for (let i = 1; i < 6; i++) { // latitudes, then meridians
          const yy = (-1 + i / 3) * r, rr = Math.sqrt(Math.max(0, r * r - yy * yy));
          g.strokeStyle = ink; g.lineWidth = 1.1 * k; g.beginPath(); g.ellipse(0, yy, rr, rr * 0.28, 0, 0, TAU); g.stroke();
          const ex = Math.cos(i / 6 * Math.PI) * r;
          g.beginPath(); g.ellipse(0, 0, Math.abs(ex), r, 0, 0, TAU); g.stroke();
        }
        g.restore();
        g.strokeStyle = ink; g.lineWidth = 1.6 * k;
        [[1, 0.42], [0.55, 0.2]].forEach(([s1, s2]) => { g.beginPath(); g.ellipse(520 * k, 150 * k, 110 * k * s1, 110 * k * s2, -0.2, 0, TAU); g.stroke(); });
        const ox = 480 * k, oy = 330 * k;
        [['#c0392b', 50, 0, 'x'], ['#2e8b57', 0, -50, 'y'], ['#2f5d9e', -32, 28, 'z']].forEach(([col, dx, dy, lab]) => {
          line([[ox, oy], [ox + dx * k, oy + dy * k]], col, 2.2);
          text(lab, ox + dx * k * 1.18, oy + dy * k * 1.18 + 5 * k, 15, col, false);
        });
        text('MESH / TOPOLOGY', 26 * k, 40 * k, 22);
        text('quads only · edge loops at the seams', 26 * k, 66 * k, 13, blue);
        text('UV ✓', W - 90 * k, H - 24 * k, 15);
      }
    }
    c.drawImage(data.still, 0, 0);
  },
  // MANAVEX in neon on the left wall: glowing tubes on a dark board, with the odd
  // flicker a real neon has.
  neon(c, W, H, t, a) {
    c.fillStyle = '#07080a'; c.fillRect(0, 0, W, H);
    const s = W / 1024;
    const flick = Math.sin(t * 23) > 0.985 || Math.sin(t * 0.7 + 1) > 0.995 ? 0.55 : 1;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `600 ${150 * s}px ${FONT}`;
    c.lineJoin = 'round';
    const word = 'MANAVEX', x = W / 2, y = H * 0.44;
    c.globalAlpha = flick;
    [[70, 0.3, 22], [40, 0.5, 14], [18, 0.8, 9], [6, 1, 6], [0, 1, 3]].forEach(([blur, alpha, w]) => {
      c.shadowColor = a; c.shadowBlur = blur * s;
      c.strokeStyle = blur ? rgba(a, alpha) : '#e9fbff'; c.lineWidth = w * s;
      c.strokeText(word, x, y);
    });
    c.shadowBlur = 0;
    c.font = `500 ${30 * s}px ${MONO}`;
    c.shadowColor = '#ff7ac6'; c.fillStyle = '#ffd1ea';
    [26, 10].forEach((blur) => { c.shadowBlur = blur * s; c.fillText('ENGINEERING  STUDIO', x, H * 0.82); });
    c.shadowBlur = 0; c.globalAlpha = 1;
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  },
  // Sumant's laptop wallpaper: flowing bands of paint, lavender and violet sweeping
  // into pink and orange. Drawn once, then blitted.
  wallpaper(c, W, H, t, a, data) {
    if (!data.still) {
      const s = (data.still = Object.assign(document.createElement('canvas'), { width: W, height: H }));
      const g = s.getContext('2d');
      const bg = g.createLinearGradient(0, H, W, 0);
      bg.addColorStop(0, '#3b2a8a'); bg.addColorStop(0.5, '#7b4fd0'); bg.addColorStop(1, '#f08a5d');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      // Ribbons sweeping up from bottom-left, back to front, each its own gradient
      // with a pale crest along its top edge.
      const cols = [['#4b3bb8', '#8f7ff0'], ['#9d8cf0', '#d9ccff'], ['#7a3fc0', '#c36ad6'], ['#ff6f9f', '#ffb3c6'],
        ['#c9b8ff', '#8fa4ff'], ['#ff8a4c', '#ffc27a'], ['#b05ad0', '#ff7aa8'], ['#ffa65a', '#ffd9a0'], ['#6a6ae0', '#b8b0ff']];
      const N = cols.length;
      cols.forEach(([c0, c1], i) => {
        const off = -0.75 + (1.5 * i) / (N - 1), th = 0.1 + 0.06 * ((i * 7) % 3);
        const yc = (u, k) => H * (1.05 - 0.95 * u - off + 0.07 * Math.sin(u * 5.5 + i * 1.3) + k * th);
        const grad = g.createLinearGradient(0, H, W, 0);
        grad.addColorStop(0, c0); grad.addColorStop(1, c1);
        g.fillStyle = grad;
        g.globalAlpha = 0.9;
        g.beginPath();
        for (let x = 0; x <= W; x += W / 60) g.lineTo(x, yc(x / W, -0.5));
        for (let x = W; x >= 0; x -= W / 60) g.lineTo(x, yc(x / W, 0.5));
        g.closePath();
        g.fill();
        g.globalAlpha = 0.5;
        g.strokeStyle = '#fff4f8';
        g.lineWidth = 2 * (W / 768);
        g.beginPath();
        for (let x = 0; x <= W; x += W / 60) g.lineTo(x, yc(x / W, -0.5));
        g.stroke();
      });
      g.globalAlpha = 1;
    }
    c.drawImage(data.still, 0, 0);
  },
  // Charith's laptop wallpaper: a bloom of layered petals in a full spectrum,
  // swirling out from low left of centre on a pale sky. Drawn once, then blitted.
  bloom(c, W, H, t, a, data) {
    if (!data.still) {
      const s = (data.still = Object.assign(document.createElement('canvas'), { width: W, height: H }));
      const g = s.getContext('2d');
      const sky = g.createLinearGradient(0, 0, W, H);
      sky.addColorStop(0, '#dfeaf6'); sky.addColorStop(1, '#b9cde6');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      const cx = W * 0.47, cy = H * 0.72, R = H * 0.62;
      const hues = ['#1f4fd6', '#1e88e5', '#12b5c8', '#1fbf7a', '#9ad13b', '#f2c230', '#f58a2b', '#ec4f6a', '#c03fb5', '#7a3fd0'];
      for (let k = 0; k < 20; k++) {
        const ang = -Math.PI * 0.95 + (k / 19) * Math.PI * 1.15, len = R * (0.75 + 0.25 * Math.sin(k * 1.7));
        const col = hues[k % hues.length], col2 = hues[(k + 3) % hues.length];
        g.save();
        g.translate(cx, cy);
        g.rotate(ang);
        const grad = g.createLinearGradient(0, 0, len, 0);
        grad.addColorStop(0, col); grad.addColorStop(0.7, col2); grad.addColorStop(1, '#ffffff');
        g.fillStyle = grad;
        g.globalAlpha = 0.88;
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(len * 0.35, -len * 0.32, len * 0.85, -len * 0.22, len, 0);
        g.bezierCurveTo(len * 0.8, len * 0.12, len * 0.3, len * 0.1, 0, 0);
        g.fill();
        g.globalAlpha = 0.45;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.4 * (W / 768);
        g.stroke();
        g.restore();
      }
      g.globalAlpha = 1;
    }
    c.drawImage(data.still, 0, 0);
  },
  // The night city outside the windows: sky, three layers of towers with lit
  // windows, and a few blinking aviation lights. Drawn once, then blitted.
  city(c, W, H, t, a, data) {
    if (!data.still) {
      const s = (data.still = document.createElement('canvas'));
      s.width = W; s.height = H;
      const g = s.getContext('2d');
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#04070d'); sky.addColorStop(0.55, '#0c1626'); sky.addColorStop(0.78, '#2a2a33'); sky.addColorStop(1, '#3a2c22');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 160; i++) { // stars, faint above the haze
        g.fillStyle = `rgba(220,230,255,${0.2 + rand(i) * 0.4})`;
        g.fillRect(rand(i + 7) * W, rand(i + 13) * H * 0.45, 1.5, 1.5);
      }
      data.lights = [];
      [[0.5, '#0b1018', 0.25], [0.62, '#080b11', 0.45], [0.74, '#05070b', 0.7]].forEach(([base, fill, lit], layer) => {
        let x = -20;
        let k = layer * 1000;
        while (x < W) {
          const bw = W * (0.025 + rand(k++) * 0.05);
          const top = H * (base - rand(k++) * (0.3 - layer * 0.07));
          g.fillStyle = fill; g.fillRect(x, top, bw, H - top);
          const cell = Math.max(4, bw / 9);
          for (let wy = top + cell; wy < H * 0.97; wy += cell * 1.4) {
            for (let wx = x + cell * 0.6; wx < x + bw - cell; wx += cell * 1.3) {
              if (rand(k++) > lit * 0.55) continue;
              g.fillStyle = rand(k++) < 0.75 ? `rgba(255,${190 + rand(k) * 40 | 0},120,${0.35 + layer * 0.2})` : 'rgba(170,205,255,0.5)';
              g.fillRect(wx, wy, cell * 0.6, cell * 0.8);
            }
          }
          if (rand(k++) < 0.3) data.lights.push([x + bw / 2, top - 4]);
          x += bw + rand(k++) * W * 0.012;
        }
      });
    }
    c.drawImage(data.still, 0, 0);
    data.lights.forEach(([x, y], i) => {
      if (Math.sin(t * 2 + i * 1.7) < 0.6) return;
      c.fillStyle = '#ff3b30'; c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill();
    });
  },
  // Desk tablet's lock screen: the member's photo (a monogram without one in
  // content.py), their name and role over it, and a hint to tap it.
  tablet(c, W, H, t, a, data) {
    const s = W / 480, img = data.img;
    if (img?.naturalWidth) { // cover-fit, biased to the top so faces stay in frame
      const k = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const w = img.naturalWidth * k, h = img.naturalHeight * k;
      c.drawImage(img, (W - w) / 2, (H - h) * 0.25, w, h);
    } else {
      const g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, rgba(a, 0.55)); g.addColorStop(1, '#101317');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.textAlign = 'center';
      label(c, (data.name || '?').trim().split(/\s+/).pop()[0], W / 2, H * 0.5, W * 0.5, '#f6f2ea', FONT, 600);
      c.textAlign = 'left';
    }
    const shade = c.createLinearGradient(0, H * 0.5, 0, H);
    shade.addColorStop(0, 'rgba(6,7,9,0)'); shade.addColorStop(1, 'rgba(6,7,9,0.92)');
    c.fillStyle = shade; c.fillRect(0, H * 0.5, W, H * 0.5);
    const x = 32 * s, w = W - 64 * s, name = data.name || '';
    label(c, name, x, H - 150 * s, fit(c, name, 52 * s, w, FONT, 700), '#f6f2ea', FONT, 700);
    const sub = (data.headline || data.role || '').toUpperCase();
    label(c, sub, x, H - 108 * s, fit(c, sub, 17 * s, w, MONO, 500), 'rgba(246,242,234,0.75)', MONO, 500);
    c.fillStyle = a; c.fillRect(x, H - 86 * s, 64 * s, 5 * s);
    label(c, 'TAP TO OPEN →', x, H - 40 * s, 17 * s, 'rgba(246,242,234,0.6)', MONO, 600);
  },
};

const ALL = { ...PROJECT, ...DESK, ...OTHER };

export function makeScreen(visual, accent, width, height, data = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return attachScreen(canvas, visual, accent, data);
}

export function attachScreen(canvas, visual, accent, data = {}) {
  const ctx = canvas.getContext('2d');
  const fn = ALL[visual] || PROJECT.cropdesk;
  return {
    canvas,
    draw(seconds) {
      ctx.save();
      // The first rAF timestamp after a navigation can precede the time origin.
      fn(ctx, canvas.width, canvas.height, Math.max(0, seconds), accent || '#6fd3ff', data);
      ctx.restore();
    },
  };
}
