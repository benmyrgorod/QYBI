const COLORS = {
  purple: [104, 48, 160],
  gold: [240, 176, 16],
  teal: [0, 144, 160],
  navy: [0, 40, 104],
};

const canvas = document.getElementById("mesh");
const ctx = canvas.getContext("2d");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const COUNT = 128;
const LINK = 3;
const REACH = 0.72;

const nodes = [];
const golden = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < COUNT; i++) {
  const y = 1 - (i / (COUNT - 1)) * 2;
  const ring = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = golden * i;
  const p = {
    i,
    x: Math.cos(theta) * ring,
    y,
    z: Math.sin(theta) * ring,
  };
  p.color =
    p.y >= 0
      ? p.x < 0
        ? COLORS.purple
        : COLORS.gold
      : p.x < 0
        ? COLORS.teal
        : COLORS.navy;
  nodes.push(p);
}

const edges = [];
const seen = new Set();
for (const a of nodes) {
  const near = nodes
    .filter((b) => b !== a)
    .map((b) => {
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      return { b, d };
    })
    .filter((n) => n.d < REACH)
    .sort((p, q) => p.d - q.d)
    .slice(0, LINK);
  for (const { b } of near) {
    const key = a.i < b.i ? a.i + "-" + b.i : b.i + "-" + a.i;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ a, b, phase: Math.random() * Math.PI * 2 });
  }
}

const pulses = [];
function spawnPulse() {
  if (!edges.length) return;
  const edge = edges[(Math.random() * edges.length) | 0];
  pulses.push({
    edge,
    t: 0,
    speed: 0.22 + Math.random() * 0.28,
    dir: Math.random() < 0.5 ? 1 : -1,
  });
}
for (let i = 0; i < 7; i++) {
  spawnPulse();
  pulses[i].t = Math.random();
}

const logo = new Image();
logo.src = "./logo.png";

let rot = 0.55;
let last = performance.now();

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
}
resize();
window.addEventListener("resize", resize);

function rotate(p, yaw, pitch) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = p.x * cy + p.z * sy;
  const z1 = -p.x * sy + p.z * cy;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  return {
    x: x1,
    y: p.y * cp - z1 * sp,
    z: p.y * sp + z1 * cp,
  };
}

function project(p, cx, cy, scale) {
  const depth = 2.35 - p.z;
  const f = scale / depth;
  return { x: cx + p.x * f, y: cy - p.y * f, z: p.z, f };
}

function mix(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function rgba(c, a) {
  return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!reduced) rot += dt * 0.28;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const scale = Math.min(w, h) * 0.92;
  const pitch = reduced ? 0.18 : 0.22 + Math.sin(now * 0.00025) * 0.06;

  ctx.clearRect(0, 0, w, h);

  const placed = nodes.map((n) => {
    const breathe = reduced ? 0 : Math.sin(now * 0.0011 + n.i) * 0.012;
    const p = rotate(
      { x: n.x * (1 + breathe), y: n.y * (1 + breathe), z: n.z * (1 + breathe) },
      reduced ? 0.4 : rot,
      pitch
    );
    const s = project(p, cx, cy, scale);
    s.color = n.color;
    s.i = n.i;
    return s;
  });

  const drawn = edges
    .map((e) => ({ e, za: placed[e.a.i].z, zb: placed[e.b.i].z }))
    .sort((p, q) => p.za + p.zb - (q.za + q.zb));

  ctx.lineCap = "round";
  for (const { e } of drawn) {
    const A = placed[e.a.i];
    const B = placed[e.b.i];
    const z = (A.z + B.z) * 0.5;
    const fade = (z + 1.05) / 2.1;
    const alpha = 0.1 + fade * 0.55;
    const mx = (A.x + B.x) / 2;
    const my = (A.y + B.y) / 2;
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const len = Math.hypot(dx, dy) || 1;
    const bow = reduced ? 0 : Math.sin(now * 0.0013 + e.phase) * Math.min(18, len * 0.08);
    const cpx = mx + (-dy / len) * bow * (canvas.width / 900);
    const cpy = my + (dx / len) * bow * (canvas.width / 900);
    const g = ctx.createLinearGradient(A.x, A.y, B.x, B.y);
    g.addColorStop(0, rgba(A.color, alpha));
    g.addColorStop(1, rgba(B.color, alpha));
    ctx.strokeStyle = g;
    ctx.lineWidth = (0.7 + fade * 1.5) * (w / 900);
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.quadraticCurveTo(cpx, cpy, B.x, B.y);
    ctx.stroke();
  }

  for (const n of placed) {
    const fade = (n.z + 1.05) / 2.1;
    const r = (1.4 + fade * 3.4) * (w / 900);
    ctx.fillStyle = rgba(n.color, 0.35 + fade * 0.65);
    ctx.beginPath();
    ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!reduced) {
    for (let i = pulses.length - 1; i >= 0; i--) {
      const pulse = pulses[i];
      pulse.t += dt * pulse.speed;
      if (pulse.t > 1) {
        pulses.splice(i, 1);
        continue;
      }
      const A = placed[pulse.edge.a.i];
      const B = placed[pulse.edge.b.i];
      const t = pulse.dir > 0 ? pulse.t : 1 - pulse.t;
      const x = A.x + (B.x - A.x) * t;
      const y = A.y + (B.y - A.y) * t;
      const c = mix(A.color, B.color, t);
      const z = A.z + (B.z - A.z) * t;
      const fade = (z + 1.05) / 2.1;
      ctx.fillStyle = rgba(c, 0.35 + fade * 0.65);
      ctx.beginPath();
      ctx.arc(x, y, (2.2 + fade * 2.4) * (w / 900), 0, Math.PI * 2);
      ctx.fill();
    }
    if (pulses.length < 8 && Math.random() < dt * 3.2) spawnPulse();
  }

  if (logo.complete && logo.naturalWidth) {
    const lw = Math.min(w, h) * 0.62;
    const lh = lw * (logo.naturalHeight / logo.naturalWidth);
    ctx.drawImage(logo, cx - lw / 2, cy - lh / 2, lw, lh);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
