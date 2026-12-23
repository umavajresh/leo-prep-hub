/* Procedural Maple Tree artwork for the left sidebar anchor card.
 * Matches Sakura Morning (pink maple + sunlit mountains), Battle Mode (crimson maple + moon + embers),
 * and Midnight (lavender maple + crescent moon) — zero Torii gate or arch.
 * Respects prefers-reduced-motion and cleans up cleanly between re-renders.
 */

const MAPLE_PALETTES = {
  sakura: {
    sky: ["#FFF1EA", "#FFE2EB", "#FFF7F1"],
    orb: "#FFE1B8",
    orbGlow: "rgba(255, 198, 138, 0.55)",
    orbX: 0.25,
    orbY: 0.28,
    crescent: false,
    mountains: ["#ECCAD5", "#DBAEBE", "#C38CA1"],
    bark: "#5E3745",
    leaves: ["#B44B6C", "#D46A8B", "#EC95B0", "#F8BACD", "#FFD9E4"],
    falling: ["#C84B70", "#E87998", "#F4A9BE", "#FFD6E2"],
    embers: false,
  },
  battle: {
    sky: ["#0B0A10", "#210E17", "#451A03"],
    orb: "#FFE8CF",
    orbGlow: "rgba(249, 115, 22, 0.45)",
    orbX: 0.28,
    orbY: 0.28,
    crescent: false,
    mountains: ["#35131F", "#230E16", "#11090E"],
    bark: "#190C11",
    leaves: ["#4A0B1B", "#7E102B", "#B91C47", "#E11D48", "#F97316"],
    falling: ["#E11D48", "#F97316", "#FB7185"],
    embers: true,
  },
  midnight: {
    sky: ["#0E1120", "#1F223A", "#2A3A48"],
    orb: "#EBF1FF",
    orbGlow: "rgba(180, 156, 230, 0.42)",
    orbX: 0.26,
    orbY: 0.28,
    crescent: true,
    mountains: ["#323254", "#242540", "#15182B"],
    bark: "#1E1933",
    leaves: ["#584380", "#7D62AD", "#A288CE", "#C5B0ED", "#E4DAF7"],
    falling: ["#B49CE6", "#D2C1F3", "#89E0C4"],
    embers: false,
  },
};

const LEAF_PTS = [
  [0, -9], [2, -4], [5, -6.5], [4, -1.5], [8.5, -2.5], [5.8, 1], [7.8, 2.5], [2.4, 3.8],
  [3, 5.8], [0, 4.8], [-3, 5.8], [-2.4, 3.8], [-7.8, 2.5], [-5.8, 1], [-8.5, -2.5],
  [-4, -1.5], [-5, -6.5], [-2, -4],
];

let mapleRaf = null;
let mapleTimerTheme = null;

