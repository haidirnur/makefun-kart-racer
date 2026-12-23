// Deterministic screenshot poses (?shot=cover|grid|action|finish).
// Each pose arranges real race state — same physics/render code, no mock-ups.
import { pointAt, SAMPLES } from './track.js';
import { standings } from './race.js';

function place(race, kart, index, offset, speed = 360) {
  const p = pointAt(race.track, index, offset);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed; kart.vy = Math.sin(p.angle) * speed;
  kart.speed = speed;
  kart.index = ((Math.round(index) % SAMPLES) + SAMPLES) % SAMPLES;
  kart.progress = index;
}
function refresh(race) { standings(race).forEach((k, i) => k.place = i + 1); }

export function applyShot(race, shot) {
  const [player, ...rivals] = race.karts;
  if (shot === 'grid') {
    race.state = 'grid'; race.countdown = 2.6;
    return;
  }
  if (shot === 'cover') {
    // Mid-race pack on lap 2, player 3rd chasing, item in hand, boxes ahead.
    race.state = 'racing'; race.time = 74.3;
    const base = SAMPLES + Math.floor(0.285 * SAMPLES);
    place(race, rivals[0], base + 34, -30, 392);
    place(race, rivals[1], base + 18, 38, 384);
    place(race, player, base, -8, 398);
    place(race, rivals[2], base - 20, 44, 376);
    place(race, rivals[3], base - 38, -48, 368);
    place(race, rivals[4], base - 58, 10, 360);
    place(race, rivals[5], base - 80, -34, 352);
    place(race, rivals[6], base - 102, 40, 344);
    race.karts.forEach(k => { k.lap = 2; k.lapStart = 38; });
    player.bestLap = 36.4; player.item = 'bara'; player.boost = 0.8;
    rivals[1].shield = 5;
    refresh(race);
    return;
  }
  if (shot === 'action') {
    // Drift charge + a Bola Bara in flight + peel dropped, near the shortcut mouth.
    race.state = 'racing'; race.time = 112.6;
    const base = SAMPLES * 2 + race.track.shortcut.ia - 46;
    place(race, rivals[0], base + 42, 20, 388);
    place(race, player, base, -34, 402);
    place(race, rivals[1], base - 24, 40, 374);
    place(race, rivals[2], base - 48, -12, 366);
    place(race, rivals[3], base - 74, 48, 356);
    place(race, rivals[4], base - 98, -44, 348);
    place(race, rivals[5], base - 124, 16, 340);
    place(race, rivals[6], base - 150, -20, 332);
    race.karts.forEach(k => { k.lap = 3; k.lapStart = 76; });
    player.bestLap = 35.8; player.drift = 0.92; player.driftDir = 1; player.steerVis = 0.9;
    player.angle += 0.34;
    race.projectiles.push({ x: player.x + 150, y: player.y - 66, angle: player.angle, speed: 620, owner: 0, target: 1, age: 0.4 });
    race.peels.push({ x: player.x - 90, y: player.y + 70, owner: 2, age: 2 });
    for (let i = 0; i < 26; i++)
      race.particles.push({ x: player.x - 20 - i * 4, y: player.y + 16 + Math.sin(i) * 7, vx: 0, vy: 0, life: 0.45, color: i % 2 ? '#4cc9f0' : '#fb8500', size: 6 });
    refresh(race);
    return;
  }
  if (shot === 'finish') {
    // Player has just crossed first; results board over the finish straight.
    race.state = 'results'; race.time = 108.4;
    place(race, player, SAMPLES * 3 + 16, -10, 300);
    rivals.forEach((k, i) => place(race, k, SAMPLES * 3 - 14 - i * 22, i % 2 ? 42 : -42, 320 - i * 8));
    race.karts.forEach(k => { k.lap = 3; });
    player.finished = true; player.finishTime = 108.4; player.bestLap = 34.9;
    rivals.forEach((k, i) => { if (i < 3) { k.finished = true; k.finishTime = 110.2 + i * 1.7; } });
    refresh(race);
  }
}
