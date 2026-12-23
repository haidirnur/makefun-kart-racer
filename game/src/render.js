// Canvas2D renderer: sunset coast circuit, detailed top-down karts, HUD.
// Draws only from race state — screenshots are real frames of this code.
import { VIEW_W, VIEW_H, LAPS, ITEMS, clamp, fmtTime, mulberry } from './config.js';
import { standings } from './race.js';

const rng = mulberry(99);
const DECOR = Array.from({ length: 260 }, () => ({ x: rng() * 2440, y: rng() * 1640, k: rng(), s: 0.7 + rng() * 0.9 }));

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}
function text(ctx, s, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = 'rgba(20,16,40,0.55)';
  ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
}

function drawGround(ctx, cam) {
  const g = ctx.createLinearGradient(0, cam.y - 400, 0, cam.y + VIEW_H + 400);
  g.addColorStop(0, '#7fb069'); g.addColorStop(0.55, '#a7c957'); g.addColorStop(1, '#e9c46a');
  ctx.fillStyle = g; ctx.fillRect(cam.x - 60, cam.y - 60, VIEW_W + 120, VIEW_H + 120);
  // Mown stripes + scattered flowers/sand patches (deterministic decor).
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = -2; i < 16; i++) if ((i + Math.floor(cam.x / 160)) % 2 === 0)
    ctx.fillRect(Math.floor(cam.x / 160) * 160 + i * 160, cam.y - 60, 160, VIEW_H + 120);
  for (const d of DECOR) {
    if (d.x < cam.x - 80 || d.x > cam.x + VIEW_W + 80 || d.y < cam.y - 80 || d.y > cam.y + VIEW_H + 80) continue;
    if (d.k < 0.55) { ctx.fillStyle = d.k < 0.28 ? '#ffffff' : '#ffd6e0'; ctx.beginPath(); ctx.arc(d.x, d.y, 3.2 * d.s, 0, 7); ctx.fill(); }
    else if (d.k < 0.8) { ctx.fillStyle = 'rgba(233,196,106,0.5)'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 42 * d.s, 18 * d.s, d.k * 9, 0, 7); ctx.fill(); }
  }
}

function strokePath(ctx, pts, width, style, dash = null) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = style; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
}

function drawTrack(ctx, race, time) {
  const { pts, width, shortcut } = race.track;
  // Dirt shortcut first (under the tarmac joins), with a "JALAN PINTAS" sign.
  ctx.beginPath(); ctx.moveTo(shortcut.a.x, shortcut.a.y); ctx.lineTo(shortcut.b.x, shortcut.b.y);
  ctx.lineWidth = shortcut.width + 16; ctx.strokeStyle = '#9c6644'; ctx.lineCap = 'round'; ctx.stroke();
  ctx.lineWidth = shortcut.width; ctx.strokeStyle = '#c08552'; ctx.stroke();
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,240,200,0.65)'; ctx.setLineDash([16, 22]); ctx.stroke(); ctx.setLineDash([]);
  const mx = (shortcut.a.x + shortcut.b.x) / 2, my = (shortcut.a.y + shortcut.b.y) / 2;
  ctx.save(); ctx.translate(mx + 78, my); ctx.rotate(0.06);
  rr(ctx, -86, -20, 172, 40, 8); ctx.fillStyle = '#7f4f24'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffe8c2'; ctx.stroke();
  text(ctx, '⚠ JALAN PINTAS', 0, 1, 19, '#ffe8c2', 'center'); ctx.restore();

  strokePath(ctx, pts, width + 26, '#e63946');                       // kerb base
  strokePath(ctx, pts, width + 26, '#f8f9fa', [46, 46]);             // kerb stripes
  strokePath(ctx, pts, width, '#3d405b');                            // tarmac
  strokePath(ctx, pts, width - 14, '#454a6b');
  strokePath(ctx, pts, 5, 'rgba(255,255,255,0.75)', [34, 40]);       // centre dashes
  // Racing-line hint: a faint golden ribbon through the apexes.
  ctx.beginPath();
  pts.forEach((p, i) => { const off = Math.sin(i / pts.length * Math.PI * 10) * 38; const x = p.x + p.nx * off, y = p.y + p.ny * off; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.closePath(); ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(255,209,102,0.16)'; ctx.stroke();

  // Start/finish chequer line + gantry posts.
  const s = pts[0];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 12; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#141414' : '#ffffff';
    ctx.fillRect(-13 + r * 13, -width / 2 + c * (width / 12), 13, width / 12);
  }
  ctx.restore();
  for (const side of [-1, 1]) {
    const gx = s.x + s.nx * side * (width / 2 + 26), gy = s.y + s.ny * side * (width / 2 + 26);
    ctx.fillStyle = '#22223b'; ctx.fillRect(gx - 7, gy - 34, 14, 68);
    ctx.fillStyle = side < 0 ? '#ffd60a' : '#ef476f'; ctx.beginPath(); ctx.arc(gx, gy - 42, 13, 0, 7); ctx.fill();
  }
  text(ctx, 'FINISH', s.x + s.nx * (width / 2 + 58), s.y + s.ny * (width / 2 + 58), 24, '#ffffff', 'center');

  // Boost pads: glowing chevrons.
  for (const pad of race.track.pads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const pulse = 0.65 + Math.sin(time * 6) * 0.3;
    ctx.fillStyle = `rgba(0,187,249,${pulse})`;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 26 - 8, -34); ctx.lineTo(i * 26 + 16, 0); ctx.lineTo(i * 26 - 8, 34); ctx.lineTo(i * 26 - 20, 0); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  // Item boxes: floating gift cubes with a "?" — readable at speed.
  for (const box of race.track.boxes) {
    if (box.timer > 0) continue;
    const bob = Math.sin(time * 3.4 + box.x * 0.05) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(time * 2 + box.y) * 0.14);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 24 - bob, 20, 6, 0, 0, 7); ctx.fill();
    const grad = ctx.createLinearGradient(-20, -20, 20, 20);
    grad.addColorStop(0, '#ffe66d'); grad.addColorStop(1, '#ff9f1c');
    rr(ctx, -20, -20, 40, 40, 9); ctx.fillStyle = grad; ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.fillStyle = '#e63946'; ctx.fillRect(-20, -5, 40, 10); ctx.fillRect(-5, -20, 10, 40);
    text(ctx, '?', 0, 1, 27, '#ffffff', 'center');
    ctx.restore();
  }
}

