import { COMPOUNDS, DIFFICULTY, QUALIFYING_SPEED, RACERS, STEP, TYRES } from './config.js';
import { createCar, stepCar, advanceLapDistance } from './car.js';
import { createRival, driveRival } from './opponents.js';

export function flyingStart(car,track) {
  const p=track.startPoint, heading=Math.atan2(p.ty,p.tx);
  Object.assign(car,{x:p.x,y:p.y,heading,motionHeading:heading,trackIndex:0,lapDistance:0,
    speed:QUALIFYING_SPEED,charge:0,turbo:0,wear:0,pad:-1,wasDrifting:false,nextGate:1,lastGateDistance:0,completedLaps:0});
}
// Each rival runs one independent timed lap with the same physics, flying
// start and surface as the player. The grid is decided by measured times.
export function qualifyingGrid(track,difficulty,playerTime) {
  const times=RACERS.slice(1).map((def,i)=>{
    const car=createCar(def,0,0,0),rival=createRival(car,i);
    rival.difficulty=DIFFICULTY[difficulty];flyingStart(car,track);
    let ticks=0;
    while(car.lapDistance<track.length && ticks<60*180){
      const previous=car.trackIndex;
      stepCar(car,driveRival(rival,track,car,STEP),track,STEP);
      advanceLapDistance(car,track,previous);ticks++;
    }
    return {name:car.name,time:car.lapDistance>=track.length?(ticks+1)*STEP:Infinity};
  });
  return [{name:'YOU',time:playerTime},...times].sort((a,b)=>a.time-b.time);
}
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
export function laneOffset(d){
  const blend=smooth((d-TYRES.pitEntry)/65)*smooth((TYRES.pitExit-d)/63);
  return 24+blend*(TYRES.laneOffset-24);
}
export function pitPoint(track,d,offset=laneOffset(d)){
  const p=track.pointAhead(0,d);
  return {x:p.x-p.ty*offset,y:p.y+p.tx*offset,p};
}
export function strategyStep(v,index,track,dt,mode){
  if(v.finished)return false;
  const longRace=mode==='Grand Prix';
  if(!v.pit){
    if(longRace){
      const life=COMPOUNDS[v.compound].life;
      v.wear=Math.min(1,v.wear+Math.abs(v.speed)*dt/track.length/life*(v.sliding?1.09:1));
      if(index && v.compound==='Soft' && v.wear>.70 && v.completedLaps<5)v.box=true;
    }else if(index&&index%3!==0&&v.stops===0&&v.nitro<.25&&v.completedLaps===(index%2?1:2))v.box=true;
    const d=track.sample(v.lapDistance).s;
    if(!v.box||v.lapDistance<0||d<TYRES.pitEntry||d>TYRES.pitEntry+18)return false;
    const p=track.points[v.trackIndex],side=(v.x-p.x)*(-p.ty)+(v.y-p.y)*p.tx;
    v.pit={d,entry:d,side,base:v.lapDistance-d,boxAt:108+(index%4)*18,wait:1.5,elapsed:0,serviced:false,longRace,attempted:false};
    v.box=false;v.charge=0;v.turbo=0;v.drafting=false;v.sliding=false;v.drifting=false;
  }
  const pit=v.pit;
  if(pit.d>=pit.boxAt&&!pit.serviced){
    if(longRace){
      v.speed=0;v.brake=true;pit.elapsed+=dt;pit.wait=Math.max(0,1.5-pit.elapsed);
      if(index&&!pit.attempted && pit.elapsed>.57+index*.043)serviceTap(v);
      if(pit.wait>0&&!pit.perfect)return true;
    }
    v.wear=0;v.nitro=1;v.stops++;pit.serviced=true;
  }
  const limit=longRace?TYRES.limit:220;
  v.speed=Math.max(32,Math.min(limit,v.speed+190*dt));v.brake=false;
  pit.d+=v.speed*dt;
  const mix=smooth((pit.d-pit.entry)/53),off=pit.side*(1-mix)+laneOffset(pit.d)*mix;
  const pos=pitPoint(track,pit.d,off),ahead=pitPoint(track,pit.d+3,off);
  v.x=pos.x;v.y=pos.y;v.heading=Math.atan2(ahead.y-pos.y,ahead.x-pos.x);v.motionHeading=v.heading;
  v.trackIndex=pos.p.index;v.lapDistance=pit.base+pit.d;
  if(pit.d>=TYRES.pitExit){v.pit=null;v.aimLane=off;}
  return true;
}
export function serviceTap(car){
  const p=car.pit;
  if(!p?.longRace||p.serviced||p.attempted||p.elapsed<=0)return;
  p.attempted=true;p.perfect=p.elapsed>=.65&&p.elapsed<=.90;
}


