// main.js — Pepper Cove Kart Clash race control: title → countdown on the grid →
// three laps against seven rivals → results. Owns the clock, lap and finish
// detection, camera, particles, and the deterministic shot/bot modes used to
// play-test and photograph the game headlessly (?shot=grid|race|item|finish,
// ?bot=1&seed=N autopilot).

import { LAP_LENGTH, START_S, TOTAL_LAPS, WORLD, locateOnTrack, pointAtDistance } from './track.js';
import { RACERS, createKart, rankKarts } from './karts.js';
import { collideKarts, driveKart, spinKart } from './physics.js';
import { ITEMS, collectItemBoxes, createItemWorld, updateProjectiles, useItem } from './items.js';
import { aiInput } from './ai.js';
import { drawItemBoxes, drawKart, drawParticles, drawProjectiles, drawSkidMarks, drawWorld, spawnBurst } from './render.js';
import { drawHud } from './hud.js';
import { drawCountdown, drawResults, drawTitle } from './screens.js';
import { attachInput, playerInput, restartPressed, takeConfirm } from './input.js';
import { engineSound, sfx, startAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const BOT = params.get('bot') === '1';
let seed = Number(params.get('seed') || 7);
const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

const view = { w: 1280, h: 720 };
function resize() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = view.w;
  canvas.height = view.h;
}
window.addEventListener('resize', resize);
resize();

const race = {
  phase: 'title',        // title | countdown | racing | results
  time: 0,               // race clock, seconds since GO
  countdownEnd: 0,
  lastCount: 4,
  karts: [],
  world: createItemWorld(),
  particles: [],
  skidMarks: [],
  message: '', messageUntil: 0,
  order: [],
  frames: 0, fps: 0, fpsAt: performance.now(),
};
const camera = { x: 0, y: 0, w: view.w, h: view.h };
let player = null;
let audioStarted = false;

function announce(text, seconds = 2.2) {
  race.message = text;
  race.messageUntil = race.time + seconds;
  const status = document.getElementById('status');
  if (status) status.textContent = text;
}

function resetRace() {
  // You start 5th on the grid: places to gain, rivals ahead worth shelling.
  const gridPlaces = [4, 0, 2, 1, 5, 7, 3, 6];
  race.karts = RACERS.map((racer, i) => createKart(racer, gridPlaces[i]));
  player = race.karts[0];
  race.world = createItemWorld();
  race.particles = [];
  race.skidMarks = [];
  race.time = 0;
  race.message = '';
  race.order = rankKarts(race.karts);
  snapCameraTo(player);
}

function startCountdown(now) {
  resetRace();
  race.phase = 'countdown';
  race.countdownEnd = now + 3.4;
  race.lastCount = 4;
}

