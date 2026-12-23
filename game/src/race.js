// Race simulation: kart physics, drift boost, AI rivals, items and laps.
// Pure logic (no DOM/canvas) so work/smoke.mjs can drive it headlessly.
import { RACERS, LAPS, clamp, angDiff, mulberry } from './config.js';
import { buildTrack, pointAt, nearestOnTrack, shortcutInfo, SAMPLES } from './track.js';

const MAX_SPEED = 430;          // px/s on tarmac
const ACCEL = 340, BRAKE = 520, REVERSE = -120;

export function createRace(seed = 7) {
  const track = buildTrack();
  const rng = mulberry(seed);
  const karts = RACERS.map((r, i) => {
    // Grid: two columns behind the start line, player starts 4th — a finish
    // you can cross first has to be earned through the pack.
    const order = [3, 0, 1, 2, 4, 5, 6, 7][i];
    const row = Math.floor(order / 2), col = order % 2;
    const idx = -26 - row * 17, off = col ? 46 : -46;
    const p = pointAt(track, idx, off);
    return {
      ...r, id: i, x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0, speed: 0,
      index: ((idx % SAMPLES) + SAMPLES) % SAMPLES, progress: idx, lap: 1,
      item: null, itemTimer: 0, boost: 0, shield: 0, star: 0, spin: 0,
      drift: 0, driftDir: 0, offroad: false, finished: false, finishTime: null,
      lapStart: 0, lastLap: null, bestLap: null, place: order + 1, gridOrder: order,
      aiOffset: (rng() - 0.5) * 90, aiPhase: rng() * 9, aiItemAt: 0, steerVis: 0,
    };
  });
  return {
    track, karts, rng, time: 0, state: 'grid', countdown: 3.6, message: '', messageT: 0,
    projectiles: [], peels: [], particles: [], events: [], seed,
  };
}

export function standings(race) {
  return [...race.karts].sort((a, b) =>
    (b.finished - a.finished) ||
    (a.finished && b.finished ? a.finishTime - b.finishTime : (b.progress - a.progress) || (a.gridOrder - b.gridOrder)));
}

function giveItem(race, kart) {
  // Comeback weighting: the further back you are, the stronger the pull.
  const place = kart.place, r = race.rng();
  let item;
  if (place <= 2) item = r < 0.45 ? 'pisang' : r < 0.8 ? 'payung' : 'sambal';
  else if (place <= 5) item = r < 0.3 ? 'sambal' : r < 0.55 ? 'bara' : r < 0.8 ? 'payung' : 'pisang';
  else item = r < 0.38 ? 'bintang' : r < 0.72 ? 'sambal' : 'bara';
  kart.item = item;
  race.events.push({ type: 'item', kart, item });
}

