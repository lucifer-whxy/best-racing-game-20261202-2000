import { tools, gradient } from './paint.js';
import { createRandom } from './random.js';

// Wide location prints and the original endurance-car illustration are drawn
// at menu resolution; changing track or livery also changes the hero print.
export function locationPrint(id) {
  const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=340;
  const ctx=canvas.getContext('2d'), {rect,shape,oval,stroke}=tools(ctx);
  const rng=createRandom(id==='ridge'?567:id==='neon'?455:121);
  const night=id==='neon', sand=id==='desert';
  const sky=night?['#182044','#514267','#c07389']:sand?['#ca6852','#f3a267','#f8d69a']:['#d68275','#efa77f','#f6cf9b'];
  rect(0,0,1280,340,gradient(ctx,0,0,0,263,sky));
  const sx=sand?890:1005;
  oval(sx,96,night?37:72,night?37:72,night?'#f4dcbe':'#ffdf9c');
  for(let j=0;j<4;j++) rect(sx-75,110+j*9,150,1+j*.5,sky[1]);
  for(let i=0;i<54;i++){
    const x=rng()*1280,y=rng()*152,w=10+rng()*78;
    stroke('M'+x+' '+y+'q'+(w*.5)+' -2 '+w+' -1',night?'#f0c9c042':'#ffe5af72',.7+rng()*1.2);
  }
  if(night){
    for(let i=0;i<110;i++){const x=rng()*1280,y=rng()*119;rect(x,y,1.4,1.4,'#f5e2cf');}
    for(let layer=0;layer<2;layer++){
      let x=-3;
      while(x<1300){
        const w=10+rng()*38,y=87+layer*44+rng()*100;
        rect(x,y,w,250-y,layer?'#27364b':'#595574');
        for(let j=3;j<w-2;j+=6)for(let k=y+4;k<234;k+=8)if(rng()>.47)rect(x+j,k,2.4,2,'#e5b59a');
        if(rng()>.7)rect(x+1,y-2,w-2,2,'#ef80ac');x+=w;
      }
    }
    rect(0,241,1280,99,'#31546b');
    for(let i=0;i<450;i++)rect(rng()*1280,243+rng()*97,4+rng()*27,.7,rng()>.7?'#b57d8c':'#678891');
  }else{
    for(let layer=0;layer<3;layer++){
      let x=-30,y=141+layer*35;
      let path='M-30 340 L-30 '+y;
      while(x<1300){
        const nx=x+22+rng()*55, ny=125+layer*36+rng()*48;
        if(sand && rng()>.55)path+=' L'+(x+8)+' '+(y-16)+' '+(nx-5)+' '+(y-18);
        path+=' L'+nx+' '+ny; x=nx;y=ny;
      }
      shape(path+' L1350 340Z',sand?['#cc846e','#aa6864','#88575b'][layer]:['#cc8c7b','#ab7570','#7e6869'][layer]);
    }
    if(sand){
      for(const [x,y,w,h] of [[713,115,134,116],[911,132,92,80],[1130,79,182,151],[408,140,88,74]]){
        ctx.save();ctx.translate(x,y);ctx.scale(w/130,h/100);
        shape('M-49 112 -7 81 7 63 15 60 22 13 29 10 29 4 83 4 88 10 96 11 102 52 117 75 150 105Z','#a65d56');
        shape('M22 14 61 14 56 45 45 51 38 71 7 96 -29 108 10 74Z','#874f52');
        shape('M65 15 72 14 70 49 61 67 63 41Z M86 15 92 16 97 54 91 43Z','#c67960');
        stroke('M28 6h54l6 6h9 M14 61l20-4 M55 71l27-5','#eaa16e',2);ctx.restore();
      }
    }else{
      for(let i=0;i<96;i++){
        const x=rng()*1280,y=214+rng()*46,h=6+rng()*20;
        shape('M'+x+' '+(y-h)+'l'+(-h*.36)+' '+h+'h'+(h*.72)+'Z','#4b5c58');
      }
      shape('M0 250 Q180 227 370 254 T751 257 T1300 244 V340 H0Z','#7baba0');
      for(let i=0;i<240;i++)rect(rng()*1280,258+rng()*82,3+rng()*25,.8,'#b9ccae');
    }
  }
  // The foreground road recedes into the low midday haze.
  shape('M-20 355 851 273 1280 249 1280 340Z',night?'#252e46':'#50565a');
  stroke('M0 338 852 270 1280 247',night?'#f381af':'#e7cba3',2.4);
  for(let i=0;i<9;i++){const x=i*160-23;stroke('M'+x+' '+(354-x*.061)+'l97 -6','#cec6ac',2);}
  for(let i=0;i<14500;i++){ctx.globalAlpha=.055+rng()*.045;rect(rng()*1280,rng()*340,1,.8,i%2?'#132933':'#fff2cc');}ctx.globalAlpha=1;
  return canvas;
}

