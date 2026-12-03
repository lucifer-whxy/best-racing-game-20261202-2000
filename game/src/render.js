// The renderer: two ways to watch the same race. The default is a
// top-down view — the whole circuit on screen at once, every car on it,
// so the track is recognisable from a single screenshot. The VIEW key
// (or button) switches to the chase camera or the cockpit, which are
// painted by driver-view.js. The HUD is drawn on top in every view:
// position, lap, times, speed, nitro, drift charge and tyre wear.

import { ART, DISPLAY, MONO, DRIFT_TIERS, TYRES } from './config.js';
import { formatTime, lapOf } from './race.js';
import { makeDriverView } from './driver-view.js';
import { tools } from './paint.js';
import { createRandom } from './random.js';
import { laneOffset, pitPoint } from './strategy.js';

const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const ordinal = (n) => n + (['', 'ST', 'ND', 'RD'][n] || 'TH');
const cream = '#fff0d6';
const ink = '#192833';
const quiet = '#becec7';
const bold = { family: DISPLAY, weight: 'italic 900' };
const mono = { family: MONO, weight: 'bold' };

export function mapPath(track) {
  const path = new Path2D();
  track.points.forEach((p, i) => {
    if (i === 0) path.moveTo(p.x, p.y);
    else if (i % 4 === 0) path.lineTo(p.x, p.y);
  });
  path.closePath();
  return path;
}

