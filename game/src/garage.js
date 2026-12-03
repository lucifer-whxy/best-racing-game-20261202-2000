import { COURSES, LIVERIES, CUP_POINTS, RACERS, MEDAL_LAPS } from './config.js';
import { formatTime } from './race.js';
import { mapPath,carSprite } from './render.js';
import { readRecord,recordKey } from './event.js';
import { endurancePoster, locationPrint } from './posters.js';
import { tools } from './paint.js';

export function createGarage(canvas,tracks,setup,onStart,onQualify){
  const section=document.querySelector('#garage'),ctx=canvas.getContext('2d');
  const cards=[],swatches=[],prints={};
  const {rect,shape,label,stroke}=tools(ctx);
  function update(){
    for(const [id,b] of cards)b.setAttribute('aria-pressed',id===setup.track);
    for(const [col,b] of swatches)b.setAttribute('aria-pressed',col===setup.livery);
    document.querySelector('#mode').value=setup.mode;
    const diff=document.querySelector('#difficulty');diff.value=setup.difficulty;diff.disabled=setup.mode==='Time Trial';
    const trial=setup.mode==='Time Trial',gp=setup.mode==='Grand Prix',challenge=setup.mode==='Last to First';
    document.querySelector('#tyre-choice').hidden=!gp;document.querySelector('#ghost-choice').hidden=!trial;
    document.querySelector('#qualify').hidden=trial||challenge;
    const info=document.querySelector('#event-info');
    const pb=readRecord('sunset-ridge.hills.ghost.'+setup.track,null);
    info.textContent=gp?(setup.compound==='Soft'?'Soft tyres · Faster on fresh rubber. Plan a stop around lap four.':'Hard tyres · Steadier pace. Can reach the flag on one set.'):
      trial?(setup.target==='PB'&&pb?.time?'Personal ghost · '+formatTime(pb.time):((setup.target==='PB'?'Gold':setup.target)+' ghost · '+formatTime(MEDAL_LAPS[setup.track][Math.max(0,['Gold','Silver','Bronze'].indexOf(setup.target))])+(setup.target==='PB'?' until your first PB':''))):
      challenge?(readRecord('sunset-ridge.comeback.'+setup.track,false)?'Comeback badge earned · Defend your P8-to-P1 record.':'Start eighth. Take the flag first to earn the comeback badge.'):
      setup.mode==='Championship'?'Three circuits · Score points each round to win the cup.':'Three laps · Draft a rival, then pull out and spend nitro to pass.';
    document.querySelector('#format').textContent=trial?'3 LAPS  /  SOLO':gp?'6 LAPS  /  8 DRIVERS':setup.mode==='Championship'?'3 ROUNDS  /  8 DRIVERS':'3 LAPS  /  8 DRIVERS';
    const record=readRecord(recordKey(setup.track,setup.mode),0);
    if(record>0)document.querySelector('#format').textContent+='   ·   PB '+formatTime(record/1000);
    draw();
  }
  function draw(){
    ctx.drawImage(prints[setup.track],0,0,1280,342);
    const shade=ctx.createLinearGradient(0,0,680,80);
    shade.addColorStop(0,'#263442');shade.addColorStop(.57,'#38404a');shade.addColorStop(1,'#49444b');
    shape('M0 0H627L432 342H0Z',shade);
    shape('M593 0h12L410 342h-12Z','#ef976a');
    shape('M612 0h4L421 342h-4Z','#f6c49a');
    // Printed registration stripes follow the diagonal edge of the jacket.
    for(let i=0;i<11;i++)stroke('M0 '+(275+i*7)+'l177 -9','#f2c89b0f',1);
    endurancePoster(ctx,493,133,1.26,setup.livery);
    const c=COURSES[setup.track];
    rect(1025,20,222,28,'#24313ce3');
    label(c.area.toUpperCase(),1233,39,12,'#f6e4c6',{align:'right',family:'Consolas,monospace'});
    shape('M1037 40l5-11h4l-5 11Z M1045 40l5-11h3l-5 11Z',c.color);
  }
  for(const [id,track] of Object.entries(tracks)){
    prints[id]=locationPrint(id);
    const b=document.createElement('button');b.className='track-card';b.type='button';
    b.innerHTML='<canvas width="516" height="214" aria-hidden="true"></canvas><span class="course-name">'+track.course.name+'</span><span class="area">'+track.course.area+'</span>';
    const thumb=b.querySelector('canvas').getContext('2d');thumb.scale(2,2);
    thumb.drawImage(prints[id],410,0,820,340,0,0,258,107);
    const path=mapPath(track);
    thumb.save();thumb.translate(19,7);thumb.scale(.17/track.scale,.145/track.scale);
    thumb.lineJoin='round';thumb.lineWidth=38;thumb.strokeStyle='#1b2b35';thumb.stroke(path);
    thumb.lineWidth=28;thumb.strokeStyle='#fff1d7';thumb.stroke(path);
    const p=track.startPoint;thumb.beginPath();thumb.arc(p.x,p.y,24,0,Math.PI*2);thumb.fillStyle=track.course.color;thumb.fill();thumb.restore();
    b.onclick=()=>{setup.track=id;update();};cards.push([id,b]);document.querySelector('#track-list').append(b);
  }
  LIVERIES.forEach((col,i)=>{
    const b=document.createElement('button');b.className='swatch';b.style.background=col;b.setAttribute('aria-label',['Vermilion','Seafoam','Champagne','Rose'][i]+' livery');
    b.onclick=()=>{setup.livery=col;update();};swatches.push([col,b]);document.querySelector('#colors').append(b);
  });
  document.querySelector('#mode').onchange=e=>{setup.mode=e.target.value;update();};
  document.querySelector('#difficulty').onchange=e=>{setup.difficulty=e.target.value;update();};
  for(const key of ['compound','target'])document.querySelector('#'+key).onchange=e=>{setup[key]=e.target.value;update();};
  document.querySelector('#start').onclick=onStart;document.querySelector('#qualify').onclick=onQualify;
  return {show(){section.hidden=false;update();},hide(){section.hidden=true;},draw,update};
}

