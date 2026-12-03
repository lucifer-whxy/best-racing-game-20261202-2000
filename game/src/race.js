// The race itself: countdown, laps, lap times, positions and the finish.
// A lap counts when a car crosses the start/finish line going forward —
// its continuous lap distance passing a whole multiple of the circuit.

import { LAPS } from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

export function createRace(track, cars) {
  return {
    track,
    cars,
    phase: PHASE_TITLE,
    countdown: 0,
    countdownShown: 3,
    raceTime: 0,
    lapTimes: [], // the player's lap times, in seconds
    currentLapStart: 0,
    bestLap: 0,
    lastLap: 0,
    positions: cars.map((_, i) => i + 1),
    results: null,
    message: '',
    /** Race time when the player finished; the field gets a grace period after it. */
    finishAt: 0,
  };
}

/** Put every car on the grid behind the line, staggered two by two. */
export function gridCars(race) {
  const start = race.track.startPoint;
  const heading = Math.atan2(start.ty, start.tx);
  const nx = -start.ty;
  const ny = start.tx;
  race.cars.forEach((car, i) => {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const back = 34 + row * 44;
    car.x = start.x - start.tx * back + nx * side * 26;
    car.y = start.y - start.ty * back + ny * side * 26;
    car.heading = heading;
    car.speed = 0;
    car.brake = false;
    car.offTrack = false;
    car.sliding = false;
    car.lapDistance = -back;
    car.trackIndex = 0;
    car.finished = false;
    car.finishTime = 0;
  });
  race.lapTimes = [];
  race.currentLapStart = 0;
  race.bestLap = 0;
  race.lastLap = 0;
  race.raceTime = 0;
  race.results = null;
  race.message = '';
  race.finishAt = 0;
  updatePositions(race);
}

/** Start the 3-2-1 countdown; the cars hold until GO. */
export function startCountdown(race) {
  gridCars(race);
  race.phase = PHASE_COUNTDOWN;
  race.countdown = 3.2;
  race.countdownShown = 3;
}

export function lapOf(car, trackLength) {
  return Math.floor(car.lapDistance / trackLength) + 1;
}

/** Rank the cars by lap, then by distance along it. */
export function updatePositions(race) {
  const order = [...race.cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    return b.lapDistance - a.lapDistance;
  });
  race.positions = race.cars.map((car) => order.indexOf(car) + 1);
  return order;
}

function formatTime(seconds) {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds) || seconds < 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

/**
 * Advance the race clock one fixed step. Handles the countdown, lap
 * crossings, the finish, and the results table when everyone is home.
 * Returns 'finished' on the step the player crosses the line for the
 * last time, else null.
 */
export function stepRace(race, dt) {
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdown -= dt;
    race.countdownShown = Math.ceil(race.countdown - 0.2);
    if (race.countdown <= 0) {
      race.phase = PHASE_RACING;
      race.currentLapStart = 0;
    }
    return null;
  }
  if (race.phase !== PHASE_RACING) return null;

  race.raceTime += dt;
  const trackLength = race.track.length;
  const player = race.cars[0];

  // The player's lap crossings: a whole multiple of the circuit passed.
  const crossed = Math.floor(player.lapDistance / trackLength);
  if (crossed > race.lapTimes.length) {
    const lapTime = race.raceTime - race.currentLapStart;
    race.currentLapStart = race.raceTime;
    race.lastLap = lapTime;
    race.lapTimes.push(lapTime);
    if (race.bestLap === 0 || lapTime < race.bestLap) race.bestLap = lapTime;
  }

  // Any car finishing its last lap records its total time and parks.
  for (const car of race.cars) {
    if (!car.finished && car.lapDistance >= trackLength * LAPS) {
      car.finished = true;
      car.finishTime = race.raceTime;
    }
  }

  updatePositions(race);

  if (player.finished) {
    // The player is home; the rest of the field gets a grace period to
    // finish too, so the results table shows real times, not dashes.
    if (race.finishAt === 0) race.finishAt = race.raceTime;
    const allDone = race.cars.every((car) => car.finished);
    if (!allDone && race.raceTime - race.finishAt < 20) return null;
    for (const car of race.cars) {
      if (!car.finished) {
        car.finished = true;
        car.finishTime = race.raceTime;
      }
    }
    race.phase = PHASE_FINISHED;
    const order = updatePositions(race);
    race.results = order.map((car, i) => ({
      place: i + 1,
      name: car.name,
      colour: car.colour,
      time: formatTime(car.finishTime),
      gap: i === 0 ? '—' : `+${(car.finishTime - order[0].finishTime).toFixed(3)}s`,
      isPlayer: car === player,
    }));
    race.message = `You finished P${race.positions[0]} — ${formatTime(player.finishTime)}`;
    return 'finished';
  }
  return null;
}

export { formatTime };