// A top-down car, painted once per driver and reused as a sprite.
export function carSprite(car, index) {
  const canvas = document.createElement('canvas');
  canvas.width = 210;
  canvas.height = 150;
  const ctx = canvas.getContext('2d');
  ctx.translate(105, 75);
  ctx.scale(4, 4);
  const { rect, shape, stroke, oval, label } = tools(ctx);
  const body = car.colour;
  const dark = car.dark;
  const open = car.shape === 'f1';
  const trim = index % 3 === 1 ? '#f3ce93' : '#f8e6c3';
  const tyre = '#17232d';
  for (const x of [-13, 7]) {
    for (const y of [-9.3, 5]) {
      rect(x, y, 7, 4.4, tyre);
      rect(x + 0.5, y + 0.5, 6, 1, '#596063');
    }
  }
  if (open) {
    stroke('M-11 -8v16 M10 -8v16', '#284850', 2);
    shape('M-17 -4 -9 -5 -5 -8 3 -7 7 -3 19 -1.8 19 1.8 7 3 3 7 -5 8 -9 5 -17 4Z', dark);
    shape('M-15 -4 -5 -5 -3 -7 3 -6 7 -2.2 18 -1.4 18 1.1 7 2.6 1 6 -5 5 -14 3Z', body);
    rect(14, -8, 3.5, 16, body);
    rect(15, -7.7, 1, 15.4, trim);
    oval(2, 0, 4, 2.8, '#284850');
    oval(1.7, 0, 2.1, 1.8, trim);
  } else {
    shape('M-16 -6 Q-16 -9 -12 -9 L-5 -9 0 -7 8 -8 12 -9 Q17 -9 19 -6 L20 -3 20 5 17 8 11 9 4 7 -3 7 -6 9 -13 9 -16 7Z', '#182c36');
    shape('M-15 -6 -13 -8.3 -6 -8.3 -2 -6.6 6 -7.2 10 -8.4 15 -8 18.8 -5.8 19 5 16 7.1 10 7.7 5 6 -3 6.3 -7 8 -14 7.5Z', body);
    shape('M-13 -6 -7 -7 -3 -5.9 6 -6.2 12 -7.6 16 -7 18 -5.5 10 -6.2 3 -4.9 -7 -5.2Z', '#fff3d5ac');
    shape('M-15 5 -6 6 2 5.2 9 6.1 17 5.9 16 7.4 9 7.7 4 6.5 -3 6.3 -7 8 -13 7.8Z', dark);
    rect(-13, -2.3, 31.8, 4.5, trim);
    rect(-12, -0.6, 31, 0.9, '#284850');
    shape('M-5 -3.5 -1.5 -4.8 5 -4.6 8 -3 8.8 0 8 3 5 4.6 -1 4.5 -5 3Z', '#284850');
    rect(-2, -3, 3.7, 6, body);
    rect(-15, -6, 1.5, 3.1, '#fa6450');
    rect(-15, 3, 1.5, 3.1, '#fa6450');
  }
  rect(-17, -8.8, 3.7, 17.6, '#284850');
  rect(-16.6, -8.6, 0.9, 17.2, trim);
  ctx.save();
  ctx.translate(open ? -7 : 12.3, 0);
  ctx.rotate(Math.PI / 2);
  oval(0, 0, 3.8, 3.8, trim);
  label(ART.plateNumbers[index], 0, 1.85, 5.7, ink, { align: 'center', family: 'Arial', weight: '900' });
  ctx.restore();
  return canvas;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const { rect, shape, oval, stroke, label } = tools(ctx);
  let scene = null;

  function resize() {
    const fit = Math.min(innerWidth / 1280, innerHeight / 720);
    document.documentElement.style.setProperty('--scale', fit);
    const res = clamp(fit * (devicePixelRatio || 1), 1, 2);
    canvas.width = Math.round(1280 * res);
    canvas.height = Math.round(720 * res);
    ctx.setTransform(canvas.width / 1280, 0, 0, canvas.height / 720, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function panel(x, y, w, h, accent) {
    rect(x + 3, y + 4, w, h, '#13202929');
    rect(x, y, w, h, '#15252df1');
    rect(x, y, w, 2.5, accent);
  }

  function orderByPosition(race) {
    return [...race.cars].sort((a, b) => race.positions[race.cars.indexOf(a)] - race.positions[race.cars.indexOf(b)]);
  }

  function hud(race, path, view) {
    const c = race.track.course;
    const p = race.cars[0];
    const total = race.cars.length;
    const place = race.positions[0];
    const lap = clamp(lapOf(p, race.track.length), 1, race.goalLaps);
    const sector = Math.min(2, Math.floor((race.track.distanceAt(p.trackIndex) / race.track.length) * 3));
    const kmh = Math.round(Math.abs(p.speed) * 0.86);
    const gear = p.speed < 0 ? 'R' : Math.min(6, 1 + Math.floor(kmh / 49));
    const tier = DRIFT_TIERS[(p.drifting ? p.driftTier : p.boostTier) - 1];

    // Top left: circuit, position, lap.
    panel(24, 23, 250, 108, c.color);
    label(c.name.toUpperCase(), 39, 48, 16, c.color, { weight: '900' });
    rect(38, 57, 221, 1, '#fbf0d62c');
    label(race.qualifying ? 'QUALIFYING' : total === 1 ? 'TIME TRIAL' : 'POSITION', 39, 75, 10, quiet, mono);
    label('LAP', 172, 75, 10, quiet, mono);
    label(race.qualifying ? 'Q' : total === 1 ? 'SOLO' : ordinal(place), 37, 116, total === 1 ? 32 : 40, cream, bold);
    if (total > 1) label('/ ' + total, 128, 114, 15, quiet, mono);
    rect(156, 67, 1, 48, '#546763');
    label(lap + ' / ' + race.goalLaps, 171, 111, 25, cream, bold);

    // Time left, under the position panel.
    const remaining = Math.max(0, race.timeLimit - race.raceTime);
    rect(24, 135, 250, 26, remaining < 10 ? '#954b42' : '#25383df2');
    label('TIME LEFT', 38, 152, 11, quiet, mono);
    label(formatTime(Math.ceil(remaining)).slice(0, -4), 258, 155, 19, cream, { ...mono, align: 'right' });

    // Top three, top right — and a minimap when the camera is not overhead.
    if (total > 1 && race.phase === 'racing' && !p.finished) {
      const order = orderByPosition(race);
      const first = clamp(place - 2, 0, total - 3);
      for (let i = first; i < first + 3; i++) {
        const v = order[i];
        const y = 23 + (i - first) * 20;
        rect(1025, y, 230, 18, v === p ? '#e8bb8cf0' : '#1a2c34df');
        rect(1027, y + 3, 3, 11, v.colour);
        label(String(i + 1).padStart(2, '0'), 1036, y + 13, 10, v === p ? ink : quiet, mono);
        label(v.name, 1063, y + 13, 11, v === p ? ink : cream, mono);
        if (v.pit) label('PIT', 1244, y + 13, 9, c.color, { ...mono, align: 'right' });
      }
    }
    if (view !== 'top') {
      panel(1025, 88, 230, 108, c.color);
      label('CIRCUIT  /  ' + c.code, 1037, 106, 10, quiet, mono);
      const k = 0.128 / race.track.scale;
      ctx.save();
      ctx.translate(1033, 112);
      ctx.scale(k, k);
      stroke(path, '#08171e', 66);
      stroke(path, '#c5cfc5', 29);
      const s = race.track.startPoint;
      stroke('M' + s.x + ' ' + (s.y - 70) + 'v140', c.color, 28);
      for (let i = total - 1; i >= 0; i--) {
        const v = race.cars[i];
        oval(v.x, v.y, i ? 53 : 71, i ? 53 : 71, i ? '#182632' : cream);
        oval(v.x, v.y, i ? 37 : 51, i ? 37 : 51, v.colour);
      }
      ctx.restore();
    }

    // Bottom left: sector and lap times.
    panel(24, 600, 360, 96, c.color);
    label('S' + (sector + 1) + '   ' + c.sectors[sector].toUpperCase(), 37, 621, 12, c.color, mono);
    label('CURRENT LAP', 37, 640, 9, quiet, mono);
    label('LAST', 173, 640, 9, quiet, mono);
    label('BEST LAP', 263, 640, 9, quiet, mono);
    label(formatTime(Math.max(0, race.raceTime - race.currentLapStart)), 36, 668, 20, cream, mono);
    label(race.lastLap ? formatTime(race.lastLap) : '—', 172, 665, 12, cream, mono);
    label(race.bestLap ? formatTime(race.bestLap) : '—', 262, 665, 12, cream, mono);

    // Bottom right: nitro, wear, speed.
    const x = 1025;
    const w = 230;
    rect(x, 545, w, 46, '#182a32ed');
    const wear = Math.round(p.wear * 100);
    label(p.pit ? (p.pit.serviced ? 'PIT EXIT' : p.speed === 0 ? 'CHANGING TYRES' : 'PIT LANE') : p.box ? 'BOX THIS LAP' : 'N  /  NITRO', x + 11, 563, 11, c.color, mono);
    label(Math.round(100 * p.nitro) + '%', x + w - 11, 563, 12, cream, { ...mono, align: 'right' });
    for (let i = 0; i < 4; i++) {
      rect(x + 12 + i * 52, 573, 49, 5, '#43565b');
      rect(x + 12 + i * 52, 573, 49 * clamp(p.nitro * 4 - i, 0, 1), 5, '#8ae4d6');
    }
    if (race.mode === 'Grand Prix' && !race.qualifying) {
      panel(x, 509, w, 32, c.color);
      label(p.compound.toUpperCase() + '  /  ' + (race.track.wet ? 'WET' : 'DRY'), x + 11, 529, 11, quiet, mono);
      label(wear + '% WEAR', x + w - 11, 529, 12, wear >= 70 ? '#ffad7d' : cream, { ...mono, align: 'right' });
    }
    if (p.pit && p.speed === 0) {
      const pit = p.pit;
      panel(470, 103, 340, 70, c.color);
      label(pit.attempted ? 'TYRE SERVICE' : 'TAP SPACE IN THE GREEN', 640, 128, 17, cream, { ...bold, align: 'center' });
      rect(491, 141, 298, 8, '#4b5d64');
      rect(491 + (298 * 0.65) / 1.5, 141, (298 * 0.25) / 1.5, 8, '#82d7a4');
      rect(491 + 298 * clamp(pit.elapsed / 1.5, 0, 1) - 2, 137, 4, 16, cream);
    }
    panel(x, 596, w, 99, c.color);
    const state = p.offTrack ? 'OFF TRACK'
      : p.drifting ? 'DRIFT  /  ' + (tier?.name || 'CHARGING')
      : p.turbo > 0 ? 'BOOST FIRING'
      : p.drafting ? 'SLIPSTREAM'
      : p.airTime ? 'AIRBORNE'
      : p.surface === 'water' ? 'STANDING WATER'
      : p.surface === 'sand' ? 'LOOSE SAND'
      : Math.abs(p.crosswind) > 6 ? 'CROSSWIND' : 'DRIFT BOOST';
    label(state, x + 13, 615, 11, tier && p.drifting ? tier.color : c.color, mono);
    label(String(kmh).padStart(3, '0'), x + 10, 665, 52, cream, bold);
    label('KM/H', x + 126, 662, 11, quiet, mono);
    rect(x + 179, 627, 34, 31, c.color);
    label(gear, x + 196, 651, 23, ink, { ...bold, align: 'center' });
    const fill = p.turbo > 0 ? Math.min(1, p.turbo / 1.1) : p.charge;
    for (let i = 0; i < 16; i++) {
      rect(x + 13 + i * 12.8, 677, 10.4, 5, i < Math.ceil(fill * 16) ? (tier?.color || c.color) : '#485d61');
    }

    // Countdown lights, chequered flag, callouts, sector splits.
    if (race.phase === 'countdown' || race.raceTime < 0.8) {
      panel(506, 23, 268, 52, c.color);
      const count = race.phase === 'countdown' ? Math.max(1, race.countdownShown) : 0;
      for (let i = 0; i < 3; i++) {
        oval(526 + i * 23, 49, 7, 7, count === 0 ? '#9bebc5' : i < 4 - count ? '#ff805f' : '#47565a');
      }
      label(count ? 'HOLD FOR LIGHTS' : 'LIGHTS OUT!', 598, 54, 15, cream);
      if (count && total > 1) {
        rect(506, 75, 268, 34, '#192a33ee');
        label('W  /  REVS', 516, 95, 10, cream, mono);
        rect(596, 88, 161, 5, '#46575e');
        rect(596 + 161 * 0.57, 88, 161 * 0.26, 5, '#87dfa8');
        rect(596 + (race.launchRPM || 0) * 161, 84, 3, 13, cream);
      }
    } else if (p.finished) {
      panel(493, 23, 294, 47, c.color);
      label('CHEQUERED FLAG', 640, 55, 23, cream, { ...bold, align: 'center' });
    } else if (race.callout?.until > race.raceTime || p.turbo > 0 || p.drafting || p.drifting) {
      const msg = race.callout?.until > race.raceTime
        ? race.callout.text
        : p.drifting ? (tier?.name || 'DRIFT') + ' CHARGE'
        : p.turbo > 0 ? 'BOOST ACTIVE' : 'SLIPSTREAM';
      ctx.save();
      ctx.translate(640, 640);
      shape('M-94 -19H101L91 15H-103Z', '#1b2b33ef');
      rect(-82, -13, 3, 23, c.color);
      label(msg, 3, 5, 17, c.color, { ...bold, align: 'center' });
      ctx.restore();
    }
    if (race.split?.until > race.raceTime) {
      const delta = race.split;
      panel(24, 552, 208, 58, delta.diff <= 0 ? '#89e3ae' : '#ff9c89');
      label('S' + delta.number + '  /  ' + delta.reference.toUpperCase(), 36, 572, 11, quiet, mono);
      label((delta.diff < 0 ? '−' : '+') + Math.abs(delta.diff).toFixed(2) + 's', 35, 597, 25, delta.diff <= 0 ? '#89e3ae' : '#ff9c89', bold);
    }
  }

  // --- the top-down view ----------------------------------------------------
  // The world is 3200x1800 (1280x720 scaled by 2.5); it fits the 1280x720
  // screen exactly at 0.4, so the whole circuit is on screen at once.
  function drawTopDown(race, fx, ghosts) {
    const track = race.track;
    const c = track.course;
    const scale = Math.min(1280 / track.worldWidth, 720 / track.worldHeight);
    const ox = (1280 - track.worldWidth * scale) / 2;
    const oy = (720 - track.worldHeight * scale) / 2;
    rect(0, 0, 1280, 720, c.land);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    // Scenery first: trees and bushes sit outside the asphalt.
    for (const t of track.trees) {
      oval(t.x, t.y, t.r, t.r * 0.8, '#2c463c');
      oval(t.x - 2, t.y - 2, t.r * 0.6, t.r * 0.5, '#3d6350');
    }
    for (const b of track.bushes) {
      oval(b.x, b.y, b.r, b.r * 0.7, '#5d7a52');
    }
    // The circuit: wide road, pale edge, kerb dashes, centre line.
    const path = mapPath(track);
    const half = track.half;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1c2733';
    ctx.lineWidth = half * 2 + 14;
    ctx.stroke(path);
    ctx.strokeStyle = c.road;
    ctx.lineWidth = half * 2;
    ctx.stroke(path);
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 2;
    ctx.setLineDash([26, 30]);
    ctx.stroke(path);
    ctx.setLineDash([]);
    ctx.strokeStyle = c.kerb;
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 16]);
    for (const side of [-1, 1]) {
      const edge = new Path2D();
      track.points.forEach((p, i) => {
        const x = p.x - p.ty * side * (half - 2);
        const y = p.y + p.tx * side * (half - 2);
        if (i === 0) edge.moveTo(x, y);
        else if (i % 4 === 0) edge.lineTo(x, y);
      });
      edge.closePath();
      ctx.stroke(edge);
    }
    ctx.setLineDash([]);
    // Start/finish chequer and boost pads.
    const s = track.startPoint;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    const cell = half / 7;
    for (let i = 0; i < 14; i++) {
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#19242e' : '#f5ebd4';
        ctx.fillRect((j - 1) * cell, i * cell - half, cell + 0.08, cell + 0.08);
      }
    }
    ctx.restore();
    for (const f of c.pads) {
      const at = track.sample(track.length * (f + 0.006));
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate(Math.atan2(at.ty, at.tx));
      ctx.fillStyle = track.wet ? '#28656e' : '#887953';
      ctx.fillRect(-12, -16, 24, 32);
      ctx.strokeStyle = track.wet ? '#96ffe3' : '#ffe395';
      ctx.lineWidth = 1.8;
      for (const x of [-8, -1, 6]) {
        ctx.beginPath();
        ctx.moveTo(x, -14);
        ctx.lineTo(x + 5, 0);
        ctx.lineTo(x, 14);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Pit lane.
    const pit = new Path2D();
    for (let d = TYRES.pitEntry; d <= TYRES.pitExit; d += 2) {
      const a = pitPoint(track, d);
      if (d === TYRES.pitEntry) pit.moveTo(a.x, a.y);
      else pit.lineTo(a.x, a.y);
    }
    ctx.strokeStyle = '#deceb0';
    ctx.lineWidth = 17;
    ctx.stroke(pit);
    ctx.strokeStyle = track.wet ? '#3c495b' : '#636369';
    ctx.lineWidth = 15;
    ctx.stroke(pit);
    // Hazard patches: sand, water and cut corners.
    for (const zone of track.hazards) {
      const tint = zone.kind === 'sand' ? '#d6ae7788' : zone.kind === 'water' ? '#86c2d46b' : '#ad9f8033';
      for (let i = 0; i < 24; i++) {
        const at = track.sample(zone.s + (i / 24 - 0.5) * zone.length);
        ctx.fillStyle = tint;
        ctx.beginPath();
        ctx.ellipse(at.x - at.ty * zone.side * half * 0.7, at.y + at.tx * zone.side * half * 0.7, 8, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Skid marks and particles, fading with life.
    for (const mark of fx.marks) {
      ctx.save();
      ctx.globalAlpha = clamp(mark.life, 0, 1) * 0.55;
      ctx.strokeStyle = '#141c24';
      ctx.lineWidth = 3;
      ctx.stroke(mark.path);
      ctx.restore();
    }
    for (const part of fx.particles) {
      ctx.save();
      ctx.globalAlpha = clamp(part.life, 0, 1);
      ctx.fillStyle = part.color;
      ctx.beginPath();
      ctx.arc(part.x, part.y, part.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Ghost cars, translucent, with their label.
    for (const g of ghosts || []) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.translate(g.x, g.y);
      ctx.rotate(g.heading);
      ctx.fillStyle = g.colour;
      ctx.fillRect(-15, -8, 30, 16);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.font = 'bold 11px ' + MONO;
      ctx.textAlign = 'center';
      ctx.fillStyle = g.colour;
      ctx.fillText(g.label, g.x, g.y - 24);
      ctx.restore();
    }
    // The field, player on top with a bright ring.
    const sprites = race.cars.map((car, i) => carSprite(car, race.cars.indexOf(car)));
    const order = [...race.cars].sort((a, b) => (a === race.cars[0] ? 1 : 0) - (b === race.cars[0] ? 1 : 0));
    for (const car of order) {
      const i = race.cars.indexOf(car);
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.heading);
      if (car === race.cars[0]) {
        ctx.strokeStyle = '#fff0d6';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.drawImage(sprites[i], -23, -16.5, 46, 33);
      ctx.restore();
    }
    ctx.restore();
    if (track.wet) {
      const t = race.raceTime;
      ctx.save();
      ctx.strokeStyle = '#d2eeff50';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 86; i++) {
        const x = (((i * 157.3 + Math.sin(i * 32) * 59 - t * (111 + (i % 5) * 9)) % 1306) + 1306) % 1306 - 8;
        const y = ((i * 91.79 + t * (350 + (i % 7) * 16)) % 751) - 15;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3 - (i % 3), y + 9 + (i % 7));
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function draw(race, fx, view, ghosts) {
    const { track } = race;
    if (scene?.track !== track) {
      scene = { track, driverView: makeDriverView(track), path: mapPath(track) };
    }
    const { driverView, path } = scene;
    if (view === 'top') {
      drawTopDown(race, fx, ghosts);
    } else {
      driverView(ctx, race, fx, view === 'chase', ghosts);
      if (track.wet) {
        const t = race.raceTime;
        ctx.save();
        ctx.strokeStyle = '#d2eeff50';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 86; i++) {
          const x = (((i * 157.3 + Math.sin(i * 32) * 59 - t * (111 + (i % 5) * 9)) % 1306) + 1306) % 1306 - 8;
          const y = ((i * 91.79 + t * (350 + (i % 7) * 16)) % 751) - 15;
          ctx.moveTo(x, y);
          ctx.lineTo(x - 3 - (i % 3), y + 9 + (i % 7));
        }
        ctx.stroke();
        ctx.restore();
      }
    }
    if (race.phase !== 'finished') {
      hud(race, path, view);
    } else {
      const rng = createRandom(829);
      for (let i = 0; i < 62; i++) {
        const x = rng() * 1280;
        const y = rng() * 565;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rng() * 6);
        rect(0, 0, 2 + rng() * 3, 4 + rng() * 4, [track.course.color, '#ebce92', '#f7e8c2', '#83b5a6'][i % 4]);
        ctx.restore();
      }
    }
  }

  return { draw, resize };
}
