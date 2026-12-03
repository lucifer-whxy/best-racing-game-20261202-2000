// The Sunset Ridge circuit: a closed Catmull-Rom spline through the control
// points, baked into a dense polyline with cumulative distances, so every
// car can ask "where am I on the lap?" in one local search. Decoration
// (trees, grandstand, lake) is placed from a seeded generator, so the
// layout is the same every visit.

import { CIRCUIT_SCALE, CONTROL_POINTS, COURSES, TRACK_HALF, TRACK_SAMPLES, WORLD } from './config.js';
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

const coursePoints = {
  ridge: [...CONTROL_POINTS.slice(1), CONTROL_POINTS[0]],
  desert: [[540,488],[776,481],[927,519],[1075,477],[1132,360],[1082,244],[963,215],[863,261],[770,229],[696,127],[538,109],[434,191],[480,285],[420,339],[291,291],[180,289],[121,375],[161,472],[318,500]].map(([x,y])=>({x,y})),
  neon: [[550,529],[778,522],[1012,493],[1085,426],[1070,328],[971,259],[962,151],[877,109],[768,138],[747,234],[685,286],[546,271],[489,173],[374,156],[275,239],[269,353],[164,394],[146,476],[258,541]].map(([x,y])=>({x,y})),
};
function buildPoints(controls) {
  const raw = [];
  const n = controls.length;
  const per = Math.max(4, Math.floor(TRACK_SAMPLES / n));
  for (let i = 0; i < n; i += 1) {
    sampleSegment(
      controls[(i - 1 + n) % n],
      controls[i],
      controls[(i + 1) % n],
      controls[(i + 2) % n],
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

export function createTrack(seed = 20261203, id = 'ridge') {
  const { points, length } = buildPoints(coursePoints[id].map(p=>({x:p.x*CIRCUIT_SCALE,y:p.y*CIRCUIT_SCALE})));
  const count = points.length;
  const half = TRACK_HALF;
  for(let i=0;i<count;i++){
    const p=points[i],a=points[(i-7+count)%count],b=points[(i+7)%count];
    const span=(b.s-a.s+length)%length;
    p.bend=Math.atan2(a.tx*b.ty-a.ty*b.tx,a.tx*b.tx+a.ty*b.ty)/span;
    p.half=half+Math.min(7,Math.max(0,(Math.abs(p.bend)*CIRCUIT_SCALE-.008)*420));
  }
  const peaks=(id==='neon'?[.16,.49,.83]:id==='desert'?[.10,.46,.79]:[.12,.51,.84]).map((fraction,i)=>{
    const p=points.find(q=>q.s>=length*fraction);
    return {x:p.x,y:p.y,r:[295,258,225][i],h:[61,47,39][i]*(id==='neon'?.78:1),s:p.s};
  });
  function elevation(x,y){
    let h=0;
    for(const peak of peaks){
      const dx=(x-peak.x)/peak.r,dy=(y-peak.y)/peak.r,r2=dx*dx+dy*dy;
      if(r2<1)h+=peak.h*(1-r2)**3;
    }
    return h;
  }
  let paceWeight=0;
  for(let i=0;i<count;i++){
    const p=points[i],q=points[(i+1)%count],ds=i+1<count?q.s-p.s:length-p.s;
    p.height=elevation(p.x,p.y);
    p.grade=(elevation(q.x,q.y)-p.height)/ds;
    p.weight=1+Math.min(.52,Math.abs(p.bend)*54)+Math.max(0,p.grade)*.28;
    p.paceStart=paceWeight;paceWeight+=p.weight*ds;
  }
  function targetFraction(s){
    const p=sample(s),a=points[p.index];
    return (a.paceStart+(p.s-a.s)*a.weight)/paceWeight;
  }
  function referenceAt(f){
    const target=(((f%1)+1)%1)*paceWeight;
    let lo=0,hi=count-1;while(lo<hi){const mid=(lo+hi+1)>>1;if(points[mid].paceStart<=target)lo=mid;else hi=mid-1;}
    return sample(points[lo].s+(target-points[lo].paceStart)/points[lo].weight);
  }
  const corners=[];
  for(const p of [...points].sort((a,b)=>Math.abs(b.bend)-Math.abs(a.bend))){
    if(Math.abs(p.bend)<.0105/CIRCUIT_SCALE)break;
    if(corners.every(q=>Math.min(Math.abs(q.s-p.s),length-Math.abs(q.s-p.s))>125*CIRCUIT_SCALE))corners.push(p);
  }
  corners.sort((a,b)=>a.s-b.s);
  const hazards=corners.filter((_,i)=>i%2===0).map((p,i)=>({
    s:p.s,side:Math.sign(p.bend),length:100+i%3*14,
    kind:id==='desert'?'sand':id==='neon'?'water':'cut',
    cones:[-30,0,29].map(offset=>({s:p.s+offset,side:Math.sign(p.bend)*(p.half-4)}))
  }));
  function nextCorner(s){
    const pos=((s%length)+length)%length;
    const corner=corners.find(p=>p.s>pos)||corners[0];
    return corner?{point:corner,distance:(corner.s-pos+length)%length}:null;
  }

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
  function sample(target) {
    const wrapped = ((target % length) + length) % length;
    let lo = 0;
    let hi = count - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (points[mid].s <= wrapped) lo = mid;
      else hi = mid - 1;
    }
    const a=points[lo], b=points[(lo+1)%count];
    const span=(lo+1<count?b.s:length)-a.s;
    const f=(wrapped-a.s)/(span||1),tx=a.tx+(b.tx-a.tx)*f,ty=a.ty+(b.ty-a.ty)*f;
    const norm=Math.hypot(tx,ty)||1;
    return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,tx:tx/norm,ty:ty/norm,s:wrapped,index:lo,half:a.half+(b.half-a.half)*f};
  }
  function pointAhead(from,ahead){return sample(distanceAt(from)+ahead);}

  return {
    id, course: COURSES[id], wet: id === 'neon',
    seed,scale:CIRCUIT_SCALE,worldWidth:WORLD.width*CIRCUIT_SCALE,worldHeight:WORLD.height*CIRCUIT_SCALE,
    elevation,peaks,targetFraction,referenceAt,paceWeight,
    points,
    length,
    count,
    half,
    trees,
    bushes,
    distanceToCentreline,
    nearest,
    distanceAt,
    pointAhead, sample, corners, hazards, nextCorner,
    /** The start/finish line sits at centreline point 0, on the long straight. */
    startPoint: points[0],
  };
}