function drawDecor(ctx, race, cam) {
  // Palm trees + beach umbrellas, kept off the tarmac by a distance check.
  for (const d of DECOR) {
    if (d.k < 0.8 || d.x < cam.x - 90 || d.x > cam.x + VIEW_W + 90 || d.y < cam.y - 90 || d.y > cam.y + VIEW_H + 90) continue;
    let onRoad = false;
    for (let i = 0; i < race.track.pts.length; i += 12) {
      const p = race.track.pts[i];
      if ((p.x - d.x) ** 2 + (p.y - d.y) ** 2 < 150 ** 2) { onRoad = true; break; }
    }
    if (onRoad) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(d.x + 10, d.y + 14, 30 * d.s, 10 * d.s, 0, 0, 7); ctx.fill();
    if (d.k < 0.92) {
      ctx.strokeStyle = '#7f4f24'; ctx.lineWidth = 7 * d.s; ctx.beginPath();
      ctx.moveTo(d.x, d.y + 16 * d.s); ctx.quadraticCurveTo(d.x + 8 * d.s, d.y - 8 * d.s, d.x + 16 * d.s, d.y - 22 * d.s); ctx.stroke();
      ctx.strokeStyle = '#2d6a4f'; ctx.lineWidth = 5 * d.s;
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2 + d.k * 20;
        ctx.beginPath(); ctx.moveTo(d.x + 16 * d.s, d.y - 22 * d.s);
        ctx.quadraticCurveTo(d.x + 16 * d.s + Math.cos(a) * 26 * d.s, d.y - 22 * d.s + Math.sin(a) * 16 * d.s - 8,
          d.x + 16 * d.s + Math.cos(a) * 44 * d.s, d.y - 22 * d.s + Math.sin(a) * 26 * d.s + 8); ctx.stroke();
      }
    } else {
      ctx.fillStyle = ['#ef476f', '#118ab2', '#ffd60a'][Math.floor(d.k * 40) % 3];
      ctx.beginPath(); ctx.arc(d.x, d.y, 32 * d.s, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7f4f24'; ctx.lineWidth = 4; ctx.beginPath();
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 6 * d.s, d.y + 26 * d.s); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    }
  }
}