function snapCameraTo(kart) {
  camera.x = clamp(kart.x - view.w / 2, 0, Math.max(0, WORLD.width - view.w));
  camera.y = clamp(kart.y - view.h / 2, 0, Math.max(0, WORLD.height - view.h));
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function followCamera(dt) {
  const lead = 0.32;
  const tx = clamp(player.x + player.vx * lead - view.w / 2, 0, Math.max(0, WORLD.width - view.w));
  const ty = clamp(player.y + player.vy * lead - view.h / 2, 0, Math.max(0, WORLD.height - view.h));
  const ease = Math.min(1, dt * 5);
  camera.x += (tx - camera.x) * ease;
  camera.y += (ty - camera.y) * ease;
  camera.w = view.w; camera.h = view.h;
}

// Lap and finish detection from each kart's distance along the lap: crossing the
// start line wraps lapS from near LAP_LENGTH back to near zero.
function updateProgress(kart) {
  const rel = ((kart.lapS - START_S) % LAP_LENGTH + LAP_LENGTH) % LAP_LENGTH;
  if (kart.prevRel !== undefined && kart.prevRel > LAP_LENGTH * 0.75 && rel < LAP_LENGTH * 0.25) {
    if (race.phase === 'racing' && !kart.finished) {
      const lapTime = race.time - kart.lapStart;
      if (kart.lap >= 1 && lapTime > 5) kart.bestLap = kart.bestLap ? Math.min(kart.bestLap, lapTime) : lapTime;
      kart.lapStart = race.time;
      kart.lap++;
      if (kart === player && kart.lap === TOTAL_LAPS) { announce('🏁 FINAL LAP!'); sfx.lap(); }
      else if (kart === player && kart.lap > 1 && kart.lap < TOTAL_LAPS) { announce(`LAP ${kart.lap} / ${TOTAL_LAPS}`); sfx.lap(); }
      if (kart.lap > TOTAL_LAPS) {
        kart.finished = true;
        kart.finishTime = race.time;
        if (kart === player) {
          race.phase = 'results';
          sfx.finish();
          spawnBurst(race.particles, kart.x, kart.y, '#ffd23f', 60, 320);
        }
      }
    }
  }
  kart.prevRel = rel;
  kart.progress = (Math.min(kart.lap, TOTAL_LAPS + 1) - 1) * LAP_LENGTH + rel;
}

function onItemEvent(kart, kind) {
  if (kind === 'boost') { spawnBurst(race.particles, kart.x, kart.y, '#ff7043', 18, 220); if (kart === player) sfx.boost(); }
  if (kind === 'star') { spawnBurst(race.particles, kart.x, kart.y, '#ffee58', 30, 260); if (kart === player) { sfx.star(); announce('⭐ STARFRUIT SURGE!'); } }
  if (kind === 'shield' && kart === player) sfx.shield();
  if (kind === 'shell' && kart === player) sfx.shell();
  if (kind === 'peel' && kart === player) sfx.peel();
}

function onHit(victim, attacker, result, x, y) {
  if (result === 'shielded') {
    spawnBurst(race.particles, x, y, '#4fc3f7', 20, 200);
    if (victim === player) { sfx.shieldBlock(); announce('🫧 Shield blocked it!'); }
    return;
  }
  spawnBurst(race.particles, x, y, '#ffffff', 24, 240);
  spawnBurst(race.particles, victim.x, victim.y, victim.racer.body, 14, 180);
  if (victim === player) { sfx.hit(); announce('💥 Spun out!'); }
  else if (attacker === player) { sfx.hit(); announce(`💥 You spun ${victim.racer.name}!`); }
}

function stepRace(dt) {
  race.time += dt;
  const now = race.time;
  for (const kart of race.karts) {
    if (kart.finished) {
      driveKart(kart, { steer: 0, throttle: 0.35, brake: false, drift: false }, dt, now);
      continue;
    }
    const input = kart === player && !BOT
      ? playerInput(view)
      : aiInput(kart, race.world, race.karts, now, dt);
    if (input.useItem) {
      const kind = useItem(race.world, kart, race.karts, now);
      if (kind) onItemEvent(kart, kind);
    }
    const wasDrifting = kart.drifting;
    driveKart(kart, input, dt, now);
    if (kart.drifting && Math.abs(kart.speed) > 200) {
      race.skidMarks.push({ x: kart.x, y: kart.y, heading: kart.heading });
      if (race.skidMarks.length > 900) race.skidMarks.splice(0, 200);
      if (kart === player && !wasDrifting) sfx.drift();
    }
    if (kart.surface === 'grass' && Math.abs(kart.speed) > 120 && Math.random() < 0.35) {
      race.particles.push({
        x: kart.x, y: kart.y, vx: -kart.vx * 0.2, vy: -kart.vy * 0.2 - 30,
        age: 0, life: 0.5, size: 3.5, color: '#7cb342',
      });
    }
    updateProgress(kart);
  }
  collideKarts(race.karts, now, (victim, attacker) => {
    const result = spinKart(victim, now);
    if (result) onHit(victim, attacker, result, victim.x, victim.y);
  });
  collectItemBoxes(race.world, race.karts, now, random, (kart, box) => {
    spawnBurst(race.particles, box.x, box.y, '#ffb300', 14, 170);
    if (kart === player) sfx.pickup();
  });
  for (const kart of race.karts) {
    if (kart.item && !kart.itemAnnounced) {
      kart.itemAnnounced = true;
      if (kart === player) {
        sfx.itemReady();
        announce(`${ITEMS[kart.item].icon} ${ITEMS[kart.item].name}!`, 1.6);
      }
    }
    if (!kart.item) kart.itemAnnounced = false;
  }
  updateProjectiles(race.world, race.karts, dt, now, onHit);
  race.order = rankKarts(race.karts);

  for (const p of race.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; }
  race.particles = race.particles.filter((p) => p.age < p.life);
  followCamera(dt);
  engineSound(player.speed / 610, race.phase === 'racing');
}

// ---- drawing one frame, whatever phase the race is in ----
function draw(now) {
  drawWorld(ctx, camera, view);
  drawSkidMarks(ctx, race.skidMarks, camera);
  drawItemBoxes(ctx, race.world.boxes, camera, now);
  drawProjectiles(ctx, race.world, camera, now);
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, camera, race.time, kart === player);
  drawParticles(ctx, race.particles, camera);

  if (race.phase === 'title') {
    drawTitle(ctx, view, now);
  } else if (race.phase === 'countdown') {
    drawHud(ctx, view, race, player, race.order, race.time);
    const left = race.countdownEnd - now;
    drawCountdown(ctx, view, left > 0.4 ? String(Math.ceil(left - 0.4)) : 'GO!');
  } else if (race.phase === 'racing') {
    drawHud(ctx, view, race, player, race.order, race.time);
  } else if (race.phase === 'results') {
    drawHud(ctx, view, race, player, race.order, race.time);
    drawResults(ctx, view, race.order, player, now);
  }
}

