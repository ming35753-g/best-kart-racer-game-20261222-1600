// input.js — keyboard and mouse driving: arrows/WASD steer and throttle, Shift
// (or holding the mouse) drifts, Space or a click fires the item, Enter starts,
// R restarts. Mouse position can also steer when held down on the left/right.

const keys = new Set();
let mouse = { down: false, x: 0, y: 0, clicked: false };
let itemQueued = false;
let confirmQueued = false;

export function attachInput(canvas, onFirstInput) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Space' || e.code === 'KeyE') itemQueued = true;
      if (e.code === 'Enter') confirmQueued = true;
    }
    keys.add(e.code);
    onFirstInput();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY;
    mouse.clicked = true;
    confirmQueued = true;
    onFirstInput();
  });
  canvas.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// The player's driving intent this frame, in the same shape the AI produces.
export function playerInput(view) {
  let steer = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;
  if (mouse.down && steer === 0) {
    // Hold the mouse left or right of centre to steer toward it.
    const offset = (mouse.x - view.w / 2) / (view.w / 2);
    if (Math.abs(offset) > 0.12) steer = Math.max(-1, Math.min(1, offset * 1.6));
  }
  const throttle = keys.has('ArrowUp') || keys.has('KeyW') || mouse.down ? 1 : 0;
  const brake = keys.has('ArrowDown') || keys.has('KeyS');
  const drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyK');
  const useItem = itemQueued;
  itemQueued = false;
  return { steer, throttle, brake, drift, useItem };
}

export function takeConfirm() {
  const was = confirmQueued;
  confirmQueued = false;
  mouse.clicked = false;
  return was;
}

export function restartPressed() {
  return keys.has('KeyR');
}
