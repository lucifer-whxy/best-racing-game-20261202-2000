// The chase and cockpit cameras. The ground itself is painted by the
// floor caster in road-surface.js; this module places the camera behind
// (or inside) the player's car, projects every other car and every
// roadside prop into screen space with the same perspective, and draws
// the cockpit furniture when the driver wants to sit in the car.
// `bonnet` true is the chase camera, false is the cockpit.

import { tools, gradient } from './paint.js';
import { makeFloor } from './road-surface.js';
import { createRandom } from './random.js';
import { ART, DRIFT_TIERS } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function makeDriverView(track) {
  const floor = makeFloor(track);
  const rng = createRandom(track.seed + 31);
  const night = track.wet;
  const desert = track.id === 'desert';

  // Roadside props, placed once per track from the seeded generator so
  // they never move between visits: lamps and trees along the lap, a
  // grandstand near the start, and the gantry over the line.
  const props = [];
  const standAt = [0.03, 0.5, 0.75].map((f) => track.length * f);
  for (const s of standAt) props.push({ s, side: -1, kind: 'stand', size: 46 });
  for (let s = 120; s < track.length; s += 260) {
    const side = (Math.floor(s / 260) % 2 === 0 ? -1 : 1);
    props.push({ s, side, kind: rng() > 0.5 ? 'lamp' : 'tree', size: rng() > 0.5 ? 30 : 22 });
  }

  function skyColors() {
    if (night) return ['#0d1a26', '#1d3247', '#2c4a63'];
    if (desert) return ['#e8937c', '#f7b06a', '#ffd98f'];
    return ART.sky;
  }

  // Project a world point into 1280x720 screen space. Returns null when
  // the point is behind the camera or too close to see.
  function project(cam, x, y, lift) {
    const dx = x - cam.x;
    const dy = y - cam.y;
    const z = dx * cam.cs + dy * cam.sn;
    if (z < 4 || z > 1100) return null;
    const lateral = -dx * cam.sn + dy * cam.cs;
    const scale = cam.focal / z;
    const ground = track.elevation(x, y);
    return {
      sx: 640 + lateral * scale,
      sy: cam.horizon + (cam.eye - ground - (lift || 0)) * scale,
      base: cam.horizon + (cam.eye - ground) * scale,
      k: scale,
      z,
    };
  }

  function drawProp(ctx, cam, prop) {
    const at = track.sample(prop.s);
    const off = track.half + 20;
    const x = at.x - at.ty * prop.side * off;
    const y = at.y + at.tx * prop.side * off;
    const base = project(cam, x, y, 0);
    if (!base) return;
    if (prop.kind === 'tree') {
      const top = project(cam, x, y, prop.size);
      if (!top) return;
      ctx.strokeStyle = '#4a3826';
      ctx.lineWidth = Math.max(1, 3 * base.k);
      ctx.beginPath();
      ctx.moveTo(base.sx, base.sy);
      ctx.lineTo(top.sx, top.sy);
      ctx.stroke();
      ctx.fillStyle = night ? '#1e3a2e' : '#2f5b40';
      ctx.beginPath();
      ctx.arc(top.sx, top.sy, Math.max(2, 11 * base.k), 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (prop.kind === 'lamp') {
      const top = project(cam, x, y, prop.size);
      if (!top) return;
      ctx.strokeStyle = '#20262c';
      ctx.lineWidth = Math.max(1, 2 * base.k);
      ctx.beginPath();
      ctx.moveTo(base.sx, base.sy);
      ctx.lineTo(top.sx, top.sy);
      ctx.stroke();
      ctx.fillStyle = night ? '#ffe9a8' : '#fff3cf';
      ctx.beginPath();
      ctx.arc(top.sx, top.sy, Math.max(2, 4 * base.k), 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // Grandstand: a wide block with rows of crowd dots.
    const top = project(cam, x, y, prop.size);
    const far = project(cam, x + 60, y, prop.size);
    if (!top || !far) return;
    const w = Math.abs(far.sx - top.sx);
    ctx.fillStyle = night ? '#223140' : '#5d6a72';
    ctx.fillRect(top.sx - w / 2, top.sy, w, base.sy - top.sy);
    ctx.fillStyle = '#d8b06a';
    const rows = 3;
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < 9; i++) {
        ctx.fillRect(top.sx - w / 2 + 4 + i * (w / 9), top.sy + 4 + r * ((base.sy - top.sy) / rows), 2, 2);
      }
    }
  }

  function drawCarShape(ctx, cam, car, ghost) {
    const pos = project(cam, car.x, car.y, 0);
    if (!pos) return;
    const w = 17 * pos.k;
    const h = 11 * pos.k;
    if (w < 3) return;
    const top = project(cam, car.x, car.y, 9);
    const cy = top ? (pos.sy + top.sy) / 2 : pos.sy - h / 2;
    ctx.save();
    if (ghost) ctx.globalAlpha = 0.5;
    // Soft shadow on the asphalt.
    ctx.fillStyle = 'rgba(10,16,20,0.35)';
    ctx.beginPath();
    ctx.ellipse(pos.sx, pos.sy, w * 0.55, Math.max(1.5, h * 0.16), 0, 0, Math.PI * 2);
    ctx.fill();
    // Rear body, wing, wheels, tail lights.
    ctx.fillStyle = car.dark;
    ctx.fillRect(pos.sx - w / 2, cy - h * 0.42, w, h * 0.84);
    ctx.fillStyle = car.colour;
    ctx.fillRect(pos.sx - w * 0.46, cy - h * 0.34, w * 0.92, h * 0.62);
    ctx.fillStyle = '#10181d';
    ctx.fillRect(pos.sx - w * 0.52, cy - h * 0.5, w * 1.04, h * 0.12);
    ctx.fillRect(pos.sx - w * 0.5, cy + h * 0.3, w * 0.08, h * 0.2);
    ctx.fillRect(pos.sx + w * 0.42, cy + h * 0.3, w * 0.08, h * 0.2);
    const braking = car.brake || car.speed < 0;
    ctx.fillStyle = braking ? '#ff5a3c' : '#a33a2c';
    ctx.fillRect(pos.sx - w * 0.4, cy - h * 0.42, w * 0.16, h * 0.1);
    ctx.fillRect(pos.sx + w * 0.24, cy - h * 0.42, w * 0.16, h * 0.1);
    if (car.turbo > 0) {
      ctx.fillStyle = '#ffcf86';
      ctx.beginPath();
      ctx.moveTo(pos.sx - w * 0.2, cy + h * 0.42);
      ctx.lineTo(pos.sx, cy + h * 0.42 + h * 0.7);
      ctx.lineTo(pos.sx + w * 0.2, cy + h * 0.42);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCockpit(ctx) {
    // Dashboard shelf and steering wheel, painted over the road.
    ctx.fillStyle = '#141b20';
    ctx.beginPath();
    ctx.moveTo(0, 720);
    ctx.lineTo(0, 640);
    ctx.quadraticCurveTo(640, 600, 1280, 640);
    ctx.lineTo(1280, 720);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2c3a42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 642);
    ctx.quadraticCurveTo(640, 602, 1280, 642);
    ctx.stroke();
    // Wheel: rim, spokes, hub.
    ctx.save();
    ctx.translate(640, 690);
    ctx.strokeStyle = '#0d1114';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#3a4a52';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-62, 62);
    ctx.moveTo(0, 0);
    ctx.lineTo(62, 62);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -88);
    ctx.stroke();
    ctx.fillStyle = '#222d33';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function driverView(ctx, race, fx, bonnet, ghosts) {
    const p = race.cars[0];
    const heading = p.motionHeading ?? p.heading;
    const cs = Math.cos(heading);
    const sn = Math.sin(heading);
    const behind = bonnet ? 42 : 0;
    const camX = p.x - cs * behind;
    const camY = p.y - sn * behind;
    const cam = {
      x: camX,
      y: camY,
      cs, sn,
      focal: 520,
      horizon: 298,
      eye: track.elevation(camX, camY) + (bonnet ? 10 : 6.5),
    };
    // Sky and far hills.
    const sky = skyColors();
    ctx.fillStyle = gradient(ctx, 0, 0, 0, 320, sky);
    ctx.fillRect(0, 0, 1280, 330);
    ctx.fillStyle = night ? '#1a2b3a' : desert ? '#b96a52' : '#8a6a72';
    ctx.beginPath();
    ctx.moveTo(0, 330);
    for (let x = 0; x <= 1280; x += 160) {
      ctx.lineTo(x, 300 - Math.sin(x * 0.006 + track.seed) * 26);
    }
    ctx.lineTo(1280, 330);
    ctx.closePath();
    ctx.fill();
    // The road and ground.
    floor(ctx, cam);
    // Start gantry: two posts and a chequered beam across the line.
    const line = track.sample(0);
    const postA = project(cam, line.x - line.ty * (track.half + 6), line.y + line.tx * (track.half + 6), 0);
    const postB = project(cam, line.x + line.ty * (track.half + 6), line.y - line.tx * (track.half + 6), 0);
    const beam = project(cam, line.x, line.y, 26);
    if (postA && postB && beam) {
      ctx.strokeStyle = '#20262c';
      ctx.lineWidth = Math.max(2, 4 * postA.k);
      ctx.beginPath();
      ctx.moveTo(postA.sx, postA.sy);
      ctx.lineTo(postA.sx, beam.sy);
      ctx.moveTo(postB.sx, postB.sy);
      ctx.lineTo(postB.sx, beam.sy);
      ctx.stroke();
      ctx.fillStyle = '#f2ead2';
      ctx.fillRect(Math.min(postA.sx, postB.sx), beam.sy - 8, Math.abs(postB.sx - postA.sx), 14);
      ctx.fillStyle = '#18242c';
      const cells = Math.max(2, Math.floor(Math.abs(postB.sx - postA.sx) / 12));
      for (let i = 0; i < cells; i += 2) {
        ctx.fillRect(Math.min(postA.sx, postB.sx) + (i * Math.abs(postB.sx - postA.sx)) / cells, beam.sy - 8, Math.abs(postB.sx - postA.sx) / cells, 7);
      }
    }
    for (const prop of props) drawProp(ctx, cam, prop);
    // Spray and dust, projected as soft dots.
    for (const part of fx.particles) {
      const at = project(cam, part.x, part.y, 2);
      if (!at) continue;
      ctx.save();
      ctx.globalAlpha = clamp(part.life, 0, 1) * 0.8;
      ctx.fillStyle = part.color;
      ctx.beginPath();
      ctx.arc(at.sx, at.sy, Math.max(1, part.r * at.k * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // The field, farthest first so nearer cars paint over them.
    const field = [...race.cars]
      .filter((car) => bonnet || car !== p)
      .map((car) => ({ car, z: (car.x - cam.x) * cs + (car.y - cam.y) * sn }))
      .filter((entry) => entry.z > 2)
      .sort((a, b) => b.z - a.z);
    for (const { car } of field) drawCarShape(ctx, cam, car, false);
    for (const g of ghosts || []) {
      drawCarShape(ctx, cam, { ...g, colour: g.colour, dark: '#20262c', brake: false, speed: 0, turbo: 0 }, true);
    }
    if (!bonnet) drawCockpit(ctx);
  }

  return driverView;
}
