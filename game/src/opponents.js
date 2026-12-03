// The three AI rivals: each follows the racing line at its own pace, brakes
// for the corners it can see coming, and rubber-bands gently toward the
// player's pace so the field stays close for a whole race.

import { CAR, RUBBER_BAND } from './config.js';

/** A rival's private state: its line offset and how hard it is pushing. */
export function createRival(car, index) {
  return {
    car,
    // Each rival hugs a slightly different line through the corners.
    offset: [-16, 0, 16][index % 3],
    aggression: 0.94 + index * 0.02,
  };
}

/**
 * What a rival does this step: steer at a point ahead on the racing line,
 * lift off (and brake) when the corner ahead is sharp, and bend its target
 * speed toward the player's so a gap never grows past a few seconds.
 */
export function driveRival(rival, track, player, dt) {
  const car = rival.car;
  const lookAhead = 70 + Math.abs(car.speed) * 0.55;
  const target = track.pointAhead(car.trackIndex, lookAhead);

  // Aim at the racing line, offset to this rival's side of the asphalt.
  const normalX = -target.ty;
  const normalY = target.tx;
  const aimX = target.x + normalX * rival.offset;
  const aimY = target.y + normalY * rival.offset;
  const wantHeading = Math.atan2(aimY - car.y, aimX - car.x);
  let headingDiff = wantHeading - car.heading;
  while (headingDiff > Math.PI) headingDiff -= Math.PI * 2;
  while (headingDiff < -Math.PI) headingDiff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, headingDiff * 2.4));

  // Look further ahead: a sharp bend coming up means braking now.
  const far = track.pointAhead(car.trackIndex, lookAhead + 150);
  const bend = Math.abs(far.tx * target.ty - far.ty * target.tx);
  const cornerSpeed = CAR.maxSpeed * (1 - Math.min(0.55, bend * 2.1));

  // Rubber-band: chase the player's pace when behind, ease off when ahead.
  const gap = player.lapDistance - car.lapDistance;
  const band = 1 + Math.max(-0.1, Math.min(0.14, gap * 0.00012)) * RUBBER_BAND * 4;
  const targetSpeed = Math.min(CAR.maxSpeed, cornerSpeed * car.pace * rival.aggression * band);

  const brake = car.speed > targetSpeed + 12;
  const throttle = brake ? 0 : 1;
  return { steer, throttle, brake };
}

/** The autopilot that drives the player's car for staged screenshots. */
export function driveAutopilot(car, track) {
  const lookAhead = 80 + Math.abs(car.speed) * 0.6;
  const target = track.pointAhead(car.trackIndex, lookAhead);
  const wantHeading = Math.atan2(target.y - car.y, target.x - car.x);
  let diff = wantHeading - car.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.6));
  const far = track.pointAhead(car.trackIndex, lookAhead + 160);
  const bend = Math.abs(far.tx * target.ty - far.ty * target.tx);
  const cornerSpeed = CAR.maxSpeed * (1 - Math.min(0.5, bend * 1.9));
  const brake = car.speed > cornerSpeed + 10;
  return { steer, throttle: brake ? 0 : 1, brake };
}