export function mountMapleCanvas(canvasEl, theme = "sakura") {
  if (mapleRaf !== null) {
    window.cancelAnimationFrame(mapleRaf);
    mapleRaf = null;
  }
  if (!canvasEl) return;
  const ctx = canvasEl.getContext("2d");
  if (!ctx) return;

  const pal = MAPLE_PALETTES[theme] || MAPLE_PALETTES.sakura;
  const rect = canvasEl.getBoundingClientRect();
  const w = Math.max(240, Math.round(rect.width || 250));
  const h = Math.max(150, Math.round(rect.height || 186));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvasEl.width = w * dpr;
  canvasEl.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  let seed = 42;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  function leaf(g, x, y, s, ang, col, alpha = 0.92) {
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    g.rotate(ang);
    g.scale(s, s);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(LEAF_PTS[0][0], LEAF_PTS[0][1]);
    for (let i = 1; i < LEAF_PTS.length; i++) g.lineTo(LEAF_PTS[i][0], LEAF_PTS[i][1]);
    g.closePath();
    g.fill();
    g.restore();
  }

  // Offscreen static backdrop (sky + orb + mountains + right-entering maple tree)
  const bg = document.createElement("canvas");
  bg.width = w * dpr;
  bg.height = h * dpr;
  const c = bg.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, pal.sky[0]);
  sky.addColorStop(0.55, pal.sky[1]);
  sky.addColorStop(1, pal.sky[2]);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);

  const ox = w * pal.orbX, oy = h * pal.orbY, or = Math.min(w, h) * 0.16;
  const glow = c.createRadialGradient(ox, oy, or * 0.3, ox, oy, or * 3.1);
  glow.addColorStop(0, pal.orbGlow);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  c.fillStyle = pal.orb;
  c.beginPath();
  c.arc(ox, oy, or, 0, Math.PI * 2);
  c.fill();
  if (pal.crescent) {
    c.fillStyle = pal.sky[0];
    c.beginPath();
    c.arc(ox + or * 0.34, oy - or * 0.18, or * 0.88, 0, Math.PI * 2);
    c.fill();
  }

  // 3 misty mountain layers
  for (let i = 0; i < pal.mountains.length; i++) {
    c.fillStyle = pal.mountains[i];
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) {
      c.lineTo(x, h * (0.64 + i * 0.11) + Math.sin(x / 38 + i * 1.4) * 14 + Math.cos(x / 19 - i) * 5);
    }
    c.lineTo(w, h);
    c.closePath();
    c.fill();
  }

  const tips = [];
  function branch(x, y, ang, len, width, depth) {
    const X = x + Math.sin(ang) * len;
    const Y = y - Math.cos(ang) * len;
    c.strokeStyle = pal.bark;
    c.lineWidth = Math.max(1, width);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.sin(ang - 0.18) * len * 0.55, y - Math.cos(ang - 0.18) * len * 0.55, X, Y);
    c.stroke();
    if (depth <= 0) {
      tips.push({ x: X, y: Y });
      return;
    }
    const clamp = (a) => Math.max(-1.6, Math.min(0.25, a));
    branch(X, Y, clamp(ang - 0.28 - rnd() * 0.28), len * 0.72, width * 0.64, depth - 1);
    branch(X, Y, clamp(ang + 0.14 + rnd() * 0.26), len * 0.66, width * 0.6, depth - 1);
  }
  branch(w * 0.99, h * 0.98, -0.78, Math.min(w, h) * 0.42, 13, 5);
  for (const t of tips) {
    for (let k = 0; k < 20; k++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd());
      leaf(c, t.x + Math.cos(a) * r * 26, t.y + Math.sin(a) * r * 16, 0.42 + rnd() * 0.55, a, pal.leaves[Math.floor(rnd() * pal.leaves.length)], 0.78 + rnd() * 0.2);
    }
  }

  const falling = Array.from({ length: 14 }, (_, i) => ({
    x: rnd() * w * 1.1,
    y: rnd() * h,
    sy: 14 + rnd() * 18,
    sx: -(8 + rnd() * 14),
    sz: 0.36 + rnd() * 0.4,
    ang: rnd() * Math.PI * 2,
    spin: (rnd() - 0.5) * 1.8,
    col: pal.falling[i % pal.falling.length],
  }));

  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  mapleTimerTheme = theme;
  let last = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.drawImage(bg, 0, 0, w, h);
    for (const lf of falling) {
      if (!reduced) {
        lf.y += lf.sy * dt;
        lf.x += (lf.sx + Math.sin(now / 900 + lf.ang) * 10) * dt;
        lf.ang += lf.spin * dt;
        if (lf.y > h + 12 || lf.x < -12) {
          lf.y = -10;
          lf.x = w * (0.3 + rnd() * 0.8);
        }
      }
      leaf(ctx, lf.x, lf.y, lf.sz, lf.ang, lf.col, 0.85);
    }
    if (pal.embers) {
      for (let i = 0; i < 8; i++) {
        const ey = h - ((now / 45 + i * 29) % (h + 10));
        const ex = (w * 0.25 + i * (w * 0.1) + Math.sin(now / 600 + i) * 12) % w;
        ctx.fillStyle = i % 2 ? "#FBBF24" : "#F97316";
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    if (!reduced && !document.hidden && mapleTimerTheme === theme && document.body.contains(canvasEl)) {
      mapleRaf = window.requestAnimationFrame(frame);
    } else {
      mapleRaf = null;
    }
  }
  frame(last);
}
