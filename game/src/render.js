// render.js — painting Pepper Cove: the circuit and scenery are pre-rendered once
// to an offscreen canvas (grass, kerbs, asphalt, dirt shortcut, cove, lighthouse),
// then each frame draws the camera slice, skid marks, items, karts and particles.

import { CENTERLINE, ROAD_HALF, SHORTCUT, SHORTCUT_HALF, START_S, WORLD, SCENERY, pointAtDistance } from './track.js';
import { ITEMS } from './items.js';

let sceneryCanvas = null;

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function strokeCenterline(ctx, width, style, dash) {
  const pts = CENTERLINE.pts;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function paintScenery() {
  const c = document.createElement('canvas');
  c.width = WORLD.width; c.height = WORLD.height;
  const ctx = c.getContext('2d');
  const rand = seededRandom(20261222);

  // Meadow base with mowed stripes and flower flecks.
  ctx.fillStyle = '#57a047';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  for (let x = 0; x < WORLD.width; x += 180) {
    ctx.fillStyle = (x / 180) % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,60,0,0.05)';
    ctx.fillRect(x, 0, 180, WORLD.height);
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = ['#ffd54f', '#ffffff', '#f48fb1', '#aed581'][i % 4];
    ctx.beginPath();
    ctx.arc(rand() * WORLD.width, rand() * WORLD.height, 2.4, 0, 7);
    ctx.fill();
  }

  // The cove: a bright pond in the infield with a sandy rim.
  const pond = SCENERY.pond;
  ctx.fillStyle = '#f2d38a';
  ctx.beginPath(); ctx.ellipse(pond.x, pond.y, pond.rx + 26, pond.ry + 22, -0.12, 0, 7); ctx.fill();
  const water = ctx.createRadialGradient(pond.x - 120, pond.y - 70, 60, pond.x, pond.y, pond.rx);
  water.addColorStop(0, '#7fd4f2'); water.addColorStop(1, '#2196c9');
  ctx.fillStyle = water;
  ctx.beginPath(); ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, -0.12, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.ellipse(pond.x - 220 + i * 70, pond.y - 90 + (i % 3) * 80, 42, 10, 0, 0.2, 2.6);
    ctx.stroke();
  }

  // Dirt shortcut first (asphalt paints over its mouths), with a sign at the entry.
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay);
  ctx.lineTo(SHORTCUT.bx, SHORTCUT.by);
  ctx.lineWidth = SHORTCUT_HALF * 2 + 16;
  ctx.strokeStyle = '#c9a15f'; ctx.lineCap = 'round'; ctx.stroke();
  ctx.lineWidth = SHORTCUT_HALF * 2;
  ctx.strokeStyle = '#b0824a'; ctx.stroke();
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(90,58,28,0.5)';
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay); ctx.lineTo(SHORTCUT.bx, SHORTCUT.by); ctx.stroke();
  ctx.setLineDash([]);

  // Kerbs (red/white), then asphalt, then a dashed centre line.
  strokeCenterline(ctx, ROAD_HALF * 2 + 26, '#e8e8e8');
  strokeCenterline(ctx, ROAD_HALF * 2 + 26, '#d63a2f', [44, 44]);
  strokeCenterline(ctx, ROAD_HALF * 2, '#3c414d');
  strokeCenterline(ctx, ROAD_HALF * 2 - 14, '#454b59');
  strokeCenterline(ctx, 5, 'rgba(255,255,255,0.75)', [30, 34]);

  // Start/finish checker band across the south straight.
  const line = pointAtDistance(START_S, 0);
  ctx.save();
  ctx.translate(line.x, line.y);
  ctx.rotate(line.heading);
  const cell = ROAD_HALF * 2 / 8;
  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (r + col) % 2 ? '#14161c' : '#f5f5f5';
      ctx.fillRect(-cell * 0.75 + r * cell * 0.5, -ROAD_HALF + col * cell, cell * 0.5, cell);
    }
  }
  ctx.restore();

  // Grid slot outlines behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  for (let place = 0; place < 8; place++) {
    const row = Math.floor(place / 2), col = place % 2;
    const spot = pointAtDistance(START_S - 46 - row * 64, col === 0 ? -36 : 36);
    ctx.save();
    ctx.translate(spot.x, spot.y); ctx.rotate(spot.heading);
    ctx.strokeRect(-26, -17, 52, 34);
    ctx.restore();
  }

  // Shortcut sign where the dirt leaves the asphalt.
  ctx.save();
  ctx.translate(SHORTCUT.ax + 30, SHORTCUT.ay - 118);
  ctx.fillStyle = '#6d4c41'; ctx.fillRect(-4, 0, 8, 44);
  ctx.fillStyle = '#ffb300';
  ctx.beginPath(); ctx.roundRect(-86, -46, 172, 48, 9); ctx.fill();
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#3e2723';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT ←', 0, -21);
  ctx.restore();

  // Lighthouse on the hairpin, tents, houses, palms and round trees.
  const lh = SCENERY.lighthouse;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(lh.x + 14, lh.y + 58, 62, 18, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#e63b2e' : '#fafafa';
    const w = 54 - i * 7;
    ctx.fillRect(lh.x - w / 2, lh.y + 52 - (i + 1) * 34, w, 34);
  }
  ctx.fillStyle = '#263238'; ctx.fillRect(lh.x - 20, lh.y - 112, 40, 30);
  ctx.fillStyle = '#ffee58'; ctx.beginPath(); ctx.arc(lh.x, lh.y - 97, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.moveTo(lh.x - 27, lh.y - 112); ctx.lineTo(lh.x, lh.y - 142); ctx.lineTo(lh.x + 27, lh.y - 112); ctx.fill();

  for (const [x, y] of SCENERY.tents) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(x + 8, y + 26, 52, 14, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff8a65';
    ctx.beginPath(); ctx.moveTo(x - 52, y + 26); ctx.lineTo(x, y - 44); ctx.lineTo(x + 52, y + 26); ctx.fill();
    ctx.fillStyle = '#d84315';
    ctx.beginPath(); ctx.moveTo(x - 18, y + 26); ctx.lineTo(x, y - 8); ctx.lineTo(x + 18, y + 26); ctx.fill();
  }
  for (const [x, y] of SCENERY.houses) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(x - 44, y - 24, 104, 74);
    ctx.fillStyle = '#fff3e0'; ctx.fillRect(x - 52, y - 34, 104, 74);
    ctx.fillStyle = '#c62828';
    ctx.beginPath(); ctx.moveTo(x - 62, y - 34); ctx.lineTo(x, y - 78); ctx.lineTo(x + 62, y - 34); ctx.fill();
    ctx.fillStyle = '#5d4037'; ctx.fillRect(x - 11, y + 4, 22, 36);
    ctx.fillStyle = '#b3e5fc'; ctx.fillRect(x - 42, y - 18, 20, 20); ctx.fillRect(x + 22, y - 18, 20, 20);
  }
  // Trees kept off the road: rejection-sample against the centerline distance.
  let planted = 0;
  for (let tries = 0; tries < 2600 && planted < 150; tries++) {
    const x = 60 + rand() * (WORLD.width - 120), y = 60 + rand() * (WORLD.height - 120);
    let clear = true;
    for (let i = 0; i < CENTERLINE.pts.length; i += 4) {
      const p = CENTERLINE.pts[i];
      if ((p.x - x) ** 2 + (p.y - y) ** 2 < 150 ** 2) { clear = false; break; }
    }
    const pondD = ((x - pond.x) / (pond.rx + 60)) ** 2 + ((y - pond.y) / (pond.ry + 60)) ** 2;
    if (!clear || pondD < 1) continue;
    planted++;
    const r = 24 + rand() * 22;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(x + 7, y + r * 0.55, r, r * 0.4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6d4c41'; ctx.fillRect(x - 4, y, 8, r * 0.7);
    ctx.fillStyle = ['#2e7d32', '#388e3c', '#43a047'][planted % 3];
    ctx.beginPath(); ctx.arc(x, y - r * 0.35, r, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.7, r * 0.5, 0, 7); ctx.fill();
  }
  return c;
}