export function showStartingGrid(track,rows,livery,onRace,onGarage){
  const modal=document.querySelector('#modal'),position=rows.findIndex(r=>r.name==='YOU')+1;
  modal.style.setProperty('--accent',track.course.color);
  modal.innerHTML='<div class="result-card qual-grid"><small>'+track.course.name.toUpperCase()+' / QUALIFYING</small><h2>STARTING GRID</h2><p>Your lap earned <b>P'+position+'</b> on the grid.</p><div class="grid-list"></div><div class="buttons"><button class="primary" id="lights">TO THE GRID →</button><button class="secondary" id="leave">GARAGE</button></div></div>';
  rows.forEach((r,i)=>{
    const index=RACERS.findIndex(c=>c.name===r.name),spec=RACERS[index],slot=document.createElement('div');
    slot.className='grid-slot'+(index===0?' you':'');
    slot.innerHTML='<canvas width="110" height="80"></canvas><span><b>P'+(i+1)+'　'+r.name+'</b><em>'+(Number.isFinite(r.time)?formatTime(r.time):'No time')+'</em></span>';
    const ctx=slot.querySelector('canvas').getContext('2d');ctx.drawImage(carSprite(index===0?{...spec,colour:livery}:spec,index),0,0,110,80);
    modal.querySelector('.grid-list').append(slot);
  });
  modal.hidden=false;modal.querySelector('#lights').onclick=onRace;modal.querySelector('#leave').onclick=onGarage;
}

