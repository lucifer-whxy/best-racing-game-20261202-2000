// The race itself: countdown, laps, lap times, positions and the finish.
// A lap counts when a car crosses the start/finish line going forward —
// its continuous lap distance passing a whole multiple of the circuit.

import { GRID_SPACING, LAPS, SESSION_SECONDS } from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

export function createRace(track, cars) {
  return {
    track,
    cars,
    phase: PHASE_TITLE,
    goalLaps: LAPS,
    timeLimit: SESSION_SECONDS.race,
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
    const gridSlot = race.grid ? race.grid.indexOf(car.name) : race.cars.length === 1 ? 0 : (i + 4) % race.cars.length;
    const side = gridSlot % 2 === 0 ? -1 : 1;
    const back = 24 + gridSlot * GRID_SPACING;
    const slot=race.track.sample(-back);
    car.x=slot.x-slot.ty*side*21;car.y=slot.y+slot.tx*side*21;
    car.heading = Math.atan2(slot.ty,slot.tx);
    car.speed = 0;
    car.brake = false;
    car.offTrack = false;
    car.sliding = false;
    car.lapDistance = -back;
    car.trackIndex = slot.index;
    car.nextGate=car.lapDistance<0?0:1;car.lastGateDistance=car.lapDistance;car.completedLaps=0;
    Object.assign(car, { charge: 0, turbo: 0, drafting: false, drifting: false, wasDrifting: false, pad: -1,
      lapTimes:[], lapStartTime:0, nitro:.25, driftSeconds:0, driftTier:0, boostTier:0, airTime:0, landing:0, draftCharge:0, nearMisses:0, wear: 0, stops: 0, box: false, pit: null, motionHeading: heading });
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
  return (car.completedLaps??Math.floor(car.lapDistance / trackLength))+1;
}

/** Rank the cars by lap, then by distance along it. */
export function updatePositions(race) {
  const order = [...race.cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    const gateLength=race.track.length/8;
    return Math.min(b.lapDistance,b.nextGate*gateLength)-Math.min(a.lapDistance,a.nextGate*gateLength);
  });
  race.positions = race.cars.map((car) => order.indexOf(car) + 1);
  return order;
}

function formatTime(seconds) {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds) || seconds < 0) return '--:--.---';
  const ms = Math.round(seconds * 1000);
  const m = Math.floor(ms / 60000);
  return `${m}:${((ms % 60000) / 1000).toFixed(3).padStart(6, '0')}`;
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

  race.raceTime = Math.min(race.timeLimit, race.raceTime + dt);
  const trackLength = race.track.length;
  const player = race.cars[0];

  // The player's lap crossings: a whole multiple of the circuit passed.
  for(const car of race.cars){
    if(car.finished)continue;
    const distance=car.lapDistance,previous=car.lastGateDistance,gate=car.nextGate*trackLength/8;
    if(previous<=gate && distance>=gate && distance>previous && distance-previous<trackLength/16){
      if(car.nextGate>0 && car.nextGate%8===0){
        car.completedLaps++;car.lapTimes.push(race.raceTime-car.lapStartTime);car.lapStartTime=race.raceTime;
      }
      car.nextGate++;
    }
    car.lastGateDistance=distance;
  }
  const crossed = player.completedLaps;
  if (!player.finished && crossed > race.lapTimes.length) {
    const lapTime = race.raceTime - race.currentLapStart;
    race.currentLapStart = race.raceTime;
    race.lastLap = lapTime;
    race.lapTimes.push(lapTime);
    if (race.bestLap === 0 || lapTime < race.bestLap) race.bestLap = lapTime;
  }

  // Any car finishing its last lap records its total time and parks.
  for (const car of race.cars) {
    if (!car.finished && car.completedLaps >= race.goalLaps) {
      car.finished = true;
      car.finishTime = race.raceTime;
    }
  }

  updatePositions(race);

  race.timedOut = race.raceTime + 1e-8 >= race.timeLimit;
  if (player.finished || race.timedOut) {
    // The player is home; the rest of the field gets a grace period to
    // finish too, so the results table shows real times, not dashes.
    if (race.finishAt === 0) race.finishAt = race.raceTime;
    const allDone = race.cars.every((car) => car.finished);
    if (!allDone && !race.timedOut && race.raceTime - race.finishAt < 45) return null;
    race.phase = PHASE_FINISHED;
    const order = updatePositions(race);
    race.results = order.map((car, i) => ({
      place: i + 1,
      name: car.name,
      colour: car.colour,
      time: car.finished ? formatTime(car.finishTime) : Math.min(100,Math.floor(Math.max(0,car.lapDistance)/(trackLength*race.goalLaps)*100))+'% distance',
      gap: !car.finished ? car.completedLaps+'/'+race.goalLaps+' laps' : i === 0 ? 'Leader' : `+${(car.finishTime - order[0].finishTime).toFixed(3)}s`,
      stops:car.stops,lapTimes:[...car.lapTimes],compound:car.compound,isPlayer: car === player,
    }));
    race.message = player.finished ? `You finished P${race.positions[0]} — ${formatTime(player.finishTime)}` : `Time expired. Classified P${race.positions[0]}.`;
    return 'finished';
  }
  return null;
}

export { formatTime };
