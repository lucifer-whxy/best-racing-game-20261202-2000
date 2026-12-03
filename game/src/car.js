// A racing car: where it is, how fast it is going, and the step that
// moves it. Player and AI share this model. The core idea is simple:
// the car is always pulled toward a target lane on the asphalt, and the
// faster it goes the less it can turn, so corners force you to brake.
// Drifting charges a boost, slipstreaming fills a draft meter, and the
// tyres wear down until a pit stop refreshes them.

import { BOOST, CAR, CHASSIS, COMPOUNDS, DRIFT_TIERS, STEERING, TYRES } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createCar(def, x, y, heading) {
  return {
    name: def.name,
    colour: def.colour,
    dark: def.dark,
    pace: def.pace,
    shape: def.shape,
    chassis: CHASSIS[def.name] || CHASSIS.YOU,
    compound: 'Sprint',
    x, y, heading,
    speed: 0,
    steer: 0,
    wheel: 0,
    throttle: 0,
    brake: false,
    offTrack: false,
    sliding: false,
    surface: 'road',
    trackIndex: 0,
    lapDistance: 0,
    distanceStep: undefined,
    finished: false,
    finishTime: 0,
    // Boost and tyre state. gridCars() resets most of these each race.
    nitro: 0.25,
    draftCharge: 0,
    driftSeconds: 0,
    driftTier: 0,
    boostTier: 0,
    turbo: 0,
    charge: 0,
    wasDrifting: false,
    drifting: false,
    usedNitro: false,
    pad: -1,
    wear: 0,
    stops: 0,
    box: false,
    pit: null,
    aimLane: null,
    lateralSpeed: 0,
    airTime: 0,
    airHeight: 0,
    landing: 0,
    clock: 0,
    cornerLoad: 0,
    contact: 0,
    wallContact: false,
    crosswind: 0,
    previousGrade: 0,
    lapTimes: [],
    lapStartTime: 0,
    completedLaps: 0,
    nextGate: 0,
    lastGateDistance: 0,
    nearMisses: 0,
    motionHeading: heading,
  };
}

// --- drift, nitro and boost pads -------------------------------------------

function updateBoost(car, drive, dt) {
  const wantsDrift = drive.drift && Math.abs(car.wheel) > 0.16 && car.speed > 75
    && !car.offTrack && car.airTime <= 0;
  if (wantsDrift) car.driftSeconds += dt;
  let tier = 0;
  for (const step of DRIFT_TIERS) if (car.driftSeconds >= step.hold) tier += 1;
  car.driftTier = tier;
  car.charge = clamp(car.driftSeconds / DRIFT_TIERS[2].hold, 0, 1);
  if (!drive.drift && car.wasDrifting && tier > 0) {
    const won = DRIFT_TIERS[tier - 1];
    car.turbo = Math.max(car.turbo, won.seconds);
    car.boostTier = tier;
    car.nitro = Math.min(1, car.nitro + 0.04 * tier);
    car.driftSeconds = 0;
    car.driftTier = 0;
    car.charge = 0;
  }
  if (drive.nitro && !car.usedNitro && car.nitro >= 0.25) {
    car.nitro -= 0.25;
    car.turbo = Math.max(car.turbo, 1.25);
    car.boostTier = 2;
  }
  car.usedNitro = !!drive.nitro;
  car.wasDrifting = !!drive.drift;
  car.drifting = wantsDrift;
  car.turbo = Math.max(0, car.turbo - dt);
}

// --- straight-line speed: throttle, braking, drag, surface grip -----------

function gripFactor(car, track, zone) {
  const rubber = COMPOUNDS[car.compound];
  const worn = car.wear || 0;
  let tyre = 1;
  if (rubber) {
    tyre = rubber.fresh * (car.compound === 'Soft'
      ? 1 - 0.032 * worn - 0.31 * Math.max(0, (worn - 0.8) / 0.2)
      : 1 - 0.023 * worn);
  }
  const wet = track.wet ? TYRES.wetGrip : 1;
  const surface = zone?.kind === 'water' ? 0.66 : zone?.kind === 'sand' ? 0.75 : 1;
  return { grip: wet * tyre * surface, tyre };
}