export function championship(order){
  const points=Object.fromEntries(RACERS.map(car=>[car.name,{name:car.name,points:0,places:[]}]));
  return {order,round:0,points,
    score(results){for(const row of results){const entry=points[row.name];entry.points+=CUP_POINTS[row.place-1];entry.places.push(row.place);}},
    standings(){return Object.values(points).sort((a,b)=>{
      if(a.points!==b.points)return b.points-a.points;
      for(let p=1;p<=8;p++){
        const difference=b.places.filter(i=>i===p).length-a.places.filter(i=>i===p).length;
        if(difference)return difference;
      }
      return a.places.at(-1)-b.places.at(-1);
    });}
  };
}
export function showResults(event,cup,actions){
  const {race}=event,modal=document.querySelector('#modal'),player=race.cars[0],rows=race.results;
  const solo=rows.length===1,final=cup?.round===2,board=cup?.standings();
  const winner=final?board[0].name:rows[0].name;
  const place=race.positions[0],title=final?'CHAMPION!':race.timedOut&&!player.finished?'TIME EXPIRED':solo?'TRIAL COMPLETE':place===1?'VICTORY!':'P'+place+' FINISH';
  let html='<div class="result-card"><small>'+race.track.course.name.toUpperCase()+'  /  '+(cup?'CHAMPIONSHIP · ROUND '+(cup.round+1)+'/3':'CHEQUERED FLAG')+'</small><h2>'+title+'</h2>';
  if(final)html+='<div class="winner"><span class="laurel">❧</span> '+(winner==='YOU'?'YOU':winner)+' &nbsp; / &nbsp; '+board[0].points+' CUP POINTS</div>';
  html+='<p>'+(player.finished?'Your race &nbsp;<b>'+formatTime(player.finishTime)+'</b>':'Classified <b>P'+place+' · '+race.lapTimes.length+'/'+race.goalLaps+' laps</b>')+' &nbsp; / &nbsp; Best lap &nbsp;<b>'+(race.bestLap?formatTime(race.bestLap):'—')+'</b></p>';
  if(solo){
    html+='<table><thead><tr><th>LAP</th><th>TIME</th><th>DELTA TO BEST</th></tr></thead><tbody>';
    race.lapTimes.forEach((t,i)=>html+='<tr'+(t===race.bestLap?' class="you"':'')+'><td>0'+(i+1)+'</td><td>'+formatTime(t)+'</td><td>'+(t===race.bestLap?'BEST':'+'+(t-race.bestLap).toFixed(3))+'</td></tr>');
  } else {
    html+='<table><thead><tr><th>POS</th><th>DRIVER</th><th>RACE TIME</th><th>GAP</th><th>PITS</th>'+(cup?'<th>PTS</th>':'')+'</tr></thead><tbody>';
    rows.forEach(r=>html+='<tr class="'+(r.isPlayer?'you':'')+'"><td>0'+r.place+'</td><td><i class="dot" style="background:'+r.colour+'"></i>'+r.name+'</td><td>'+r.time+'</td><td>'+r.gap+'</td><td>'+r.stops+'</td>'+(cup?'<td>+'+CUP_POINTS[r.place-1]+'</td>':'')+'</tr>');
  }
  html+='</tbody></table>';
  if(!solo&&player.lapTimes.length)html+='<div class="splits">'+player.lapTimes.map((t,i)=>'<span>L'+(i+1)+' <b>'+formatTime(t)+'</b></span>').join('')+'</div>';
  const medal=race.bestLap?MEDAL_LAPS[race.track.id].findIndex(s=>race.bestLap<=s):-1;
  if(medal>=0||race.comeback)html+='<div class="awards">'+[medal>=0?['GOLD','SILVER','BRONZE'][medal]+' LAP':'',race.comeback?'P8 → P1 · COMEBACK':''].filter(Boolean).join('　/　')+'</div>';
  if(cup)html+='<div class="cup"><b>CUP STANDINGS</b><div>'+board.map((r,i)=>'<span class="'+(r.name==='YOU'?'lead':'')+'">'+(i+1)+' '+r.name+' <strong>'+r.points+'</strong></span>').join('')+'</div></div>';
  html+='<div class="buttons"><button class="primary" id="again">'+(cup&&!final?'NEXT ROUND →':'RACE AGAIN ↗')+'</button><button class="secondary" id="back">GARAGE</button></div></div>';
  modal.style.setProperty('--accent',race.track.course.color);modal.innerHTML=html;modal.hidden=false;
  modal.querySelector('#again').onclick=actions.next;modal.querySelector('#back').onclick=actions.back;
}

