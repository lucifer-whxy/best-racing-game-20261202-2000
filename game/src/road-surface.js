import {createRandom} from './random.js';
import {pitPoint} from './strategy.js';
import {GRID_SPACING, TYRES} from './config.js';

// A single ground texture keeps road markings, timing stripe and pit entry
// registered to the physics spline. It also works on a Canvas-only browser.
function paintGround(track){
  const map=document.createElement('canvas');map.width=3200;map.height=1800;
  const c=map.getContext('2d',{alpha:false});
  const width=track.worldWidth,height=track.worldHeight;
  c.scale(map.width/width,map.height/height);
  const night=track.wet,desert=track.id==='desert',p=track.course,rng=createRandom(track.seed);
  c.fillStyle=p.land;c.fillRect(0,0,width,height);
  function fill(path,color){c.fillStyle=color;c.fill(new Path2D(path));}
  function line(path,color,width,dashes=[]){c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dashes);c.stroke(path);c.setLineDash([]);}
  function ribbon(offset,wave=0,edge=false){
    const path=new Path2D();
    for(let i=0;i<track.count;i+=2){
      const a=track.points[i],o=offset+wave*Math.sin(a.s/84)+(edge?Math.sign(offset)*(a.half-track.half):0),x=a.x-a.ty*o,y=a.y+a.tx*o;
      i?path.lineTo(x,y):path.moveTo(x,y);
    }path.closePath();return path;
  }
  for(let i=0;i<160;i++){
    const x=rng()*width,y=rng()*height;
    fill('M'+x+' '+y+'q48 -12 89 -6l-21 8 -64 4Z',night?'#374655':desert?'#d9a071':'#869b73');
  }
  for(let i=0;i<42000;i++){
    c.fillStyle=i%2?'#e9dec123':'#262e3721';c.fillRect(rng()*width,rng()*height,.35+rng()*2,.45);
  }
  const mid=ribbon(0),h=track.half;
  c.lineJoin='round';
  line(mid,night?'#435363':desert?'#bc8b6c':'#baa882',h*2+24);
  line(mid,p.line,h*2+5);line(mid,p.road,h*2);
  for(const s of [-1,1]){
    line(ribbon(s*(h-4),0,true),p.road,11);
    line(ribbon(s*(h-1),0,true),p.line,4);line(ribbon(s*(h-1),0,true),p.kerb,4,[8,8]);
  }
  line(mid,p.road,h*2-7);
  for(let i=0;i<10;i++)line(ribbon(-12+i*2.3,5.7),'#15222d18',2);
  for(let i=0;i<31000;i++){
    const a=track.points[Math.floor(rng()*track.count)],side=(rng()-.5)*(h*2-8);
    c.fillStyle=i%2?'#e5e4cd25':'#131c242c';c.fillRect(a.x-a.ty*side,a.y+a.tx*side,rng()*.72+.13,.23+rng()*.3);
  }
  for(const s of [-1,1])line(ribbon(s*(h-5),0,true),night?'#a3d3d7':'#eee0c2',.66);
  const pit=new Path2D();
  for(let d=TYRES.pitEntry;d<=TYRES.pitExit;d+=2){const a=pitPoint(track,d);if(d===TYRES.pitEntry)pit.moveTo(a.x,a.y);else pit.lineTo(a.x,a.y);}
  line(pit,'#deceb0',17);line(pit,night?'#3c495b':'#636369',15);
  function at(d,paint){
    const a=track.sample(d);c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(a.ty,a.tx));paint();c.restore();
  }
  for(const f of p.pads)at(track.length*(f+.006),()=>{
    c.fillStyle=night?'#28656e':'#887953';c.fillRect(-12,-16,24,32);
    for(const x of [-8,-1,6])line(new Path2D('M'+x+' -14l5 14 -5 14'),night?'#96ffe3':'#ffe395',1.8);
  });
  at(0,()=>{
    const size=h/7;for(let i=0;i<14;i++)for(let j=0;j<2;j++){
      c.fillStyle=(i+j)%2?'#19242e':'#f5ebd4';c.fillRect((j-1)*size,i*size-h,size+.08,size+.08);}
  });
  for(let i=0;i<8;i++)at(-24-i*GRID_SPACING,()=>{
    const y=i%2?21:-21;
    line(new Path2D('M-14 '+(y-9)+'h28v18h-28'),'#f0e7d1',1);
  });
  for(const zone of track.hazards){
    for(let i=0;i<48;i++)at(zone.s+(rng()-.5)*zone.length,()=>{
      const side=zone.side*(h*(.55+rng()*.35));
      c.fillStyle=zone.kind==='sand'?'#d6ae7788':zone.kind==='water'?'#86c2d46b':'#ad9f8033';
      c.beginPath();c.ellipse(0,side,2+rng()*8,1+rng()*2,0,0,2*Math.PI);c.fill();
    });
  }
  if(night)for(let i=0;i<90;i++){
    at(track.length*i/90,()=>{
      const side=i%2?1:-1;c.save();c.translate(0,side*(h-4));c.scale(12,24);
      const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,i%2?'#de93b34d':'#6ddae15c');g.addColorStop(1,'#9bd2d600');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
      for(let j=0;j<13;j++){
        const x=rng()*30-15,y=side*(h-3-rng()*24);
        c.fillStyle=i%2?'#f3adc852':'#9affef51';c.fillRect(x,y,.4+rng()*3,.18+rng()*.42);
      }
    });
  }
  return map;
}

