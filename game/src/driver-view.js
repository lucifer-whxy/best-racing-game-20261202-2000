import {tools,gradient} from './paint.js';
import {locationPrint} from './posters.js';
import {makeFloor} from './road-surface.js';
import {makeBillboard} from './roadside.js';
import {createRandom} from './random.js';
import {ART,DRIFT_TIERS,TYRES} from './config.js';
import {laneOffset} from './strategy.js';

const tau=2*Math.PI;
function circuitObjects(track){
  const rng=createRandom(track.seed+97),props=[],rails=[];
  const add=(frac,off,type,width)=>{
    const p=track.sample(track.length*frac);
    const footprint=width*({pine:.22,cactus:.14,lamp:.15,flag:.16,board:.29,left:.20,right:.20}[type]??.49);
    for(let step=0;step<12;step++){
      const distance=off+step*13*Math.sign(off),x=p.x-p.ty*distance,y=p.y+p.tx*distance;
      if(track.points.some((q,i)=>i%6===0 && Math.hypot(q.x-x,q.y-y)<q.half+footprint+4))continue;
      props.push({x,y,type,width});break;
    }
  };
  for(let i=0;i<148;i++){
    const off=(i%2?1:-1)*(54+rng()*138),f=(i+rng())/148;
    if(f<.10&&off>0&&off<88)continue;
    if(track.id==='neon'){if(i%4===0)add(f,off,'crane',48+rng()*34);}
    else if(track.id==='ridge')add(f,off,'pine',32+rng()*42);
    else if(i%5===0)add(f,off,'mesa',63+rng()*80);else add(f,off,'cactus',23+rng()*12);
  }
  for(let i=0;i<24;i++){
    const f=(i+.3)/24,sign=i%2?1:-1;
    if(f<.11&&sign>0)continue;
    add(f,sign*49,track.wet?'lamp':'flag',track.wet?65:30);
    if(i%4===0)add(f,sign*58,'board',65);
  }
  for(const f of [.015,.053,.48,.72])add(f,-67,'stand',102);
  for(const corner of track.corners){
    const sign=Math.sign(corner.bend),type=sign>0?'right':'left';
    for(const before of [80,24])add((corner.s-before)/track.length,-sign*(corner.half+10),type,36);
  }
  if(track.id==='desert'){add(.14,-80,'arch',165);add(.53,106,'arch',117);}
  const count=Math.ceil(track.length/11);
  for(let i=0;i<count;i++)for(const side of [-1,1]){
    if(side===1 && i/count<.115)continue;
    if(track.hazards.some(zone=>zone.kind==='cut'&&zone.side===side&&Math.abs(zone.s-i/count*track.length)<zone.length*.54))continue;
    const p=track.sample(i/count*track.length),q=track.sample((i+1)/count*track.length),off=side*(p.half+8),end=side*(q.half+8);
    rails.push({a:[p.x-p.ty*off,p.y+p.tx*off],b:[q.x-q.ty*end,q.y+q.tx*end],i});
  }
  return {props,rails};
}
function cameraFor(p,bonnet,track){
  const ahead=track.pointAhead(p.trackIndex,Math.max(0,p.speed)*.16);
  const delta=Math.atan2(ahead.ty,ahead.tx)-p.heading;
  const angle=p.heading+.32*Math.max(-.58,Math.min(.58,Math.atan2(Math.sin(delta),Math.cos(delta))));
  const cs=Math.cos(angle),sn=Math.sin(angle);
  const x=p.x+cs*(bonnet?9:1),y=p.y+sn*(bonnet?9:1);
  const grade=track.points[p.trackIndex].grade;
  const surge=Math.min(1,Math.max((p.turbo||0)*3,-grade*3,(p.speed-265)/40,0));
  const fov=99+Math.min(2,p.speed/130)+12*surge;
  const focal=640/Math.tan(fov*Math.PI/360);
  return {x,y,cs,sn,angle,focal,elevation:track.elevation,
    eye:track.elevation(x,y)+(p.airHeight||0)+(bonnet?11:15.2),
    horizon:(bonnet?261:267)+Math.max(-70,Math.min(70,grade*focal*.55))};
}
function cameraPoint(cam,x,y){
  const dx=x-cam.x,dy=y-cam.y;
  return {side:-cam.sn*dx+cam.cs*dy,z:cam.cs*dx+cam.sn*dy};
}
function meshCar(ctx,cam,v,index,ghost){
  const cs=Math.cos(v.heading),sn=Math.sin(v.heading),faces=[];
  const base=cam.elevation(v.x,v.y)+(v.airHeight||0);
  const pt=(x,y,h)=>{
    const p=cameraPoint(cam,v.x+x*cs-y*sn,v.y+x*sn+y*cs);
    return [p.side,p.z,h+base];
  };
  function face(vertices,color){
    const points=vertices.map(a=>pt(...a));
    faces.push({points,color,depth:points.reduce((n,p)=>n+p[1],0)/points.length});
  }
  function box(x0,x1,y0,y1,h0,h1,top,side,rear){
    face([[x0,y0,h0],[x0,y1,h0],[x0,y1,h1],[x0,y0,h1]],rear);
    face([[x1,y0,h0],[x1,y1,h0],[x1,y1,h1],[x1,y0,h1]],side);
    for(const y of [y0,y1])face([[x0,y,h0],[x1,y,h0],[x1,y,h1],[x0,y,h1]],side);
    face([[x0,y0,h1],[x1,y0,h1],[x1,y1,h1],[x0,y1,h1]],top);
  }
  const body=v.colour,ink='#202c36',white='#fff0d2';
  function rearPanel(x,y0,y1,h0,h1,color){face([[x,y0,h0],[x,y1,h0],[x,y1,h1],[x,y0,h1]],color);}
  face([[-18,-9,.1],[12,-10,.1],[20,-6,.1],[20,7,.1],[-16,11,.1]],'#171c2a55');
  const gt=v.shape==='gt';
  for(const x of [-11,11])for(const side of [-1,1]){
    const edge=side*9.7,inner=side*6.2,ring=[];
    for(let i=0;i<10;i++){const a=i*tau/10;ring.push([x+3.7*Math.cos(a),edge,3.9+3.65*Math.sin(a)]);}
    face(ring,ink);
    for(let i=0;i<10;i++){const a=ring[i],b=ring[(i+1)%10];face([a,b,[b[0],inner,b[2]],[a[0],inner,a[2]]],i<5?'#2e3840':'#172029');}
    face(ring.map(([a,b,h])=>[x+(a-x)*.49,b+side*.09,3.9+(h-3.9)*.49]),'#b2aa98');
  }
  const sections=gt?[[-16,8,6.3],[-10,9,7.5],[2,8.3,7.1],[12,9,6.1],[18,7,4.0]]:[[-16,5,5.2],[-7,7.5,6.2],[3,6.4,5.7],[10,2.8,4.4],[18,1.5,3]];
  for(let i=0;i<sections.length-1;i++){
    const [x,a,h]=sections[i],[nx,b,nh]=sections[i+1];
    face([[x,-a,h],[nx,-b,nh],[nx,b,nh],[x,a,h]],body);
    face([[x,-1.55,h+.05],[nx,-1.55,nh+.05],[nx,1.55,nh+.05],[x,1.55,h+.05]],white);
    for(const side of [-1,1]){
      face([[x,a*side,1.8],[nx,b*side,1.8],[nx,b*side,nh],[x,a*side,h]],side<0?v.dark:body);
      face([[x,a*side,2.4],[nx,b*side,2.4],[nx,b*side,3.1],[x,a*side,3.1]],white);
    }
  }
  const [rear,w,rh]=sections[0];box(rear-.3,rear,-w,w,2,rh,body,v.dark,body);
  rearPanel(rear-.45,-w+.45,w-.45,2.15,4.15,ink);
  for(let j=-3;j<=3;j++)rearPanel(rear-.55,j*1.5-.13,j*1.5+.13,2.1,3.75,'#63737a');
  rearPanel(rear-.56,-1.8,1.8,4.4,rh,white);
  if(gt){
    face([[-7,-6,7.3],[-2,-4.8,11.1],[-2,4.8,11.1],[-7,6,7.3]],'#385563');
    face([[-6.4,-5.5,7.85],[-3,-4.75,10.6],[-3,-3.7,10.6],[-6.4,-4.2,7.85]],'#8fa9ab');
    for(const x of [-12,-10.8,-9.6])for(const side of [-1,1]){
      const h=7.38+(x+10)*.12;
      face([[x,side*2.7,h],[x+.5,side*2.7,h+.06],[x+.5,side*5.8,h+.06],[x,side*5.8,h]],ink);
    }
    face([[-2,-4.8,11.1],[3,-4.6,10.9],[3,4.6,10.9],[-2,4.8,11.1]],body);
    face([[3,-4.6,10.9],[8,-5.8,6.7],[8,5.8,6.7],[3,4.6,10.9]],'#7fa2a3');
    for(const side of [-1,1])face([[-7,6*side,7.2],[-2,4.8*side,11],[3,4.6*side,10.8],[8,5.8*side,6.8]],'#233c4a');
    for(const side of [-1,1])box(-16.6,-16.34,side<0?-7.7:3.7,side<0?-3.7:7.7,4,5.3,'#ffb3a0','#e8685b',v.brake?'#fff0bb':'#ff715f');
    box(-16.6,-15.9,-4,4,2.5,3.6,ink,ink,ink);
  }else{
    box(-3,2.3,-2.6,2.6,5,8,ink,ink,ink);box(-1.7,1,-1.6,1.6,7,9,white,body,white);
    rearPanel(-16.55,-1.1,1.1,3.7,4.45,v.brake?'#ffe2b2':'#fc6957');
    for(const y of [-2.8,2.8])box(-12,-2,y-.32,y+.32,6.2,6.65,white,ink,ink);
    for(const y of [-6.5,6.5])box(-10,-6,y-.4,y+.4,6.1,6.65,white,v.dark,ink);
    box(14,18,-8,8,2.1,2.9,body,v.dark,ink);
  }
  for(const y of [-5.1,5.1])box(-14,-12,y-.55,y+.55,5,9,ink,ink,ink);
  box(-16.7,-13,-10,10,8.4,9.4,body,ink,ink);
  rearPanel(-16.73,-9.6,9.6,8.95,9.13,white);
  // A contrasting number plate stays legible from the following cockpit.
  for(const y of [-10,9.6])box(-17,-12.5,y,y+.6,7.7,10,body,body,v.dark);
  if(v.turbo>0)for(const y of [-3.4,3.4])face([[-16.8,y-1,3],[-25,y,2.9],[-16.8,y+1,3],[-16.8,y,4]],'#ffdf8b');
  faces.sort((a,b)=>b.depth-a.depth);
  ctx.save();ctx.globalAlpha=ghost?.42:1;
  for(const f of faces)polygon(ctx,cam,f.points,f.color);
  if((cam.x-v.x)*cs+(cam.y-v.y)*sn < -17){
    const pts=[pt(-16.86,-2.15,6.05),pt(-16.86,2.15,6.05),pt(-16.86,-2.15,4.1)];
    if(pts.every(a=>a[1]>3)){
      const [a,b,c]=pts.map(([side,z,h])=>[640+side*cam.focal/z,cam.horizon+(cam.eye-h)*cam.focal/z]);
      ctx.save();ctx.transform((b[0]-a[0])/40,(b[1]-a[1])/40,(c[0]-a[0])/20,(c[1]-a[1])/20,a[0],a[1]);
      ctx.fillStyle=white;ctx.fillRect(0,0,40,20);ctx.fillStyle=ink;ctx.font='bold 17px Arial';ctx.textAlign='center';ctx.fillText(ART.plateNumbers[index],20,16);ctx.restore();
    }
  }
  ctx.restore();
}
function polygon(ctx,cam,vertices,color){
  let pts=vertices;
  if(pts.some(p=>p[1]<2)){
    pts=[];
    for(let i=0;i<vertices.length;i++){
      const a=vertices[i],b=vertices[(i+1)%vertices.length];
      if(a[1]>=2)pts.push(a);
      if((a[1]>=2)!==(b[1]>=2)){const t=(2-a[1])/(b[1]-a[1]);pts.push([a[0]+(b[0]-a[0])*t,2,a[2]+(b[2]-a[2])*t]);}
    }
  }
  if(pts.length<3)return;
  ctx.beginPath();pts.forEach(([x,z,h],i)=>{const k=cam.focal/z;const sx=640+x*k,sy=cam.horizon+(cam.eye-h)*k;
    if(i)ctx.lineTo(sx,sy);else ctx.moveTo(sx,sy);});ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function cockpit(ctx,p,night,bonnet){
  const {shape,stroke,rect,oval,label}=tools(ctx),col=p.colour;
  ctx.save();
  const base=bonnet?59:0,rumble=(p.offTrack?2.8:0)+(p.landing||0)*5;
  ctx.translate(640,672+base+rumble*Math.sin(p.clock*84));
  ctx.rotate(Math.max(-.063,Math.min(.063,(p.wheel||0)*.038+(p.cornerLoad||0)*.045)));
  ctx.translate(-640,-672);
  shape('M-10 664Q78 615 184 598L275 606 382 642 493 652H792L907 638 1008 602 1108 596Q1218 610 1290 652V729H-10Z',col);
  shape('M0 665Q105 619 185 607L260 611 346 641 215 621 114 636Z M931 640L1015 608 1104 604 1185 624 1080 615 1004 620Z','#ffedd28c');
  shape('M409 649l56 3 42 68h-77Z M818 650l39-4-22 74h-69Z','#fae8c7');
  for(const x of [220,1015])for(let i=0;i<4;i++)stroke('M'+(x+i*5)+' 626l'+(x<600?-15:15)+' 6','#594642',1.5);
  if(!bonnet){
    shape('M-10 668Q219 644 418 668Q643 632 864 666Q1119 640 1290 669V735H-10Z',night?'#152232':'#202d35');
    stroke('M-8 671Q221 648 418 672Q649 636 864 670Q1109 645 1290 673','#6b7774',2.5);
    ctx.translate(640,774);ctx.rotate((p.wheel||0)*.48);
    ctx.lineCap='round';ctx.beginPath();ctx.arc(0,0,128,Math.PI*1.02,Math.PI*1.98);ctx.strokeStyle='#0f1a23';ctx.lineWidth=24;ctx.stroke();
    ctx.beginPath();ctx.arc(0,-1,128,Math.PI*1.08,Math.PI*1.92);ctx.strokeStyle='#425259';ctx.lineWidth=12;ctx.stroke();
    rect(-5,-138,10,21,'#f4b976');
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);shape('M-130 -24 -143 -55Q-145 -64 -140 -74L-122 -94Q-117 -99 -111 -94L-105 -89 -114 -74 -105 -79Q-99 -81 -97 -74L-102 -59 -110 -46 -107 -26Z',night?'#455b65':'#c29171');
      stroke('M-134 -69l17-18 M-131 -62l17-18','#f1d2a4',2.4);ctx.restore();
    }
  }ctx.restore();
}

