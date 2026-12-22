// items.js — the comeback economy: glowing item boxes, a short roulette, and five
// original pickups. Leaders draw defence, the back of the pack draws the big guns,
// so a race is never settled until the line. Shells and peels live here too.

import { ITEM_ROWS, pointAtDistance } from './track.js';
import { spinKart } from './physics.js';

export const ITEMS = {
  boost:  { name: 'Pepper Boost',  icon: '🌶', color: '#ff5722', blurb: 'A fiery burst of speed' },
  shell:  { name: 'Acorn Shell',   icon: '🌰', color: '#8d6e63', blurb: 'Homes in on the kart ahead' },
  peel:   { name: 'Banana Peel',   icon: '🍌', color: '#fdd835', blurb: 'Dropped behind you' },
  shield: { name: 'Bubble Shield', icon: '🫧', color: '#4fc3f7', blurb: 'Blocks one hit' },
  star:   { name: 'Starfruit Surge', icon: '⭐', color: '#ffee58', blurb: 'Fast, untouchable, tag to spin' },
};

// Weighted by race position: 1st mostly peels and shields, 8th gets the surge.
const TABLES = [
  ['peel', 'peel', 'shield', 'boost'],
  ['peel', 'shield', 'boost', 'shell'],
  ['boost', 'shell', 'peel', 'shield'],
  ['boost', 'shell', 'shell', 'star'],
  ['boost', 'boost', 'shell', 'star'],
  ['boost', 'shell', 'star', 'star'],
  ['boost', 'star', 'star', 'shell'],
  ['star', 'boost', 'star', 'boost'],
];

export function rollItem(rank, random) {
  const table = TABLES[Math.max(0, Math.min(7, rank - 1))];
  return table[Math.floor(random() * table.length)];
}

export function createItemWorld() {
  return { boxes: ITEM_ROWS.map((b) => ({ ...b, active: true })), shells: [], peels: [] };
}

// Driving through a box starts the roulette; the item lands a beat later.
export function collectItemBoxes(world, karts, now, random, onPickup) {
  for (const box of world.boxes) {
    if (!box.active && now >= box.respawnAt) box.active = true;
    if (!box.active) continue;
    for (const kart of karts) {
      if (kart.item || now < kart.rouletteUntil || kart.finished) continue;
      const dx = kart.x - box.x, dy = kart.y - box.y;
      if (dx * dx + dy * dy < 40 * 40) {
        box.active = false;
        box.respawnAt = now + 4;
        kart.rouletteUntil = now + 0.75;
        kart.pendingItem = rollItem(kart.rank, random);
        onPickup(kart, box);
        break;
      }
    }
  }
  for (const kart of karts) {
    if (kart.pendingItem && now >= kart.rouletteUntil) {
      kart.item = kart.pendingItem;
      kart.pendingItem = null;
    }
  }
}

// Fire the held item. Returns a short event word for sound and messages.
export function useItem(world, kart, karts, now) {
  if (!kart.item || now < kart.spinUntil) return null;
  const item = kart.item;
  kart.item = null;
  if (item === 'boost') {
    kart.boostUntil = Math.max(kart.boostUntil, now + 1.7);
    return 'boost';
  }
  if (item === 'star') {
    kart.starUntil = now + 5.5;
    kart.boostUntil = Math.max(kart.boostUntil, now + 5.5);
    return 'star';
  }
  if (item === 'shield') {
    kart.shield = true;
    return 'shield';
  }
  if (item === 'peel') {
    world.peels.push({
      x: kart.x - Math.cos(kart.heading) * 34,
      y: kart.y - Math.sin(kart.heading) * 34,
      owner: kart, bornAt: now,
    });
    return 'peel';
  }
  if (item === 'shell') {
    // Target: the nearest kart ahead in race order; the shell steers to it.
    const ahead = karts
      .filter((k) => k !== kart && !k.finished && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0] || null;
    world.shells.push({
      x: kart.x + Math.cos(kart.heading) * 36,
      y: kart.y + Math.sin(kart.heading) * 36,
      heading: kart.heading, speed: 560, owner: kart, target: ahead,
      bornAt: now, lapS: kart.lapS,
    });
    return 'shell';
  }
  return null;
}

// Shells chase their target (or the racing line), peels wait. Both spin exactly once.
export function updateProjectiles(world, karts, dt, now, onHit) {
  for (const shell of world.shells) {
    let aim;
    if (shell.target && !shell.target.finished) {
      aim = Math.atan2(shell.target.y - shell.y, shell.target.x - shell.x);
    } else {
      const ahead = pointAtDistance(shell.lapS + 160, 0);
      aim = Math.atan2(ahead.y - shell.y, ahead.x - shell.x);
    }
    let turn = aim - shell.heading;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    shell.heading += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn));
    shell.x += Math.cos(shell.heading) * shell.speed * dt;
    shell.y += Math.sin(shell.heading) * shell.speed * dt;
    shell.lapS += shell.speed * dt;
    shell.dead = now - shell.bornAt > 7;
    for (const kart of karts) {
      if (kart === shell.owner && now - shell.bornAt < 0.6) continue;
      const dx = kart.x - shell.x, dy = kart.y - shell.y;
      if (dx * dx + dy * dy < 34 * 34) {
        const result = spinKart(kart, now);
        if (result) onHit(kart, shell.owner, result, shell.x, shell.y);
        shell.dead = true;
        break;
      }
    }
  }
  world.shells = world.shells.filter((s) => !s.dead);

  for (const peel of world.peels) {
    peel.dead = now - peel.bornAt > 30;
    for (const kart of karts) {
      if (kart === peel.owner && now - peel.bornAt < 1) continue;
      const dx = kart.x - peel.x, dy = kart.y - peel.y;
      if (dx * dx + dy * dy < 30 * 30) {
        const result = spinKart(kart, now);
        if (result) onHit(kart, peel.owner, result, peel.x, peel.y);
        peel.dead = true;
        break;
      }
    }
  }
  world.peels = world.peels.filter((p) => !p.dead);
}