// ---- deterministic staging for screenshots: real game state, posed mid-action ----
function placeKart(kart, s, lateral, speed) {
  const spot = pointAtDistance(s, lateral);
  kart.x = spot.x; kart.y = spot.y; kart.heading = spot.heading;
  kart.vx = Math.cos(spot.heading) * speed;
  kart.vy = Math.sin(spot.heading) * speed;
  kart.speed = speed;
  kart.sampleIdx = spot.idx;
  locateOnTrack(kart);
  kart.prevRel = ((kart.lapS - START_S) % LAP_LENGTH + LAP_LENGTH) % LAP_LENGTH;
}

function stageShot(kind) {
  resetRace();
  if (kind === 'grid') {
    race.phase = 'countdown';
    race.countdownEnd = performance.now() / 1000 + 2.4;
    race.time = 0;
    snapCameraTo(player);
    camera.x = clamp(player.x - view.w * 0.42, 0, WORLD.width - view.w);
    return;
  }
  // A pack spread along the lap, player mid-fight on lap 2.
  race.phase = 'racing';
  race.time = 47.3;
  const base = START_S + LAP_LENGTH * 0.34;
  // Marina and Minty ahead of you, the rest of the pack snapping at your heels.
  const spread = [0, 185, -135, -245, -355, -465, 95, -45];
  race.karts.forEach((kart, i) => {
    kart.lap = 2;
    kart.lapStart = 24;
    placeKart(kart, base + spread[i], (i % 3 - 1) * 34, 420 - i * 9);
    updateProgress(kart);
  });
  player.item = 'boost';
  player.itemAnnounced = true;
  race.order = rankKarts(race.karts);
  announce('LAP 2 / 3', 99);
  race.messageUntil = race.time + 99;
  snapCameraTo(player);

  if (kind === 'item') {
    // The money moment: player boosting, an acorn shell homing on the leader,
    // a rival spinning from a peel, item boxes ahead.
    player.boostUntil = race.time + 1.4;
    player.item = 'shell';
    const leader = race.order[0];
    race.world.shells.push({
      x: leader.x - Math.cos(leader.heading) * 120,
      y: leader.y - Math.sin(leader.heading) * 120,
      heading: leader.heading, speed: 560, owner: player, target: leader,
      bornAt: race.time - 0.4, lapS: leader.lapS,
    });
    const victim = race.karts[7]; // Pepper, spinning out just behind you
    victim.spinUntil = race.time + 0.8;
    victim.spinAngle = 2.2;
    spawnBurst(race.particles, victim.x, victim.y, '#ffffff', 22, 220);
    race.world.peels.push({ x: player.x - 130, y: player.y + 44, owner: race.karts[1], bornAt: race.time - 2 });
    announce('🌶 PEPPER BOOST!', 99);
    race.messageUntil = race.time + 99;
  }
  if (kind === 'finish') {
    race.phase = 'results';
    race.time = 86.4;
    race.karts.forEach((kart, i) => {
      kart.finished = i < 6;
      kart.finishTime = 84.2 + i * 1.7;
      kart.lap = i < 6 ? TOTAL_LAPS + 1 : 3;
      placeKart(kart, START_S + 240 - i * 90, (i % 3 - 1) * 36, 300);
      updateProgress(kart);
    });
    player.finishTime = 84.2;
    player.item = null;
    race.message = '';
    race.order = rankKarts(race.karts);
    snapCameraTo(player);
  }
}

