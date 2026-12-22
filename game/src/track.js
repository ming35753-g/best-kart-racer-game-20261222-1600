// track.js — the Pepper Cove circuit: a closed spline through hand-placed corners,
// sampled into a centerline every kart measures its race progress against, plus the
// dirt shortcut that cuts the lighthouse hairpin, the starting grid and item rows.

export const WORLD = { width: 2900, height: 2050 };
export const ROAD_HALF = 78;          // half the asphalt width, in world pixels
export const SHORTCUT_HALF = 47;      // half the dirt shortcut width
export const TOTAL_LAPS = 3;

// Corners of the loop, clockwise from the start straight along the south shore.
const CORNERS = [
  [520, 1580], [1120, 1580], [1640, 1520], [2080, 1280], [2300, 920],
  [2080, 610], [1680, 520], [1520, 300], [1120, 255], [760, 420],
  [540, 710], [720, 1010], [500, 1280],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centerline: points with heading, cumulative length and curvature.
export function buildCenterline() {
  const raw = [];
  const n = CORNERS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CORNERS[(i - 1 + n) % n], p1 = CORNERS[i];
    const p2 = CORNERS[(i + 1) % n], p3 = CORNERS[(i + 2) % n];
    for (let s = 0; s < 40; s++) raw.push(catmullRom(p0, p1, p2, p3, s / 40));
  }
  // Resample evenly (~11px apart) so index distance means the same everywhere.
  const pts = [];
  let carry = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i], b = raw[(i + 1) % raw.length];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    carry += seg;
    if (carry >= 11) { pts.push({ x: b[0], y: b[1] }); carry = 0; }
  }
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
    a.heading = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 6 + pts.length) % pts.length];
    const next = pts[(i + 6) % pts.length];
    let d = next.heading - prev.heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    pts[i].curve = d; // signed bend over the next stretch: AI braking reads this
  }
  return { pts, length };
}

export const CENTERLINE = buildCenterline();
export const LAP_LENGTH = CENTERLINE.length;
const PTS = CENTERLINE.pts;

// The dirt shortcut: a straight chord from the east climb to the west descent,
// skipping the whole lighthouse hairpin. Narrower and slower than asphalt.
function nearestIndex(x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < PTS.length; i++) {
    const d = (PTS[i].x - x) ** 2 + (PTS[i].y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
export const SHORTCUT = (() => {
  const fromIdx = nearestIndex(1740, 500);
  const toIdx = nearestIndex(800, 430);
  return {
    ax: PTS[fromIdx].x, ay: PTS[fromIdx].y, bx: PTS[toIdx].x, by: PTS[toIdx].y,
    fromIdx, toIdx,
    fromS: PTS[fromIdx].s, toS: PTS[toIdx].s,
  };
})();

// Distance from a point to the shortcut segment, and how far along it (0..1).
export function shortcutDistance(x, y) {
  const dx = SHORTCUT.bx - SHORTCUT.ax, dy = SHORTCUT.by - SHORTCUT.ay;
  const len2 = dx * dx + dy * dy;
  let t = ((x - SHORTCUT.ax) * dx + (y - SHORTCUT.ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = SHORTCUT.ax + dx * t, py = SHORTCUT.ay + dy * t;
  return { dist: Math.hypot(x - px, y - py), t };
}

// Where a kart sits on the circuit: nearest centerline sample (searched near the
// kart's last sample so a shortcut never teleports progress), its race distance
// along the lap, and whether it is on asphalt, on the dirt, or off in the grass.
export function locateOnTrack(kart) {
  const n = PTS.length;
  let best = kart.sampleIdx | 0, bestD = Infinity;
  for (let off = -70; off <= 70; off++) {
    const i = ((kart.sampleIdx | 0) + off + n * 2) % n;
    const d = (PTS[i].x - kart.x) ** 2 + (PTS[i].y - kart.y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  kart.sampleIdx = best;
  const roadDist = Math.sqrt(bestD);
  const dirt = shortcutDistance(kart.x, kart.y);
  const onDirt = dirt.dist < SHORTCUT_HALF + 14 && dirt.t > 0.02 && dirt.t < 0.98;
  if (onDirt && roadDist > ROAD_HALF) {
    // On the shortcut the lap distance interpolates between its two mouths.
    const span = (SHORTCUT.toS - SHORTCUT.fromS + LAP_LENGTH) % LAP_LENGTH;
    kart.lapS = (SHORTCUT.fromS + span * dirt.t) % LAP_LENGTH;
    kart.surface = 'dirt';
  } else {
    kart.lapS = PTS[best].s;
    kart.surface = roadDist <= ROAD_HALF ? 'asphalt' : 'grass';
  }
  kart.roadDist = roadDist;
  kart.dirtDist = dirt.dist;
  return kart;
}

export function pointAtDistance(s, lateral = 0) {
  const wrapped = ((s % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
  let lo = 0, hi = PTS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (PTS[mid].s < wrapped) lo = mid + 1; else hi = mid;
  }
  const p = PTS[lo];
  const nx = -Math.sin(p.heading), ny = Math.cos(p.heading);
  return { x: p.x + nx * lateral, y: p.y + ny * lateral, heading: p.heading, curve: p.curve, idx: lo };
}

// Start/finish line sits on the south straight; the grid forms up just behind it.
export const START_S = PTS[nearestIndex(760, 1580)].s;
export function gridSlot(place) {
  const row = Math.floor(place / 2), col = place % 2;
  const s = START_S - 46 - row * 64;
  const spot = pointAtDistance(s, col === 0 ? -36 : 36);
  return { x: spot.x, y: spot.y, heading: spot.heading, sampleIdx: spot.idx };
}

// Rows of item boxes across the road at four places worth fighting for.
export const ITEM_ROWS = [0.16, 0.42, 0.66, 0.88].map((frac) => {
  const s = (START_S + LAP_LENGTH * frac) % LAP_LENGTH;
  return [-46, 0, 46].map((lateral) => {
    const p = pointAtDistance(s, lateral);
    return { x: p.x, y: p.y, s, active: true, respawnAt: 0, bob: Math.random() * 6 };
  });
}).flat();

// Scenery anchors the renderer paints once: cove water, lighthouse, tents, palms.
export const SCENERY = {
  pond: { x: 1350, y: 1050, rx: 430, ry: 250 },
  lighthouse: { x: 1300, y: 120 },
  tents: [[1050, 820], [1180, 760], [1780, 980], [900, 1250], [1980, 420]],
  houses: [[620, 1080], [1900, 1420], [1500, 1760], [420, 900]],
};
