// The screenshot scenes behind ?shot=start|race|battle|finish. Each one
// plays the real race forward from a fresh grid for a fixed number of
// steps, steered by the same autopilot that could drive the player's car,
// so every frame is what a real race looks like and the same seed always
// gives the same frame.

import { STEP } from './config.js';
import { advanceLapDistance, stepCar, separateCars } from './car.js';
import { driveAutopilot, driveRival } from './opponents.js';
import { PHASE_FINISHED, PHASE_RACING, startCountdown, stepRace } from './race.js';

const START_STEPS = 30;
const RACE_SECONDS = 14;
const BATTLE_SECONDS = 31;
const FINISH_LIMIT_SECONDS = 420;

/**
 * Run the race forward `seconds` of simulation with every car driven by
 * its autopilot (the player included), at the fixed 1/60 s step.
 */
function simulate(race, rivals, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase === PHASE_FINISHED) break;
    stepRace(race, STEP);
    if (race.phase !== PHASE_RACING && race.phase !== 'countdown') continue;
    if (race.phase === 'countdown') continue;
    race.cars.forEach((car, index) => {
      const previous = car.trackIndex;
      // A finished car keeps circulating on autopilot (a victory lap).
      const drive = index === 0
        ? driveAutopilot(car, race.track)
        : driveRival(rivals[index - 1], race.track, race.cars[0], STEP);
      stepCar(car, drive, race.track, STEP);
      advanceLapDistance(car, race.track, previous);
    });
    for (let a = 0; a < race.cars.length; a += 1) {
      for (let b = a + 1; b < race.cars.length; b += 1) {
        separateCars(race.cars[a], race.cars[b]);
      }
    }
  }
}

/**
 * Set `race` to the named scene and return the phase to draw over it.
 * Unknown names stage the title screen.
 */
export function stageShot(name, race, rivals) {
  startCountdown(race);
  if (name === 'start') {
    // A beat of the countdown, cars on the grid, lights about to go out.
    race.phase = 'countdown';
    race.countdown = 2.4;
    race.countdownShown = 3;
    return { phase: 'countdown', bestMs: 0 };
  }
  // Skip the countdown: the race is already running.
  race.phase = PHASE_RACING;
  race.countdown = 0;
  if (name === 'race') {
    simulate(race, rivals, RACE_SECONDS);
    return { phase: PHASE_RACING, bestMs: 0 };
  }
  if (name === 'battle') {
    simulate(race, rivals, BATTLE_SECONDS);
    return { phase: PHASE_RACING, bestMs: 0 };
  }
  if (name === 'finish') {
    simulate(race, rivals, FINISH_LIMIT_SECONDS);
    return { phase: race.phase, bestMs: 0 };
  }
  return { phase: PHASE_RACING, bestMs: 0 };
}
