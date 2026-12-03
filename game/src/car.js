// One racing car: position, heading, speed, and the step that moves it.
// The same physics drives the player and the AI — steering is scaled by
// speed, so a car turns lazily when slow and sharply when fast, and grip
// bleeds speed away in a hard corner, which is what makes braking matter.

import { BOOST, CAR, CHASSIS, COMPOUNDS, DRIFT_TIERS, STEERING, TYRES } from './config.js';

export function createCar(def, x, y, heading) {
  return {
    name: def.name,
    colour: def.colour,
    dark: def.dark,
    pace:def.pace, compound:'Sprint', nitro:.25, draftCharge:0, driftSeconds:0, driftTier:0, boostTier:0, turbo:0, airTime:0, landing:0, clock:0,
    shape: def.shape,
    chassis: CHASSIS[def.name] || CHASSIS.YOU,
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
  const oldWheel=car.wheel||0,raw=drive.steer||0;
  const rate=raw===0?STEERING.release:STEERING.turn*(raw*oldWheel<0?STEERING.counter:1);
  car.wheel=oldWheel+Math.sign(raw-oldWheel)*Math.min(Math.abs(raw-oldWheel),rate*dt);
  car.steer=car.wheel;
  car.brake = drive.brake;
  const dist = track.distanceToCentreline(car.x, car.y, car.trackIndex);
  const near = track.nearest(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.offTrack = dist > near.point.half;
  const origin=track.sample(car.lapDistance),section=track.points[origin.index];
  const side=(car.y-origin.y)*origin.tx-(car.x-origin.x)*origin.ty;
  const grade=section.grade;
  if(car.previousGrade>0 && grade<=0 && car.speed>145 && car.airTime<=0)car.airTime=.30;
  car.previousGrade=grade;
  const wasAir=car.airTime>0;
  car.airTime=Math.max(0,car.airTime-dt);
  car.airHeight=car.airTime>0?3.6*Math.sin(Math.PI*car.airTime/.30):0;
  car.landing=wasAir&&car.airTime===0?1:Math.max(0,car.landing-dt*4);
  car.clock+=dt;
  const zone=track.hazards.find(z=>Math.abs(origin.s-z.s)<z.length*.5&&z.side*side>origin.half*.50);
  if(zone?.kind==='cut'&&dist<origin.half+8)car.offTrack=false;
  car.surface=zone?.kind||'road';
  car.crosswind=track.id==='desert'?Math.sin(car.clock*1.1)*Math.max(0,Math.sin(car.clock*.43-1))*13:0;
  const drifting=drive.drift && Math.abs(car.wheel)>.16 && car.speed>75 && !car.offTrack && !car.airTime;
  if(drifting)car.driftSeconds+=dt;
  car.driftTier=DRIFT_TIERS.filter(t=>car.driftSeconds>=t.hold).length;
  car.charge=Math.min(1,car.driftSeconds/DRIFT_TIERS[2].hold);
  if(!drive.drift && car.wasDrifting){
    if(car.driftTier){
      const tier=DRIFT_TIERS[car.driftTier-1];
      car.turbo=Math.max(car.turbo,tier.seconds);car.boostTier=car.driftTier;
      car.nitro=Math.min(1,car.nitro+.04*car.driftTier);
    }
    car.driftSeconds=0;car.driftTier=0;car.charge=0;
  }
  if(drive.nitro && !car.usedNitro && car.nitro>=.25){
    car.nitro-=.25;car.turbo=Math.max(car.turbo,1.25);car.boostTier=2;
  }
  car.usedNitro=!!drive.nitro;
  car.wasDrifting = !!drive.drift;
  car.drifting = drifting;
  car.turbo = Math.max(0, car.turbo - dt);
  const fraction = near.point.s / track.length;
  const pad = track.course.pads.findIndex(t => fraction >= t && fraction <= t + .012);
  if(pad>=0&&pad!==car.pad&&dist<18&&car.speed>5){car.turbo=Math.max(car.turbo,BOOST.padTime);car.boostTier=Math.max(1,car.boostTier||0);}
  car.pad = pad;

  // --- longitudinal: throttle, brake, drag, off-track limits --------------
  const power=car.turbo>0?(DRIFT_TIERS[Math.max(0,car.boostTier-1)]?.power||1.16):1;
  const draft=1+car.draftCharge*.15;
  const rubber=COMPOUNDS[car.compound],w=car.wear||0;
  const tyreFactor=rubber?rubber.fresh*(car.compound==='Soft'?1-.032*w-.31*Math.max(0,(w-.80)/.20):1-.023*w):1;
  const grip=(track.wet?TYRES.wetGrip:1)*tyreFactor*(zone?.kind==='water'?.66:zone?.kind==='sand'?.75:1);
  const top=CAR.maxSpeed*car.chassis.top*tyreFactor;
  const maxSpeed=car.offTrack?top*.51:top*power*draft*(1+Math.max(0,-grade)*1.5);
  if(Math.abs(car.speed)>2||drive.throttle)car.speed-=grade*190*dt;
  if (drive.brake) {
    car.speed -= CAR.brake * grip * dt * (car.speed > 0 ? 1 : 0.4);
    if (car.speed < -CAR.reverseSpeed) car.speed = -CAR.reverseSpeed;
  } else if (drive.throttle > 0) {
    const accel = car.offTrack ? Math.max(CAR.offTrackAccel,maxSpeed*CAR.drag*2.2+40) : CAR.accel;
    car.speed += accel * car.chassis.launch * drive.throttle * dt * Math.sqrt(grip) * draft * (power > 1 ? power * 1.5 : 1);
  }
  // Drag and rolling resistance, stronger off the asphalt.
  car.speed -= car.speed * (car.offTrack ? CAR.drag * 2.2 : CAR.drag) * dt;
  if(car.speed>maxSpeed)car.speed=Math.max(maxSpeed,car.speed-(car.offTrack?300:520)*dt);
  if (car.speed < -CAR.reverseSpeed) car.speed = -CAR.reverseSpeed;
  if (Math.abs(car.speed) < 2 && drive.throttle === 0 && !drive.brake) car.speed = 0;

  // Arcade steering follows the course tangent. The driver chooses a
  // continuous lateral line, with inertia and a wider slide on wet asphalt.
  if(car.aimLane==null)car.aimLane=side;
  const lock=origin.half+(zone?.kind==='cut'?9:3);
  if(drive.lane==null){
    const sensitivity=1/(1+.0026*Math.abs(car.speed));
    const motion=Math.min(1,Math.abs(car.speed)/40)*Math.sign(car.speed);
    car.aimLane=Math.max(-lock,Math.min(lock,car.aimLane+car.wheel*dt*(drifting?120:92)*sensitivity*motion));
  }else car.aimLane=drive.lane;
  const bendPoint=track.pointAhead(car.trackIndex,28);
  const curvature=Math.atan2(origin.tx*bendPoint.ty-origin.ty*bendPoint.tx,origin.tx*bendPoint.tx+origin.ty*bendPoint.ty)/28;
  const moving=Math.min(1,Math.abs(car.speed)/48);
  car.cornerLoad=Math.max(-1,Math.min(1,curvature*car.speed*car.speed/320));
  const response=14*grip*(drifting?.35:1)*(car.airTime?.18:1)*(car.offTrack?.64:1);
  const desired=Math.max(-86,Math.min(86,(car.aimLane-side)*4.8))*moving;
  car.lateralSpeed=(car.lateralSpeed||0)+(desired-(car.lateralSpeed||0))*Math.min(1,response*dt);
  const newSide=Math.max(-lock,Math.min(lock,side+(car.lateralSpeed+car.crosswind+(zone?.kind==='water'?Math.sin(car.clock*7)*9:0))*dt));
  if(Math.abs(newSide)>lock-1&&!car.wallContact){
    car.speed*=STEERING.wallRetention;car.aimLane=Math.sign(newSide)*(lock-2);car.lateralSpeed*=.25;
    car.contact=.5;car.wallContact=true;
  }else if(Math.abs(newSide)<lock-4)car.wallContact=false;
  const assisted=drive.lane==null;
  const commitment=assisted?Math.max(0,car.wheel*Math.sign(curvature)):1;
  const safe=top*power*draft*(1+Math.max(0,-grade)*1.5)/(1+Math.abs(curvature)*(32+(1-commitment)*50)/grip);
  if(car.speed>safe)car.speed=Math.max(safe,car.speed-(car.speed-safe)*(assisted?6.5:2.5)*dt);
  const travel=car.speed*dt/Math.max(.65,Math.min(1.45,1-curvature*newSide));
  const point=track.sample(car.lapDistance+travel);
  car.x=point.x-point.ty*newSide;car.y=point.y+point.tx*newSide;
  const tangent=Math.atan2(point.ty,point.tx);
  car.motionHeading=tangent+Math.atan2(car.lateralSpeed,Math.max(60,Math.abs(car.speed)));
  const yaw=car.motionHeading+car.wheel*(drifting?.36:.085)*moving;
  car.heading+=Math.atan2(Math.sin(yaw-car.heading),Math.cos(yaw-car.heading))*Math.min(1,dt*(drifting?10:7))*moving;
  car.trackIndex=point.index;car.distanceStep=travel;
  car.sliding=!!drifting||Math.abs(curvature)*car.speed*car.speed>660*grip;
  car.contact=Math.max(0,(car.contact||0)-dt*3);
  return Math.abs(car.lateralSpeed);
}

/**
 * Advance a car's continuous lap distance from its centreline index.
 * Call once per step after stepCar, with the previous index kept by the
 * caller: the index delta, wrapped to (-half, half], is the distance run.
 */
export function advanceLapDistance(car, track, previousIndex) {
  if(Number.isFinite(car.distanceStep)){
    car.lapDistance+=car.distanceStep;car.distanceStep=undefined;return car.lapDistance;
  }
  let distance = track.distanceAt(car.trackIndex) - track.distanceAt(previousIndex);
  if (distance > track.length / 2) distance -= track.length;
  if (distance < -track.length / 2) distance += track.length;
  car.lapDistance += distance;
  return car.lapDistance;
}

/** Push two overlapping cars apart so the field cannot stack up. */
export function separateCars(a, b, track) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d < .0001 || d >= 37) return;
  const ux = dx / d;
  const uy = dy / d;
  // An end-to-end impact needs more room than door-to-door racing.
  function radius(car) {
    const along = ux * Math.cos(car.heading) + uy * Math.sin(car.heading);
    return 1 / Math.sqrt(along * along / 324 + (1 - along * along) / 94);
  }
  const overlap = radius(a) + radius(b) - d;
  if (overlap <= 0) return false;
  const share = b.chassis.defence / (a.chassis.defence + b.chassis.defence);
  a.x -= ux * overlap * share;
  a.y -= uy * overlap * share;
  b.x += ux * overlap * (1-share);
  b.y += uy * overlap * (1-share);
  if(track){
    const ta=track.points[a.trackIndex],tb=track.points[b.trackIndex];
    a.lapDistance-=overlap*share*(ux*ta.tx+uy*ta.ty);
    b.lapDistance+=overlap*(1-share)*(ux*tb.tx+uy*tb.ty);
  }
  // Exchange only closing velocity. A sustained flank contact no longer
  // applies a fresh braking penalty every simulation tick.
  const ax = Math.cos(a.heading) * ux + Math.sin(a.heading) * uy;
  const bx = Math.cos(b.heading) * ux + Math.sin(b.heading) * uy;
  const closing = Math.max(0, a.speed * ax - b.speed * bx);
  a.speed -= closing * ax * .64 * share * b.chassis.impact;
  b.speed += closing * bx * .64 * (1-share) * a.chassis.impact;
  if(closing>18) {
    a.contact = Math.min(1, closing * b.chassis.impact / (125*a.chassis.defence));
    b.contact = Math.min(1, closing * a.chassis.impact / (125*b.chassis.defence));
  }
  return true;
}
