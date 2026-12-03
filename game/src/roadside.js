import {tools,gradient} from './paint.js';
import {createRandom} from './random.js';

export function makeBillboard(kind,night,seed=1){
  const a=document.createElement('canvas');a.width=384;a.height=240;
  const c=a.getContext('2d'),{rect,shape,stroke,oval,label}=tools(c),r=createRandom(seed+32);
  c.translate(192,235);
  const cream='#ffebc7',metal=night?'#475b72':'#646665';
  switch(kind){
    case 'left':
    case 'right':
      rect(-50,-62,5,62,metal);rect(44,-62,5,62,metal);
      rect(-74,-107,148,52,night?'#8ee8df':'#f6c279');rect(-71,-104,142,46,'#293640');
      c.save();if(kind==='left')c.scale(-1,1);
      for(const x of [-49,-12,25])shape('M'+x+' -99h15l17 18-17 18h-15l17-18Z',night?'#9cf3e4':'#ffd48d');
      c.restore();break;
    case 'pine':
      rect(-5,-54,10,56,'#705746');
      shape('M0 -227 -32 -150 -19 -151 -48 -100 -33 -105 -64 -47 -48 -53 -77 -14 -8 -26 56 -11 43 -35 69 -26 39 -82 53 -79 24 -131 38 -128Z','#284f4e');
      shape('M0 -227 15 -152 9 -161 24 -123 15 -132 35 -87 24 -98 45 -55 33 -60 56 -23 9 -37 -22 -28 -9 -48 -27 -43 0 -83 -15 -76 4 -124 -7 -115 3 -154 -6 -146Z','#547865');
      for(let i=0;i<22;i++){const h=r()*145;stroke('M'+(r()*h*.26-2)+' '+(-176+h)+'l4 6 8 4','#81987a',1.8);}
      break;
    case 'cactus':
      c.lineCap='round';stroke('M0 -4v-191 M-1 -78q-48 4 -48 -27v-40 M3 -116q39 6 39 -23v-43','#476851',19);
      stroke('M3 -5v-189 M-44 -111v-34 M45 -144v-39','#95a579',5);
      stroke('M-4 -8v-148','#334e47',2.5);
      shape('M-43 0l-17 -10 13 2 -4 -18 10 15 13 -12 -6 17 15 -3 -7 9Z','#847b52');break;
    case 'arch':
      shape('M-182 0 -154 -22 -131 -97 -112 -122 -105 -163 -81 -189 -50 -195 -35 -203 31 -196 58 -201 96 -185 108 -165 129 -159 143 -99 145 -73 168 -19 188 -2 99 -1 75 -24 56 -100 29 -124 -13 -135 -45 -120 -65 -101 -83 -51 -101 -9Z','#a85e51');
      shape('M-173 -1 -132 -33 -108 -94 -88 -126 -56 -158 -22 -160 12 -151 43 -156 82 -121 87 -89 105 -21 129 -3 99 -1 75 -24 56 -100 29 -124 -13 -135 -45 -120 -65 -101 -83 -51 -101 -9Z','#814956');
      shape('M-156 -23 -132 -96 -111 -125 -103 -159 -77 -186 -47 -192 -34 -199 29 -190 58 -197 91 -182 102 -162 123 -155 127 -139 101 -145 75 -165 40 -173 15 -165 -15 -176 -51 -170 -84 -139 -103 -104 -120 -65Z','#d9845c');
      stroke('M-107 -153l29 -31 42 -9 24 -3 42 7 29 -4 35 17 M-124 -100l23 -18 M98 -119l28 7 M90 -64l30 7 M-118 -48l20 -7','#f1ae77',3);
      for(let i=0;i<14;i++){const x=68+r()*49,y=-143+r()*100;stroke('M'+x+' '+y+'l3 7 -1 5 4 7','#b8775e',1);}
      break;
    case 'crane':
      for(const x of [-90,61]){rect(x,-110,10,112,'#516070');rect(x-8,-4,24,4,'#263341');}
      rect(-104,-118,192,12,'#deb27b');
      stroke('M-88 -8l150 -96 M62 -8l-150 -96 M-82 -110l49 -98 195 37 -179 10Z','#8b8b86',4);
      stroke('M-85 -111l50 -97 195 38 -183 10Z','#e0a66f',8);
      stroke('M-33 -202l23 43 20 -34 19 29 18 -20 17 16 17 -12 16 8 14 -4','#f1be91',3);
      rect(-43,-165,34,27,'#cd8767');rect(-39,-161,25,11,'#a7e2de');stroke('M158 -171v79q-5 10 -9 0','#cdc6b6',2);
      oval(-34,-211,4,4,'#ffa1a9');break;
    case 'stand':
      shape('M-183 -16h362v16h-362Z','#535969');
      for(let j=0;j<6;j++){
        const y=-90+j*11;rect(-178,y+5,356,6,night?'#61647d':'#b6a383');
        for(let x=-174;x<178;x+=6){if(r()<.12||Math.abs(x%59)<5)continue;const yy=y+r()*2;
          rect(x,yy,3.7,5,['#f3c280','#cb6e62','#74a5a5','#eee1bf','#715772'][Math.floor(r()*5)]);
          oval(x+1.7,yy-1,1.5,1.5,'#bf947b');}
      }
      for(const x of [-179,-92,0,92,179])rect(x,-116,3,111,metal);
      shape('M-190 -121 -167 -133 187 -129 190 -117Z',night?'#777793':'#c8785b');
      rect(-190,-119,380,4,night?'#7af5e8':'#ffd7a4');break;
    case 'lamp':{
      rect(-2.3,-183,5,183,metal);stroke('M0 -178l13 -17h47','#859aa5',4);rect(37,-195,29,6,'#293747');
      const g=c.createRadialGradient(53,-186,1,53,-186,38);g.addColorStop(0,'#fff7c6ed');g.addColorStop(.2,'#fdd79f66');g.addColorStop(1,'#eeb88b00');
      oval(53,-186,38,38,g);rect(41,-189,23,3,'#fff3cd');break;}
    case 'flag':
      rect(-2,-185,3,185,metal);shape('M2 -184q26 -16 68 -6l-9 20q-30 -8 -59 5Z',night?'#64e8dc':'#e8875e');
      stroke('M8 -178q22 -9 47 -7','#f6dbad',3);break;
    case 'board':
      rect(-66,-66,5,66,metal);rect(61,-66,5,66,metal);rect(-104,-102,208,54,'#253641');rect(-104,-102,208,5,night?'#77e4e5':'#ea9b64');
      label(night?'PORT NINE':'RIDGE MOTOR CLUB',0,-67,night?24:18,cream,{align:'center',weight:'900'});break;
    case 'mesa':
      shape('M-185 0 -135 -33 -94 -82 -74 -84 -65 -161 -48 -168 -42 -185 84 -183 91 -172 116 -168 128 -104 144 -63 184 -3Z','#b06a56');
      shape('M-141 -9 -87 -64 -56 -160 -31 -170 23 -166 12 -114 -5 -91 -20 -48 -57 -14Z','#8a5552');
      shape('M-46 -184 82 -184 91 -171 115 -169 121 -149 84 -151 29 -161 -54 -157Z','#dfa275');
      stroke('M47 -146l-7 44 -11 11 -8 21 M86 -141l8 30 -4 15 M-54 -70l33 -6','#d18a65',3);break;
  }
  return a;
}