function updateSpeed(car, drive, track, zone, grip, tyre, dt) {
  const grade = track.points[track.sample(car.lapDistance).index].grade;
  const boost = car.turbo > 0 ? (DRIFT_TIERS[Math.max(0, car.boostTier - 1)]?.power || 1.16) : 1;
  const draft = 1 + (car.draftCharge || 0) * 0.15;
  const top = CAR.maxSpeed * car.chassis.top * tyre;
  const cap = car.offTrack ? top * 0.51 : top * boost * draft * (1 + Math.max(0, -grade) * 1.5);
  if (Math.abs(car.speed) > 2 || drive.throttle) car.speed -= grade * 190 * dt;
  if (drive.brake) {
    car.speed -= CAR.brake * grip * dt * (car.speed > 0 ? 1 : 0.4);
    if (car.speed < -CAR.reverseSpeed) car.speed = -CAR.reverseSpeed;
  } else if (drive.throttle > 0) {
    const push = car.offTrack
      ? Math.max(CAR.offTrackAccel, cap * CAR.drag * 2.2 + 40)
      : CAR.accel;
    car.speed += push * car.chassis.launch * drive.throttle * dt * Math.sqrt(grip) * draft * (boost > 1 ? boost * 1.5 : 1);
  }
  car.speed -= car.speed * (car.offTrack ? CAR.drag * 2.2 : CAR.drag) * dt;
  if (car.speed > cap) car.speed = Math.max(cap, car.speed - (car.offTrack ? 300 : 520) * dt);
  if (car.speed < -CAR.reverseSpeed) car.speed = -CAR.reverseSpeed;
  if (Math.abs(car.speed) < 2 && !drive.throttle && !drive.brake) car.speed = 0;
  return { boost, draft, top, cap };
}

// --- steering: pick a lane, follow the bend, respect the walls -------------

function updateSteering(car, drive, track, origin, side, grip, boost, draft, top, dt) {
  const lock = origin.half + (car.surface === 'cut' ? 9 : 3);
  if (car.aimLane == null) car.aimLane = side;
  if (drive.lane == null) {
    const feel = 1 / (1 + 0.0026 * Math.abs(car.speed));
    const motion = Math.min(1, Math.abs(car.speed) / 40) * Math.sign(car.speed);
    const rate = (car.drifting ? 120 : 92) * feel * motion;
    car.aimLane = clamp(car.aimLane + car.wheel * dt * rate, -lock, lock);
  } else {
    car.aimLane = drive.lane;
  }
  const ahead = track.pointAhead(car.trackIndex, 28);
  const bend = Math.atan2(origin.tx * ahead.ty - origin.ty * ahead.tx, origin.tx * ahead.tx + origin.ty * ahead.ty) / 28;
  const moving = Math.min(1, Math.abs(car.speed) / 48);
  car.cornerLoad = clamp(bend * car.speed * car.speed / 320, -1, 1);
  const response = 14 * grip * (car.drifting ? 0.35 : 1) * (car.airTime ? 0.18 : 1) * (car.offTrack ? 0.64 : 1);
  const want = clamp((car.aimLane - side) * 4.8, -86, 86) * moving;
  car.lateralSpeed += (want - car.lateralSpeed) * Math.min(1, response * dt);
  let nextSide = clamp(side + (car.lateralSpeed + car.crosswind + (car.surface === 'water' ? Math.sin(car.clock * 7) * 9 : 0)) * dt, -lock, lock);
  if (Math.abs(nextSide) > lock - 1 && !car.wallContact) {
    car.speed *= STEERING.wallRetention;
    car.aimLane = Math.sign(nextSide) * (lock - 2);
    car.lateralSpeed *= 0.25;
    car.contact = 0.5;
    car.wallContact = true;
  } else if (Math.abs(nextSide) < lock - 4) {
    car.wallContact = false;
  }
  const assisted = drive.lane == null;
  const commitment = assisted ? Math.max(0, car.wheel * Math.sign(bend)) : 1;
  const grade = track.points[origin.index].grade;
  const safe = top * boost * draft * (1 + Math.max(0, -grade) * 1.5) / (1 + Math.abs(bend) * (32 + (1 - commitment) * 50) / grip);
  if (car.speed > safe) car.speed = Math.max(safe, car.speed - (car.speed - safe) * (assisted ? 6.5 : 2.5) * dt);
  const travel = car.speed * dt / clamp(1 - bend * nextSide, 0.65, 1.45);
  const point = track.sample(car.lapDistance + travel);
  car.x = point.x - point.ty * nextSide;
  car.y = point.y + point.tx * nextSide;
  const tangent = Math.atan2(point.ty, point.tx);
  car.motionHeading = tangent + Math.atan2(car.lateralSpeed, Math.max(60, Math.abs(car.speed)));
  const yaw = car.motionHeading + car.wheel * (car.drifting ? 0.36 : 0.085) * moving;
  car.heading += wrapAngle(yaw - car.heading) * Math.min(1, dt * (car.drifting ? 10 : 7)) * moving;
  car.trackIndex = point.index;
  car.distanceStep = travel;
  car.sliding = !!car.drifting || Math.abs(bend) * car.speed * car.speed > 660 * grip;
  car.contact = Math.max(0, (car.contact || 0) - dt * 3);
  return Math.abs(car.lateralSpeed);
}

/**
 * Advance one car one fixed step. `drive` is { steer (-1..1),
 * throttle (0..1), brake (bool), drift (bool), nitro (bool), lane? }.
 * Returns the lateral slide this step, for skid marks and sound.
 */
