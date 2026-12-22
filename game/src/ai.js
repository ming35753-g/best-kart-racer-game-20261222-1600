// ai.js — rival drivers: follow a racing line with a personal lateral bias, brake
// for the hairpin, drift the long bends, dodge peels, take the shortcut when brave,
// and spend items like they mean it. Mild rubber-banding keeps the pack honest.

import { LAP_LENGTH, SHORTCUT, pointAtDistance } from './track.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// One frame of driving decisions for an AI kart (also drives the bot play-test).
export function aiInput(kart, world, karts, now, dt) {
  const skill = kart.racer.skill;
  const lookAhead = 120 + Math.abs(kart.speed) * 0.55;
  const wobble = Math.sin(now * 0.35 + kart.aiWobble) * 14;

  // Shortcut: brave rivals dive for the dirt when the hairpin mouth comes up.
  const toMouth = (SHORTCUT.fromS - kart.lapS + LAP_LENGTH) % LAP_LENGTH;
  const onShortcutRun = kart.surface === 'dirt' ||
    (toMouth < 260 && kart.racer.aggression > 0.62 && kart.rank >= 3);
  let target;
  if (onShortcutRun) {
    target = { x: SHORTCUT.bx, y: SHORTCUT.by, curve: 0 };
    if (Math.hypot(kart.x - SHORTCUT.bx, kart.y - SHORTCUT.by) < 90) {
      target = pointAtDistance(SHORTCUT.toS + 220, kart.lateralBias * 0.5);
    }
  } else {
    target = pointAtDistance(kart.lapS + lookAhead, kart.lateralBias + wobble);
  }

  // Peel avoidance: nudge the aim point away from a peel dead ahead.
  for (const peel of world.peels) {
    const dx = peel.x - kart.x, dy = peel.y - kart.y;
    const ahead = dx * Math.cos(kart.heading) + dy * Math.sin(kart.heading);
    if (ahead > 0 && ahead < 120 && Math.abs(-dx * Math.sin(kart.heading) + dy * Math.cos(kart.heading)) < 34) {
      target = { x: target.x - Math.sin(kart.heading) * 70, y: target.y + Math.cos(kart.heading) * 70, curve: target.curve };
    }
  }

  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(desired, kart.heading) * 2.1));

  // Brake by curvature ahead; the best drivers brake latest.
  const bend = Math.abs(pointAtDistance(kart.lapS + lookAhead * 1.15, 0).curve);
  const cornerSpeed = 470 - bend * 300 * (1.06 - skill);
  let throttle = 1, brake = false;
  if (kart.speed > cornerSpeed && bend > 0.32) { throttle = 0.25; brake = kart.speed > cornerSpeed + 70; }
  if (Math.abs(steer) > 0.92 && kart.speed > 300) throttle = 0.45;

  // Rubber band, kept subtle: far behind gets a tailwind, far ahead eases off.
  const leader = Math.max(...karts.map((k) => k.progress));
  const gap = leader - kart.progress;
  kart.topSpeedScale = skill * (gap > 700 ? 1.05 : kart.rank === 1 && gap < 1 ? 0.972 : 1);

  // Drift long bends when the line demands it; release comes from physics.
  const drift = Math.abs(steer) > 0.55 && kart.speed > 300 && bend > 0.4;

  // Item manners: boost on straights, shell when someone is in range ahead,
  // peel when chased, shield and star the moment they arrive.
  let useItemNow = false;
  if (kart.item && now >= kart.rouletteUntil) {
    const ahead = karts.some((k) => k !== kart && k.progress > kart.progress && k.progress - kart.progress < 520);
    const behind = karts.some((k) => k !== kart && kart.progress > k.progress && kart.progress - k.progress < 260);
    if (kart.item === 'boost') useItemNow = bend < 0.3;
    else if (kart.item === 'shell') useItemNow = ahead;
    else if (kart.item === 'peel') useItemNow = behind;
    else useItemNow = true;
    if (useItemNow && kart.itemDelay === undefined) kart.itemDelay = now + 0.4 + (1 - kart.racer.aggression);
    if (useItemNow && now < kart.itemDelay) useItemNow = false;
    if (useItemNow) kart.itemDelay = undefined;
  }

  // Stuck recovery: if barely moving while racing, reverse out briefly.
  kart.stuckTime = Math.abs(kart.speed) < 26 && now > 4 ? kart.stuckTime + dt : 0;
  if (kart.stuckTime > 1.6) return { steer: -steer, throttle: 0, brake: true, drift: false, useItem: false };

  return { steer, throttle, brake, drift, useItem: useItemNow };
}