// Cast vertical strips through the height field. Walking outward in depth
// means a crest naturally hides the tarmac behind it.
export function makeFloor(track){
  const map=paintGround(track),w=768,h=432;
  const atlas=map.getContext('2d').getImageData(0,0,map.width,map.height);
  const texels=new Uint32Array(atlas.data.buffer);
  const layer=document.createElement('canvas');layer.width=w;layer.height=h;
  const surface=layer.getContext('2d'),pixels=surface.createImageData(w,h);
  const colors=new Uint32Array(pixels.data.buffer);
  const sx=map.width/track.worldWidth,sy=map.height/track.worldHeight;
  const atlasW=map.width,atlasH=map.height;
  map.width=1;map.height=1;
  const depth=[];
  for(let z=3;z<1100;z+=Math.min(13,1+z*.033))depth.push(z);
  const fog=track.wet?[75,91,109]:track.id==='desert'?[192,151,129]:[158,164,144];
  return function drawFloor(ctx,cam){
    colors.fill(0);
    const f=cam.focal*w/1280,horizon=cam.horizon*h/720;
    for(let col=0;col<w;col++){
      const sideways=(col+.5-w/2)/f;
      const dx=cam.cs-cam.sn*sideways,dy=cam.sn+cam.cs*sideways;
      let bottom=h,prevZ=depth[0],prevRow=Infinity;
      for(const z of depth){
        const x=cam.x+dx*z,y=cam.y+dy*z;
        const row=horizon+(cam.eye-track.elevation(x,y))*f/z;
        const top=Math.max(0,Math.ceil(row-.5));
        if(top<bottom){
          const mist=Math.min(.83,Math.max(0,(z-150)/1050));
          for(let iy=top;iy<bottom;iy++){
            const blend=Number.isFinite(prevRow)?Math.max(0,Math.min(1,(iy+.5-row)/(prevRow-row||1))):0;
            const d=z*prevZ/(prevZ+(z-prevZ)*blend);
            const u=Math.max(0,Math.min(atlasW-1,Math.floor((cam.x+dx*d)*sx)));
            const v=Math.max(0,Math.min(atlasH-1,Math.floor((cam.y+dy*d)*sy)));
            const color=texels[v*atlasW+u];
            if(!mist)colors[iy*w+col]=color;
            else{
              const r=(color&255)*(1-mist)+fog[0]*mist;
              const g=((color>>>8)&255)*(1-mist)+fog[1]*mist;
              const b=((color>>>16)&255)*(1-mist)+fog[2]*mist;
              colors[iy*w+col]=0xff000000|(b<<16)|(g<<8)|r;
            }
          }
          bottom=top;
        }
        prevRow=row;prevZ=z;
      }
    }
    surface.putImageData(pixels,0,0);ctx.drawImage(layer,0,0,1280,720);
  };
}

