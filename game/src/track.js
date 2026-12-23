// Track geometry: a closed Catmull-Rom circuit on a sunset coast, plus a dirt
// shortcut that cuts the eastern loop. Pure math, no DOM — unit-testable.
import { TRACK_WIDTH, clamp } from './config.js';

const CONTROL = [
  [430, 1180], [400, 760], [610, 470], [1020, 360], [1400, 500], [1720, 360],
  [2050, 560], [2020, 1020], [1660, 1240], [1260, 1080], [920, 1340], [610, 1330],
];
export const SAMPLES = 720;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map(i => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t +
    (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 +
    (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}

export function buildTrack() {
  const pts = [];
  const n = CONTROL.length, per = SAMPLES / n;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i], p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) { const [x, y] = catmull(p0, p1, p2, p3, j / per); pts.push({ x, y }); }
  }
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[i], b = pts[(i + 1) % SAMPLES];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    a.nx = -Math.sin(a.angle); a.ny = Math.cos(a.angle);
    a.dist = length; length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  // Shortcut: from the north-east straight down to the south-east return,
  // skipping the whole eastern hairpin. Rough ground, big reward.
  const near = (x, y) => { let bi = 0, bd = 1e18; pts.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; };
  const cutA = near(1660, 385), cutB = near(1690, 1215);
  const shortcut = { a: pts[cutA], b: pts[cutB], ia: cutA, ib: cutB, width: 92 };
  // Item-box rows and boost pads at fixed fractions of a lap.
  const boxes = [], pads = [];
  for (const f of [0.10, 0.30, 0.52, 0.74, 0.90])
    for (const off of [-52, 0, 52]) { const p = pts[Math.floor(f * SAMPLES)]; boxes.push({ x: p.x + p.nx * off, y: p.y + p.ny * off, timer: 0 }); }
  for (const f of [0.20, 0.63, 0.83]) { const p = pts[Math.floor(f * SAMPLES)]; pads.push({ x: p.x, y: p.y, angle: p.angle }); }
  return { pts, length, width: TRACK_WIDTH, shortcut, boxes, pads, startIndex: 0 };
}

export function pointAt(track, index, offset = 0) {
  const p = track.pts[((Math.round(index) % SAMPLES) + SAMPLES) % SAMPLES];
  return { x: p.x + p.nx * offset, y: p.y + p.ny * offset, angle: p.angle };
}

// Distance from a point to the shortcut segment, with its 0..1 parameter.
export function shortcutInfo(track, x, y) {
  const { a, b } = track.shortcut;
  const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
  const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / len2, 0, 1);
  const px = a.x + dx * t, py = a.y + dy * t;
  return { t, dist: Math.hypot(x - px, y - py), angle: Math.atan2(dy, dx) };
}

// Nearest centreline sample, searching a window around the last known index so
// progress never teleports across the infield. Returns index + lateral offset.
export function nearestOnTrack(track, x, y, hint) {
  let best = hint, bd = Infinity;
  for (let k = -70; k <= 130; k++) {
    const i = ((hint + k) % SAMPLES + SAMPLES) % SAMPLES, p = track.pts[i];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  const p = track.pts[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: best, lateral, dist: Math.sqrt(bd) };
}
