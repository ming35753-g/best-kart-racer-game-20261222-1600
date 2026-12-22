// physics.js — how a kart moves: throttle, steering with weight, a drift you hold
// on purpose to charge a mini-turbo, grass that bogs you down, and one clean spin
// when a hit lands. Velocity is a vector; grip decides how much of it is sideways.

import { ROAD_HALF, SHORTCUT_HALF, locateOnTrack, pointAtDistance } from './track.js';

export const TOP_SPEED = 408;       // px/s on asphalt at full throttle
export const BOOST_SPEED = 558;     // px/s while a boost or star is burning
const REVERSE_SPEED = -130;

export function driveKart(kart, input, dt, now) {
  const spinning = now < kart.spinUntil;
  const boosting = now < kart.boostUntil || now < kart.starUntil;
  const fx = Math.cos(kart.heading), fy = Math.sin(kart.heading);
  let forward = kart.vx * fx + kart.vy * fy;
  let lateral = -kart.vx * fy + kart.vy * fx;

  // Steering: full lock at racing speed, gentle when crawling, none while spinning.
  const speedFactor = Math.min(1, Math.abs(forward) / 210);
  const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && forward > 240 && !spinning;
  if (wantDrift && kart.drifting === 0) {
    kart.drifting = 1;
    kart.driftDir = Math.sign(input.steer);
    kart.driftCharge = 0;
  }
  if (kart.drifting && (!input.drift || forward < 150 || spinning)) {
    // Releasing a held drift fires the mini-turbo it charged: blue, then orange.
    if (kart.driftCharge > 0.85) kart.boostUntil = Math.max(kart.boostUntil, now + 0.95);
    else if (kart.driftCharge > 0.4) kart.boostUntil = Math.max(kart.boostUntil, now + 0.45);
    kart.drifting = 0;
    kart.driftCharge = 0;
  }
  if (kart.drifting) kart.driftCharge = Math.min(1.2, kart.driftCharge + dt * 1.05);

  if (!spinning) {
    const turnRate = (kart.drifting ? 2.72 : 2.12) * speedFactor;
    const steer = kart.drifting
      ? kart.driftDir * (0.72 + 0.38 * Math.max(0, input.steer * kart.driftDir))
      : input.steer;
    kart.heading += steer * turnRate * dt * (forward < 0 ? -1 : 1);
    kart.steerVisual += (input.steer - kart.steerVisual) * Math.min(1, dt * 10);
  } else {
    kart.spinAngle += dt * 13;
  }

  // Throttle against a surface-dependent ceiling: asphalt fast, dirt slower, grass bog.
  let ceiling = TOP_SPEED * (kart.topSpeedScale || 1);
  if (kart.surface === 'dirt') ceiling *= 0.86;
  if (kart.surface === 'grass') ceiling *= boosting ? 0.72 : 0.44;
  if (boosting) ceiling = Math.max(ceiling, BOOST_SPEED);
  if (spinning) ceiling = 0;

  if (!spinning && input.throttle > 0) {
    const accel = boosting ? 560 : 385;
    forward += accel * input.throttle * dt * Math.max(0.12, 1 - forward / (ceiling * 1.12));
  } else if (!spinning && input.brake) {
    forward -= (forward > 12 ? 620 : 260) * dt;
  }
  if (forward > ceiling) forward -= Math.min(forward - ceiling, (kart.surface === 'grass' ? 520 : 300) * dt);
  forward = Math.max(REVERSE_SPEED, forward);
  if (!input.throttle && !input.brake) forward -= forward * 0.55 * dt; // engine braking

  // Grip: sideways velocity bleeds off fast on asphalt, slowly in a drift.
  const grip = spinning ? 2.2 : kart.drifting ? 2.6 : kart.surface === 'grass' ? 5.5 : 9.5;
  lateral -= lateral * Math.min(1, grip * dt);
  if (kart.drifting) lateral += kart.driftDir * 130 * dt; // the slide you asked for

  const nfx = Math.cos(kart.heading), nfy = Math.sin(kart.heading);
  kart.vx = nfx * forward - nfy * lateral;
  kart.vy = nfy * forward + nfx * lateral;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = forward;
  kart.wheelSpin += forward * dt * 0.09;
  kart.offroadTime = kart.surface === 'grass' ? kart.offroadTime + dt : 0;

  locateOnTrack(kart);
  keepKartNearCircuit(kart);
}

// Grass is allowed, getting lost is not: a soft hedge pushes far wanderers back.
function keepKartNearCircuit(kart) {
  const limit = ROAD_HALF + 165;
  const nearDirt = kart.dirtDist < SHORTCUT_HALF + 120;
  if (kart.roadDist > limit && !nearDirt) {
    const home = pointAtDistance(kart.lapS, 0);
    const dx = home.x - kart.x, dy = home.y - kart.y;
    const d = Math.hypot(dx, dy) || 1;
    kart.x += (dx / d) * (kart.roadDist - limit) * 0.6;
    kart.y += (dy / d) * (kart.roadDist - limit) * 0.6;
    kart.vx *= 0.82; kart.vy *= 0.82;
    locateOnTrack(kart);
  }
}

// Karts are solid: overlapping pairs shove apart; a star kart spins whoever it tags.
export function collideKarts(karts, now, onStarTag) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 46 * 46 || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (46 - d) / 2;
      const nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        a.vx += nx * rel * 0.42; a.vy += ny * rel * 0.42;
        b.vx -= nx * rel * 0.42; b.vy -= ny * rel * 0.42;
      }
      if (now < a.starUntil && now >= b.starUntil) onStarTag(b, a);
      if (now < b.starUntil && now >= a.starUntil) onStarTag(a, b);
    }
  }
}

// One hit, exactly one spin, then brief mercy invulnerability so hits never chain.
export function spinKart(kart, now) {
  if (now < kart.starUntil || now < kart.hitCooldownUntil) return false;
  if (kart.shield) {
    kart.shield = false;
    kart.hitCooldownUntil = now + 1.4;
    return 'shielded';
  }
  kart.spinUntil = now + 0.95;
  kart.spinAngle = 0;
  kart.hitCooldownUntil = now + 2.1;
  kart.drifting = 0;
  kart.driftCharge = 0;
  kart.vx *= 0.25; kart.vy *= 0.25;
  return true;
}