// ---- main loop with a fixed-step simulation so physics is frame-rate proof ----
let lastStamp = performance.now();
let accumulator = 0;
function frame(stamp) {
  requestAnimationFrame(frame);
  const now = stamp / 1000;
  let dt = Math.min(0.1, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  race.frames++;
  if (stamp - race.fpsAt > 1000) {
    race.fps = race.frames;
    race.frames = 0;
    race.fpsAt = stamp;
  }

  if (!SHOT) {
    if (race.phase === 'title' && (takeConfirm() || BOT)) startCountdown(now);
    else if (race.phase === 'results' && takeConfirm() && !BOT) startCountdown(now);
    else if (restartPressed() && race.phase === 'racing') startCountdown(now);

    if (race.phase === 'countdown') {
      const left = race.countdownEnd - now;
      const count = Math.ceil(left - 0.4);
      if (count !== race.lastCount && count >= 1 && count <= 3) { race.lastCount = count; sfx.countBeep(); }
      if (left <= 0.4 && race.lastCount !== 0) { race.lastCount = 0; sfx.goBeep(); }
      if (left <= 0) {
        race.phase = 'racing';
        race.time = 0;
        for (const kart of race.karts) kart.lapStart = 0;
        announce('GO! 🏁', 1.4);
      }
      followCamera(dt);
    } else if (race.phase === 'racing' || race.phase === 'results') {
      accumulator += dt;
      const step = 1 / 120;
      let guard = 0;
      while (accumulator >= step && guard++ < 24) {
        if (race.phase === 'racing' || race.phase === 'results') stepRace(step);
        accumulator -= step;
      }
      if (BOT && race.phase === 'results') race.botDone = true;
    } else {
      followCamera(dt);
    }
  }
  draw(now);
}

// Boot: title over the grid, or a staged screenshot scene, or the bot autopilot.
resetRace();
race.phase = 'title';
camera.x = clamp(player.x - view.w * 0.42, 0, WORLD.width - view.w);
camera.y = clamp(player.y - view.h * 0.58, 0, WORLD.height - view.h);
attachInput(canvas, () => {
  if (!audioStarted) { audioStarted = true; startAudio(); }
});
if (SHOT) stageShot(SHOT);
requestAnimationFrame(frame);

// Test hooks for the headless bot play-test: live race state, no cheating.
window.__kart = {
  race,
  get player() { return player; },
  summary() {
    return {
      phase: race.phase,
      time: Math.round(race.time * 10) / 10,
      fps: race.fps,
      order: race.order.map((k) => ({
        name: k.racer.short, rank: k.rank, lap: k.lap,
        finished: k.finished, finishTime: Math.round(k.finishTime * 10) / 10,
        progress: Math.round(k.progress), surface: k.surface,
        speed: Math.round(k.speed),
      })),
      playerRank: player.rank,
      playerLap: player.lap,
      playerFinished: player.finished,
      lapLength: Math.round(LAP_LENGTH),
    };
  },
};
