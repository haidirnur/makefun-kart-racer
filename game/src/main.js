// Boot + game loop: title → grid countdown → 3 laps → results → race again.
import { VIEW_W, VIEW_H } from './config.js';
import { createRace, stepRace } from './race.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { applyShot } from './shots.js';
import { startAudio, engineSound, sfx } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W; canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

let race = createRace(seed);
race.state = 'title';
const ui = { paused: false, toast: '', toastT: 0, camOverride: null };
let lastCount = 99;

function newRace() {
  race = createRace(seed + Math.floor(Math.random() * 1000));
  race.state = 'grid'; race.countdown = 3.6;
  ui.paused = false; lastCount = 99;
}
function toast(msg) { ui.toast = msg; ui.toastT = 2.2; }

const input = createInput(startAudio, action => {
  if (action === 'confirm' && (race.state === 'title' || race.state === 'results')) newRace();
  if (action === 'pause' && race.state === 'racing') ui.paused = !ui.paused;
  if (action === 'restart' && race.state !== 'title') newRace();
  if (action === 'help' && race.state === 'racing') toast('↑ gas · ←→ belok · SHIFT drift · X item · P jeda');
});
canvas.addEventListener('pointerdown', () => {
  startAudio();
  if (race.state === 'title' || race.state === 'results') newRace();
});

if (shot) { applyShot(race, shot); document.body.classList.add('shot'); }

let prev = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - prev) / 1000); prev = now;
  if (shot) { render(ctx, race, ui, 12.5); return; }   // frozen deterministic pose
  if (!ui.paused) {
    acc += dt;
    const step = 1 / 60;
    while (acc >= step) {
      acc -= step;
      const before = race.state;
      stepRace(race, input, step);
      if (race.state === 'grid') {
        const n = Math.ceil(race.countdown - 0.6);
        if (n !== lastCount && n > 0) { lastCount = n; sfx.count(); }
      }
      for (const e of race.events) {
        if (e.type === 'go') sfx.go();
        if (e.kart && e.kart.player) {
          if (e.type === 'item') { sfx.item(); toast('🎁 Item didapat! Tekan X'); }
          if (e.type === 'driftboost') sfx.boost();
          if (e.type === 'hit') { sfx.hit(); toast('💫 Kena! Berputar sekali…'); }
          if (e.type === 'blocked') toast('☂ Payung menahan serangan!');
          if (e.type === 'lap' && e.lap <= 3) { sfx.lap(); toast(e.lap === 3 ? '🏁 LAP TERAKHIR!' : `LAP ${e.lap}`); }
          if (e.type === 'finish') sfx.finish();
        }
        if (e.type === 'use' && e.kart.player && (e.item === 'sambal' || e.item === 'bintang')) sfx.boost();
      }
      if (before !== 'results' && race.state === 'results') toast('');
    }
    ui.toastT = Math.max(0, ui.toastT - dt);
  }
  engineSound(race.karts[0].speed / 430, race.state === 'racing' && !ui.paused);
  render(ctx, race, ui, now / 1000);
}
requestAnimationFrame(frame);
