// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The race moves between title, countdown,
// racing and finished, with pause over the top of any of them.
//
// ?seed=N fixes the decoration layout. ?shot=start|race|battle|finish
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { createRandom } from './random.js';
import { ART, BEST_KEY, CAR, RACERS, SKID_LIFE, STEP } from './config.js';
import { createTrack } from './track.js';
import { advanceLapDistance, createCar, separateCars, stepCar } from './car.js';
import { createRival, driveAutopilot, driveRival } from './opponents.js';
import {
  PHASE_COUNTDOWN,
  PHASE_FINISHED,
  PHASE_RACING,
  PHASE_TITLE,
  createRace,
  startCountdown,
  stepRace,
} from './race.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : ART.seed;
const effectsRandom = createRandom(seed);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack(seed);
const cars = RACERS.map((def, i) => createCar(def, 0, 0, 0));
const race = createRace(track, cars);
const rivals = cars.slice(1).map((car, i) => createRival(car, i));
const renderer = createRenderer(canvas);
const audio = createAudio();
const skidMarks = [];
const particles = [];

// Handles for play-testing and screenshots: a driver can read the race and
// steer the player's car with simulated keys from the live state.
window.__race = race;
window.__track = track;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, race, rivals);
  let painted = 0;
  function paint() {
    renderer.draw({ race, skidMarks, particles, bestMs: 0, paused: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  void scene;
}

function runGame() {
  const input = createInput(canvas);
  let bestMs = readBest();
  let paused = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function beginRace() {
    audio.unlock();
    skidMarks.length = 0;
    particles.length = 0;
    startCountdown(race);
    announce('Lights out in 3… 2… 1…');
  }

  function finishRace() {
    const totalMs = Math.round(race.cars[0].finishTime * 1000);
    if (bestMs === 0 || totalMs < bestMs) {
      bestMs = totalMs;
      saveBest(bestMs);
    }
    announce(race.message);
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    const button = click ? renderer.hitButton(click.x, click.y) : null;
    if (actions & ACTION_PAUSE) {
      if (race.phase === PHASE_RACING || race.phase === PHASE_COUNTDOWN) {
        paused = !paused;
        announce(paused ? 'Paused.' : 'Racing.');
      }
    }
    if (button === 'pause' && (race.phase === PHASE_RACING || race.phase === PHASE_COUNTDOWN)) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Racing.');
      return;
    }
    if (paused) {
      if (button === 'resume' || actions & ACTION_CONFIRM) {
        paused = false;
        announce('Racing.');
      }
      return;
    }
    if (button === 'start' || button === 'restart' || (actions & ACTION_CONFIRM && (race.phase === PHASE_TITLE || race.phase === PHASE_FINISHED))) {
      beginRace();
    }
  }

  function addSkids(car) {
    if (!car.sliding || Math.abs(car.speed) < 120) return;
    const backX = car.x - Math.cos(car.heading) * 12;
    const backY = car.y - Math.sin(car.heading) * 12;
    const nx = -Math.sin(car.heading);
    const ny = Math.cos(car.heading);
    for (const side of [-6, 6]) {
      skidMarks.push({
        x1: backX + nx * side,
        y1: backY + ny * side,
        x2: backX + nx * side - Math.cos(car.heading) * car.speed * STEP,
        y2: backY + ny * side - Math.sin(car.heading) * car.speed * STEP,
        life: SKID_LIFE,
      });
    }
    if (skidMarks.length > 400) skidMarks.splice(0, skidMarks.length - 400);
  }

  function addDust(car) {
    if ((!car.offTrack && !car.sliding) || Math.abs(car.speed) < 60) return;
    if (effectsRandom() >= (car.offTrack ? ART.dustChance : ART.smokeChance)) return;
    particles.push({
      x: car.x - Math.cos(car.heading) * 14 + (effectsRandom() - 0.5) * 10,
      y: car.y - Math.sin(car.heading) * 14 + (effectsRandom() - 0.5) * 10,
      color: car.offTrack ? ART.dust : ART.smoke,
      r: 4 + effectsRandom() * 4,
      life: 1,
    });
    if (particles.length > ART.maxParticles) particles.shift();
  }

  function step() {
    if (race.phase === PHASE_TITLE) return;
    const event = stepRace(race, STEP);
    if (event === 'finished') finishRace();
    if (race.phase !== PHASE_RACING) return;
    const player = race.cars[0];
    const previous = race.cars.map((car) => car.trackIndex);
    // A finished car keeps circulating on autopilot (a victory lap) instead
    // of freezing on the asphalt while the field catches up.
    const playerDrive = player.finished
      ? driveAutopilot(player, track)
      : { steer: input.steer(), throttle: input.throttle(), brake: input.braking() };
    stepCar(player, playerDrive, track, STEP);
    race.cars.forEach((car, index) => {
      if (index === 0) return;
      const drive = driveRival(rivals[index - 1], track, player, STEP);
      stepCar(car, drive, track, STEP);
    });
    race.cars.forEach((car, index) => advanceLapDistance(car, track, previous[index]));
    for (let a = 0; a < race.cars.length; a += 1) {
      for (let b = a + 1; b < race.cars.length; b += 1) {
        separateCars(race.cars[a], race.cars[b]);
      }
    }
    for (const car of race.cars) {
      addSkids(car);
      addDust(car);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (!paused && (race.phase === PHASE_COUNTDOWN || race.phase === PHASE_RACING)) {
      while (accumulator >= STEP && (race.phase === PHASE_COUNTDOWN || race.phase === PHASE_RACING)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    for (const mark of skidMarks) mark.life -= 1 / 60;
    for (let i = skidMarks.length - 1; i >= 0; i -= 1) {
      if (skidMarks[i].life <= 0) skidMarks.splice(i, 1);
    }
    for (const p of particles) p.life -= 1 / 30;
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      if (particles[i].life <= 0) particles.splice(i, 1);
    }
    const player = race.cars[0];
    audio.update(Math.abs(player.speed), CAR.maxSpeed, player.sliding, race.phase === PHASE_RACING);
    renderer.draw({ race, skidMarks, particles, bestMs, paused });
  }

  // Leaving the tab pauses a running race rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && race.phase === PHASE_RACING) {
      paused = true;
      announce('Paused.');
    }
  });

  // The grid is set before the title shows, so the cars sit on it behind the panel.
  startCountdown(race);
  race.phase = PHASE_TITLE;
  announce('Sunset Ridge Grand Prix. Press Space or click Start Race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