function drawKart(ctx, kart, time) {
  ctx.save(); ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.beginPath(); ctx.ellipse(4, 8, 30, 17, kart.angle, 0, 7); ctx.fill();
  ctx.rotate(kart.angle);
  if (kart.star > 0) { ctx.fillStyle = `hsla(${(time * 320) % 360},95%,65%,0.45)`; ctx.beginPath(); ctx.arc(0, 0, 42, 0, 7); ctx.fill(); }
  // Wheels (front pair steers visibly).
  ctx.fillStyle = '#191919';
  for (const [wx, wy, front] of [[17, -19, 1], [17, 19, 1], [-17, -20, 0], [-17, 20, 0]]) {
    ctx.save(); ctx.translate(wx, wy); if (front) ctx.rotate(kart.steerVis * 0.45);
    rr(ctx, -10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#191919';
    ctx.restore();
  }
  // Body: nose, side pods, seat, spoiler.
  const body = ctx.createLinearGradient(-26, 0, 30, 0);
  body.addColorStop(0, kart.dark); body.addColorStop(0.55, kart.color); body.addColorStop(1, kart.color);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(32, 0); ctx.quadraticCurveTo(28, -15, 8, -16); ctx.lineTo(-20, -17);
  ctx.quadraticCurveTo(-29, -16, -29, 0); ctx.quadraticCurveTo(-29, 16, -20, 17); ctx.lineTo(8, 16);
  ctx.quadraticCurveTo(28, 15, 32, 0); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, -16, 9, 32);                       // racing stripe
  ctx.fillStyle = kart.dark; rr(ctx, -34, -22, 9, 44, 4); ctx.fill();          // spoiler
  ctx.fillStyle = '#22223b'; rr(ctx, -17, -11, 19, 22, 7); ctx.fill();          // seat
  ctx.fillStyle = kart.color; ctx.beginPath(); ctx.arc(-6, 0, 10.5, 0, 7); ctx.fill();  // driver suit
  ctx.fillStyle = kart.helmet; ctx.beginPath(); ctx.arc(-4, 0, 8.6, 0, 7); ctx.fill(); // helmet
  ctx.fillStyle = 'rgba(20,30,60,0.85)'; rr(ctx, 0, -6.5, 6, 13, 3); ctx.fill();        // visor
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(17, 0, 8.5, 0, 7); ctx.fill();    // number roundel
  text(ctx, String(kart.id + 1), 17, 0.5, 13, '#22223b', 'center');
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(76,201,240,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(76,201,240,0.16)'; ctx.fill();
  }
  if (kart.spin > 0) text(ctx, '💫', 0, -34, 24, '#fff', 'center');
  ctx.restore();
  // Name plate (unrotated, readable).
  const label = kart.player ? '▼ KAMU' : kart.name;
  ctx.font = '800 14px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(label).width + 16;
  rr(ctx, kart.x - w / 2, kart.y - 52, w, 21, 10);
  ctx.fillStyle = kart.player ? 'rgba(255,209,102,0.95)' : 'rgba(20,20,45,0.72)'; ctx.fill();
  text(ctx, label, kart.x, kart.y - 41, 14, kart.player ? '#3a2a00' : '#ffffff', 'center');
}

function drawMinimap(ctx, race) {
  const x = VIEW_W - 252, y = VIEW_H - 196, w = 232, h = 176;
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = 'rgba(16,18,40,0.72)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
  const sx = v => x + 14 + v / 2440 * (w - 28), sy = v => y + 12 + v / 1640 * (h - 24);
  ctx.beginPath();
  race.track.pts.forEach((p, i) => i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y)));
  ctx.closePath(); ctx.lineWidth = 7; ctx.strokeStyle = '#e9ecef'; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = '#8d6e63'; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(sx(race.track.shortcut.a.x), sy(race.track.shortcut.a.y));
  ctx.lineTo(sx(race.track.shortcut.b.x), sy(race.track.shortcut.b.y)); ctx.stroke(); ctx.setLineDash([]);
  for (const k of race.karts) {
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.player ? 7 : 5, 0, 7); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = k.player ? '#fff' : 'rgba(0,0,0,0.5)'; ctx.stroke();
  }
  text(ctx, 'PETA SIRKUIT', x + w / 2, y + 16, 13, '#cfe8ff', 'center');
}

