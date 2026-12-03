// Race strategy: the qualifying shootout, tyre wear, and the pit lane.
// Qualifying is honest — every rival runs one flying lap through the
// same physics as the player, so the grid is decided by measured times.
// Pit stops are a lane beside the start straight: a car that asked for
// the pits turns in at the entry, rolls to its box, waits for service,
// and rejoins at the exit.

import { COMPOUNDS, DIFFICULTY, QUALIFYING_SPEED, RACERS, STEP, TYRES } from './config.js';
import { advanceLapDistance, createCar, stepCar } from './car.js';
import { createRival, driveRival } from './opponents.js';

// Drop a car on the start line already rolling, as a flying lap begins.
export function flyingStart(car, track) {
  const p = track.startPoint;
  const heading = Math.atan2(p.ty, p.tx);
  Object.assign(car, {
    x: p.x, y: p.y, heading, motionHeading: heading,
    trackIndex: 0, lapDistance: 0, speed: QUALIFYING_SPEED,
    charge: 0, turbo: 0, wear: 0, pad: -1, wasDrifting: false,
    nextGate: 1, lastGateDistance: 0, completedLaps: 0,
  });
}

// Each rival runs one independent timed lap with the same physics, flying
// start and surface as the player. The grid is decided by measured times.
export function qualifyingGrid(track, difficulty, playerTime) {
  const times = RACERS.slice(1).map((def, i) => {
    const car = createCar(def, 0, 0, 0);
    const rival = createRival(car, i);
    rival.difficulty = DIFFICULTY[difficulty];
    flyingStart(car, track);
    let ticks = 0;
    while (car.lapDistance < track.length && ticks < 60 * 180) {
      const previous = car.trackIndex;
      stepCar(car, driveRival(rival, track, car, STEP), track, STEP);
      advanceLapDistance(car, track, previous);
      ticks += 1;
    }
    return {
      name: car.name,
      time: car.lapDistance >= track.length ? (ticks + 1) * STEP : Infinity,
    };
  });
  return [{ name: 'YOU', time: playerTime }, ...times].sort((a, b) => a.time - b.time);
}

// Smoothstep helper for blending the pit lane in and out.
const blend = (t) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

// How far the pit lane sits from the centreline at distance d along it.
export function laneOffset(d) {
  const fadeIn = blend((d - TYRES.pitEntry) / 65);
  const fadeOut = blend((TYRES.pitExit - d) / 63);
  return 24 + fadeIn * fadeOut * (TYRES.laneOffset - 24);
}

// A point on the pit lane, d units along the lap.
export function pitPoint(track, d, offset = laneOffset(d)) {
  const p = track.pointAhead(0, d);
  return { x: p.x - p.ty * offset, y: p.y + p.tx * offset, p };
}

/**
 * Advance one car's pit strategy one step. Returns true while the car is
 * committed to the pit lane (the caller then skips normal driving).
 * Tyres wear with distance and sliding; softs in a long race ask for a
 * stop on their own, and in a sprint a car short on nitro may pit for a
 * refill instead.
 */
export function strategyStep(v, index, track, dt, mode) {
  if (v.finished) return false;
  const longRace = mode === 'Grand Prix';
  if (!v.pit) {
    if (longRace) {
      const life = COMPOUNDS[v.compound].life;
      v.wear = Math.min(1, v.wear + (Math.abs(v.speed) * dt) / track.length / life * (v.sliding ? 1.09 : 1));
      if (index && v.compound === 'Soft' && v.wear > 0.7 && v.completedLaps < 5) v.box = true;
    } else if (index && index % 3 !== 0 && v.stops === 0 && v.nitro < 0.25 && v.completedLaps === (index % 2 ? 1 : 2)) {
      v.box = true;
    }
    const here = track.sample(v.lapDistance).s;
    if (!v.box || v.lapDistance < 0 || here < TYRES.pitEntry || here > TYRES.pitEntry + 18) return false;
    const p = track.points[v.trackIndex];
    const side = (v.x - p.x) * -p.ty + (v.y - p.y) * p.tx;
    v.pit = {
      d: here, entry: here, side, base: v.lapDistance - here,
      boxAt: 108 + (index % 4) * 18, wait: 1.5, elapsed: 0,
      serviced: false, longRace, attempted: false,
    };
    v.box = false;
    v.charge = 0;
    v.turbo = 0;
    v.drafting = false;
    v.sliding = false;
    v.drifting = false;
  }
  const pit = v.pit;
  if (pit.d >= pit.boxAt && !pit.serviced) {
    if (longRace) {
      v.speed = 0;
      v.brake = true;
      pit.elapsed += dt;
      pit.wait = Math.max(0, 1.5 - pit.elapsed);
      if (index && !pit.attempted && pit.elapsed > 0.57 + index * 0.043) serviceTap(v);
      if (pit.wait > 0 && !pit.perfect) return true;
    }
    v.wear = 0;
    v.nitro = 1;
    v.stops += 1;
    pit.serviced = true;
  }
  const limit = longRace ? TYRES.limit : 220;
  v.speed = Math.max(32, Math.min(limit, v.speed + 190 * dt));
  v.brake = false;
  pit.d += v.speed * dt;
  const mix = blend((pit.d - pit.entry) / 53);
  const off = pit.side * (1 - mix) + laneOffset(pit.d) * mix;
  const pos = pitPoint(track, pit.d, off);
  const ahead = pitPoint(track, pit.d + 3, off);
  v.x = pos.x;
  v.y = pos.y;
  v.heading = Math.atan2(ahead.y - pos.y, ahead.x - pos.x);
  v.motionHeading = v.heading;
  v.trackIndex = pos.p.index;
  v.lapDistance = pit.base + pit.d;
  if (pit.d >= TYRES.pitExit) {
    v.pit = null;
    v.aimLane = off;
  }
  return true;
}

// The service mini-game: in a Grand Prix, tap Space while the marker is
// in the green window and the stop is perfect — otherwise it is a
// standard stop. Only meaningful while a long-race service is running.
export function serviceTap(car) {
  const p = car.pit;
  if (!p?.longRace || p.serviced || p.attempted || p.elapsed <= 0) return;
  p.attempted = true;
  p.perfect = p.elapsed >= 0.65 && p.elapsed <= 0.9;
}
