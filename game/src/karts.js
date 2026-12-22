// karts.js — the eight racers of Pepper Cove: names, colours, driving temperaments,
// and the kart state every other system reads (position, speed, item, effects).

import { gridSlot, locateOnTrack } from './track.js';

// You are Pip in the pepper-red kart; seven rivals, each a colour you can pick out
// of a pack at a glance and a temperament the AI driver follows.
export const RACERS = [
  { name: 'Pip (You)', short: 'PIP', body: '#e63b2e', trim: '#ffd23f', skill: 1.0, aggression: 0.5 },
  { name: 'Marina', short: 'MAR', body: '#1e88e5', trim: '#ffffff', skill: 0.995, aggression: 0.7 },
  { name: 'Basil', short: 'BAS', body: '#43a047', trim: '#fff59d', skill: 0.975, aggression: 0.4 },
  { name: 'Sunny', short: 'SUN', body: '#fb8c00', trim: '#4e342e', skill: 0.99, aggression: 0.85 },
  { name: 'Violet', short: 'VIO', body: '#8e24aa', trim: '#f8bbd0', skill: 0.965, aggression: 0.55 },
  { name: 'Coco', short: 'COC', body: '#6d4c41', trim: '#ffecb3', skill: 0.955, aggression: 0.35 },
  { name: 'Minty', short: 'MIN', body: '#00acc1', trim: '#e0f7fa', skill: 0.985, aggression: 0.6 },
  { name: 'Pepper', short: 'PEP', body: '#3949ab', trim: '#ff8a65', skill: 1.005, aggression: 0.9 },
];

export function createKart(racer, place) {
  const slot = gridSlot(place);
  const kart = {
    racer, place,
    x: slot.x, y: slot.y, heading: slot.heading,
    vx: 0, vy: 0, speed: 0,
    sampleIdx: slot.sampleIdx, lapS: 0, surface: 'asphalt',
    roadDist: 0, dirtDist: 999,
    lap: 0, progress: 0, rank: place + 1, // lap 0 = still behind the line on the grid
    finished: false, finishTime: 0, bestLap: 0, lapStart: 0,
    item: null, rouletteUntil: 0,
    boostUntil: 0, starUntil: 0, shield: false,
    spinUntil: 0, spinAngle: 0, hitCooldownUntil: 0,
    drifting: 0, driftCharge: 0, driftDir: 0,
    steerVisual: 0, wheelSpin: 0,
    lateralBias: (place % 3 - 1) * 26,
    aiWobble: Math.random() * 100,
    offroadTime: 0, stuckTime: 0,
  };
  locateOnTrack(kart);
  kart.progress = -place; // grid order breaks the opening tie
  return kart;
}

export function resetKartToGrid(kart, place) {
  const fresh = createKart(kart.racer, place);
  Object.assign(kart, fresh);
  return kart;
}

// Rank by finished time first, then by total race distance covered.
export function rankKarts(karts) {
  const order = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.rank = i + 1; });
  return order;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}
