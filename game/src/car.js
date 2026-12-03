// One racing car: position, heading, speed, and the step that moves it.
// The same physics drives the player and the AI — steering is scaled by
// speed, so a car turns lazily when slow and sharply when fast, and grip
// bleeds speed away in a hard corner, which is what makes braking matter.

import { CAR, TRACK_HALF } from './config.js';

export function createCar(def, x, y, heading) {
  return {
    name: def.name,
    colour: def.colour,
    dark: def.dark,
    pace: def.pace,
    shape: def.shape,
    x,
    y,
    heading,
    speed: 0,
    steer: 0,
    throttle: 0,
    brake: false,
    offTrack: false,
    sliding: false,
    trackIndex: 0,
    /** Continuous distance travelled along the lap, in world units. */
    lapDistance: 0,
    finished: false,
    finishTime: 0,
  };
}

/**
 * Advance one car one fixed step. `track` answers where the asphalt is;
 * `drive` is { steer (-1..1), throttle (0..1), brake (bool) }.
 * Returns the lateral slide this step, for skid marks and sound.
 */
export function stepCar(car, drive, track, dt) {
  car.brake = drive.brake;
  const dist = track.distanceToCentreline(car.x, car.y, car.trackIndex);
  const near = track.nearest(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.offTrack = dist > TRACK_HALF;

  // --- longitudinal: throttle, brake, drag, off-track limits --------------
  const maxSpeed = car.offTrack ? CAR.offTrackMax : CAR.maxSpeed;
  if (drive.brake) {
    car.speed -= CAR.brake * dt * (car.speed > 0 ? 1 : 0.4);
    if (car.speed < -CAR.reverseSpeed) car.speed = -CAR.reverseSpeed;
  } else if (drive.throttle > 0) {
    const accel = car.offTrack ? CAR.offTrackAccel : CAR.accel;
    car.speed += accel * drive.throttle * dt;
  }
  // Drag and rolling resistance, stronger off the asphalt.
  car.speed -= car.speed * (car.offTrack ? CAR.drag * 2.2 : CAR.drag) * dt;
  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (car.speed < -CAR.reverseSpeed) car.speed = -CAR.reverseSpeed;
  if (Math.abs(car.speed) < 2 && drive.throttle === 0 && !drive.brake) car.speed = 0;

  // --- lateral: steering that bites harder the faster the car goes ---------
  const speedFactor = Math.min(1, Math.abs(car.speed) / 140);
  const steerAngle = drive.steer * CAR.steerRate * speedFactor * dt * (car.speed < 0 ? -1 : 1);
  car.heading += steerAngle;
  // Hard cornering at speed scrubs speed off: the grip cost of turning.
  const slide = Math.abs(drive.steer) * speedFactor * Math.abs(car.speed);
  car.sliding = slide > 190 && Math.abs(car.speed) > 120;
  if (car.sliding) car.speed -= 26 * dt * Math.abs(drive.steer);

  const nx = car.x + Math.cos(car.heading) * car.speed * dt;
  const ny = car.y + Math.sin(car.heading) * car.speed * dt;
  car.x = nx;
  car.y = ny;

  // --- walls: past the runoff the car is pushed back onto the asphalt -----
  const after = track.distanceToCentreline(car.x, car.y, car.trackIndex);
  const wallAt = TRACK_HALF + 26;
  if (after > wallAt) {
    const centre = track.nearest(car.x, car.y, car.trackIndex).point;
    const dx = centre.x - car.x;
    const dy = centre.y - car.y;
    const d = Math.hypot(dx, dy) || 1;
    const push = after - wallAt;
    car.x += (dx / d) * push;
    car.y += (dy / d) * push;
    car.speed *= CAR.wallBounce;
    car.sliding = true;
  }

  // --- lap progress: the caller advances the continuous distance ---------
  const now = track.nearest(car.x, car.y, car.trackIndex);
  car.trackIndex = now.index;
  return slide;
}

/**
 * Advance a car's continuous lap distance from its centreline index.
 * Call once per step after stepCar, with the previous index kept by the
 * caller: the index delta, wrapped to (-half, half], is the distance run.
 */
export function advanceLapDistance(car, track, previousIndex) {
  const count = track.count;
  let di = car.trackIndex - previousIndex;
  if (di > count / 2) di -= count;
  if (di < -count / 2) di += count;
  const step = track.length / count;
  car.lapDistance += di * step;
  return car.lapDistance;
}

/** Push two overlapping cars apart so the field cannot stack up. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 30;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const ux = dx / d;
  const uy = dy / d;
  a.x -= ux * push;
  a.y -= uy * push;
  b.x += ux * push;
  b.y += uy * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.94;
  b.speed = avg * 0.94;
}
