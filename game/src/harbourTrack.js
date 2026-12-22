// harbourTrack: the Saltmarsh Quay loop — market arch start, east quay,
// lighthouse headland, the mudflat fork (causeway shortcut vs high quay
// road around the basin), and home along the south quay. Sampled spline
// geometry shared by physics, AI, minimap and rendering.
const CONTROL_POINTS = [
  [60, 660], [520, 650], [840, 560], [1020, 340], [980, 80],
  [680, -120], [320, -160], [-40, -80], [-300, 80], [-340, 300],
  [-620, 380], [-660, 620], [-460, 790], [-200, 685],
];
const FORK_POINT = [-340, 300];   // causeway leaves the quay here
const MERGE_POINT = [-200, 685];  // and rejoins before the market straight
const SAMPLES = 840;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = [];
  const n = CONTROL_POINTS.length;
  const per = Math.floor(SAMPLES / n);
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n], p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n], p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < per; j++) pts.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  const samples = [];
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % pts.length];
    const seg = Math.hypot(nx - x, ny - y);
    samples.push({ x, y, s: length, seg });
    length += seg;
  }
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    let tx = next.x - prev.x, ty = next.y - prev.y;
    const m = Math.hypot(tx, ty) || 1;
    tx /= m; ty /= m;
    samples[i].tx = tx; samples[i].ty = ty;
    samples[i].nx = -ty; samples[i].ny = tx; // left-hand normal
  }
  for (let i = 0; i < samples.length; i++) {
    const next = samples[(i + 1) % samples.length];
    const a1 = Math.atan2(samples[i].ty, samples[i].tx);
    const a2 = Math.atan2(next.ty, next.tx);
    let d = a2 - a1;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curvature = d / Math.max(1, samples[i].seg);
  }
  return { samples, length };
}

const built = buildSamples();

function nearestS([px, py]) {
  let best = 0, bestD = Infinity;
  for (const sm of built.samples) {
    const d = (sm.x - px) ** 2 + (sm.y - py) ** 2;
    if (d < bestD) { bestD = d; best = sm.s; }
  }
  return best;
}

export const harbourTrack = {
  name: 'Saltmarsh Quay harbour loop',
  roadHalfWidth: 58,
  samples: built.samples,
  length: built.length,
  forkS: nearestS(FORK_POINT),
  mergeS: nearestS(MERGE_POINT),
  forkPoint: FORK_POINT,
  mergePoint: MERGE_POINT,
  lighthouseAt: [-120, -150],
  marketArchS: 0,
  get mainSectorLength() { return this.mergeS - this.forkS; },
  // The causeway: a gentle stone arc across the mudflats.
  causewayPoint(frac) {
    const [ax, ay] = FORK_POINT, [bx, by] = MERGE_POINT;
    const cx = -340, cy = 545; // control point bowing over the flats
    const u = 1 - frac;
    const x = u * u * ax + 2 * u * frac * cx + frac * frac * bx;
    const y = u * u * ay + 2 * u * frac * cy + frac * frac * by;
    let tx = 2 * u * (cx - ax) + 2 * frac * (bx - cx);
    let ty = 2 * u * (cy - ay) + 2 * frac * (by - cy);
    const m = Math.hypot(tx, ty) || 1;
    tx /= m; ty /= m;
    return { x, y, tx, ty, nx: -ty, ny: tx, curvature: 0.0006 };
  },
  get causewayLength() {
    let len = 0, prev = this.causewayPoint(0);
    for (let i = 1; i <= 40; i++) {
      const p = this.causewayPoint(i / 40);
      len += Math.hypot(p.x - prev.x, p.y - prev.y);
      prev = p;
    }
    return len;
  },
  wrapS(s) {
    const L = this.length;
    return ((s % L) + L) % L;
  },
  sampleAt(s) {
    const w = this.wrapS(s);
    const arr = this.samples;
    let lo = 0, hi = arr.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (arr[mid].s <= w) lo = mid; else hi = mid - 1;
    }
    const a = arr[lo], b = arr[(lo + 1) % arr.length];
    const frac = a.seg > 0 ? Math.min(1, (w - a.s) / a.seg) : 0;
    return {
      x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac,
      tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny, curvature: a.curvature,
    };
  },
  inCausewaySector(s) {
    const w = this.wrapS(s);
    return w >= this.forkS && w <= this.mergeS;
  },
  // World position for a kart at lap-distance s on a route, lateral -1..1.
  posAt(s, route, lateral) {
    let base;
    if (route === 'causeway' && this.inCausewaySector(s)) {
      const frac = (this.wrapS(s) - this.forkS) / this.mainSectorLength;
      base = this.causewayPoint(Math.max(0, Math.min(1, frac)));
    } else {
      base = this.sampleAt(s);
    }
    const off = lateral * (this.roadHalfWidth - 16);
    return {
      x: base.x + base.nx * off, y: base.y + base.ny * off,
      tx: base.tx, ty: base.ty, nx: base.nx, ny: base.ny,
      angle: Math.atan2(base.ty, base.tx), curvature: base.curvature,
    };
  },
  curvatureAhead(s, route) {
    if (route === 'causeway' && this.inCausewaySector(s)) return 0.0006;
    return this.sampleAt(s + 90).curvature;
  },
};
