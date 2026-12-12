// The real experiment for each topic, drawn on a canvas with the student's own numbers.
// draw(ctx, p, t) is pure: t = 0 is the setup preview, larger t plays the experiment.
import { fallTime, period, floats } from './levels.js';

const W = 640, H = 320, G = 9.8;
const INK = '#1C2A44', INK2 = '#4A5872', PEN = '#22409A', GRID = '#E4EBF5', LINE = '#C5D1E3';
const A_FILL = '#1C2A44', B_FILL = '#A8B6CC';
const labelOn = (fill) => (fill === A_FILL ? '#fff' : INK); // white on dark A, ink on light B: both pass AA
const FONT = '"Atkinson Hyperlegible", system-ui, sans-serif';
const HAND = '"Kalam", "Segoe Print", cursive';
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeOut = (x) => 1 - (1 - clamp01(x)) ** 3;
const fmt = (x) => x.toFixed(2);
let textScale = 1.3; // set per canvas: labels grow a little when the drawing is shown small

function text(c, s, x, y, { size = 14, hand = false, color = INK, align = 'left', bold = false } = {}) {
  c.font = `${bold ? '700 ' : ''}${Math.round(size * textScale)}px ${hand ? HAND : FONT}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(s, x, y);
}
function line(c, x1, y1, x2, y2, color = INK, width = 1, dash = []) {
  c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]);
}
function ball(c, x, y, r, fill, label, alpha = 1) {
  c.globalAlpha = alpha;
  c.fillStyle = fill; c.strokeStyle = INK; c.lineWidth = 2;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
  if (label && alpha === 1) text(c, label, x, y + 1, { size: Math.max(11, r * 0.9), color: labelOn(fill), align: 'center', bold: true });
  c.globalAlpha = 1;
}
const radius = (kg) => 7 + 2.6 * kg;
function clock(c, seconds, slow) {
  text(c, `t = ${fmt(seconds)} s`, W - 16, 22, { size: 13, align: 'right', bold: true });
  if (slow) text(c, `slowed down ${slow}×`, W - 16, 44, { size: 10, align: 'right', color: INK2 });
}

/* ---------- Falling: two balls, a metre scale, strobe images every 0.1 s ---------- */

const FALL_SLOW = 2.5;
const fall = {
  duration: (p) => Math.max(fallTime(p.hA), fallTime(p.hB)) * FALL_SLOW + 1.2,
  draw(c, p, t) {
    const ground = H - 36, top = 24, S = (ground - top) / 10;
    for (let m = 0; m <= 10; m++) {
      const y = ground - m * S;
      line(c, 56, y, W - 20, y, GRID);
      if (m % 2 === 0 && m > 0) text(c, `${m} m`, 46, y, { size: 11, color: INK2, align: 'right' });
    }
    line(c, 20, ground, W - 20, ground, INK, 3);
    const real = t / FALL_SLOW;
    const balls = [
      { x: 250, m: p.mA, h: p.hA, name: 'A', fill: A_FILL },
      { x: 430, m: p.mB, h: p.hB, name: 'B', fill: B_FILL },
    ].map((b) => ({ ...b, r: radius(b.m), tl: fallTime(b.h) }));
    const yAt = (b, s) => ground - (b.h - 0.5 * G * Math.min(s, b.tl) ** 2) * S - b.r;
    // Strobe images, joined at equal moments: both balls fall the same distance in the same time.
    const both = Math.min(real, balls[0].tl, balls[1].tl);
    for (let s = 0.15; s < both; s += 0.15) line(c, balls[0].x, yAt(balls[0], s) + balls[0].r, balls[1].x, yAt(balls[1], s) + balls[1].r, INK2, 1, [4, 4]);
    for (const b of balls) for (let s = 0.15; s < Math.min(real, b.tl); s += 0.15) ball(c, b.x, yAt(b, s), b.r, b.fill, '', 0.16);
    for (const b of balls) {
      const y = yAt(b, real);
      ball(c, b.x, y, b.r, b.fill, b.name);
      if (t === 0) text(c, `${b.m} kg`, b.x + b.r + 8, y, { size: 13, bold: true });
      if (real >= b.tl) text(c, `landed at ${fmt(b.tl)} s`, b.x, ground + 19, { hand: true, color: PEN, size: 14, align: 'center' });
    }
    if (t > 0) clock(c, Math.min(real, Math.max(balls[0].tl, balls[1].tl)), FALL_SLOW);
  },
};

/* ---------- Balance plank: torque bars, then the plank turns ---------- */

const tip = {
  duration: () => 3.8,
  draw(c, p, t) {
    const cx = W / 2, py = 214, S = 62, half = 4.35 * S;
    const L = p.mL * p.dL, R = p.mR * p.dR, diff = L - R;
    // Turning effect bars grow outward from the middle: weight × distance on each side.
    const grow = easeOut(t / 1.1);
    if (t > 0) {
      const unit = 200 / Math.max(L, R);
      c.fillStyle = A_FILL; c.fillRect(cx - L * unit * grow, 34, L * unit * grow, 14);
      c.fillStyle = B_FILL; c.fillRect(cx, 56, R * unit * grow, 14);
      line(c, cx, 26, cx, 78, INK, 2);
      if (grow > 0.6) {
        text(c, `${p.mL} kg × ${p.dL} m = ${L}`, cx - 10, 96, { hand: true, color: PEN, size: 15, align: 'right' });
        text(c, `${p.mR} kg × ${p.dR} m = ${R}`, cx + 10, 96, { hand: true, color: PEN, size: 15 });
      }
    }
    // The plank: a balanced plank stays perfectly still. Otherwise it turns faster and faster
    // (constant net turning effect) until its low end rests on the ground.
    const tau = t - 1.3;
    const rest = Math.asin((70 - 6) / half); // angle where the plank's end touches the ground
    const angle = tau > 0 && diff !== 0 ? -Math.sign(diff) * rest * Math.min(1, (tau / 0.7) ** 2) : 0; // left down is negative
    line(c, 20, py + 70, W - 20, py + 70, INK, 3);
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx, py + 6); c.lineTo(cx - 34, py + 70); c.lineTo(cx + 34, py + 70); c.closePath(); c.fill(); c.stroke();
    c.save(); c.translate(cx, py); c.rotate(angle);
    c.fillStyle = '#E9DCC3'; c.fillRect(-half, -6, half * 2, 12); c.strokeRect(-half, -6, half * 2, 12);
    for (let d = 1; d <= 4; d++) for (const sgn of [-1, 1]) {
      line(c, sgn * d * S, -6, sgn * d * S, 6, INK2, 1.5);
      text(c, `${d} m`, sgn * d * S, 20, { size: 10, color: INK2, align: 'center' });
    }
    for (const [m, d, sgn, fill] of [[p.mL, p.dL, -1, A_FILL], [p.mR, p.dR, 1, B_FILL]]) {
      const s = 20 + 5 * m;
      c.fillStyle = fill; c.fillRect(sgn * d * S - s / 2, -6 - s, s, s); c.strokeRect(sgn * d * S - s / 2, -6 - s, s, s);
      text(c, `${m} kg`, sgn * d * S, -6 - s / 2, { size: m > 2 ? 11 : 9, color: labelOn(fill), align: 'center', bold: true });
    }
    c.restore();
    if (tau > 1.2) {
      const verdict = diff === 0 ? `${L} = ${R}, so it balances` : `${Math.max(L, R)} beats ${Math.min(L, R)}, so it tips ${diff > 0 ? 'left' : 'right'}`;
      text(c, verdict, cx, H - 15, { hand: true, color: PEN, size: 15, align: 'center' });
    }
  },
};

/* ---------- Pendulums: real periods, swing counters ---------- */

const swing = {
  duration: () => 6.5,
  draw(c, p, t) {
    const top = 30, S = 2.35;
    line(c, 80, top, 520, top, INK, 4);
    const ps = [
      { x: 190, L: p.LA, m: p.mA, a: p.aA, name: 'A', fill: A_FILL },
      { x: 460, L: p.LB, m: p.mB, a: p.aB, name: 'B', fill: B_FILL },
    ];
    for (const q of ps) {
      const T = period(q.L), len = q.L * S, a0 = (q.a * Math.PI) / 180;
      const th = a0 * Math.cos((2 * Math.PI * t) / T);
      line(c, q.x, top, q.x, top + len + 20, GRID, 1, [3, 4]);
      c.strokeStyle = LINE; c.lineWidth = 1; c.setLineDash([3, 4]);
      c.beginPath(); c.arc(q.x, top, len, Math.PI / 2 - a0, Math.PI / 2 + a0); c.stroke(); c.setLineDash([]);
      const bx = q.x + len * Math.sin(th), by = top + len * Math.cos(th);
      line(c, q.x, top, bx, by, INK, 2);
      ball(c, bx, by, radius(q.m), q.fill, q.name);
      const n = Math.floor(t / T);
      const info = t === 0 ? `${q.L} cm, ${q.m} kg, ${q.a}°` : `${n} swing${n === 1 ? '' : 's'}${t > T ? `, ${fmt(T)} s each` : ''}`;
      text(c, info, q.x, H - 14, { hand: t > 0, color: t > 0 ? PEN : INK, size: t > 0 ? 14 : 12, align: 'center', bold: t === 0 });
    }
    if (t > 0) clock(c, t);
  },
};

/* ---------- Rolling off a ledge: two ledges back to back, strobe images ---------- */

const FLY_SLOW = 3;
const fly = {
  duration: (p) => Math.max(fallTime(p.hA), fallTime(p.hB)) * FLY_SLOW + 1.2,
  draw(c, p, t) {
    const ground = H - 34, S = 66, cx = W / 2, tw = 30;
    for (let m = 1; m <= 3; m++) {
      line(c, 20, ground - m * S, W - 20, ground - m * S, GRID);
      text(c, `${m} m`, 24, ground - m * S - 10, { size: 10, color: INK2 });
    }
    // A tower with a ledge on each side: A leaves to the left, B to the right, so their paths never cross.
    c.fillStyle = '#E9DCC3'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx - tw, ground); c.lineTo(cx - tw, ground - p.hA * S); c.lineTo(cx, ground - p.hA * S);
    c.lineTo(cx, ground - p.hB * S); c.lineTo(cx + tw, ground - p.hB * S); c.lineTo(cx + tw, ground);
    c.closePath(); c.fill(); c.stroke();
    line(c, 20, ground, W - 20, ground, INK, 3);
    const real = t / FLY_SLOW;
    const bs = [
      { dir: -1, x0: cx - tw, h: p.hA, v: p.vA, name: 'A', fill: A_FILL },
      { dir: 1, x0: cx + tw, h: p.hB, v: p.vB, name: 'B', fill: B_FILL },
    ].map((b) => ({ ...b, r: 11, tl: fallTime(b.h) }));
    const pos = (b, s) => { const k = Math.min(s, b.tl); return [b.x0 + b.dir * (b.r + b.v * k * S), ground - (b.h - 0.5 * G * k * k) * S - b.r]; };
    const both = Math.min(real, bs[0].tl, bs[1].tl);
    for (let s = 0.08; s < both; s += 0.08) { const [x1, y1] = pos(bs[0], s), [x2, y2] = pos(bs[1], s); line(c, x1, y1, x2, y2, LINE, 1, [4, 4]); }
    for (const b of bs) {
      for (let s = 0.08; s < Math.min(real, b.tl); s += 0.08) { const [x, y] = pos(b, s); ball(c, x, y, b.r, b.fill, '', 0.16); }
      const [x, y] = pos(b, real);
      ball(c, x, y, b.r, b.fill, b.name);
      if (t === 0) {
        const tipX = x + b.dir * (16 + b.v * 14);
        if (b.v > 0) { line(c, x + b.dir * 13, y, tipX, y, PEN, 2.5); line(c, tipX, y, tipX - b.dir * 7, y - 5, PEN, 2.5); line(c, tipX, y, tipX - b.dir * 7, y + 5, PEN, 2.5); }
        text(c, `${b.v} m/s`, tipX + b.dir * 6, y - 16, { size: 11, bold: true, align: b.dir < 0 ? 'right' : 'left' });
      }
      if (real >= b.tl) text(c, `${b.name} landed at ${fmt(b.tl)} s`, 20, b.name === 'A' ? 22 : 46, { hand: true, color: PEN, size: 14 });
    }
    if (t > 0) clock(c, Math.min(real, Math.max(bs[0].tl, bs[1].tl)), FLY_SLOW);
  },
};

/* ---------- Floating: blocks drop into a tank and settle by density ---------- */

const float = {
  duration: () => 3.6,
  draw(c, p, t) {
    const left = 70, right = W - 70, surf = 150, bottom = H - 22;
    c.fillStyle = '#DCEBF8'; c.fillRect(left, surf, right - left, bottom - surf);
    const bs = [
      { x: 250, m: p.mA, v: p.vA, name: 'A', fill: A_FILL },
      { x: 390, m: p.mB, v: p.vB, name: 'B', fill: B_FILL },
    ];
    const t0 = 0.45;
    for (const b of bs) {
      const s = 13 * Math.cbrt(b.v), d = b.m / b.v, start = surf - 78;
      let yb; // y of the block's bottom edge
      if (t < t0) yb = start + (surf - start) * (t / t0) ** 2;
      else if (floats(b.m, b.v)) { const eq = surf + d * s, tau = t - t0; yb = eq + (surf - eq) * Math.exp(-2.6 * tau) * Math.cos(6.5 * tau); }
      else yb = surf + (bottom - surf) * easeOut((t - t0) / (1.6 / Math.sqrt(d)));
      yb = Math.min(yb, bottom);
      c.fillStyle = b.fill; c.strokeStyle = INK; c.lineWidth = 2;
      c.fillRect(b.x - s / 2, yb - s, s, s); c.strokeRect(b.x - s / 2, yb - s, s, s);
      text(c, b.name, b.x, yb - s / 2, { size: 14, color: labelOn(b.fill), align: 'center', bold: true });
      // Water drawn over the submerged part, so you can see how much of the block is under.
      const under = Math.max(0, yb - Math.max(surf, yb - s));
      if (under > 0) { c.fillStyle = 'rgba(120, 170, 220, 0.35)'; c.fillRect(b.x - s / 2, yb - under, s, under); }
      const settled = t > 2.2;
      const lx = b.name === 'A' ? 30 : W - 30, al = b.name === 'A' ? 'left' : 'right';
      text(c, `${b.name}: ${b.m} g, ${b.v} cm³`, lx, 26, { size: 12, bold: true, align: al });
      if (t > 0) text(c, `${b.m} ÷ ${b.v} = ${fmt(d)} g/cm³`, lx, 52, { hand: true, color: PEN, size: 14, align: al });
      if (settled) text(c, floats(b.m, b.v) ? `floats, ${Math.round(Math.min(d, 1) * 100)}% under` : 'sinks', lx, 76, { hand: true, color: PEN, size: 14, align: al });
    }
    line(c, left, surf, right, surf, '#6F9CCF', 2);
    c.strokeStyle = INK; c.lineWidth = 3;
    c.beginPath(); c.moveTo(left, 96); c.lineTo(left, bottom); c.lineTo(right, bottom); c.lineTo(right, 96); c.stroke();
    text(c, 'water: 1 g/cm³', right - 12, bottom - 14, { size: 10, color: INK2, align: 'right' });
  },
};

export const scenes = { fall, tip, swing, fly, float };

/* ---------- Running a scene ---------- */

function prepare(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
  const c = canvas.getContext('2d');
  textScale = 1.3 * Math.min(1.3, Math.max(1, 520 / (canvas.clientWidth || W)));
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  return c;
}
function frame(canvas, scene, p, t) {
  canvas.redraw = () => scene.draw(prepare(canvas), p, t); // kept so a resize can redraw at the new size
  canvas.redraw();
}
let resizing;
addEventListener('resize', () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => document.querySelectorAll('canvas.scene').forEach((cv) => !cv.raf && cv.redraw?.()), 150);
});

// Shows one moment of the experiment, for the time scrubber.
export function seek(canvas, scene, p, t) {
  cancelAnimationFrame(canvas.raf);
  canvas.raf = 0;
  frame(canvas, scene, p, t);
}

// The setup, before anything moves. Redrawn once the fonts arrive.
export function still(canvas, scene, p) {
  cancelAnimationFrame(canvas.raf);
  frame(canvas, scene, p, 0);
  document.fonts?.ready.then(() => { if (!canvas.raf) frame(canvas, scene, p, 0); });
}

// Plays the experiment once. With reduced motion, shows the final state straight away.
// onTick(t) lets the time scrubber follow along.
export function play(canvas, scene, p, onTick = () => {}) {
  cancelAnimationFrame(canvas.raf);
  const total = scene.duration(p);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { frame(canvas, scene, p, total); onTick(total); return; }
  let start = null;
  const tick = (now) => {
    start ??= now;
    const t = Math.min((now - start) / 1000, total);
    frame(canvas, scene, p, t);
    onTick(t);
    canvas.raf = t < total ? requestAnimationFrame(tick) : 0;
  };
  canvas.raf = requestAnimationFrame(tick);
}