function drawHUD(ctx, race, ui) {
  const player = race.karts[0];
  // Position + lap, top-left.
  rr(ctx, 18, 16, 252, 104, 16); ctx.fillStyle = 'rgba(16,18,40,0.78)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,209,102,0.8)'; ctx.stroke();
  text(ctx, `${player.place}`, 62, 58, 62, '#ffd166', 'center');
  text(ctx, `/ ${race.karts.length}`, 118, 72, 26, '#cfe8ff', 'left');
  text(ctx, `LAP ${player.lap}/${LAPS}`, 196, 44, 30, '#ffffff', 'center');
  text(ctx, `⏱ ${fmtTime(race.time)}`, 196, 80, 21, '#cfe8ff', 'center');
  text(ctx, `best ${fmtTime(player.bestLap)}`, 196, 104, 16, '#9fb7d9', 'center');
  // Item slot, top-centre.
  const item = player.item ? ITEMS[player.item] : null;
  rr(ctx, VIEW_W / 2 - 118, 16, 236, 76, 16);
  ctx.fillStyle = item ? 'rgba(60,30,10,0.88)' : 'rgba(16,18,40,0.66)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = item ? item.color : 'rgba(255,255,255,0.3)'; ctx.stroke();
  if (item) {
    text(ctx, item.icon, VIEW_W / 2 - 76, 54, 40, '#fff', 'center');
    text(ctx, item.label, VIEW_W / 2 + 22, 44, 21, '#ffffff', 'center');
    text(ctx, 'tekan X / tombol ITEM', VIEW_W / 2 + 22, 70, 14, '#ffd9a0', 'center');
  } else text(ctx, 'ambil kotak ? untuk item', VIEW_W / 2, 54, 19, '#cfe8ff', 'center');
  // Standings, top-right.
  rr(ctx, VIEW_W - 212, 16, 194, 196, 14); ctx.fillStyle = 'rgba(16,18,40,0.72)'; ctx.fill();
  text(ctx, 'KLASEMEN', VIEW_W - 115, 36, 16, '#ffd166', 'center');
  standings(race).forEach((k, i) => {
    const y = 62 + i * 19;
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(VIEW_W - 188, y, 6, 0, 7); ctx.fill();
    text(ctx, `${i + 1}. ${k.name}${k.finished ? ' 🏁' : ''}`, VIEW_W - 174, y, 16, k.player ? '#ffd166' : '#e8f1ff', 'left');
  });
  // Speed + drift charge, bottom-left.
  const kmh = Math.round(Math.abs(player.speed) * 0.36);
  text(ctx, `${kmh}`, 74, VIEW_H - 62, 52, '#ffffff', 'center');
  text(ctx, 'km/jam', 74, VIEW_H - 28, 16, '#cfe8ff', 'center');
  if (player.drift > 0) {
    rr(ctx, 140, VIEW_H - 52, 190, 18, 9); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
    rr(ctx, 142, VIEW_H - 50, 186 * clamp(player.drift / 1.1, 0, 1), 14, 7);
    ctx.fillStyle = player.drift > 1.1 ? '#fb8500' : '#4cc9f0'; ctx.fill();
    text(ctx, 'DRIFT BOOST…', 235, VIEW_H - 72, 16, '#ffffff', 'center');
  }
  if (player.boost > 0) text(ctx, '🔥 BOOST!', 235, VIEW_H - 100, 24, '#ffb703', 'center');
  if (player.offroad) text(ctx, '⚠ DI LUAR JALUR — melambat!', VIEW_W / 2, VIEW_H - 36, 20, '#ffe66d', 'center');
  if (race.messageT > 0) text(ctx, race.message, VIEW_W / 2, 170, 44, '#ffd166', 'center');
  drawMinimap(ctx, race);
  if (ui.toastT > 0) text(ctx, ui.toast, VIEW_W / 2, 128, 26, '#ffffff', 'center');
}

