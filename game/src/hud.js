// hud.js — everything readable at a glance mid-race: giant position and lap,
// the item slot with its name, standings with colour chips, a live minimap of
// the whole cove, race clock, speed, and centre-screen announcements.

import { CENTERLINE, SHORTCUT, TOTAL_LAPS, WORLD } from './track.js';
import { ITEMS } from './items.js';
import { ordinal } from './karts.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = 'rgba(16,24,32,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.stroke();
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawHud(ctx, view, race, player, order, now) {
  // Position + lap, top-left, huge.
  panel(ctx, 18, 16, 252, 104);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd23f';
  ctx.font = `900 58px ${FONT}`;
  ctx.fillText(ordinal(player.rank), 34, 76);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText('/ 8', 148, 76);
  ctx.font = `900 30px ${FONT}`;
  ctx.fillStyle = player.lap >= TOTAL_LAPS ? '#ff8a65' : '#a5d6a7';
  ctx.fillText(`LAP ${Math.max(1, Math.min(player.lap, TOTAL_LAPS))}/${TOTAL_LAPS}`, 34, 110);

  // Clock + speed, top-centre.
  panel(ctx, view.w / 2 - 110, 16, 220, 62);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 34px ${FONT}`;
  ctx.fillText(formatTime(race.time), view.w / 2, 58);

  // Item slot, top-right: icon, name, and the key that fires it.
  panel(ctx, view.w - 268, 16, 250, 104);
  ctx.textAlign = 'center';
  if (now < player.rouletteUntil) {
    const spin = Object.values(ITEMS)[Math.floor(now * 14) % 5];
    ctx.font = '52px system-ui, sans-serif';
    ctx.fillText(spin.icon, view.w - 143, 78);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 19px ${FONT}`;
    ctx.fillText('ITEM…', view.w - 143, 108);
  } else if (player.item) {
    const item = ITEMS[player.item];
    ctx.font = '52px system-ui, sans-serif';
    ctx.fillText(item.icon, view.w - 215, 82);
    ctx.textAlign = 'left';
    ctx.fillStyle = item.color;
    ctx.font = `900 23px ${FONT}`;
    wrapName(ctx, item.name, view.w - 178, 58);
    ctx.fillStyle = '#cfd8dc';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText('SPACE to use', view.w - 178, 104);
  } else if (player.shield) {
    ctx.font = '52px system-ui, sans-serif';
    ctx.fillText(ITEMS.shield.icon, view.w - 215, 82);
    ctx.textAlign = 'left';
    ctx.fillStyle = ITEMS.shield.color;
    ctx.font = `900 23px ${FONT}`;
    wrapName(ctx, 'Bubble Shield up', view.w - 178, 58);
    ctx.fillStyle = '#cfd8dc';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText('blocks one hit', view.w - 178, 104);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = `800 21px ${FONT}`;
    ctx.fillText('Drive through a ? box', view.w - 143, 62);
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText('for an item', view.w - 143, 88);
  }

  drawStandings(ctx, order, player);
  drawMinimap(ctx, view, race.karts, player);
  drawSpeed(ctx, view, player);
  if (race.message && now < race.messageUntil) drawAnnouncement(ctx, view, race.message);
}

function wrapName(ctx, name, x, y) {
  const words = name.split(' ');
  if (words.length > 1 && ctx.measureText(name).width > 150) {
    ctx.fillText(words[0], x, y);
    ctx.fillText(words.slice(1).join(' '), x, y + 26);
  } else {
    ctx.fillText(name, x, y + 12);
  }
}

function drawStandings(ctx, order, player) {
  const x = 18, y = 140, w = 196, rowH = 27;
  panel(ctx, x, y, w, rowH * 8 + 14, 12);
  ctx.textAlign = 'left';
  order.forEach((kart, i) => {
    const ry = y + 12 + i * rowH;
    if (kart === player) {
      ctx.fillStyle = 'rgba(255,210,63,0.3)';
      ctx.beginPath(); ctx.roundRect(x + 5, ry - 3, w - 10, rowH - 2, 7); ctx.fill();
    }
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath(); ctx.roundRect(x + 12, ry + 2, 20, 15, 4); ctx.fill();
    ctx.strokeStyle = kart.racer.trim; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(`${i + 1}. ${kart.racer.short}`, x + 40, ry + 16);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(kart.finished ? '🏁' : `L${Math.max(1, Math.min(kart.lap, TOTAL_LAPS))}`, x + w - 12, ry + 16);
    ctx.textAlign = 'left';
  });
}

function drawMinimap(ctx, view, karts, player) {
  const w = 248, h = 178, x = view.w - w - 18, y = view.h - h - 18;
  panel(ctx, x, y, w, h, 14);
  const sx = (w - 28) / WORLD.width, sy = (h - 28) / WORLD.height;
  const px = (wx) => x + 14 + wx * sx, py = (wy) => y + 14 + wy * sy;
  ctx.strokeStyle = 'rgba(255,179,0,0.85)';
  ctx.lineWidth = 3; ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(px(SHORTCUT.ax), py(SHORTCUT.ay));
  ctx.lineTo(px(SHORTCUT.bx), py(SHORTCUT.by));
  ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = '#eceff1';
  ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  CENTERLINE.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p.x), py(p.y)) : ctx.lineTo(px(p.x), py(p.y))));
  ctx.closePath(); ctx.stroke();
  for (const kart of karts) {
    if (kart === player) continue;
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath(); ctx.arc(px(kart.x), py(kart.y), 5.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(player.x), py(player.y), 8, 0, 7); ctx.fill();
  ctx.fillStyle = player.racer.body;
  ctx.beginPath(); ctx.arc(px(player.x), py(player.y), 5.5, 0, 7); ctx.fill();
}

function drawSpeed(ctx, view, player) {
  const kmh = Math.round(Math.abs(player.speed) * 0.32);
  panel(ctx, 18, view.h - 92, 176, 74);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 42px ${FONT}`;
  ctx.fillText(`${kmh}`, 34, view.h - 40);
  ctx.font = `800 18px ${FONT}`;
  ctx.fillStyle = '#a5d6a7';
  ctx.fillText('km/h', 118, view.h - 40);
  if (player.drifting) {
    ctx.fillStyle = player.driftCharge > 0.85 ? '#ff9100' : '#40c4ff';
    ctx.beginPath();
    ctx.roundRect(34, view.h - 32, Math.min(1, player.driftCharge) * 140, 8, 4);
    ctx.fill();
  }
}

export function drawAnnouncement(ctx, view, text) {
  ctx.textAlign = 'center';
  ctx.font = `900 56px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(16,24,32,0.85)';
  ctx.strokeText(text, view.w / 2, view.h * 0.3);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(text, view.w / 2, view.h * 0.3);
}
