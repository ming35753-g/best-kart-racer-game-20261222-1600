// screens.js — the title card over the starting grid, the 3-2-1-GO countdown,
// and the results board where the finish you crossed first is celebrated.

import { TOTAL_LAPS } from './track.js';
import { formatTime } from './hud.js';
import { ordinal } from './karts.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';

function shade(ctx, view, alpha) {
  ctx.fillStyle = `rgba(10,22,18,${alpha})`;
  ctx.fillRect(0, 0, view.w, view.h);
}

export function drawTitle(ctx, view, now) {
  shade(ctx, view, 0.34);
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.min(96, view.w * 0.082)}px ${FONT}`;
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(62,39,35,0.9)';
  ctx.strokeText('PEPPER COVE', view.w / 2, view.h * 0.24);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('PEPPER COVE', view.w / 2, view.h * 0.24);
  ctx.font = `900 ${Math.min(64, view.w * 0.055)}px ${FONT}`;
  ctx.lineWidth = 11;
  ctx.strokeText('KART CLASH 🌶', view.w / 2, view.h * 0.24 + 72);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('KART CLASH 🌶', view.w / 2, view.h * 0.24 + 72);

  ctx.font = `700 25px ${FONT}`;
  ctx.fillStyle = '#e8f5e9';
  ctx.fillText(`8 karts · ${TOTAL_LAPS} laps · items, drifts and one sneaky dirt shortcut`, view.w / 2, view.h * 0.24 + 122);

  // Controls card.
  const cardW = 740, cardH = 148, cardX = view.w / 2 - cardW / 2, cardY = view.h * 0.62;
  ctx.fillStyle = 'rgba(16,24,32,0.82)';
  ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, cardH, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = `800 23px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  const lines = [
    ['↑ ↓ ← →  /  WASD', 'drive'],
    ['SHIFT (hold in a bend)', 'drift → release for mini-turbo'],
    ['SPACE / click', 'use item · mouse hold steers'],
  ];
  lines.forEach(([key, what], i) => {
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(key, cardX + 34, cardY + 44 + i * 40);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(what, cardX + 372, cardY + 44 + i * 40);
  });

  const pulse = 1 + Math.sin(now * 4) * 0.035;
  ctx.save();
  ctx.translate(view.w / 2, view.h * 0.62 + cardH + 58);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center';
  ctx.font = `900 36px ${FONT}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(62,39,35,0.9)';
  ctx.strokeText('▶  CLICK OR PRESS ENTER TO RACE', 0, 0);
  ctx.fillStyle = '#a5d6a7';
  ctx.fillText('▶  CLICK OR PRESS ENTER TO RACE', 0, 0);
  ctx.restore();
}

export function drawCountdown(ctx, view, label) {
  ctx.textAlign = 'center';
  const go = label === 'GO!';
  ctx.font = `900 ${go ? 150 : 190}px ${FONT}`;
  ctx.lineWidth = 20;
  ctx.strokeStyle = 'rgba(16,24,32,0.88)';
  ctx.strokeText(label, view.w / 2, view.h * 0.46);
  ctx.fillStyle = go ? '#69f0ae' : '#ffd23f';
  ctx.fillText(label, view.w / 2, view.h * 0.46);
  if (!go) {
    ctx.font = `800 26px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Hold ↑ to launch!', view.w / 2, view.h * 0.82);
  }
}

export function drawResults(ctx, view, order, player, now) {
  shade(ctx, view, 0.45);
  const won = player.rank === 1;
  ctx.textAlign = 'center';
  ctx.font = `900 72px ${FONT}`;
  ctx.lineWidth = 13;
  ctx.strokeStyle = 'rgba(62,39,35,0.92)';
  const headline = won ? '🏆 YOU WIN!' : `FINISHED ${ordinal(player.rank).toUpperCase()}`;
  ctx.strokeText(headline, view.w / 2, view.h * 0.17);
  ctx.fillStyle = won ? '#ffd23f' : '#ffffff';
  ctx.fillText(headline, view.w / 2, view.h * 0.17);
  ctx.font = `800 26px ${FONT}`;
  ctx.fillStyle = '#e8f5e9';
  ctx.fillText(
    won ? 'First across the line at Pepper Cove!' : 'The cove crowns its champion — run it back!',
    view.w / 2, view.h * 0.17 + 44,
  );

  const cardW = 560, rowH = 46, cardH = rowH * 8 + 30;
  const cardX = view.w / 2 - cardW / 2, cardY = view.h * 0.27;
  ctx.fillStyle = 'rgba(16,24,32,0.88)';
  ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, cardH, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();

  order.forEach((kart, i) => {
    const ry = cardY + 18 + i * rowH;
    if (kart === player) {
      ctx.fillStyle = 'rgba(255,210,63,0.32)';
      ctx.beginPath(); ctx.roundRect(cardX + 8, ry, cardW - 16, rowH - 6, 10); ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? '#ffd23f' : '#ffffff';
    ctx.font = `900 27px ${FONT}`;
    ctx.fillText(`${i + 1}`, cardX + 30, ry + 31);
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath(); ctx.roundRect(cardX + 66, ry + 7, 34, 24, 6); ctx.fill();
    ctx.strokeStyle = kart.racer.trim; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 25px ${FONT}`;
    ctx.fillText(kart.racer.name, cardX + 116, ry + 31);
    ctx.textAlign = 'right';
    ctx.font = `700 23px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `Lap ${Math.min(kart.lap, TOTAL_LAPS)}`, cardX + cardW - 30, ry + 31);
  });

  const pulse = 1 + Math.sin(now * 4) * 0.03;
  ctx.save();
  ctx.translate(view.w / 2, cardY + cardH + 52);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center';
  ctx.font = `900 31px ${FONT}`;
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(62,39,35,0.9)';
  ctx.strokeText('CLICK OR PRESS ENTER TO RACE AGAIN', 0, 0);
  ctx.fillStyle = '#a5d6a7';
  ctx.fillText('CLICK OR PRESS ENTER TO RACE AGAIN', 0, 0);
  ctx.restore();
}