export function drawWorld(ctx, camera, view) {
  if (!sceneryCanvas) sceneryCanvas = paintScenery();
  ctx.fillStyle = '#57a047';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.drawImage(sceneryCanvas, camera.x, camera.y, view.w, view.h, 0, 0, view.w, view.h);
}

export function drawSkidMarks(ctx, marks, camera) {
  ctx.fillStyle = 'rgba(20,20,26,0.4)';
  for (const m of marks) {
    ctx.save();
    ctx.translate(m.x - camera.x, m.y - camera.y);
    ctx.rotate(m.heading);
    ctx.fillRect(-3, -2, 7, 4);
    ctx.restore();
  }
}

export function drawItemBoxes(ctx, boxes, camera, now) {
  for (const box of boxes) {
    if (!box.active) continue;
    const x = box.x - camera.x, y = box.y - camera.y + Math.sin(now * 3 + box.bob) * 4;
    if (x < -60 || y < -60 || x > camera.w + 60 || y > camera.h + 60) continue;
    const pulse = 1 + Math.sin(now * 5 + box.bob) * 0.08;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(3, 20, 20, 7, 0, 0, 7); ctx.fill();
    const grad = ctx.createLinearGradient(-22, -22, 22, 22);
    grad.addColorStop(0, '#fff59d'); grad.addColorStop(0.5, '#ffb300'); grad.addColorStop(1, '#fb8c00');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(-22, -22, 44, 44, 10); ctx.fill();
    ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = '#5d4037';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

export function drawProjectiles(ctx, world, camera, now) {
  for (const peel of world.peels) {
    const x = peel.x - camera.x, y = peel.y - camera.y;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(2, 8, 15, 5, 0, 0, 7); ctx.fill();
    ctx.font = '30px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ITEMS.peel.icon, 0, 0);
    ctx.restore();
  }
  for (const shell of world.shells) {
    const x = shell.x - camera.x, y = shell.y - camera.y;
    ctx.save(); ctx.translate(x, y); ctx.rotate(shell.heading);
    ctx.fillStyle = 'rgba(255,87,34,0.5)';
    ctx.beginPath(); ctx.ellipse(-22, 0, 18, 7, 0, 0, 7); ctx.fill();
    ctx.rotate(now * 9);
    ctx.font = '34px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ITEMS.shell.icon, 0, 0);
    ctx.restore();
  }
}

// One kart, drawn nose-up along its heading: shadow, wheels, body, spoiler,
// helmeted driver, boost flames, drift sparks, shield bubble, star aura.
export function drawKart(ctx, kart, camera, now, isPlayer) {
  const x = kart.x - camera.x, y = kart.y - camera.y;
  if (x < -90 || y < -90 || x > camera.w + 90 || y > camera.h + 90) return;
  const spinning = now < kart.spinUntil;
  const heading = kart.heading + (spinning ? kart.spinAngle : 0);
  ctx.save();
  ctx.translate(x, y);

  if (isPlayer) { // a bouncing marker so you never lose yourself in the pack
    const bob = Math.sin(now * 6) * 4;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e63b2e'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -46 + bob); ctx.lineTo(-11, -62 + bob); ctx.lineTo(11, -62 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  ctx.rotate(heading);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(3, 6, 30, 19, 0, 0, 7); ctx.fill();

  const boosting = now < kart.boostUntil || now < kart.starUntil;
  if (boosting) {
    const flicker = 26 + Math.sin(now * 42 + kart.place) * 9;
    const flame = ctx.createLinearGradient(-24, 0, -24 - flicker - 22, 0);
    flame.addColorStop(0, '#fff9c4'); flame.addColorStop(0.4, '#ffb300'); flame.addColorStop(1, 'rgba(230,59,46,0)');
    ctx.fillStyle = flame;
    for (const side of [-9, 9]) {
      ctx.beginPath();
      ctx.moveTo(-22, side - 6); ctx.lineTo(-24 - flicker - 20, side); ctx.lineTo(-22, side + 6);
      ctx.closePath(); ctx.fill();
    }
  }

  // Wheels (front pair steers), body shell, nose stripe, spoiler.
  ctx.fillStyle = '#1b1e26';
  for (const [wx, wy, front] of [[15, -17, 1], [15, 17, 1], [-15, -18, 0], [-15, 18, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVisual * 0.45);
    ctx.beginPath(); ctx.roundRect(-8, -5, 16, 10, 4); ctx.fill();
    ctx.fillStyle = '#cfd8dc';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b1e26';
    ctx.restore();
  }
  ctx.fillStyle = kart.racer.body;
  ctx.beginPath(); ctx.roundRect(-24, -16, 48, 32, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = kart.racer.trim;
  ctx.beginPath(); ctx.roundRect(6, -16, 18, 32, 9); ctx.fill();
  ctx.fillStyle = kart.racer.body;
  ctx.beginPath(); ctx.roundRect(-27, -19, 9, 38, 4); ctx.fill();
  ctx.fillStyle = kart.racer.trim;
  ctx.fillRect(-27, -19, 9, 7); ctx.fillRect(-27, 12, 9, 7);

  // Driver: suit, helmet with visor, little steering wheel.
  ctx.fillStyle = kart.racer.trim;
  ctx.beginPath(); ctx.arc(-4, 0, 11, 0, 7); ctx.fill();
  ctx.fillStyle = kart.racer.body;
  ctx.beginPath(); ctx.arc(-4, 0, 9.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.ellipse(1, 0, 5, 7, 0, -1.2, 1.2); ctx.fill();
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(9, 0, 6, 0, 7); ctx.stroke();

  if (kart.drifting && kart.driftCharge > 0.4) {
    ctx.fillStyle = kart.driftCharge > 0.85 ? '#ff9100' : '#40c4ff';
    for (const side of [-18, 18]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(-16 - Math.random() * 14, side + (Math.random() - 0.5) * 8, 2.6, 0, 7);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  if (kart.shield || now < kart.starUntil) {
    ctx.save();
    ctx.translate(x, y);
    const star = now < kart.starUntil;
    ctx.strokeStyle = star ? 'rgba(255,238,88,0.95)' : 'rgba(79,195,247,0.9)';
    ctx.fillStyle = star ? 'rgba(255,238,88,0.18)' : 'rgba(79,195,247,0.16)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 36 + Math.sin(now * 7) * 2.5, 0, 7); ctx.fill(); ctx.stroke();
    if (star) {
      ctx.font = '20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < 4; i++) {
        const a = now * 4 + i * Math.PI / 2;
        ctx.fillText('⭐', Math.cos(a) * 40, Math.sin(a) * 40 + 7);
      }
    }
    ctx.restore();
  }
}

export function drawParticles(ctx, particles, camera) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function spawnBurst(particles, x, y, color, count = 16, speed = 190) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      age: 0, life: 0.45 + Math.random() * 0.5,
      size: 2.5 + Math.random() * 4, color,
    });
  }
}