export function makeDriverView(track){
  const floor=makeFloor(track),sky=locationPrint(track.id),{props,rails}=circuitObjects(track);
  const sprites=new Map(),night=track.wet;
  for(const {type} of props)if(!sprites.has(type))sprites.set(type,makeBillboard(type,night));
  return function render(ctx,race,fx,bonnet,ghost){
    const cars=race.phase==='finished'&&race.finishPhoto?race.finishPhoto:race.cars,p=cars[0],cam=cameraFor(p,bonnet,track);
    const span=1640,angle=cam.angle/tau*span*2,offset=((angle%(span*2))+span*2)%(span*2);
    ctx.fillStyle=track.course.land;ctx.fillRect(0,0,1280,720);
    for(let i=0;i<3;i++){ctx.save();ctx.translate(i*span-offset,0);if(i%2){ctx.translate(span,0);ctx.scale(-1,1);}
      ctx.drawImage(sky,0,0,1280,night?240:254,0,0,span,cam.horizon+1);ctx.restore();}
    floor(ctx,cam);
    const items=[];
    function queue(x,y,reach,paint){
      const point=cameraPoint(cam,x,y);
      if(point.z< -reach||point.z>685||Math.abs(point.side)>Math.max(0,point.z)*1.12+reach)return;
      items.push({d:point.z,paint:()=>{
        ctx.save();
        if(point.z>65){
          let clip=720;
          for(let z=18;z<point.z-reach;z+=18){
            const u=z/point.z,height=track.elevation(cam.x+(x-cam.x)*u,cam.y+(y-cam.y)*u);
            clip=Math.min(clip,cam.horizon+(cam.eye-height)*cam.focal/z);
          }
          ctx.beginPath();ctx.rect(0,0,1280,clip);ctx.clip();
        }
        paint(point);ctx.restore();
      }});
    }
    for(const {x,y,width,type} of props)queue(x,y,width*.52,pt=>{
      if(pt.z<4)return;
      const k=cam.focal/pt.z,w=width*k,h=w*240/384;
      ctx.drawImage(sprites.get(type),640+pt.side*k-w/2,cam.horizon+(cam.eye-track.elevation(x,y))*k-h,w,h);
    });
    for(const {a,b,i} of rails){
      const p0=cameraPoint(cam,...a),p1=cameraPoint(cam,...b);
      if(Math.max(p0.z,p1.z)<2||Math.min(p0.z,p1.z)>500||Math.abs(p0.side)>Math.max(p0.z,p1.z)*1.12+20)continue;
      queue((a[0]+b[0])/2,(a[1]+b[1])/2,9,()=>{
        const ha=track.elevation(...a),hb=track.elevation(...b);
        const strip=(h0,h1,color)=>polygon(ctx,cam,[[p0.side,p0.z,h0+ha],[p1.side,p1.z,h0+hb],[p1.side,p1.z,h1+hb],[p0.side,p0.z,h1+ha]],color);
        strip(1,3.7,night?(i%10<5?'#405a70':'#47566d'):(i%10<5?'#a5a89b':'#c0bb9f'));
        strip(3.5,4,night?(i%8<4?'#87d6d7':'#de94ad'):'#e5d6b9');
        if(i%2===0&&p0.z>2){const k=cam.focal/p0.z;ctx.fillStyle='#63696c';ctx.fillRect(640+p0.side*k,cam.horizon+(cam.eye-ha-4.1)*k,Math.max(.65,.55*k),4.1*k);}
      });
    }
    const start=track.startPoint;
    queue(start.x,start.y,55,()=>{
      function across(s,h){const pt=cameraPoint(cam,start.x-start.ty*s,start.y+start.tx*s);return [pt.side,pt.z,h];}
      for(const s of [-44,44])polygon(ctx,cam,[across(s-1.2,0),across(s+1.2,0),across(s+1.2,27),across(s-1.2,27)],'#41545a');
      polygon(ctx,cam,[across(-46,24),across(46,24),across(46,30),across(-46,30)],'#1b303b');
      polygon(ctx,cam,[across(-46,29),across(46,29),across(46,30),across(-46,30)],track.course.color);
      for(const side of [-1,1])for(let i=0;i<6;i++)for(let j=0;j<2;j++){const x=side*35+i;polygon(ctx,cam,[across(x,25+j),across(x+1,25+j),across(x+1,26+j),across(x,26+j)],(i+j)%2?'#253440':'#fff0d1');}
      const pt=cameraPoint(cam,start.x,start.y);
      if(pt.z>16){const k=cam.focal/pt.z;ctx.fillStyle='#fff1d2';ctx.font='italic 900 '+Math.max(2,3.9*k)+'px Arial';ctx.textAlign='center';ctx.fillText('SUNSET RIDGE',640+pt.side*k,cam.horizon+(cam.eye-25.1)*k,53*k);}
    });
    for(let i=1;i<cars.length;i++)queue(cars[i].x,cars[i].y,19,()=>meshCar(ctx,cam,cars[i],i,false));
    for(const v of ghost||[])queue(v.x,v.y,17,pt=>{
      if(pt.z<10)return;
      meshCar(ctx,cam,{...v,shape:'gt',dark:'#45606b',turbo:0},0,true);
      const k=cam.focal/pt.z;ctx.fillStyle=v.colour;ctx.textAlign='center';ctx.font='bold 12px Consolas';
      ctx.fillText(v.label.toUpperCase(),640+pt.side*k,cam.horizon+(cam.eye-track.elevation(v.x,v.y)-14)*k);
    });
    function worldVertex(d,side,h){
      const q=track.sample(d),x=q.x-q.ty*side,y=q.y+q.tx*side,pt=cameraPoint(cam,x,y);
      return [pt.side,pt.z,track.elevation(x,y)+h];
    }
    if(p.box||p.pit){
      const here=track.sample(p.lapDistance).s;
      for(let i=0;i<14;i++){
        const d=Math.floor(here/18)*18+i*18,q=track.sample(d);
        const side=q.s<TYRES.pitExit?laneOffset(q.s):21;
        queue(q.x-q.ty*side,q.y+q.tx*side,12,()=>polygon(ctx,cam,
          [[-5,-4],[2,0],[-5,4],[-1,4],[6,0],[-1,-4]].map(([ds,offset])=>worldVertex(d+ds,side+offset,.35)),'#86f8d7'));
      }
    }
    for(const zone of track.hazards)if(zone.kind==='cut')for(const cone of zone.cones){
      if((fx.cones.get(zone.s+':'+cone.s)||0)>race.raceTime)continue;
      const q=track.sample(cone.s),x=q.x-q.ty*cone.side,y=q.y+q.tx*cone.side;
      queue(x,y,4,pt=>{if(pt.z<2)return;
        const k=cam.focal/pt.z;ctx.translate(640+pt.side*k,cam.horizon+(cam.eye-track.elevation(x,y))*k);ctx.scale(k,k);
        const {shape,rect}=tools(ctx);shape('M-1.8 0 -.4 -5h.8L1.8 0Z','#fc955c');rect(-.88,-2.7,1.76,.8,'#fff0c5');rect(-2.1,-.6,4.2,.8,'#39444a');
      });
    }
    for(const a of fx.particles)queue(a.x,a.y,2,pt=>{
      if(pt.z<9)return;
      const k=cam.focal/pt.z;ctx.globalAlpha=a.life*(a.spray?.14:.35);
      ctx.fillStyle=a.color;ctx.beginPath();ctx.ellipse(640+pt.side*k,cam.horizon+(cam.eye-track.elevation(a.x,a.y)-1.7-(1-a.life)*2)*k,Math.max(.6,a.r*.5*k),Math.max(.6,a.r*.25*k),0,0,tau);ctx.fill();ctx.globalAlpha=1;
    });
    items.sort((a,b)=>b.d-a.d);for(const obj of items)obj.paint();
    const wind=p.drafting||p.turbo>0||Math.abs(p.crosswind)>6;
    const sparks=p.landing>.1||p.driftTier>0,dust=p.offTrack||p.surface==='sand';
    if(wind||sparks||dust){
      ctx.save();const t=race.raceTime;
      for(let i=0;i<26;i++){
        const sign=i%2?1:-1,f=(t*(wind?1.3:2)+i*.38197)%1;
        const x=640+sign*(320+f*340),y=wind?200+((i*89)%410)+f*45:558+f*120+(i%7)*6;
        ctx.strokeStyle=sparks?(DRIFT_TIERS[p.driftTier-1]?.color||'#ffd595'):dust?'#e6bf87':'#c4eefa';
        ctx.globalAlpha=Math.sin(f*Math.PI)*(sparks?.8:dust?.36:.27);
        ctx.lineWidth=dust?4:1.5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+sign*(wind?51:12),y+(y-260)*.07);ctx.stroke();
      }ctx.restore();
    }
    cockpit(ctx,p,night,bonnet);
  };
}