export function useItem(race, kart) {
  if (!kart.item || kart.spin > 0 || kart.finished) return;
  const item = kart.item; kart.item = null;
  if (item === 'sambal') { kart.boost = Math.max(kart.boost, 1.5); }
  if (item === 'payung') { kart.shield = 9; }
  if (item === 'bintang') { kart.star = 6; kart.boost = Math.max(kart.boost, 6); }
  if (item === 'pisang') {
    race.peels.push({ x: kart.x - Math.cos(kart.angle) * 44, y: kart.y - Math.sin(kart.angle) * 44, owner: kart.id, age: 0 });
  }
  if (item === 'bara') {
    const ahead = standings(race).filter(k => k !== kart && !k.finished && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    race.projectiles.push({
      x: kart.x + Math.cos(kart.angle) * 40, y: kart.y + Math.sin(kart.angle) * 40,
      angle: kart.angle, speed: 620, owner: kart.id, target: ahead ? ahead.id : -1, age: 0,
    });
  }
  race.events.push({ type: 'use', kart, item });
}

function hitKart(race, kart, source) {
  if (kart.star > 0 || kart.spin > 0 || kart.finished) return false;
  if (kart.shield > 0) { kart.shield = 0; race.events.push({ type: 'blocked', kart }); return true; }
  kart.spin = 1.15; kart.boost = 0; kart.drift = 0;   // one clean spin, then you drive again
  race.events.push({ type: 'hit', kart, source });
  return true;
}

function aiInput(race, kart, dt) {
  const look = 46 + Math.abs(kart.speed) * 0.16;
  const wobble = Math.sin(race.time * 0.7 + kart.aiPhase) * 26;
  const target = pointAt(race.track, kart.index + look, clamp(kart.aiOffset + wobble, -66, 66));
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angDiff(want, kart.angle);
  const input = { gas: true, brake: Math.abs(diff) > 1.05 && kart.speed > 240, steer: clamp(diff * 2.4, -1, 1), drift: Math.abs(diff) > 0.55 && kart.speed > 300, item: false };
  // AI spends items: boosts on straights, peels when someone is close behind.
  if (kart.item && race.time > kart.aiItemAt) {
    const behind = race.karts.some(k => k !== kart && kart.progress - k.progress > 0 && kart.progress - k.progress < 60);
    if (kart.item === 'pisang' ? behind : Math.abs(diff) < 0.5) input.item = true;
    else kart.aiItemAt = race.time + 0.8;
  }
  return input;
}

function stepKart(race, kart, input, dt) {
  const track = race.track;
  if (kart.spin > 0) { kart.spin -= dt; kart.angle += dt * 9; input = { gas: false, brake: true, steer: 0, drift: false }; }
  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.star = Math.max(0, kart.star - dt);

  const cut = shortcutInfo(track, kart.x, kart.y);
  const near = nearestOnTrack(track, kart.x, kart.y, kart.index);
  const onCut = cut.dist < track.shortcut.width / 2 && cut.t > 0.02 && cut.t < 0.98;
  kart.offroad = !onCut && Math.abs(near.lateral) > track.width / 2;
  kart.onCut = onCut;

  // Rubber-banding is gentle and capped: races stay close, skill still wins.
  const leader = Math.max(...race.karts.map(k => k.progress));
  const rubber = kart.player ? 1 : clamp(1 + (leader - kart.progress) / SAMPLES * 0.10, 0.96, 1.07);
  let top = MAX_SPEED * (kart.player ? 1 : kart.skill * rubber);
  if (kart.offroad) top *= 0.42; else if (onCut) top *= 0.78;
  if (kart.boost > 0) top = Math.max(top, 590);

  if (input.gas) kart.speed += (kart.boost > 0 ? ACCEL * 1.7 : ACCEL) * dt;
  else kart.speed -= 130 * dt;
  if (input.brake) kart.speed -= BRAKE * dt;
  kart.speed -= kart.speed * (kart.offroad ? 1.5 : 0.35) * dt;
  kart.speed = Math.max(REVERSE, kart.speed);
  if (kart.speed > top) kart.speed = Math.max(top, kart.speed - 300 * dt);

  // Steering bites harder at speed; drifting trades grip for a charged boost.
  const steerAuthority = clamp(Math.abs(kart.speed) / 240, 0, 1) * Math.sign(kart.speed || 1);
  const drifting = input.drift && Math.abs(input.steer) > 0.25 && kart.speed > 195 && kart.spin <= 0;
  if (drifting) {
    if (kart.drift === 0) kart.driftDir = Math.sign(input.steer);
    kart.drift += dt;
    kart.speed = Math.max(kart.speed, 285);   // a held drift keeps its momentum
    kart.angle += kart.driftDir * 2.55 * steerAuthority * dt;
    if (race.rng() < 0.75) race.particles.push({ x: kart.x - Math.cos(kart.angle) * 22, y: kart.y - Math.sin(kart.angle) * 22, vx: (race.rng() - 0.5) * 90, vy: (race.rng() - 0.5) * 90, life: 0.45, color: kart.drift > 1.1 ? '#fb8500' : '#4cc9f0', size: 5 });
  } else {
    if (kart.drift > 0.55) { kart.boost = Math.max(kart.boost, kart.drift > 1.1 ? 1.15 : 0.65); race.events.push({ type: 'driftboost', kart }); }
    kart.drift = 0;
    kart.angle += input.steer * 2.15 * steerAuthority * dt;
  }
  kart.steerVis = input.steer;

  // Velocity blends toward heading; the leftover slide is the drift feel.
  const grip = drifting ? 2.2 : 7.5;
  const tx = Math.cos(kart.angle) * kart.speed, ty = Math.sin(kart.angle) * kart.speed;
  kart.vx += (tx - kart.vx) * Math.min(1, grip * dt);
  kart.vy += (ty - kart.vy) * Math.min(1, grip * dt);
  kart.x += kart.vx * dt; kart.y += kart.vy * dt;
  kart.x = clamp(kart.x, 60, 2380); kart.y = clamp(kart.y, 60, 1580);
  if (kart.boost > 0 && race.rng() < 0.9)
    race.particles.push({ x: kart.x - Math.cos(kart.angle) * 28, y: kart.y - Math.sin(kart.angle) * 28, vx: -kart.vx * 0.25, vy: -kart.vy * 0.25, life: 0.35, color: kart.star > 0 ? '#ffd60a' : '#ff7b00', size: 8 });

  // Progress: unwrap the centreline index; the shortcut maps onto the lap.
  const prevProgress = kart.progress;
  if (onCut) {
    const span = track.shortcut.ib - track.shortcut.ia;
    const mapped = track.shortcut.ia + span * cut.t;
    const lapBase = Math.floor(prevProgress / SAMPLES) * SAMPLES;
    let cand = lapBase + mapped;
    if (cand < prevProgress - SAMPLES / 2) cand += SAMPLES;
    kart.progress = Math.max(prevProgress - 4, cand);
    kart.index = Math.round(mapped) % SAMPLES;
  } else {
    let delta = near.index - kart.index;
    if (delta > SAMPLES / 2) delta -= SAMPLES;
    if (delta < -SAMPLES / 2) delta += SAMPLES;
    kart.progress += clamp(delta, -30, 30);
    kart.index = near.index;
  }
  const lapNow = Math.floor(kart.progress / SAMPLES) + 1;
  if (lapNow > kart.lap && kart.progress > 0) {
    kart.lastLap = race.time - kart.lapStart; kart.lapStart = race.time;
    if (kart.lap >= 1 && (kart.bestLap == null || kart.lastLap < kart.bestLap)) kart.bestLap = kart.lastLap;
    kart.lap = lapNow;
    race.events.push({ type: 'lap', kart, lap: lapNow });
    if (lapNow > LAPS && !kart.finished) {
      kart.finished = true; kart.finishTime = race.time;
      race.events.push({ type: 'finish', kart });
    }
  }
  kart.lap = clamp(lapNow, 1, LAPS);
}

export function stepRace(race, playerInput, dt) {
  race.events.length = 0;
  if (race.state === 'grid') {
    race.countdown -= dt;
    if (race.countdown <= 0) { race.state = 'racing'; race.message = 'GO!'; race.messageT = 1.1; race.events.push({ type: 'go' }); }
    return race;
  }
  if (race.state !== 'racing') return race;
  race.time += dt;
  race.messageT = Math.max(0, race.messageT - dt);

  for (const kart of race.karts) {
    const input = kart.finished ? { gas: true, brake: false, steer: 0, drift: false }
      : kart.player ? playerInput : aiInput(race, kart, dt);
    if (input.item) useItem(race, kart);
    stepKart(race, kart, input, dt);
  }
  // Kart-to-kart bumps: soft push apart, star karts spin whoever they touch.
  for (let i = 0; i < race.karts.length; i++) for (let j = i + 1; j < race.karts.length; j++) {
    const a = race.karts[i], b = race.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 40) {
      const push = (40 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      if (a.star > 0) hitKart(race, b, 'bintang');
      if (b.star > 0) hitKart(race, a, 'bintang');
    }
  }
  // Item boxes, boost pads, peels, projectiles.
  for (const box of race.track.boxes) {
    box.timer = Math.max(0, box.timer - dt);
    if (box.timer > 0) continue;
    for (const kart of race.karts) {
      if (!kart.item && !kart.finished && Math.hypot(kart.x - box.x, kart.y - box.y) < 34) {
        giveItem(race, kart); box.timer = 6; break;
      }
    }
  }
  for (const pad of race.track.pads) for (const kart of race.karts)
    if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 46) kart.boost = Math.max(kart.boost, 0.9);
  race.peels = race.peels.filter(p => {
    p.age += dt;
    for (const kart of race.karts)
      if (kart.id !== p.owner && p.age > 0.4 && Math.hypot(kart.x - p.x, kart.y - p.y) < 30)
        return !hitKart(race, kart, 'pisang');
    return p.age < 45;
  });
  race.projectiles = race.projectiles.filter(pr => {
    pr.age += dt;
    const target = race.karts[pr.target];
    if (target && !target.finished) {
      const want = Math.atan2(target.y - pr.y, target.x - pr.x);
      pr.angle += clamp(angDiff(want, pr.angle), -2.6 * dt, 2.6 * dt);
    }
    pr.x += Math.cos(pr.angle) * pr.speed * dt;
    pr.y += Math.sin(pr.angle) * pr.speed * dt;
    if (race.rng() < 0.9) race.particles.push({ x: pr.x, y: pr.y, vx: 0, vy: 0, life: 0.3, color: '#fb8500', size: 7 });
    for (const kart of race.karts)
      if (kart.id !== pr.owner && Math.hypot(kart.x - pr.x, kart.y - pr.y) < 32)
        return !hitKart(race, kart, 'bara');
    return pr.age < 7;
  });
  race.particles = race.particles.filter(p => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.life > 0; });

  standings(race).forEach((k, i) => k.place = i + 1);
  const player = race.karts[0];
  if (player.finished) race.state = 'results';
  return race;
}