export function render(ctx, race, ui, time) {
  const player = race.karts[0];
  const lookX = clamp(player.vx * 0.35, -130, 130), lookY = clamp(player.vy * 0.35, -90, 90);
  const cam = {
    x: clamp(player.x + lookX - VIEW_W / 2, -40, 2440 - VIEW_W + 40),
    y: clamp(player.y + lookY - VIEW_H / 2, -40, 1640 - VIEW_H + 40),
  };
  if (ui.camOverride) { cam.x = ui.camOverride.x; cam.y = ui.camOverride.y; }
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save(); ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, cam);
  drawTrack(ctx, race, time);
  drawDecor(ctx, race, cam);
  for (const p of race.peels) text(ctx, '🍌', p.x, p.y, 30, '#fff', 'center');
  for (const p of race.particles) {
    ctx.globalAlpha = clamp(p.life * 2.4, 0, 1); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }
  for (const pr of race.projectiles) {
    const grad = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, 22);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.5, '#fb8500'); grad.addColorStop(1, 'rgba(230,57,70,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(pr.x, pr.y, 22, 0, 7); ctx.fill();
    text(ctx, '🔥', pr.x, pr.y, 24, '#fff', 'center');
  }
  [...race.karts].sort((a, b) => a.y - b.y).forEach(k => drawKart(ctx, k, time));
  ctx.restore();

  // Sunset vignette.
  const v = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  v.addColorStop(0, 'rgba(255,140,60,0)'); v.addColorStop(1, 'rgba(90,30,80,0.28)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (race.state !== 'title' && race.state !== 'results') drawHUD(ctx, race, ui);

  if (race.state === 'grid') {
    const n = Math.ceil(race.countdown - 0.6);
    rr(ctx, VIEW_W / 2 - 340, 108, 680, 148, 20); ctx.fillStyle = 'rgba(16,18,40,0.82)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,209,102,0.85)'; ctx.stroke();
    text(ctx, n > 0 ? String(n) : 'SIAP…', VIEW_W / 2 - 252, 182, 96, '#ffd166', 'center');
    text(ctx, '🏁 GRID START', VIEW_W / 2 + 58, 152, 38, '#ffffff', 'center');
    text(ctx, '3 lap — rebut finis pertama!', VIEW_W / 2 + 58, 192, 24, '#ffd166', 'center');
    text(ctx, 'Gas ↑/W · Belok ←→/AD · Drift SHIFT · Item X', VIEW_W / 2 + 58, 226, 19, '#cfe8ff', 'center');
  }
  if (race.state === 'title') {
    ctx.fillStyle = 'rgba(18,14,44,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, '🌅 SENJA SLIPSTREAM', VIEW_W / 2, 196, 76, '#ffd166', 'center');
    text(ctx, 'Balap kart pesisir — drift, item comeback, jalan pintas tanah!', VIEW_W / 2, 262, 27, '#ffffff', 'center');
    rr(ctx, VIEW_W / 2 - 330, 300, 660, 196, 20); ctx.fillStyle = 'rgba(16,18,40,0.88)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,209,102,0.8)'; ctx.stroke();
    const lines = [
      '🏁  3 lap melawan 7 rival — kamu start posisi 4, rebut finis pertama!',
      '🎁  Kotak ? memberi item: makin belakang, makin kuat item-nya.',
      '🌀  Tahan SHIFT sambil belok untuk drift, lepas untuk BOOST.',
      '⚠  Jalan pintas tanah memotong loop timur — kasar tapi cepat.',
      '⌨  ↑/W gas · ↓/S rem · ←→/AD belok · X item · P jeda · R ulang',
    ];
    lines.forEach((l, i) => text(ctx, l, VIEW_W / 2, 338 + i * 34, 21, '#e8f1ff', 'center', 600));
    text(ctx, '▶  KLIK / ENTER UNTUK BALAPAN', VIEW_W / 2, 556, 34, '#7CFC9A', 'center');
  }
  if (ui.paused) {
    ctx.fillStyle = 'rgba(10,10,30,0.62)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, '⏸ JEDA', VIEW_W / 2, 300, 64, '#ffd166', 'center');
    text(ctx, 'P / Esc untuk lanjut · R untuk ulang balapan', VIEW_W / 2, 366, 24, '#ffffff', 'center');
  }
  if (race.state === 'results') {
    ctx.fillStyle = 'rgba(18,14,44,0.58)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const place = player.place;
    text(ctx, place === 1 ? '🏆 MENANG! FINIS PERTAMA!' : `🏁 FINIS POSISI ${place}`, VIEW_W / 2, 118, 58, place === 1 ? '#ffd60a' : '#ffffff', 'center');
    rr(ctx, VIEW_W / 2 - 300, 162, 600, 392, 20); ctx.fillStyle = 'rgba(16,18,40,0.92)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,209,102,0.85)'; ctx.stroke();
    text(ctx, 'HASIL AKHIR — 3 LAP', VIEW_W / 2, 196, 24, '#ffd166', 'center');
    standings(race).forEach((k, i) => {
      const y = 238 + i * 38;
      ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(VIEW_W / 2 - 248, y, 11, 0, 7); ctx.fill();
      text(ctx, `${i + 1}.`, VIEW_W / 2 - 218, y, 24, '#cfe8ff', 'left');
      text(ctx, k.name, VIEW_W / 2 - 178, y, 24, k.player ? '#ffd166' : '#ffffff', 'left');
      text(ctx, k.finished ? fmtTime(k.finishTime) : `lap ${k.lap} · masih balapan`, VIEW_W / 2 + 252, y, 22, '#cfe8ff', 'right');
    });
    text(ctx, `Waktu kamu ${fmtTime(player.finishTime)} · lap terbaik ${fmtTime(player.bestLap)}`, VIEW_W / 2, 596, 23, '#ffffff', 'center');
    text(ctx, '▶  ENTER / R UNTUK BALAPAN LAGI', VIEW_W / 2, 644, 28, '#7CFC9A', 'center');
  }
}
