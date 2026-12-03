import { ART as A, TRACK_HALF, WORLD } from './config.js';
import { createRandom } from './random.js';
import { gradient, tools } from './paint.js';

// A single opaque backing plate. The mesas, crowd and road grit are painted
// once per track, so the moving cars need only a blit and a few vector paths.
export function paintCircuit(track) {
  const plate = document.createElement('canvas');
  plate.width = WORLD.width;
  plate.height = WORLD.height;
  const ctx = plate.getContext('2d', { alpha: false });
  const { rect, shape, oval, stroke, label } = tools(ctx);
  const rng = createRandom(track.seed);
  const { width: w, height: h } = WORLD;

  rect(0, 0, w, h, gradient(ctx, 0, 0, 0, 195, A.sky));
  const glow = ctx.createRadialGradient(795, 92, 40, 795, 92, 212);
  glow.addColorStop(0, A.halo);
  glow.addColorStop(1, A.clear);
  rect(570, 0, 450, 220, glow);
  oval(795, 92, 60, 60, A.sun);
  // Fine bands of haze across the foot of the solar disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(795, 92, 60, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 5; i++) rect(730, 102 + i * 8, 135, i * .65 + 1, A.sky[1]);
  ctx.restore();

  function ridge(points, color) {
    shape('M-5 215 L' + points + ' L1285 215 Z', color);
  }
  ridge('-5 98 46 87 133 130 194 115 237 97 312 122 408 137 477 113 530 106 548 91 577 96 611 124 706 147 762 125 817 132 860 102 898 97 924 85 969 98 1030 125 1120 115 1194 99 1285 106', A.far);
  // Flat caprock, sunlit talus and split cliff faces.
  function mesa(x, y, sx, sy) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    shape('M-68 94 L-29 68 -16 55 -8 54 0 9 7 6 8 0 72 1 76 7 91 8 95 28 109 48 121 53 138 76 181 94Z', A.mesa);
    shape('M7 8 47 10 45 28 39 31 38 47 28 56 19 75 -35 92 -7 61Z', A.cliff);
    shape('M52 10 65 8 62 37 55 42 50 63 46 70 49 41Z M81 15 89 16 92 37 98 45 92 43Z', A.cliff);
    stroke('M8 2 69 3 75 8 90 10 M-9 54 9 50 21 49 M74 34 88 36 M39 73 63 69 83 71', A.ledge, 2);
    ctx.restore();
  }
  mesa(420, 65, 1.24, 1.08);
  mesa(628, 105, .47, .68);
  mesa(905, 90, .86, .9);
  mesa(1150, 62, 1.48, 1.2);
  ridge('-5 133 52 118 96 128 146 117 205 149 279 143 348 131 428 165 514 148 594 157 688 144 761 163 847 145 920 154 1011 128 1080 143 1139 125 1220 138 1285 110', A.ridge);
  ridge('-5 159 86 140 171 149 267 163 352 152 441 171 539 156 647 172 756 159 843 177 960 151 1071 164 1166 145 1285 158', A.foothill);
  shape('M0 166 Q165 143 311 175 T630 177 T925 180 T1280 166 V720 H0Z',
    gradient(ctx, 0, 163, 120, h, A.fields));

  // Grazing light picks out the folds across the hills.
  ctx.globalAlpha = .27;
  for (let i = 0; i < 18; i++) {
    const y = 193 + i * 31;
    stroke('M-80 ' + y + ' Q180 ' + (y - 67) + ' 410 ' + (y - 10) +
      ' T830 ' + (y - 7) + ' T1380 ' + (y - 39), A.straw, i % 4 === 0 ? 2 : 1);
  }
  for (let i = 0; i < A.grainCount; i++) {
    rect(rng() * w, 180 + rng() * h, 1 + rng() * 3, 1, i % 2 ? A.pine[1] : A.glint);
  }
  ctx.globalAlpha = 1;
  const pond = 'M818 462 Q845 435 891 446 T965 457 Q1000 462 996 486 Q982 510 929 515 Q891 522 849 508 T818 462Z';
  stroke(pond, A.straw, 7);
  shape(pond, A.water);
  ctx.save();
  ctx.clip(new Path2D(pond));
  for (let i = 0; i < 85; i++) rect(815 + rng() * 195, 445 + rng() * 78, 4 + rng() * 26, 1, A.ripple);
  ctx.restore();

  function evergreen(x, y, r) {
    oval(x - r * .95, y + r * .4, r * 1.55, r * .37, A.shadow, -.25);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r / 10, r / 10);
    rect(-1.3, -3, 2.6, 8, A.wood);
    shape('M0 -23 -6 -12 -3 -12 -9 -5 -5 -5 -11 1 -2 3 9 0 5 -6 8 -5 3 -13 5 -12Z', A.pine[0]);
    shape('M0 -23 5 -13 2 -13 8 -6 4 -6 9 0 0 -1 -3 0 1 -6 -2 -5 1 -12 -1 -11Z', A.pine[2]);
    stroke('M0 -21 3 -15 M3 -10 5 -8 M3 -4 7 -1', A.pine[3], 1);
    ctx.restore();
  }
  for (const tree of track.trees.slice().sort((a, b) => a.y - b.y)) {
    if (tree.y < 201 || (tree.x > 345 && tree.x < 1008 && tree.y > 413 && tree.y < 562)) continue;
    for (let i = 0; i < 3; i++) evergreen(tree.x + i * 8 - 8, tree.y + i * 3, tree.r * (.52 + rng() * .55));
  }
  for (const b of track.bushes) {
    if (b.y < 190 || (b.x > 350 && b.x < 1010 && b.y > 420 && b.y < 565)) continue;
    oval(b.x, b.y, b.r, b.r * .55, A.pine[1]);
    oval(b.x + 1, b.y - 1, b.r * .75, b.r * .39, A.sage);
  }

  const points = track.points;
  function loop(offset) {
    const path = new Path2D();
    points.forEach((p, i) => {
      const x = p.x - p.ty * offset;
      const y = p.y + p.tx * offset;
      if (i === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    });
    path.closePath();
    return path;
  }
  const centre = loop(0);
  const roadWidth = TRACK_HALF * 2;
  ctx.lineJoin = 'round';
  ctx.save();
  ctx.translate(-4, 6);
  stroke(centre, A.shadow, roadWidth + 30);
  ctx.restore();
  stroke(centre, A.soil, roadWidth + 26);
  stroke(centre, A.straw, roadWidth + 20);
  ctx.setLineDash([1.5, 5]);
  stroke(centre, A.soil, roadWidth + 17);
  ctx.setLineDash([]);
  stroke(centre, A.ivory, roadWidth + 7);
  for (const side of [-1, 1]) {
    const edge = loop(side * (TRACK_HALF + .5));
    stroke(edge, A.ivory, 5);
    ctx.setLineDash([13, 14]);
    stroke(edge, A.red, 5);
    ctx.setLineDash([]);
  }
  // Stroke the whole footprint last. Offset curves fold over themselves
  // inside a hairpin when its radius is smaller than the kerb offset.
  stroke(centre, A.ivory, roadWidth - 4);
  stroke(centre, gradient(ctx, 160, 180, 980, 705, A.track), roadWidth - 7);
  for (const off of [-9, 4]) stroke(loop(off), A.rubber, 8);
  ctx.globalAlpha = .19;
  for (let i = 0; i < A.gritCount; i++) {
    const p = points[Math.floor(rng() * points.length)];
    const across = (rng() - .5) * (roadWidth - 10);
    rect(p.x - p.ty * across, p.y + p.tx * across, 1 + rng(), .8, i % 2 ? A.muted : A.night);
  }
  ctx.globalAlpha = 1;
  // A translucent reflection confined to the start straight.
  ctx.save();
  ctx.translate(490, 620);
  ctx.scale(4.8, .55);
  const sheen = ctx.createRadialGradient(0, 0, 0, 0, 0, 64);
  sheen.addColorStop(0, A.halo);
  sheen.addColorStop(1, A.clear);
  oval(0, 0, 64, 64, sheen);
  ctx.restore();

  function grandstand(x, y, length, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    shape('M-4 8 H' + length + ' L' + (length - 17) + ' 37 H-19Z', A.shadow);
    rect(0, 0, length, 27, A.ink);
    for (let row = 0; row < 3; row++) {
      rect(2, 6 + row * 7, length - 4, 1, A.steel);
      for (let i = 4; i < length - 4; i += 5) {
        if (i % 39 < 5 || rng() < .12) continue;
        rect(i, 2 + row * 7 + rng() * 2, 3, 3, A.crowd[Math.floor(rng() * A.crowd.length)]);
      }
    }
    rect(-3, -8, length + 6, 9, A.red);
    rect(-3, -8, length + 6, 2, A.glint);
    for (let i = 6; i < length; i += 28) rect(i, -7, 1.4, 7, A.ledge);
    ctx.restore();
  }
  grandstand(427, 485, 162, -.04);
  grandstand(1040, 210, 114, .34);
  // Riveted paddock water tower. The cross braces cast a long broken shadow.
  ctx.save();
  ctx.translate(676, 459);
  oval(-34, 12, 31, 6, A.shadow, -.28);
  stroke('M-11 1l-39 14 M11 2l-40 13 M-15 0l-18 12', A.shadow, 2);
  stroke('M-12 -29l-4 32 M12 -29l4 32 M-12 -25L14 -1 M12 -25L-14 -1', A.ink, 2);
  rect(-16, -47, 32, 20, A.steel);
  rect(4, -47, 11, 20, A.ripple);
  oval(0, -27, 16, 3, A.steel);
  stroke('M-16 -40q15 5 32 0 M-16 -31q15 5 32 0', A.ink, 1);
  shape('M-19 -47Q-10 -51 0 -57Q9 -51 19 -47Q1 -42 -19 -47Z', A.red);
  stroke('M0 -56l15 8', A.glint, 1);
  ctx.restore();
  // Pit wall, garage doors and the sawtooth roof.
  rect(427, 543, 267, 12, A.shadow);
  rect(439, 526, 263, 22, A.steel);
  for (let i = 0; i < 10; i++) {
    const x = 443 + i * 26;
    rect(x, 529, 21, 17, A.night);
    rect(x + 1, 530, 19, 4, A.crowd[i % 5]);
    rect(x + 5, 540, 10, 3, A.steel);
  }
  shape('M433 525 442 515 706 515 701 528 433 528Z', A.ivory);
  for (let x = 449; x < 700; x += 17) stroke('M' + x + ' 516l-5 10', A.straw, 1);
  rect(433, 550, 260, 2, A.paper);

  function board(x, y, title) {
    rect(x + 2, y + 5, 54, 13, A.shadow);
    rect(x + 5, y + 8, 2, 11, A.wood);
    rect(x + 48, y + 8, 2, 11, A.wood);
    rect(x, y, 58, 13, A.ink);
    rect(x, y, 3, 13, A.gold);
    label(title, x + 30, y + 10, 8, A.white, { align: 'center' });
  }
  board(616, 491, 'PIT LANE');
  board(81, 431, 'HAIRPIN');
  function marshal(x, y) {
    rect(x - 5, y + 8, 20, 8, A.shadow);
    rect(x, y, 17, 11, A.ivory);
    rect(x + 3, y + 2, 11, 5, A.glass);
    rect(x - 2, y - 3, 21, 4, A.red);
    rect(x + 20, y - 11, 1, 21, A.night);
    shape('M' + (x + 21) + ' ' + (y - 11) + 'l10 2 -10 4Z', A.gold);
  }
  marshal(317, 536);
  marshal(1169, 322);
  for (const [x, y] of [[372, 549], [732, 478], [84, 463], [1193, 480]]) {
    for (let i = 0; i < 7; i++) {
      oval(x + i * 4, y + 1, 3.6, 2.7, A.night);
      oval(x + i * 4, y, 1.4, 1, A.steel);
    }
    stroke('M' + x + ' ' + y + 'l-23 12', A.shadow, 3);
    rect(x, y - 34, 2, 34, A.steel);
    rect(x - 6, y - 35, 14, 4, A.night);
    rect(x - 5, y - 34, 12, 1.5, A.glint);
  }
  const p = track.startPoint;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx));
  for (let i = 0; i < 12; i++) {
    const cell = roadWidth / 12;
    for (let j = 0; j < 2; j++) rect(j * 7 - 7, -TRACK_HALF + i * cell, 7.2, cell + .15, (i + j) % 2 ? A.night : A.paper);
  }
  for (const x of [-82, -38]) {
    for (const y of [-26, 26]) stroke('M' + (x - 12) + ' ' + (y - 10) + 'h27v20h-27', A.ivory, 1.6);
  }
  // Overhead lattice set just beyond the painted timing stripe.
  rect(18, -59, 6, 118, A.shadow);
  rect(24, -60, 5, 120, A.steel);
  for (let y = -59; y < 57; y += 8) stroke('M24 ' + y + 'l5 4 -5 4', A.ivory, .8);
  rect(19, -64, 14, 8, A.night);
  rect(19, 56, 14, 8, A.night);
  ctx.restore();
  return plate;
}
