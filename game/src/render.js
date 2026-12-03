import { ART, DISPLAY, MONO, DRIFT_TIERS } from './config.js';
import { formatTime, lapOf } from './race.js';
import { makeDriverView } from './driver-view.js';
import { tools } from './paint.js';
import { createRandom } from './random.js';

export function mapPath(track) {
  const path=new Path2D();
  track.points.forEach((p,i)=>{if(i===0)path.moveTo(p.x,p.y);else if(i%4===0)path.lineTo(p.x,p.y);});
  path.closePath();return path;
}
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const ordinal=n=>n+(['','ST','ND','RD'][n]||'TH');
const cream='#fff0d6', ink='#192833', quiet='#becec7';
const bold={family:DISPLAY,weight:'italic 900'}, mono={family:MONO,weight:'bold'};

export function carSprite(car,index) {
  const canvas=document.createElement('canvas');canvas.width=210;canvas.height=150;
  const ctx=canvas.getContext('2d');ctx.translate(105,75);ctx.scale(4,4);
  const {rect,shape,stroke,oval,label}=tools(ctx);
  const body=car.colour, dark=car.dark, open=car.shape==='f1';
  const petrol='#284850', stripe=index%3===1?'#f3ce93':'#f8e6c3';
  for(const x of [-13,7])for(const y of [-9.3,5]){
    rect(x,y,7,4.4,'#17232d');rect(x+.5,y+.5,6,1,'#596063');
    stroke('M'+(x+1)+' '+(y+3.3)+'h5','#2b3840',.5);
  }
  if(open){
    stroke('M-11 -8v16 M10 -8v16',petrol,2);
    shape('M-17 -4 -9 -5 -5 -8 3 -7 7 -3 19 -1.8 19 1.8 7 3 3 7 -5 8 -9 5 -17 4Z',dark);
    shape('M-15 -4 -5 -5 -3 -7 3 -6 7 -2.2 18 -1.4 18 1.1 7 2.6 1 6 -5 5 -14 3Z',body);
    rect(14,-8,3.5,16,body);rect(15,-7.7,1,15.4,stripe);
    shape('M-11 -3 -3 -3 1 -5 5 -4 2 -2 -9 -1Z',stripe);
    oval(2,0,4,2.8,petrol);oval(1.7,0,2.1,1.8,stripe);stroke('M2 -1.5v3','#54777b',.7);
  } else {
    shape('M-16 -6 Q-16 -9 -12 -9 L-5 -9 0 -7 8 -8 12 -9 Q17 -9 19 -6 L20 -3 20 5 17 8 11 9 4 7 -3 7 -6 9 -13 9 -16 7Z','#182c36');
    shape('M-15 -6 -13 -8.3 -6 -8.3 -2 -6.6 6 -7.2 10 -8.4 15 -8 18.8 -5.8 19 5 16 7.1 10 7.7 5 6 -3 6.3 -7 8 -14 7.5Z',body);
    shape('M-13 -6 -7 -7 -3 -5.9 6 -6.2 12 -7.6 16 -7 18 -5.5 10 -6.2 3 -4.9 -7 -5.2Z','#fff3d5ac');
    shape('M-15 5 -6 6 2 5.2 9 6.1 17 5.9 16 7.4 9 7.7 4 6.5 -3 6.3 -7 8 -13 7.8Z',dark);
    rect(-13,-2.3,31.8,4.5,stripe);rect(-12,-.6,31,.9,petrol);
    shape('M-5 -3.5 -1.5 -4.8 5 -4.6 8 -3 8.8 0 8 3 5 4.6 -1 4.5 -5 3Z',petrol);
    shape('M2 -3.8 5 -3.7 7.1 -2.6 7.6 1.8 5 3.6 2.8 3.6Z','#7dadae');
    shape('M4 -3.3 5.6 -2.9 6.8 -.9 3.8 -.9Z','#d4dfc7');
    rect(-2,-3,3.7,6,body);
    for(let i=0;i<4;i++){rect(-12+i*1.8,-5.4,.9,2.4,petrol);rect(-12+i*1.8,3,.9,2.4,petrol);}
    shape('M16 -6.7l2.2 1 .8 2 -2.5 -.6Z M16 6.7l2.2 -1 .8 -2 -2.5 .6Z','#fff1bb');
    rect(-15,-6,1.5,3.1,'#fa6450');rect(-15,3,1.5,3.1,'#fa6450');
  }
  rect(-17,-8.8,3.7,17.6,petrol);rect(-16.6,-8.6,.9,17.2,stripe);
  rect(-17.8,-9.5,5,1.5,body);rect(-17.8,8,5,1.5,body);
  ctx.save();ctx.translate(open?-7:12.3,0);ctx.rotate(Math.PI/2);
  oval(0,0,3.8,3.8,stripe);label(ART.plateNumbers[index],0,1.85,5.7,ink,{align:'center',family:'Arial',weight:'900'});ctx.restore();
  return canvas;
}

