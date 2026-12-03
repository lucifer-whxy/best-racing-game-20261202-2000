import { ART as A, CAR, DISPLAY, LAPS, MONO, SKID_LIFE, WORLD } from './config.js';
import { PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACING, PHASE_TITLE, formatTime, lapOf } from './race.js';
import { paintCircuit } from './scenery.js';
import { tools } from './paint.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const { rect, shape, oval, stroke, label } = tools(ctx);
  const buttons = { start: null, pause: null, resume: null, restart: null };
  const mono = { family: MONO };
  const display = { family: DISPLAY, weight: 'italic 900' };
  let scale, offsetX, offsetY, circuit, activeTrack, map;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    scale = Math.min(canvas.width / WORLD.width, canvas.height / WORLD.height);
    offsetX = (canvas.width - WORLD.width * scale) / 2;
    offsetY = (canvas.height - WORLD.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function carBody(car, index) {
    const f1 = car.shape === 'f1';
    ctx.save();
    ctx.translate(car.x, car.y);
    oval(-6, 5, 22, 9, A.shadow, car.heading);
    ctx.rotate(car.heading);
    if (Math.abs(car.speed) > A.motionSpeed) {
      const reach = Math.abs(car.speed) / 12;
      ctx.globalAlpha = .55;
      for (const side of [-1, 1]) {
        const y = side * 8;
        stroke('M-18 ' + y + 'h-' + reach, A.ivory, 1);
        stroke('M-24 ' + (y + side * 4) + 'h-' + reach * .6, car.colour, .9);
      }
      ctx.globalAlpha = 1;
    }
    if (f1) {
      stroke('M-10 -10v20 M10 -9v18', A.steel, 2);
      for (const x of [-13, 7]) {
        for (const y of [-11, 7]) {
          rect(x, y, 7, 5, A.night);
          rect(x + 1, y + 1, 5, 1, A.steel);
        }
      }
      shape('M-16 -4 -6 -5 -3 -8 4 -7 7 -3 17 -1 17 1 7 3 4 7 -3 8 -6 5 -16 4Z', car.colour);
      rect(-17, -10, 4, 20, car.dark);
      rect(-17, -10, 1.4, 20, A.ivory);
      rect(15, -8, 3, 16, car.colour);
      rect(15, -8, 3, 2, A.ivory);
      rect(15, 6, 3, 2, A.ivory);
      stroke('M-11 -3 -4 -4 1 -6 5 -5 M7 0h9', A.white, 1.3);
      oval(1, 0, 4.8, 3.2, A.glass);
      oval(.9, 0, 2.2, 2, A.glint);
    } else {
      shape('M-16 -6 Q-16 -10 -8 -10 L9 -9 Q17 -8 18 -3 L18 4 Q17 9 10 9 L-10 10 Q-17 9 -16 6Z', car.dark);
      shape('M-14 -6 Q-7 -10 9 -8 Q18 -7 17 4 L12 7 -12 8Z', car.colour);
      rect(-12, -4.8, 27, 1.6, A.white);
      shape('M1 -7 7 -6 9 -3 9 4 6 6 0 7 2 3Z', A.glass);
      stroke('M3 -6 6 -5 7 -3', A.glassLight, 1.4);
      rect(-16, -9, 2.2, 18, A.night);
      rect(14, -6, 2, 3, A.glint);
      rect(14, 4, 2, 3, A.glint);
    }
    oval(-7, 0, 4.2, 4.2, A.white);
    label(A.plateNumbers[index], -7, 2, 5.7, A.night, { align: 'center', family: MONO });
    if (car.brake) {
      ctx.shadowColor = A.lamp;
      ctx.shadowBlur = 6;
      rect(-16, -6, 2.5, 3, A.lamp);
      rect(-16, 3, 2.5, 3, A.lamp);
    }
    ctx.restore();
  }

  function nameTags(cars) {
    const placed = [];
    for (const [index, car] of cars.entries()) {
      const x = Math.min(1250, Math.max(24, car.x));
      let y = car.y - 21;
      while (placed.some(p => Math.abs(p.x - x) < 39 && Math.abs(p.y - y) < 16)) y -= 16;
      placed.push({ x, y });
      rect(x - 18, y - 12, 36, 14, A.night);
      rect(x - 18, y - 12, 3, 14, car.colour);
      label(car.name, x + 1, y - 1, 10, index === 0 ? A.gold : A.white, { align: 'center' });
    }
  }

  function button(name, title, x, y, w, h = 31) {
    buttons[name] = { x, y, w, h, name };
    rect(x, y, w, h, A.gold);
    label(title, x + w / 2, y + h / 2 + 4, 13, A.night, { align: 'center' });
  }

  function masthead() {
    // An original hill-climb crest, screen printed into the sky.
    ctx.save();
    ctx.translate(30, 22);
    shape('M0 38 20 1 31 1 18 24 27 23 38 5 45 5 27 38Z', A.ink);
    shape('M32 38 47 12 54 12 41 38Z', A.red);
    ctx.restore();
    label('SUNSET RIDGE', 96, 61, 44, A.ink, display);
    rect(32, 76, 49, 3, A.ink);
    label('G R A N D   P R I X', 97, 85, 18, A.ink);
  }

  function timing(race) {
    const player = race.cars[0];
    const lap = Math.max(1, Math.min(LAPS, lapOf(player, race.track.length)));
    const kmh = Math.round(Math.abs(player.speed) * A.speedDisplayScale);
    shape('M888 17 H1256 V100 H864Z', A.night);
    shape('M888 17 H903 L879 100 H864Z', A.gold);
    label('POSITION', 909, 38, 11, A.muted);
    label('P' + race.positions[0], 904, 81, 41, A.gold, display);
    rect(985, 32, 1, 53, A.steel);
    label('LAP', 1001, 38, 11, A.muted);
    label(lap + ' / ' + LAPS, 999, 76, 29, A.paper, mono);
    for (let i = 0; i < LAPS; i++) rect(1001 + i * 22, 84, 18, 3, i < lap ? A.gold : A.steel);
    rect(1086, 32, 1, 53, A.steel);
    label('SPEED', 1104, 38, 11, A.muted);
    label(kmh, 1101, 78, 39, A.paper, display);
    label('KM/H', 1213, 76, 11, A.muted);
    for (let i = 0; i < 17; i++) rect(1105 + i * 8, 84, 6, 3, i < Math.round(Math.abs(player.speed) / CAR.maxSpeed * 17) ? A.gold : A.steel);

    // Circuit map uses one scale on both axes and shows the timing stripe.
    rect(1129, 106, 127, 59, A.night);
    ctx.save();
    ctx.translate(1126, 88);
    ctx.scale(.105, .105);
    stroke(map, A.muted, 15);
    const start = race.track.startPoint;
    rect(start.x - 5, start.y - 30, 12, 60, A.paper);
    for (const car of [...race.cars].reverse()) oval(car.x, car.y, 24, 24, car.colour);
    ctx.restore();
    rect(0, 694, WORLD.width, 26, A.night);
    label('RACE  ' + formatTime(race.raceTime), 27, 712, 13, A.paper, mono);
    label('LAST  ' + (race.lastLap ? formatTime(race.lastLap) : '—'), 240, 712, 13, A.muted, mono);
    label('BEST LAP  ' + (race.bestLap ? formatTime(race.bestLap) : '—'), 463, 712, 13, A.muted, mono);
    label('↑ / W  GAS      ↓ / S  BRAKE      ← → / A D  STEER', 1251, 712, 12, A.muted, { ...mono, align: 'right' });
  }

  function lights(race) {
    const shown = Math.max(0, race.countdownShown);
    rect(30, 111, 240, 63, A.night);
    rect(30, 111, 5, 63, shown ? A.red : A.green);
    label(shown ? 'GRID START' : 'LIGHTS OUT', 46, 134, 13, A.paper);
    for (let i = 0; i < 3; i++) {
      const color = shown === 0 ? A.green : i < 4 - shown ? A.lamp : A.steel;
      oval(56 + i * 27, 152, 9, 9, color);
      oval(54 + i * 27, 149, 2.4, 1.5, A.paper);
    }
    label(shown || 'GO', 248, 161, 45, A.gold, { ...display, align: 'right' });
  }

  function standings(race) {
    rect(30, 112, 146, 115, A.night);
    label('RUNNING ORDER', 42, 133, 13, A.paper);
    const order = race.cars.map((car, i) => ({ car, place: race.positions[i] })).sort((a, b) => a.place - b.place);
    for (const { car, place } of order) {
      const y = 139 + place * 19;
      rect(43, y - 9, 4, 10, car.colour);
      label('P' + place, 53, y, 12, A.muted, mono);
      label(car.name, 88, y, 13, car === race.cars[0] ? A.gold : A.paper);
    }
  }

  function results(race) {
    rect(30, 104, 334, 169, A.night);
    rect(30, 104, 5, 169, A.gold);
    label('CLASSIFICATION', 45, 128, 19, A.paper, display);
    // A wind-bent chequered flag above the official timing column.
    ctx.save();
    ctx.translate(296, 111);
    ctx.transform(1, 0, -.21, 1, 0, 0);
    for (let col = 0; col < 8; col++) {
      for (let row = 0; row < 3; row++) {
        const y = row * 5 + Math.sin(col * .85) * 1.8;
        rect(col * 6, y, 6.2, 5.1, (row + col) % 2 ? A.steel : A.paper);
      }
    }
    ctx.restore();
    const rows = race.results || [];
    rows.forEach((row, i) => {
      const y = 154 + i * 22;
      rect(46, y - 10, 4, 12, row.colour);
      label('P' + row.place, 58, y, 14, A.muted, mono);
      label(row.name, 98, y, 14, row.isPlayer ? A.gold : A.paper);
      label(row.time, 223, y, 14, A.paper, { ...mono, align: 'right' });
      label(row.gap, 346, y, 12, A.muted, { ...mono, align: 'right' });
    });
    button('restart', 'RACE AGAIN   ›', 46, 233, 142);
  }

  function draw({ race, skidMarks, particles, paused, bestMs }) {
    if (race.track !== activeTrack) {
      activeTrack = race.track;
      circuit = paintCircuit(activeTrack);
      map = new Path2D();
      activeTrack.points.forEach((p, i) => i ? map.lineTo(p.x, p.y) : map.moveTo(p.x, p.y));
      map.closePath();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    rect(0, 0, canvas.width, canvas.height, A.night);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WORLD.width, WORLD.height);
    ctx.clip();
    ctx.drawImage(circuit, 0, 0);
    for (const mark of skidMarks) {
      ctx.globalAlpha = .5 * mark.life / SKID_LIFE;
      stroke('M' + mark.x1 + ' ' + mark.y1 + 'L' + mark.x2 + ' ' + mark.y2, A.night, 2.3);
    }
    for (const p of particles) {
      ctx.globalAlpha = .43 * p.life;
      oval(p.x, p.y, p.r * (1.55 - p.life), p.r * (1.25 - p.life), p.color);
    }
    ctx.globalAlpha = 1;
    race.cars.forEach(carBody);
    nameTags(race.cars);
    for (const name of Object.keys(buttons)) buttons[name] = null;
    masthead();
    timing(race);
    if (race.phase === PHASE_TITLE) {
      rect(30, 108, 287, 86, A.night);
      label(LAPS + ' LAPS     /     ' + race.cars.length + ' DRIVERS', 45, 129, 13, A.paper, mono);
      button('start', 'START RACE   ›', 45, 143, 142, 36);
      label('or SPACE', 200, 166, 13, A.muted, mono);
      if (bestMs) label('PERSONAL BEST   ' + formatTime(bestMs / 1000), 31, 214, 14, A.ink, mono);
    } else if (race.phase === PHASE_FINISHED) {
      results(race);
    } else {
      if (race.phase === PHASE_COUNTDOWN || race.raceTime < .65) lights(race);
      else standings(race);
      if (paused) {
        rect(474, 399, 226, 76, A.night);
        label('PAUSED', 486, 427, 24, A.paper, display);
        button('resume', 'RESUME   ›', 487, 437, 128);
      } else {
        button('pause', 'Ⅱ   PAUSE', 1013, 106, 105, 28);
      }
      if (race.phase === PHASE_RACING && race.cars[0].offTrack) {
        rect(1013, 140, 105, 25, A.night);
        label('OFF TRACK', 1026, 157, 13, A.gold);
      }
    }
    ctx.restore();
  }
  function hitButton(x, y) {
    for (const b of Object.values(buttons)) {
      if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.name;
    }
    return null;
  }
  return { draw, resize, buttons, hitButton };
}
