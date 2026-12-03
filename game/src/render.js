// Everything the eye sees: the circuit and its infield, the cars, the skid
// marks, the HUD (lap, position, speed, times, minimap) and the screens
// (title, countdown, pause, results). The canvas is a fixed 1280x720
// logical area, scaled to the window with letterboxing.

import { CAR, FONT, LAPS, PALETTE, TRACK_HALF, WORLD } from './config.js';
import { PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACING, PHASE_TITLE, formatTime, lapOf } from './race.js';

const MINIMAP = { x: 1052, y: 592, w: 204, h: 104 };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  const buttons = { start: null, restart: null, resume: null, pause: null };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(canvas.width / WORLD.width, canvas.height / WORLD.height);
    offsetX = (canvas.width - WORLD.width * scale) / 2;
    offsetY = (canvas.height - WORLD.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function trace(points, close) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    if (close) ctx.closePath();
  }

  function edgePoints(track, side) {
    return track.points.map((p) => ({
      x: p.x - p.ty * TRACK_HALF * side,
      y: p.y + p.tx * TRACK_HALF * side,
    }));
  }

  function drawGrass() {
    ctx.fillStyle = PALETTE.grassLight;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    // Mown stripes, like a real circuit's infield.
    ctx.fillStyle = PALETTE.grassDark;
    for (let x = 0; x < WORLD.width; x += 160) {
      ctx.fillRect(x, 0, 80, WORLD.height);
    }
    // The lake in the infield, south-east of the S-curves.
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath();
    ctx.ellipse(760, 552, 108, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.ellipse(760, 552, 118, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath();
    ctx.ellipse(760, 552, 106, 64, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTrack(track) {
    const pts = track.points;
    // Asphalt.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = TRACK_HALF * 2;
    trace(pts, true);
    ctx.stroke();
    // Centre dashes, so the racing line reads at a glance.
    ctx.strokeStyle = 'rgba(232, 232, 232, 0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]);
    trace(pts, true);
    ctx.stroke();
    ctx.setLineDash([]);
    // Red/white curbs along both edges.
    for (const side of [1, -1]) {
      const edge = edgePoints(track, side);
      ctx.strokeStyle = PALETTE.curbRed;
      ctx.lineWidth = 7;
      ctx.setLineDash([20, 20]);
      trace(edge, true);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.curbWhite;
      ctx.setLineDash([20, 20]);
      ctx.lineDashOffset = 20;
      trace(edge, true);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      // The white edge line itself, just inside the curb.
      ctx.strokeStyle = PALETTE.asphaltEdge;
      ctx.lineWidth = 3;
      trace(edge, true);
      ctx.stroke();
    }
    drawStartLine(track);
  }

  function drawStartLine(track) {
    const p = track.startPoint;
    const nx = -p.ty;
    const ny = p.tx;
    const cols = 8;
    const rows = 2;
    const cellW = (TRACK_HALF * 2) / cols;
    const cellH = 12;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const along = -cellH + r * cellH;
        const across = -TRACK_HALF + c * cellW;
        const cx = p.x + p.tx * along + nx * across;
        const cy = p.y + p.ty * along + ny * across;
        ctx.fillStyle = (r + c) % 2 === 0 ? PALETTE.startWhite : PALETTE.startBlack;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.atan2(p.ty, p.tx));
        ctx.fillRect(0, 0, cellH, cellW);
        ctx.restore();
      }
    }
  }

  function drawDecoration(track) {
    // Grandstand north of the main straight, flags on its roof.
    ctx.fillStyle = PALETTE.standWall;
    ctx.fillRect(660, 486, 260, 34);
    ctx.fillStyle = PALETTE.standRoof;
    ctx.fillRect(652, 474, 276, 14);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('SUNSET RIDGE', 790, 507);
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#e5484d' : '#f5f5f5';
      ctx.fillRect(676 + i * 52, 458, 14, 10);
      ctx.fillRect(689 + i * 52, 458, 2, 16);
    }
    // Trees and bushes, each a dark ring and a lighter crown.
    for (const t of track.trees) {
      ctx.fillStyle = PALETTE.treeDark;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.tree;
      ctx.beginPath();
      ctx.arc(t.x - 2, t.y - 2, t.r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const b of track.bushes) {
      ctx.fillStyle = PALETTE.tree;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSkids(skidMarks) {
    ctx.lineCap = 'round';
    for (const mark of skidMarks) {
      ctx.strokeStyle = `rgba(20, 20, 22, ${0.55 * (mark.life / 6)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(mark.x1, mark.y1);
      ctx.lineTo(mark.x2, mark.y2);
      ctx.stroke();
    }
  }

  function drawParticles(particles) {
    for (const p of particles) {
      ctx.fillStyle = `rgba(210, 196, 160, ${p.life * 0.5})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1.6 - p.life), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCar(car, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    // Wheels.
    ctx.fillStyle = '#141414';
    const w = CAR.length;
    const h = CAR.width;
    ctx.fillRect(-w / 2 + 2, -h / 2 - 3, 8, 4);
    ctx.fillRect(w / 2 - 10, -h / 2 - 3, 8, 4);
    ctx.fillRect(-w / 2 + 2, h / 2 - 1, 8, 4);
    ctx.fillRect(w / 2 - 10, h / 2 - 1, 8, 4);
    // Body: a pointed nose, a cockpit, a stripe down the middle.
    ctx.fillStyle = car.colour;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2 - 7, -h / 2);
    ctx.lineTo(-w / 2, -h / 2);
    ctx.lineTo(-w / 2, h / 2);
    ctx.lineTo(w / 2 - 7, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = car.dark;
    ctx.fillRect(-w / 2, -h / 2, 6, h);
    ctx.fillStyle = '#1d2733';
    if (car.shape === 'f1') {
      ctx.fillRect(-2, -h / 2 + 3, 9, h - 6);
      ctx.fillStyle = car.dark;
      ctx.fillRect(-w / 2 - 3, -h / 2 - 1, 3, h + 2);
    } else {
      ctx.beginPath();
      ctx.arc(1, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(-w / 2 + 7, -2, w - 14, 4);
    }
    // The player's car wears a white ring so it is findable at a glance.
    if (isPlayer) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, w / 2 + 4, h / 2 + 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    // Name tag above the car.
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = isPlayer ? '#ffffff' : 'rgba(255,255,255,0.85)';
    ctx.fillText(car.name, car.x, car.y - 20);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function drawHud(race, bestMs) {
    const player = race.cars[0];
    const lap = Math.min(LAPS, Math.max(1, lapOf(player, race.track.length)));
    const speedKmh = Math.round(Math.abs(player.speed) * 1.05);
    // Top-left: lap and position.
    panel(16, 14, 218, 74);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText('LAP', 30, 36);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 30px ' + FONT;
    ctx.fillText(`${lap} / ${LAPS}`, 30, 68);
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.font = 'bold 34px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(`P${race.positions[0]}`, 220, 68);
    // Top-centre: race time and lap times.
    panel(500, 14, 280, 74);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText(formatTime(race.raceTime), 640, 44);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '12px ' + FONT;
    const lastText = race.lastLap ? formatTime(race.lastLap) : '--:--.---';
    const bestText = race.bestLap ? formatTime(race.bestLap) : '--:--.---';
    ctx.fillText(`LAST ${lastText}    BEST ${bestText}`, 640, 70);
    // Top-right: speed.
    panel(1046, 14, 218, 74);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 34px ' + FONT;
    ctx.fillText(`${speedKmh}`, 1206, 58);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText('km/h', 1250, 80);
    ctx.textAlign = 'left';
    ctx.fillText('SPEED', 1060, 36);
    // Off-track warning.
    if (player.offTrack && race.phase === PHASE_RACING) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb020';
      ctx.font = 'bold 20px ' + FONT;
      ctx.fillText('OFF TRACK — SLOWING', 640, 122);
    }
    // Bottom-left: controls reminder.
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '12px ' + FONT;
    ctx.fillText('W/↑ accelerate · S/↓ brake · A D steer · P pause · click buttons to start', 16, 706);
    // Pause button, top-right under the speed panel.
    buttons.pause = { x: 1180, y: 96, w: 84, h: 30, name: 'pause' };
    panel(1180, 96, 84, 30);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('❚❚ PAUSE', 1222, 116);
    drawMinimap(race);
    void bestMs;
  }

  function drawMinimap(race) {
    panel(MINIMAP.x, MINIMAP.y, MINIMAP.w, MINIMAP.h);
    const sx = MINIMAP.w / WORLD.width;
    const sy = MINIMAP.h / WORLD.height;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    race.track.points.forEach((p, i) => {
      const x = MINIMAP.x + p.x * sx;
      const y = MINIMAP.y + p.y * sy;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of race.cars) {
      ctx.fillStyle = car.colour;
      ctx.beginPath();
      ctx.arc(MINIMAP.x + car.x * sx, MINIMAP.y + car.y * sy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawButton(rect, label) {
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.fillStyle = '#171207';
    ctx.font = 'bold 20px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 7);
  }

  function drawTitle(race, bestMs) {
    ctx.fillStyle = PALETTE.titleShade;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText('SUNSET RIDGE', 640, 208);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 34px ' + FONT;
    ctx.fillText('G R A N D   P R I X', 640, 254);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '17px ' + FONT;
    ctx.fillText('3 laps · 4 cars · one ribbon of asphalt — hairpin, S-curves, long straight', 640, 292);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '16px ' + FONT;
    ctx.fillText('W / ↑  accelerate      S / ↓  brake      A D / ← →  steer      P  pause', 640, 340);
    ctx.fillText('Beat Mara, Juno and Kito to the checkered line. Stay on the asphalt.', 640, 368);
    if (bestMs > 0) {
      ctx.fillStyle = PALETTE.hudAmber;
      ctx.font = 'bold 16px ' + FONT;
      ctx.fillText(`Best race: ${formatTime(bestMs / 1000)}`, 640, 402);
    }
    buttons.start = { x: 540, y: 440, w: 200, h: 56, name: 'start' };
    drawButton(buttons.start, 'START RACE');
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '13px ' + FONT;
    ctx.fillText('or press Space — click the button or the track to start', 640, 530);
  }

  function drawCountdown(race) {
    const shown = race.countdownShown;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8, 12, 20, 0.35)';
    ctx.beginPath();
    ctx.arc(640, 300, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shown <= 0 ? '#43c465' : PALETTE.hudAmber;
    ctx.font = 'bold 120px ' + FONT;
    ctx.fillText(shown <= 0 ? 'GO!' : String(shown), 640, 342);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText(shown <= 0 ? '' : 'Get ready…', 640, 420);
  }

  function drawPaused() {
    ctx.fillStyle = PALETTE.titleShade;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 48px ' + FONT;
    ctx.fillText('PAUSED', 640, 300);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '16px ' + FONT;
    ctx.fillText('Press P or click Resume to carry on', 640, 338);
    buttons.resume = { x: 540, y: 380, w: 200, h: 56, name: 'resume' };
    drawButton(buttons.resume, 'RESUME');
  }

  function drawResults(race) {
    ctx.fillStyle = PALETTE.titleShade;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 44px ' + FONT;
    ctx.fillText('RACE RESULTS', 640, 150);
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.fillText(race.message, 640, 190);
    const rows = race.results || [];
    const top = 230;
    ctx.font = '17px ' + FONT;
    rows.forEach((row, i) => {
      const y = top + i * 44;
      ctx.fillStyle = row.isPlayer ? 'rgba(245,166,35,0.25)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.roundRect(390, y - 24, 500, 36, 8);
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = row.colour;
      ctx.fillText(`P${row.place}`, 410, y);
      ctx.fillStyle = PALETTE.hudText;
      ctx.fillText(row.name + (row.isPlayer ? '  (you)' : ''), 470, y);
      ctx.textAlign = 'right';
      ctx.fillText(row.time, 800, y);
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.fillText(row.gap, 872, y);
    });
    buttons.restart = { x: 540, y: 470, w: 200, h: 56, name: 'restart' };
    drawButton(buttons.restart, 'RACE AGAIN');
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('or press Space', 640, 560);
  }

  function draw(state) {
    const { race, skidMarks, particles, bestMs, paused } = state;
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawGrass();
    drawTrack(race.track);
    drawSkids(skidMarks);
    drawDecoration(race.track);
    drawParticles(particles);
    for (const car of race.cars) drawCar(car, car === race.cars[0]);
    buttons.start = null;
    buttons.restart = null;
    buttons.resume = null;
    buttons.pause = null;
    drawHud(race, bestMs);
    if (race.phase === PHASE_TITLE) drawTitle(race, bestMs);
    else if (race.phase === PHASE_COUNTDOWN) drawCountdown(race);
    else if (race.phase === PHASE_FINISHED) drawResults(race);
    if (paused) drawPaused();
  }

  return {
    draw,
    resize,
    buttons,
    /** Which on-screen button, if any, holds logical point (x, y). */
    hitButton(x, y) {
      for (const key of Object.keys(buttons)) {
        const b = buttons[key];
        if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.name;
      }
      return null;
    },
  };
}