export function createRenderer(canvas) {
  const ctx=canvas.getContext('2d'), {rect,shape,oval,stroke,label}=tools(ctx);
  let scene=null;
  function resize(){
    const fit=Math.min(innerWidth/1280,innerHeight/720);
    document.documentElement.style.setProperty('--scale',fit);
    const res=clamp(fit*(devicePixelRatio||1),1,2);
    canvas.width=Math.round(1280*res);canvas.height=Math.round(720*res);
    ctx.setTransform(canvas.width/1280,0,0,canvas.height/720,0,0);
  }
  resize();window.addEventListener('resize',resize);

  function panel(x,y,w,h,accent) {
    rect(x+3,y+4,w,h,'#13202929');rect(x,y,w,h,'#15252df1');rect(x,y,w,2.5,accent);
  }
  function hud(race,path) {
    const {course:c}=race.track,p=race.cars[0],total=race.cars.length,place=race.positions[0];
    const lap=clamp(lapOf(p,race.track.length),1,race.goalLaps),sector=Math.min(2,Math.floor(race.track.distanceAt(p.trackIndex)/race.track.length*3));
    panel(24,23,249,110,c.color);
    label(c.name.toUpperCase(),39,49,16,c.color,{weight:'900'});
    rect(38,58,221,1,'#fbf0d62c');
    label(race.qualifying?'QUALIFYING':total===1?'TIME TRIAL':'POSITION',39,76,10,quiet,mono);label('LAP',172,76,10,quiet,mono);
    label(race.qualifying?'Q':total===1?'SOLO':ordinal(place),37,117,total===1?32:40,cream,bold);
    if(total>1)label('/ '+total,127,115,15,quiet,mono);
    rect(156,68,1,48,'#546763');label(lap+' / '+race.goalLaps,171,112,25,cream,bold);
    const mx=1078,my=23;
    const turn=race.track.nextCorner(p.lapDistance);
    if(race.phase==='racing'&&race.raceTime>.8&&!p.finished&&turn&&p.speed>35&&turn.distance<p.speed*1.85){
      panel(502,23,276,43,c.color);
      const direction=turn.point.bend>0?'RIGHT':'LEFT';
      const severity=Math.abs(turn.point.bend)>.023?'HAIRPIN':'BEND';
      label((direction==='RIGHT'?'↱':'↰'),517,54,25,c.color);
      label(direction+' '+severity,550,51,16,cream,bold);
      label(Math.ceil(turn.distance*.24)+' m',766,51,13,quiet,{...mono,align:'right'});
    }
    panel(mx,my,177,115,c.color);label('CIRCUIT  /  '+c.code,mx+12,my+18,10,quiet,mono);
    const k=.128/race.track.scale,minX=mx+8,minY=my+24;
    ctx.save();ctx.translate(minX,minY);ctx.scale(k,k);
    stroke(path,'#08171e',66);stroke(path,'#c5cfc5',29);
    const s=race.track.startPoint;
    stroke('M'+s.x+' '+(s.y-70)+'v140',c.color,28);
    for(let i=total-1;i>=0;i--){const v=race.cars[i];oval(v.x,v.y,i?53:71,i?53:71,i?'#182632':cream);oval(v.x,v.y,i?37:51,i?37:51,v.colour);}
    ctx.restore();
    panel(24,622,341,73,c.color);
    label('S'+(sector+1)+'   '+c.sectors[sector].toUpperCase(),37,643,12,c.color,mono);
    label('CURRENT LAP',37,660,9,quiet,mono);label('LAST',173,660,9,quiet,mono);label('BEST LAP',263,660,9,quiet,mono);
    label(formatTime(Math.max(0,race.raceTime-race.currentLapStart)),36,685,20,cream,mono);
    label(race.lastLap?formatTime(race.lastLap):'—',172,682,12,cream,mono);
    label(race.bestLap?formatTime(race.bestLap):'—',262,682,12,cream,mono);
    const x=1025,y=596,w=230;
    {
      rect(x,545,w,46,'#182a32ed');
      const wear=Math.round(p.wear*100);
      label(p.pit?(p.pit.serviced?'PIT EXIT':p.speed===0?'CHANGING TYRES':'PIT LANE'):p.box?'BOX THIS LAP':'N  /  NITRO',x+11,563,11,c.color,mono);
      label(Math.round(100*p.nitro)+'%',x+w-11,563,12,cream,{...mono,align:'right'});
      for(let i=0;i<4;i++){
        rect(x+12+i*52,573,49,5,'#43565b');rect(x+12+i*52,573,49*clamp(p.nitro*4-i,0,1),5,'#8ae4d6');
      }
      if(race.mode==='Grand Prix'&&!race.qualifying){
        panel(x,509,w,32,c.color);label(p.compound.toUpperCase()+'  /  '+(race.track.wet?'WET':'DRY'),x+11,529,11,quiet,mono);
        label(wear+'% WEAR',x+w-11,529,12,wear>=70?'#ffad7d':cream,{...mono,align:'right'});
      }
      if(p.pit&&p.speed===0){
        const pit=p.pit;panel(470,103,340,70,c.color);
        label(pit.attempted?'TYRE SERVICE':'TAP SPACE IN THE GREEN',640,128,17,cream,{...bold,align:'center'});
        rect(491,141,298,8,'#4b5d64');rect(491+298*.65/1.5,141,298*.25/1.5,8,'#82d7a4');
        rect(491+298*clamp(pit.elapsed/1.5,0,1)-2,137,4,16,cream);
      }
    }
    panel(x,y,w,99,c.color);
    const kmh=Math.round(Math.abs(p.speed)*.86),gear=p.speed<0?'R':Math.min(6,1+Math.floor(kmh/49));
    const tier=DRIFT_TIERS[(p.drifting?p.driftTier:p.boostTier)-1];
    label(p.offTrack?'OFF TRACK':p.drifting?'DRIFT  /  '+(tier?.name||'CHARGING'):p.turbo>0?'BOOST FIRING':p.drafting?'SLIPSTREAM':p.airTime?'AIRBORNE':p.surface==='water'?'STANDING WATER':p.surface==='sand'?'LOOSE SAND':Math.abs(p.crosswind)>6?'CROSSWIND':'DRIFT BOOST',x+13,y+19,11,tier&&p.drifting?tier.color:c.color,mono);
    label(String(kmh).padStart(3,'0'),x+10,y+69,52,cream,bold);label('KM/H',x+126,y+66,11,quiet,mono);
    rect(x+179,y+31,34,31,c.color);label(gear,x+196,y+55,23,ink,{...bold,align:'center'});
    const fill=p.turbo>0?Math.min(1,p.turbo/1.1):p.charge;
    for(let i=0;i<16;i++)rect(x+13+i*12.8,y+81,10.4,5,i<Math.ceil(fill*16)?(tier?.color||c.color):'#485d61');
    const remaining=Math.max(0,race.timeLimit-race.raceTime);
    rect(24,135,249,26,remaining<10?'#954b42':'#25383df2');label('TIME LEFT',38,152,11,quiet,mono);
    label(formatTime(Math.ceil(remaining)).slice(0,-4),257,155,19,cream,{...mono,align:'right'});
    if(total>1 && race.phase==='racing' && !p.finished){
      const order=carsInOrder(race),first=clamp(place-2,0,total-3);
      for(let i=first;i<first+3;i++){
        const v=order[i],y=164+(i-first)*18;
        rect(24,y,130,17,v===p?'#e8bb8cf0':'#1a2c34df');
        rect(26,y+3,3,10,v.colour);
        label(String(i+1).padStart(2,'0'),35,y+12,10,v===p?ink:quiet,mono);
        label(v.name,62,y+12,11,v===p?ink:cream,mono);if(v.pit)label('PIT',146,y+12,9,c.color,{...mono,align:'right'});
      }
    }
    if(race.phase==='countdown'||race.raceTime<.8){
      panel(506,23,268,52,c.color);
      const count=race.phase==='countdown'?Math.max(1,race.countdownShown):0;
      for(let i=0;i<3;i++)oval(526+i*23,49,7,7,count===0?'#9bebc5':i<4-count?'#ff805f':'#47565a');
      label(count?'HOLD FOR LIGHTS':'LIGHTS OUT!',598,54,15,cream);
      if(count&&total>1){
        rect(506,75,268,34,'#192a33ee');label('W  /  REVS',516,95,10,cream,mono);
        rect(596,88,161,5,'#46575e');rect(596+161*.57,88,161*.26,5,'#87dfa8');
        rect(596+(race.launchRPM||0)*161,84,3,13,cream);
      }
    } else if(p.finished){
      panel(493,23,294,47,c.color);label('CHEQUERED FLAG',640,55,23,cream,{...bold,align:'center'});
    } else if(race.callout?.until>race.raceTime||p.turbo>0||p.drafting||p.drifting){
      const msg=race.callout?.until>race.raceTime?race.callout.text:p.drifting?(tier?.name||'DRIFT')+' CHARGE':p.turbo>0?'BOOST ACTIVE':'SLIPSTREAM';
      ctx.save();ctx.translate(640,640);shape('M-94 -19H101L91 15H-103Z','#1b2b33ef');rect(-82,-13,3,23,c.color);
      label(msg,3,5,17,c.color,{...bold,align:'center'});ctx.restore();
    }
    if(race.split?.until>race.raceTime){
      const delta=race.split;panel(24,552,208,58,delta.diff<=0?'#89e3ae':'#ff9c89');
      label('S'+delta.number+'  /  '+delta.reference.toUpperCase(),36,572,11,quiet,mono);
      label((delta.diff<0?'−':'+')+Math.abs(delta.diff).toFixed(2)+'s',35,597,25,delta.diff<=0?'#89e3ae':'#ff9c89',bold);
    }
  }
  function carsInOrder(race){return [...race.cars].sort((a,b)=>race.positions[race.cars.indexOf(a)]-race.positions[race.cars.indexOf(b)]);}
  function draw(race,fx,bonnet,ghost) {
    const {track}=race,c=track.course,night=track.wet;
    if(scene?.track!==track)scene={track,driverView:makeDriverView(track),path:mapPath(track)};
    const {driverView,path}=scene;
    driverView(ctx,race,fx,bonnet,ghost);
    if(night){
      const t=race.raceTime;
      ctx.save();ctx.strokeStyle='#d2eeff50';ctx.lineWidth=1;
      ctx.beginPath();for(let i=0;i<86;i++){
        const x=((i*157.3+Math.sin(i*32)*59-t*(111+i%5*9))%1306+1306)%1306-8;
        const y=((i*91.79+t*(350+i%7*16))%751)-15;
        ctx.moveTo(x,y);ctx.lineTo(x-3-i%3,y+9+i%7);
      }ctx.stroke();ctx.restore();
    }
    if(race.phase!=='finished'){

      hud(race,path);
    }else{
      const rng=createRandom(829);
      for(let i=0;i<62;i++){const x=rng()*1280,y=rng()*565;ctx.save();ctx.translate(x,y);ctx.rotate(rng()*6);rect(0,0,2+rng()*3,4+rng()*4,[c.color,'#ebce92','#f7e8c2','#83b5a6'][i%4]);ctx.restore();}
    }
  }
  return {draw,resize};
}

