import { ART, CAR, COURSES, LIVERIES, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createTrack } from './track.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createEvent } from './event.js';
import { championship, createGarage, showResults, showStartingGrid } from './garage.js';
import { qualifyingGrid,serviceTap } from './strategy.js';
import { stageShot } from './shots.js';

const q=new URLSearchParams(location.search), shot=q.get('shot');
const parsed=Number.parseInt(q.get('seed'),10),seed=Number.isFinite(parsed)?parsed:ART.seed;
const ids=Object.keys(COURSES);
const tracks=Object.fromEntries(ids.map(id=>[id,createTrack(seed,id)]));
const requested=q.get('track');
const setup={track:ids.includes(requested)?requested:shot==='race'?'desert':shot==='battle'?'neon':'ridge',
  difficulty:'Normal',mode:shot==='finish'?'Championship':'Quick Race',compound:'Soft',target:'Gold',livery:LIVERIES[0]};
const canvas=document.querySelector('#game'),modal=document.querySelector('#modal'),actions=document.querySelector('#actions');
const renderer=createRenderer(canvas),audio=createAudio();
const garage=createGarage(canvas,tracks,setup,()=>newSeries(false),()=>newSeries(true));
const status=document.querySelector('#status');
let event,cup=null,paused=false,overview=true,bank=0,last=null,onMenu=true,withQualifying=false,gridRows=null;
const input=createInput(command);
if(!shot)for(const gesture of ['pointerdown','keydown'])window.addEventListener(gesture,()=>audio.unlock(),{once:true});
function selectEvent(id){
  event=createEvent(tracks[id],setup,!shot);
  window.__race=event.race;window.__track=event.race.track;
}
function menu(){
  paused=false;onMenu=true;cup=null;bank=0;last=null;
  gridRows=null;setup.session='race';setup.grid=null;
  selectEvent(setup.track);event.race.phase='title';
  modal.hidden=true;actions.hidden=true;garage.show();input.clear();
  status.textContent='Sunset Ridge Grand Prix. Choose a circuit, then start your race.';
}
function newSeries(qualify=false){
  const pos=ids.indexOf(setup.track);
  cup=setup.mode==='Championship'?championship([...ids.slice(pos),...ids.slice(0,pos)]):null;
  withQualifying=qualify;setup.session=qualify?'qualifying':'race';setup.grid=null;gridRows=null;
  start(cup?cup.order[0]:setup.track);
}
function start(id){
  audio.unlock();onMenu=false;paused=false;overview=false;bank=0;last=null;input.clear();
  document.activeElement?.blur?.();garage.hide();modal.hidden=true;actions.hidden=false;
  selectEvent(id);
  document.querySelector('#pit').hidden=event.race.cars.length===1;
  document.querySelector('#pit').textContent='B　 BOX';
  status.textContent=COURSES[id].name+'. Hold for the lights.';
}
function next(){
  if(gridRows){setup.grid=gridRows.map(r=>r.name);gridRows=null;setup.session='race';start(event.race.track.id);return;}
  if(cup&&cup.round<2){cup.round++;setup.grid=null;setup.session=withQualifying?'qualifying':'race';start(cup.order[cup.round]);}else newSeries(withQualifying);
}
function finish(){
  if(event.race.qualifying){
    actions.hidden=true;
    const p=event.race.cars[0];
    gridRows=qualifyingGrid(event.race.track,setup.difficulty,p.finished?p.finishTime:Infinity);
    showStartingGrid(event.race.track,gridRows,setup.livery,next,menu);
    status.textContent='Qualifying complete. Your starting position is '+(1+gridRows.findIndex(r=>r.name==='YOU'));
    return;
  }
  if(cup)cup.score(event.race.results);
  actions.hidden=true;status.textContent=event.race.message;
  showResults(event,cup,{next,back:menu});
}
function pause(){
  if(onMenu||event.race.phase==='finished'||shot)return;
  paused=!paused;bank=0;last=null;input.clear();
  modal.hidden=!paused;actions.hidden=paused;
  if(paused){
    modal.innerHTML='<div class="result-card"><small>'+event.race.track.course.name.toUpperCase()+'</small><h2>PAUSED</h2><p>WASD or arrows to drive. Hold Space or Shift while steering. Release on blue, orange or violet sparks for a boost.</p><p>N spends 25% nitro. B books the next pit entry. In a Grand Prix, tap Space when the service marker turns green.</p><div class="buttons"><button id="resume" class="primary">RESUME ↗</button><button id="return" class="secondary">GARAGE</button></div></div>';
    modal.querySelector('#resume').onclick=pause;modal.querySelector('#return').onclick=menu;
  }
  status.textContent=paused?'Paused.':'Racing.';
}
function command(code){
  if(shot)return;
  if(code==='Enter'){
    if(onMenu)newSeries();else if(paused)pause();else if(event.race.phase==='finished')next();
  }else if((code==='KeyP'||code==='Escape')&&!onMenu)pause();
  else if(code==='KeyC'&&!onMenu&&!paused)overview=!overview;
  else if(code==='Space'&&!onMenu&&!paused)serviceTap(event.race.cars[0]);
  else if(code==='KeyB')box();
  else if(code==='KeyM')sound();
}
function sound(){const muted=audio.toggle();const b=document.querySelector('#sound');b.textContent=muted?'M　 OFF':'M　 ON';b.setAttribute('aria-pressed',String(!muted));}
document.querySelector('#sound').onclick=()=>{sound();document.activeElement.blur();};
function box(){
  const race=event.race,p=race.cars[0];
  if(onMenu||paused||race.phase!=='racing'||p.pit||p.finished||race.cars.length===1)return;
  p.box=!p.box;document.querySelector('#pit').textContent=p.box?'B　 CANCEL':'B　 BOX';
  status.textContent=p.box?'Tyres ready. Entering the pits next time past the start line.':'Pit request cancelled.';
}
document.querySelector('#pit').onclick=()=>{box();document.activeElement.blur();};
document.querySelector('#pause').onclick=pause;
document.querySelector('#camera').onclick=()=>{overview=!overview;document.activeElement.blur();};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!onMenu&&!paused&&event.race.phase!=='finished')pause();});
function paint(){
  if(onMenu)garage.draw();else renderer.draw(event.race,event.fx,overview,event.sampleGhost());
}
function frame(time){
  if(!onMenu&&!paused&&event.race.phase!=='finished'){
    bank+=last===null?0:Math.max(0,Math.min(.2,(time-last)/1000));
    while(bank>=STEP){
      event.step(input.drive());bank-=STEP;
      // Let the chequered flag breathe, then complete outstanding AI laps
      // with the normal fixed-step physics so the table has real times.
      if(event.race.finishAt && event.race.raceTime-event.race.finishAt>1.1){
        for(let i=0;i<360 && event.race.phase!=='finished';i++)event.step(null);
      }
      if(event.race.phase==='finished'){finish();bank=0;break;}
    }
    if(!event.race.cars[0].box && document.querySelector('#pit').textContent.includes('CANCEL'))document.querySelector('#pit').textContent='B　 BOX';
    paint();
  }
  last=time;
  const p=event.race.cars[0];
  audio.update(Math.abs(p.speed),CAR.maxSpeed,p.sliding,!paused&&!onMenu&&!document.hidden,event.race);
  requestAnimationFrame(frame);
}
window.addEventListener('resize',paint);
menu();
if(shot){
  if(['race','battle','finish'].includes(shot)){
    onMenu=false;garage.hide();actions.hidden=false;
    if(shot==='finish'){
      const pos=ids.indexOf(setup.track);
      cup=championship([ids[(pos+1)%3],ids[(pos+2)%3],setup.track]);
      for(let round=0;round<2;round++){selectEvent(cup.order[round]);stageShot('finish',event);cup.score(event.race.results);}
      cup.round=2;
    }
    selectEvent(setup.track);stageShot(shot,event);if(event.race.phase==='finished')finish();
  }
  requestAnimationFrame(()=>{paint();requestAnimationFrame(()=>{paint();window.__shotReady=true;});});
}else requestAnimationFrame(frame);

