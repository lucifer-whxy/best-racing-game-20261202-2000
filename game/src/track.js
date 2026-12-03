// The Sunset Ridge circuit: a closed Catmull-Rom spline through the control
// points, baked into a dense polyline with cumulative distances, so every
// car can ask "where am I on the lap?" in one local search. Decoration
// (trees, grandstand, lake) is placed from a seeded generator, so the
// layout is the same every visit.

import { CONTROL_POINTS, TRACK_HALF, TRACK_SAMPLES, WORLD } from './config.js';
import { createRandom } from './random.js';

/** One Catmull-Rom segment, sampled `steps` times. */
function sampleSegment(p0, p1, p2, p3, steps, out) {
  for (let i = 0; i < steps; i += 1) {
    const t = i / steps;
    const t2 = t * t;
    const t3 = t2 * t;
    out.push({
      x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    });
  }
}

function buildPoints() {
  const raw = [];
  const n = CONTROL_POINTS.length;
  const per = Math.max(4, Math.floor(TRACK_SAMPLES / n));
  for (let i = 0; i < n; i += 1) {
    sampleSegment(
      CONTROL_POINTS[(i - 1 + n) % n],
      CONTROL_POINTS[i],
      CONTROL_POINTS[(i + 1) % n],
      CONTROL_POINTS[(i + 2) % n],
      per,
      raw,
    );
  }
  // Cumulative distance along the loop, plus a tangent per point.
  const points = [];
  let total = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const next = raw[(i + 1) % raw.length];
    const dx = next.x - raw[i].x;
    const dy = next.y - raw[i].y;
    const len = Math.hypot(dx, dy);
    points.push({ x: raw[i].x, y: raw[i].y, s: total, tx: dx / (len || 1), ty: dy / (len || 1) });
    total += len;
  }
  return { points, length: total };
}

/** Squared distance from (x, y) to the segment a-b. */
function distToSegmentSq(x, y, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((x - a.x) * dx + (y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const px = a.x + dx * t;
  const py = a.y + dy * t;
  return (x - px) * (x - px) + (y - py) * (y - py);
}

export function createTrack(seed = 20261203) {
  const { points, length } = buildPoints();
  const count = points.length;
  const half = TRACK_HALF;

  // --- decoration, seeded so it never moves between visits -----------------
  const rng = createRandom(seed);
  const trees = [];
  const bushes = [];
  let guard = 0;
  while (trees.length < 90 && guard < 3000) {
    guard += 1;
    const x = 24 + rng() * (WORLD.width - 48);
    const y = 24 + rng() * (WORLD.height - 48);
    if (distanceToCentreline(x, y, 0) < half + 34) continue;
    // Keep the lake clear of trees.
    if (x > 640 && x < 880 && y > 470 && y < 640) continue;
    trees.push({ x, y, r: 7 + rng() * 6 });
  }
  guard = 0;
  while (bushes.length < 60 && guard < 2000) {
    guard += 1;
    const x = 20 + rng() * (WORLD.width - 40);
    const y = 20 + rng() * (WORLD.height - 40);
    if (distanceToCentreline(x, y, 0) < half + 18) continue;
    bushes.push({ x, y, r: 3 + rng() * 3 });
  }

  /** Distance from (x, y) to the centreline, searching near `hint` first. */
  function distanceToCentreline(x, y, hint) {
    let best = Infinity;
    let bestIndex = hint | 0;
    const window = 60;
    for (let k = -window; k <= window; k += 1) {
      const i = (hint + k + count) % count;
      const a = points[i];
      const b = points[(i + 1) % count];
      const d = distToSegmentSq(x, y, a, b);
      if (d < best) {
        best = d;
        bestIndex = i;
      }
    }
    // A car that teleports (race start) needs a full scan, not a local one.
    if (best > (half + 120) * (half + 120)) {
      for (let i = 0; i < count; i += 1) {
        const d = distToSegmentSq(x, y, points[i], points[(i + 1) % count]);
        if (d < best) {
          best = d;
          bestIndex = i;
        }
      }
    }
    return Math.sqrt(best);
  }

  /** The centreline point nearest (x, y), searching near `hint`. */
  function nearest(x, y, hint) {
    let best = Infinity;
    let bestIndex = hint | 0;
    const window = 60;
    for (let k = -window; k <= window; k += 1) {
      const i = (hint + k + count) % count;
      const a = points[i];
      const d = (x - a.x) * (x - a.x) + (y - a.y) * (y - a.y);
      if (d < best) {
        best = d;
        bestIndex = i;
      }
    }
    if (best > (half + 120) * (half + 120)) {
      for (let i = 0; i < count; i += 1) {
        const a = points[i];
        const d = (x - a.x) * (x - a.x) + (y - a.y) * (y - a.y);
        if (d < best) {
          best = d;
          bestIndex = i;
        }
      }
    }
    return { index: bestIndex, point: points[bestIndex], dist: Math.sqrt(best) };
  }

  /** Distance along the lap of the centreline point `index`. */
  function distanceAt(index) {
    return points[((index % count) + count) % count].s;
  }

  /** A point `ahead` units along the centreline from index `from`. */
  function pointAhead(from, ahead) {
    const target = distanceAt(from) + ahead;
    const wrapped = ((target % length) + length) % length;
    let lo = 0;
    let hi = count - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (points[mid].s <= wrapped) lo = mid;
      else hi = mid - 1;
    }
    return points[lo];
  }

  return {
    seed,
    points,
    length,
    count,
    half,
    trees,
    bushes,
    distanceToCentreline,
    nearest,
    distanceAt,
    pointAhead,
    /** The start/finish line sits at centreline point 0, on the long straight. */
    startPoint: points[0],
  };
}
