import { BEST_KEY, BOOST, DIFFICULTY, GRAND_PRIX_LAPS, MEDAL_LAPS, RACERS, SESSION_SECONDS, STEP, TYRES } from './config.js';
import { createRandom } from './random.js';
import { advanceLapDistance, createCar, separateCars, stepCar } from './car.js';
import { createRival, driveAutopilot, driveRival } from './opponents.js';
import { createRace, startCountdown, stepRace } from './race.js';
import { flyingStart, strategyStep } from './strategy.js';

export function readRecord(key,fallback) {
  try{return JSON.parse(localStorage.getItem(key)) ?? fallback;}catch{return fallback;}
}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{/* Storage can be disabled. */}}

export function recordKey(id,mode){return 'sunset-ridge.hills.total.'+id+'.'+mode;}
export function createEvent(track,setup,record=true) {
  const qualifying=setup.session==='qualifying';
  const solo=setup.mode==='Time Trial'||qualifying;
  const cars=(solo?RACERS.slice(0,1):RACERS).map((spec,i)=>createCar(i?spec:{...spec,colour:setup.livery},0,0,0));
  const race=createRace(track,cars);
  race.qualifying=qualifying;
  race.mode=setup.mode;race.grid=setup.mode==='Last to First'?[...RACERS.slice(1).map(c=>c.name),'YOU']:setup.grid;
  if(setup.mode==='Grand Prix'){race.goalLaps=GRAND_PRIX_LAPS;race.timeLimit=SESSION_SECONDS.grandPrix;}
  for(const [i,v] of cars.entries())v.compound=setup.mode==='Grand Prix'?(i?(i%3?'Soft':'Hard'):(setup.compound||'Soft')):'Sprint';
  if(qualifying){race.goalLaps=1;race.timeLimit=SESSION_SECONDS.qualifying;}
  startCountdown(race);
  if(solo)flyingStart(cars[0],track);
  const rivals=cars.slice(1).map((car,i)=>({...createRival(car,i),difficulty:DIFFICULTY[setup.difficulty]}));
  const fx={marks:[],particles:[],cones:new Map()}, rng=createRandom(track.seed+7);
  const ghostKey='sunset-ridge.hills.ghost.'+track.id;
  let ghost=solo&&!qualifying&&record?readRecord(ghostKey,null):null;
  if(ghost&&(!Array.isArray(ghost.samples)||!Number.isFinite(ghost.time)||ghost.samples.length<2))ghost=null;
  let samples=[],lapStart=solo?0:null,stepCount=0,splits=[],recordedLaps=0,lastSector=0;
  const medals=MEDAL_LAPS[track.id],target=solo&&!qualifying?(setup.target||'Gold'):'Gold';
  const medalTime=medals[Math.max(0,['Gold','Silver','Bronze'].indexOf(target))];
  const pendingPass=new Map();let hadThrottle=false;
  function samplePersonal(){
    const p=cars[0];
    if(lapStart===null||!ghost||p.finished)return null;
    const t=race.raceTime-lapStart,frames=ghost.samples;
    if(t<0||t>ghost.time)return null;
    let low=0,hi=frames.length-1;
    while(low+1<hi){const mid=(low+hi)>>1;if(frames[mid][0]<=t)low=mid;else hi=mid;}
    const a=frames[low],b=frames[hi],u=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]||1)));
    const dh=Math.atan2(Math.sin(b[3]-a[3]),Math.cos(b[3]-a[3]));
    return {label:'PB',colour:'#abedff',x:a[1]+(b[1]-a[1])*u,y:a[2]+(b[2]-a[2])*u,heading:a[3]+dh*u};
  }
  function sampleGhost(){
    if(!solo||qualifying||race.phase==='finished')return [];
    const personal=samplePersonal(),ghosts=personal?[personal]:[];
    if(target!=='PB'||!ghost){
      const t=Math.max(0,race.raceTime-(lapStart||0)),ref=track.referenceAt(Math.min(.999999,t/medalTime));
      if(t<=medalTime)ghosts.push({x:ref.x-ref.ty*4,y:ref.y+ref.tx*4,heading:Math.atan2(ref.ty,ref.tx),
        colour:target==='Silver'?'#c9e0e6':target==='Bronze'?'#f39d70':'#ffda78',label:target==='PB'?'Gold':target});
    }
    return ghosts;
  }
  function point(t,p){return [+t.toFixed(3),+p.x.toFixed(2),+p.y.toFixed(2),+p.heading.toFixed(4)];}
  function recordGhost(before,after){
    if(!solo||after<=before||after!==recordedLaps+1||cars[0].nextGate!==after*8)return;
    recordedLaps=after;
    const p=cars[0];
    if(lapStart!==null){
      const time=race.raceTime-lapStart;
      samples.push(point(time,p));
      if(!ghost||time<ghost.time){
        ghost={time,samples,splits:[...splits]};if(record)save(ghostKey,ghost);
      }
    }
    lapStart=race.raceTime;samples=[point(0,p)];splits=[];
  }
  function wake(car){
    if(car.speed<75)return false;
    const dx=Math.cos(car.heading),dy=Math.sin(car.heading);
    return cars.some(other=>{
      if(other===car||other.pit||other.finished||other.speed<55||Math.cos(other.heading-car.heading)<.78)return false;
      const x=other.x-car.x,y=other.y-car.y,along=x*dx+y*dy;
      return along>28&&along<83&&Math.abs(y*dx-x*dy)<BOOST.draftWidth;
    });
  }
  function effects(v){
    const cs=Math.cos(v.heading),sn=Math.sin(v.heading);
    if(v.sliding && v.speed>75 && stepCount%2===0){
      for(const side of [-5,5]){
        const x=v.x-12*cs-side*sn,y=v.y-12*sn+side*cs;
        const path=new Path2D();path.moveTo(x,y);path.lineTo(x-cs*v.speed*STEP*2.2,y-sn*v.speed*STEP*2.2);
        fx.marks.push({path,life:1});
      }
    }
    if(track.wet && !v.offTrack && v.speed>60 && stepCount%2===0){
      for(const side of [-1,1]){
        const lateral=side*(5+rng()*3),drift=side*(7+rng()*14);
        fx.particles.push({x:v.x-cs*14-sn*lateral,y:v.y-sn*14+cs*lateral,
          vx:-cs*(12+rng()*9)-sn*drift,vy:-sn*12+cs*drift,
          life:.64+rng()*.26,r:2+rng()*3.5,color:rng()>.5?'#a7d6da':'#7db3c2',spray:true});
      }
    }
    if((v.offTrack||v.sliding||v.turbo>0)&&v.speed>65&&rng()<(v.drifting||v.turbo>0?.76:.28)){
      const side=(rng()-.5)*15,hot=v.turbo>0;
      fx.particles.push({x:v.x-cs*14-sn*side,y:v.y-sn*14+cs*side,vx:-cs*(5+rng()*10),vy:-sn*6-3,
        life:1,r:hot?1+rng()*2:3+rng()*3.8,color:v.drifting&&v.driftTier?['','#75ccff','#ffa54f','#db9aff'][v.driftTier]:hot?(track.id==='neon'?'#a4ffdd':'#ffcf86'):v.offTrack?'#ddbc97':'#ced6cf'});
    }
  }
  function step(input){
    if(race.phase==='finished')return;
    const p=cars[0],throttle=!!input?.throttle;
    const wasGrid=race.phase==='countdown';
    if(wasGrid){race.launchRPM=throttle?Math.min(1,(race.launchRPM||0)+STEP*.9):Math.max(0,(race.launchRPM||0)-STEP*1.4);}
    const finished=stepRace(race,STEP);
    const greenRev=wasGrid&&race.phase==='racing'&&race.launchRPM>=.57&&race.launchRPM<=.83;
    if(wasGrid&&race.phase==='racing'&&!solo){
      for(const rival of rivals)if(rng()<.42*rival.difficulty){
        rival.car.speed=85;rival.car.turbo=.85;rival.car.boostTier=2;
      }
    }
    if(!solo&&race.phase==='racing'&&!race.launched&&race.raceTime<.23&&(greenRev||(throttle&&!hadThrottle))){
      race.launched=true;p.speed=Math.max(p.speed,85);p.turbo=.85;p.boostTier=2;race.callout={text:'PERFECT LAUNCH',until:race.raceTime+1.2};
    }
    hadThrottle=throttle;
    if(cars[0].finished&&!race.finishPhoto)race.finishPhoto=cars.map(car=>({...car}));
    if(finished){
      race.comeback=setup.mode==='Last to First'&&p.finished&&race.positions[0]===1;
      if(record&&!qualifying&&cars[0].finished){
        const key=recordKey(track.id,setup.mode);
        const ms=Math.round(cars[0].finishTime*1000),old=readRecord(key,0);
        if(!old||ms<old){
          if(track.id==='ridge'&&setup.mode==='Quick Race'){
            const legacy=readRecord(BEST_KEY,0);
            if(!old&&legacy)save('sunset-ridge.short-course.best-ms',legacy);
            save(BEST_KEY,ms);
          }
          save(key,ms);
        }
        if(race.comeback)save('sunset-ridge.comeback.'+track.id,true);
      }
      return;
    }
    if(race.phase!=='racing')return;
    stepCount++;
    const before=Math.floor(p.lapDistance/track.length),previousDistance=p.lapDistance;
    const oldTier=p.driftTier;
    if(solo&&!qualifying&&!samples.length)samples.push(point(0,p));
    cars.forEach((v,i)=>{
      const stops=v.stops;
      if(!solo&&strategyStep(v,i,track,STEP,setup.mode)){
        if(i===0&&v.stops>stops){
          const msg=v.pit?.longRace?(v.pit.perfect?'PERFECT SERVICE':'TYRES FITTED'):'NITRO REFILLED';
          race.callout={text:msg,until:race.raceTime+1.4};
        }
        return;
      }
      let drive=i?driveRival(rivals[i-1],track,p,STEP,cars):input;
      if(!drive||v.finished)drive=driveAutopilot(v,track);
      v.drafting=wake(v);v.draftCharge=Math.max(0,Math.min(1,(v.draftCharge||0)+STEP*(v.drafting?.83:-.43)));
      if(i&&v.nitro>=.25 && !v.box && v.speed>140 && Math.abs(track.points[v.trackIndex].bend)<.0025 && v.turbo<=0)drive.nitro=true;
      const entry=track.sample(v.lapDistance).s;
      const toPit=(TYRES.pitEntry-entry+track.length)%track.length;
      if(v.box&&toPit<200){
        const mix=1-toPit/200;
        drive={...drive,lane:(drive.lane??v.aimLane??0)*(1-mix)+24*mix};
      }
      const previous=v.trackIndex;stepCar(v,drive,track,STEP);advanceLapDistance(v,track,previous);
    });
    for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
      const a=cars[i],b=cars[j];if(a.pit||b.pit||a.finished||b.finished)continue;
      const hit=race.raceTime>=2&&separateCars(a,b,track);
      if(i!==0||race.raceTime<2)continue;
      const gap=b.lapDistance-a.lapDistance,entry=pendingPass.get(j);
      if((hit||gap>4&&gap<48)&&!entry)pendingPass.set(j,{clean:!hit,close:false});
      const pass=pendingPass.get(j);
      if(!pass)continue;
      if(hit)pass.clean=false;
      const side=Math.abs((b.y-a.y)*Math.cos(a.heading)-(b.x-a.x)*Math.sin(a.heading));
      if(Math.abs(gap)<14 && side>18 && side<26 && a.speed>140)pass.close=true;
      if(gap< -21||gap>64){
        if(gap< -21&&pass.clean&&pass.close){p.nitro=Math.min(1,p.nitro+.15);p.nearMisses++;
          race.callout={text:'NEAR MISS  +15%',until:race.raceTime+1.3};}
        pendingPass.delete(j);
      }
    }
    if(oldTier>0&&!p.wasDrifting&&p.turbo>0)race.callout={text:['','BLUE','ORANGE','VIOLET'][oldTier]+' JET',until:race.raceTime+.95};
    for(const v of cars)if(v.landing>.99){for(let j=0;j<14;j++)fx.particles.push({x:v.x,y:v.y,vx:(rng()-.5)*65,vy:(rng()-.5)*65,life:.5+rng()*.3,r:1+rng()*2,color:'#ffce82',spark:true});}
    if(p.surface==='cut'){
      const section=track.sample(p.lapDistance);
      for(const zone of track.hazards)for(const cone of zone.cones){
        const key=zone.s+':'+cone.s;
        if((fx.cones.get(key)||0)>race.raceTime||Math.abs(section.s-cone.s)>12)continue;
        const cp=track.sample(cone.s),cx=cp.x-cp.ty*cone.side,cy=cp.y+cp.tx*cone.side;
        if(Math.hypot(p.x-cx,p.y-cy)<12){fx.cones.set(key,race.raceTime+3);p.speed*=.96;
          fx.particles.push({x:cx,y:cy,vx:-cp.ty*40,vy:cp.tx*40,life:1,r:4,color:'#ff995a',cone:true});}
      }
    }
    const sector=Math.floor(p.lapDistance/track.length*3);
    if(previousDistance>=0&&sector===lastSector+1&&!p.finished){
      lastSector=sector;
      const number=(sector+2)%3,elapsed=race.raceTime-(lapStart??race.currentLapStart);
      const reference=target==='PB'&&ghost?.splits?.[number]||medalTime*(number===2?1:track.targetFraction(track.length*(number+1)/3));
      const diff=elapsed-reference;splits[number]=elapsed;
      race.split={number:number+1,diff,until:race.raceTime+2.1,reference:target==='PB'&&!ghost?'Gold':target};
    }
    cars.forEach(effects);
    if(fx.marks.length>360)fx.marks.splice(0,fx.marks.length-360);
    for(const mark of fx.marks)mark.life-=STEP/3.5;
    while(fx.marks.length&&fx.marks[0].life<=0)fx.marks.shift();
    for(const a of fx.particles){a.life-=STEP*1.52;a.x+=a.vx*STEP;a.y+=a.vy*STEP;}
    for(let i=fx.particles.length-1;i>=0;i--)if(fx.particles[i].life<=0)fx.particles.splice(i,1);
    if(fx.particles.length>360)fx.particles.splice(0,fx.particles.length-360);
    if(solo&&!qualifying&&!p.finished){
      recordGhost(before,Math.floor(p.lapDistance/track.length));
      if(lapStart!==null&&stepCount%6===0)samples.push(point(race.raceTime-lapStart,p));
    }
  }
  return {race,rivals,fx,step,sampleGhost,get ghostBest(){return ghost?.time||0;}};
}