export function endurancePoster(ctx,x,y,scale,color) {
  const {shape,oval,stroke,rect,label}=tools(ctx);
  const ink='#202933', cream='#f9e6bc';
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.rotate(-.105);
  oval(301,157,287,21,'#20253570');
  function wheel(x,y,r) {
    oval(x,y,r,r*1.09,ink,.12);oval(x+1,y-1,r*.79,r*.84,'#39434a');oval(x+1,y-1,r*.65,r*.70,'#e5cd9f');
    oval(x+1,y-1,r*.49,r*.55,'#414b4c');
    for(let i=0;i<10;i++){const a=i*.628;stroke('M'+(x+Math.cos(a)*r*.24)+' '+(y+Math.sin(a)*r*.24)+'L'+(x+Math.cos(a+.15)*r*.6)+' '+(y+Math.sin(a+.15)*r*.63),'#af987a',2.5);}
    oval(x+1,y-1,r*.21,r*.23,'#deaf73');oval(x,y-2,r*.1,r*.11,ink);
    ctx.beginPath();ctx.ellipse(x,y,r*.85,r*.92,0,3.65,5.2);ctx.strokeStyle='#80908a';ctx.lineWidth=1.7;ctx.stroke();
  }
  wheel(119,143,29);wheel(473,135,31);
  shape('M10 126 Q23 112 68 107 L133 86 207 78 241 54 Q258 41 293 39 L355 40 Q379 42 420 71 L511 70 536 61 562 67 561 103 550 128 508 139 Q505 98 476 100 Q445 99 437 142 L162 152 Q158 109 127 108 Q95 105 85 150 L18 146 6 138Z',ink);
  shape('M9 125 Q37 110 73 106 L137 86 208 80 245 55 Q267 41 298 41 L354 42 Q385 49 420 73 L511 72 538 63 558 70 553 98 519 111 Q511 91 479 91 Q449 91 433 124 L170 137 Q158 99 131 98 Q98 97 80 131 L18 138Z',color);
  shape('M11 124 71 108 137 88 204 83 194 91 117 108 79 123 32 132Z',cream);
  shape('M30 118 66 110 126 91 145 91 86 111 52 122Z','#40968e');
  shape('M210 80 247 55 Q267 42 300 42 L355 44 399 68 372 75 278 77Z','#e9dbba');
  shape('M224 78 252 57 Q270 47 288 46 L305 46 292 71Z','#344c58');
  shape('M235 76 257 59 284 49 276 56 254 70Z','#94b4ae');
  shape('M306 47 350 48 Q371 52 391 68 L372 73 298 72Z','#223845');
  shape('M313 50 348 51 363 56 307 58Z','#69868c');
  stroke('M302 46l-8 28 80 2 27-7','#142b37',2);
  shape('M167 134 431 118 425 137 163 152Z','#bc5136');
  shape('M164 142 427 126 423 138 165 153Z',cream);
  shape('M168 149 422 134 416 141 167 156Z','#314b50');
  shape('M365 83 417 77 397 90 373 98Z',ink);
  for(let i=0;i<5;i++) stroke('M'+(382+i*5)+' '+(84-i*.5)+'l-8 7','#8e8273',1.1);
  shape('M23 128 71 114 65 123 28 136Z','#3c5158');shape('M31 128 54 121 49 126 29 132Z','#ffe6ab');
  rect(529,88,25,4,'#ffb485');rect(535,94,17,4,'#aa3f3a');
  stroke('M17 141l61-7 M177 132l36-4 M410 73l88-1 M418 138l14-2','#f3c596',1.8);
  shape('M506 72 512 46 523 45 521 71Z M549 69 550 42 558 43 558 70Z',ink);
  shape('M482 44 546 34 583 38 566 46 494 52Z','#283742');
  stroke('M484 44l62-9 35 4','#f4d2a5',2);
  shape('M480 36l7-2 9 16-10 2Z M574 31l8 1 3 13-9 1Z',color);
  stroke('M195 96l48-9 110-5 -12 36 -118 9Z','#a2523a',1.1);
  ctx.save();ctx.translate(281,104);ctx.transform(1,-.04,-.11,1,0,0);
  oval(0,0,29,20,cream);label('07',-19,11,30,ink,{family:'Impact, Arial Black, sans-serif',weight:'900'});ctx.restore();
  label('RIDGE  MOTORSPORT',190,121,6.3,cream);label('SR / 7',455,83,7.5,ink);
  shape('M13 146l69-7 -2 8 -68 6 -7-4Z',ink);
  ctx.restore();
}

