import { driveRival } from './opponents.js';
import { STEP } from './config.js';

// The photographer follows the same driver and samples the same effects as
// a live event. Each capture is a fixed simulation tick, independent of FPS.
export function stageShot(name,event){
  const {race}=event;
  const frames=name==='finish'?60*180:name==='battle'?441:803;
  const proxy={car:race.cars[0],offset:-6,aggression:1.02,difficulty:name==='race'?1:1.02};
  for(let i=0;i<frames;i++){
    const drive=driveRival(proxy,race.track,race.cars[0],STEP);
    if(name==='battle')drive.drift=race.raceTime%4.1>1.1 && race.raceTime%4.1<3.4;
    event.step(drive);
    if(race.phase==='finished')break;
  }
  return event;
}

