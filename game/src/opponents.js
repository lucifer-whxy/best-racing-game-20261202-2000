import { CAR, MEDAL_LAPS, PACE_TRIM } from './config.js';

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export function lateral(car,track){
  const p=track.points[car.trackIndex];
  return (car.y-p.y)*p.tx-(car.x-p.x)*p.ty;
}
export function cornerAhead(car,track){
  const reach=30+Math.abs(car.speed)*.19;
  const a=track.pointAhead(car.trackIndex,reach*.2), b=track.pointAhead(car.trackIndex,reach);
  return Math.atan2(a.tx*b.ty-a.ty*b.tx,a.tx*b.tx+a.ty*b.ty)/(.8*reach);
}
export function createRival(car,index){
  return {car,index,offset:[-15,14,-5,19,-20,7,1][index],aggression:.93+index*.018,
    decision:0,commit:0,line:null,intent:'race',passesAttempted:0};
}
function trafficDecision(rival,track,cars,ideal){
  const car=rival.car,here=lateral(car,track);
  const nearby=[];
  for(const v of cars){
    if(v===car||v.pit||v.finished)continue;
    let gap=(v.lapDistance-car.lapDistance)%track.length;
    if(gap>track.length/2)gap-=track.length;
    if(gap< -track.length/2)gap+=track.length;
    if(gap>-95&&gap<155)nearby.push({gap,lane:lateral(v,track),speed:v.speed});
  }
  const front=nearby.filter(v=>v.gap>0&&Math.abs(v.lane-here)<21).sort((a,b)=>a.gap-b.gap)[0];
  const rear=nearby.find(v=>v.gap< -28&&v.speed>car.speed+8&&Math.abs(v.lane-here)<25);
  const attack=front&&front.gap<Math.max(62,35+(car.speed-front.speed)*1.6);
  const defend=!attack&&rear&&rival.commit<=0;
  let best=Infinity,line=ideal;
  for(const lane of [-26,-13,0,13,26,ideal]){
    let cost=Math.abs(lane-ideal)*.22+Math.abs(lane-here)*.14;
    if(rival.commit>0)cost+=Math.abs(lane-rival.line)*.76;
    if(defend)cost+=Math.abs(lane-rear.lane)*.36;
    for(const v of nearby){
      const next=v.gap+(v.speed-car.speed)*.42;
      const closeness=clamp(1-Math.abs(lane-v.lane)/24,0,1);
      if(next> -21&&next<110)cost+=closeness*(110-next)*.7;
      if(Math.abs(v.gap)<29 && (lane-here)*(v.lane-here)>0 && Math.abs(v.lane-here)<Math.abs(lane-here)+12)cost+=45;
    }
    if(cost<best){best=cost;line=lane;}
  }
  if(attack&&Math.abs(line-here)>9&&rival.commit<=0){rival.passesAttempted++;rival.commit=.8;}
  rival.intent=attack?'pass':defend?'defend':'race';rival.line=line;
}
export function driveRival(rival,track,player,dt,cars=[]){
  const car=rival.car, bend=cornerAhead(car,track), idx=rival.index??0;
  const preferred=clamp((rival.offset??0)*.55 + Math.sin(car.lapDistance/127+idx*1.71)*7 + clamp(bend*830,-17,17),-26,26);
  rival.decision=(rival.decision||0)-dt;rival.commit=Math.max(0,(rival.commit||0)-dt);
  if(rival.decision<=0||rival.line==null){
    trafficDecision(rival,track,cars,preferred);rival.decision=.20+idx*.021;
  }
  // Each reference lap is 0.4 s slower than the next driver in clean air.
  const ranks=[1,4,6,2,0,5,3],rank=ranks[idx]??3;
  const lapTarget=(MEDAL_LAPS[track.id][0]+.55+.40*rank+PACE_TRIM[track.id][idx])/(rival.difficulty||1);
  const sector=track.points[car.trackIndex];
  const idealSpeed=track.paceWeight/(sector.weight*lapTarget);
  const field=cars.filter(v=>!v.finished&&!v.pit);
  const chasing=field.length?Math.max(...field.map(v=>v.lapDistance))-car.lapDistance:0;
  const band=1+clamp((chasing-130)/6500,-.015,.045);
  const tyres=car.compound==='Soft'?1.019-.24*Math.max(0,(car.wear-.8)/.2):1;
  const target=idealSpeed*band*tyres*(rival.intent==='pass'?1.035:1)*(1+.12*(car.draftCharge||0))*(1+Math.max(0,-sector.grade)*.65);
  const brake=car.speed>target+3;
  const steer=clamp((rival.line-lateral(car,track))/12+bend*24,-1,1);
  return {steer,lane:rival.line,throttle:brake?0:clamp((target-car.speed)*.12+target*CAR.drag/(CAR.accel*car.chassis.launch),0,1),brake,drift:Math.abs(bend)>.008&&car.speed>158&&idx%3!==0};
}
export function driveAutopilot(car,track){
  const target=CAR.maxSpeed/(1+Math.abs(cornerAhead(car,track))*45);
  return {steer:0,lane:0,throttle:car.speed<target?1:0,brake:car.speed>target+10};
}