export function stepCar(car, drive, track, dt) {
  const previousWheel = car.wheel || 0;
  const raw = drive.steer || 0;
  const rate = raw === 0 ? STEERING.release : STEERING.turn * (raw * previousWheel < 0 ? STEERING.counter : 1);
  car.wheel = previousWheel + Math.sign(raw - previousWheel) * Math.min(Math.abs(raw - previousWheel), rate * dt);
  car.steer = car.wheel;
  car.brake = !!drive.brake;
  car.clock += dt;

  const dist = track.distanceToCentreline(car.x, car.y, car.trackIndex);
  const near = track.nearest(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.offTrack = dist > near.point.half;
  const origin = track.sample(car.lapDistance);
  const section = track.points[origin.index];
  const side = (car.y - origin.y) * origin.tx - (car.x - origin.x) * origin.ty;
  const grade = section.grade;
  if (car.previousGrade > 0 && grade <= 0 && car.speed > 145 && car.airTime <= 0) car.airTime = 0.3;
  car.previousGrade = grade;
  const wasAirborne = car.airTime > 0;
  car.airTime = Math.max(0, car.airTime - dt);
  car.airHeight = car.airTime > 0 ? 3.6 * Math.sin(Math.PI * car.airTime / 0.3) : 0;
  car.landing = wasAirborne && car.airTime === 0 ? 1 : Math.max(0, car.landing - dt * 4);

  const zone = track.hazards.find((z) => Math.abs(origin.s - z.s) < z.length * 0.5 && z.side * side > origin.half * 0.5);
  if (zone?.kind === 'cut' && dist < origin.half + 8) car.offTrack = false;
  car.surface = zone?.kind || 'road';
  car.crosswind = track.id === 'desert' ? Math.sin(car.clock * 1.1) * Math.max(0, Math.sin(car.clock * 0.43 - 1)) * 13 : 0;

  updateBoost(car, drive, dt);
  const { grip, tyre } = gripFactor(car, track, zone);

  // Boost pads: crossing one fires a short turbo.
  const fraction = near.point.s / track.length;
  const pad = track.course.pads.findIndex((t) => fraction >= t && fraction <= t + 0.012);
  if (pad >= 0 && pad !== car.pad && dist < 18 && car.speed > 5) {
    car.turbo = Math.max(car.turbo, BOOST.padTime);
    car.boostTier = Math.max(1, car.boostTier || 0);
  }
  car.pad = pad;

  const { boost, draft, top } = updateSpeed(car, drive, track, zone, grip, tyre, dt);
  return updateSteering(car, drive, track, origin, side, grip, boost, draft, top, dt);
}

/**
 * Advance a car's continuous lap distance from its centreline index.
 * Call once per step after stepCar, with the previous index kept by the
 * caller: the index delta, wrapped to (-half, half], is the distance run.
 */
export function advanceLapDistance(car, track, previousIndex) {
  if (Number.isFinite(car.distanceStep)) {
    car.lapDistance += car.distanceStep;
    car.distanceStep = undefined;
    return car.lapDistance;
  }
  let delta = track.distanceAt(car.trackIndex) - track.distanceAt(previousIndex);
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  car.lapDistance += delta;
  return car.lapDistance;
}

/** Push two overlapping cars apart so the field cannot stack up. */
export function separateCars(a, b, track) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.0001 || d >= 37) return false;
  const ux = dx / d;
  const uy = dy / d;
  // A nose-to-tail hit needs more room than door-to-door racing.
  function radius(car) {
    const along = ux * Math.cos(car.heading) + uy * Math.sin(car.heading);
    return 1 / Math.sqrt((along * along) / 324 + (1 - along * along) / 94);
  }
  const overlap = radius(a) + radius(b) - d;
  if (overlap <= 0) return false;
  const share = b.chassis.defence / (a.chassis.defence + b.chassis.defence);
  a.x -= ux * overlap * share;
  a.y -= uy * overlap * share;
  b.x += ux * overlap * (1 - share);
  b.y += uy * overlap * (1 - share);
  if (track) {
    const ta = track.points[a.trackIndex];
    const tb = track.points[b.trackIndex];
    a.lapDistance -= overlap * share * (ux * ta.tx + uy * ta.ty);
    b.lapDistance += overlap * (1 - share) * (ux * tb.tx + uy * tb.ty);
  }
  // Exchange only closing velocity. A sustained flank contact no longer
  // applies a fresh braking penalty every simulation tick.
  const ax = Math.cos(a.heading) * ux + Math.sin(a.heading) * uy;
  const bx = Math.cos(b.heading) * ux + Math.sin(b.heading) * uy;
  const closing = Math.max(0, a.speed * ax - b.speed * bx);
  a.speed -= closing * ax * 0.64 * share * b.chassis.impact;
  b.speed += closing * bx * 0.64 * (1 - share) * a.chassis.impact;
  if (closing > 18) {
    a.contact = Math.min(1, (closing * b.chassis.impact) / (125 * a.chassis.defence));
    b.contact = Math.min(1, (closing * a.chassis.impact) / (125 * b.chassis.defence));
  }
  return true;
}
